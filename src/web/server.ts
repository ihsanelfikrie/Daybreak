import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clearDemoItems, mutateDemoItem, seedDemoItems } from '../connectors/demo.js';
import { inspectGoogleSheet } from '../connectors/google-sheet.js';
import { inspectIcalUrl } from '../connectors/ical.js';
import { inspectJsonUrl } from '../connectors/json-link.js';
import {
  createNotionStarterDatabase,
  inspectNotionLink,
  markNotionPageDone,
  rescheduleNotionPage
} from '../connectors/notion.js';
import { askAssistant, buildCopyablePrompt } from '../core/ai.js';
import { disableAutostart, enableAutostart, getAutostartStatus } from '../core/autostart.js';
import { bucketItems } from '../core/bucketing.js';
import { getDataDir, loadConfig, loadLastAudit, loadState, saveConfig } from '../core/config.js';
import { addDaysToYMD, getWorkdayContext } from '../core/dates.js';
import { buildAiContextMarkdown, QUESTION_SHORTCUTS } from '../core/qa.js';
import { scheduler } from '../core/scheduler.js';
import {
  constantTimeEqual,
  isMaskedSecret,
  maskConfigSecrets,
  maskConnectorSecrets,
  parseCookieValue,
  redactSensitiveText,
  signAuthCookie,
  SlidingWindowRateLimiter,
  stripDangerousKeys
} from '../core/security.js';
import type { AiProviderType, ConnectorConfig, DaybreakConfig } from '../core/types.js';
import { detectMcpClients, installMcpForClient, type McpClientId } from '../mcp/installer.js';
import { sendDesktopNotification } from '../notifiers/desktop.js';
import { detectTelegramChats, sendTelegramMessage, telegramPoller, verifyTelegramBot } from '../notifiers/telegram.js';
import { whatsappService } from '../notifiers/whatsapp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePublicDir(): string {
  const sameDir = path.join(__dirname, 'public');
  if (fs.existsSync(sameDir)) return sameDir;
  return path.resolve(__dirname, '../../src/web/public');
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function applySecurityHeaders(res: ServerResponse, isHtml = false): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isHtml) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'"
    );
  }
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  applySecurityHeaders(res, false);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, statusCode: number, err: unknown): void {
  const raw = err instanceof Error ? err.message : String(err);
  let extraSecrets: string[] = [];
  try {
    const cfg = loadConfig();
    extraSecrets = [cfg.notionToken, cfg.notifiers.telegram.botToken, cfg.ai.apiKey];
  } catch {
    extraSecrets = [];
  }
  sendJson(res, statusCode, { ok: false, error: redactSensitiveText(raw, extraSecrets) });
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 2_000_000) {
      throw new Error('Request body terlalu besar (maks 2 MB).');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return stripDangerousKeys(JSON.parse(raw) as Record<string, unknown>);
}

function serveStatic(res: ServerResponse, publicDir: string, reqPath: string): boolean {
  let decodedPath = reqPath;
  try {
    decodedPath = decodeURIComponent(reqPath);
  } catch {
    return false;
  }
  if (decodedPath.includes('\0')) {
    return false;
  }
  const safePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const resolvedPublic = fs.existsSync(publicDir) ? fs.realpathSync(publicDir) : path.resolve(publicDir);
  const candidate = path.resolve(resolvedPublic, safePath);
  if (candidate !== resolvedPublic && !candidate.startsWith(resolvedPublic + path.sep)) {
    return false;
  }
  if (!fs.existsSync(candidate)) {
    return false;
  }
  let realTarget: string;
  try {
    realTarget = fs.realpathSync(candidate);
  } catch {
    return false;
  }
  if (realTarget !== resolvedPublic && !realTarget.startsWith(resolvedPublic + path.sep)) {
    return false;
  }
  if (fs.statSync(realTarget).isDirectory()) {
    return false;
  }
  const ext = path.extname(realTarget).toLowerCase();
  applySecurityHeaders(res, ext === '.html');
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  fs.createReadStream(realTarget).pipe(res);
  return true;
}

function isLoopbackHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) return true;
  const hostname = hostHeader.replace(/:\d+$/, '').toLowerCase();
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
}

function isAllowedOriginHeader(
  headerValue: string | undefined,
  isLoopbackBind: boolean,
  expectedHostHeader: string | undefined
): boolean {
  if (!headerValue) return true;
  try {
    const parsed = new URL(headerValue);
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1') {
      return true;
    }
    if (!isLoopbackBind && expectedHostHeader && parsed.host.toLowerCase() === expectedHostHeader.toLowerCase()) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isAuthorizedRequest(req: IncomingMessage, accessToken: string): boolean {
  if (!accessToken) return true;
  const auth = req.headers.authorization || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const candidate = auth.slice(7).trim();
    if (candidate && constantTimeEqual(candidate, accessToken)) {
      return true;
    }
  }
  const headerTok = req.headers['x-daybreak-token'];
  if (typeof headerTok === 'string' && headerTok.trim() && constantTimeEqual(headerTok.trim(), accessToken)) {
    return true;
  }
  const cookieVal = parseCookieValue(req.headers.cookie, 'daybreak_auth');
  if (cookieVal && constantTimeEqual(cookieVal, signAuthCookie(accessToken))) {
    return true;
  }
  return false;
}

export function startWebServer(options: { port?: number; host?: string; accessToken?: string } = {}): Promise<{
  server: http.Server;
  url: string;
  port: number;
}> {
  const explicitPort = options.port !== undefined || Boolean(process.env.DAYBREAK_PORT);
  const startPort = options.port ?? Number(process.env.DAYBREAK_PORT || 3456);
  const host = options.host ?? process.env.DAYBREAK_HOST ?? '127.0.0.1';
  const accessToken = (options.accessToken ?? process.env.DAYBREAK_ACCESS_TOKEN ?? '').trim();
  const rateLimiter = new SlidingWindowRateLimiter();
  const publicDir = resolvePublicDir();
  const sseClients = new Set<ServerResponse>();

  const broadcastSse = (event: string, payload: unknown) => {
    const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  const onWaUpdate = (snap: unknown) => broadcastSse('whatsapp', snap);
  const onAudit = (payload: unknown) => broadcastSse('audit', payload);
  const onLog = (msg: string) => broadcastSse('log', { message: msg, ts: new Date().toISOString() });

  whatsappService.on('update', onWaUpdate);
  scheduler.on('audit', onAudit);
  scheduler.on('log', onLog);

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res, false);
    const method = req.method ?? 'GET';
    const clientIp = req.socket.remoteAddress || 'local';

    try {
      const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = reqUrl.pathname;

      const isLoopbackBind = host === '127.0.0.1' || host === 'localhost' || host === '::1';
      if (isLoopbackBind && !isLoopbackHost(req.headers.host)) {
        sendError(res, 403, 'Blocked invalid Host header.');
        return;
      }
      if (
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
        (!isAllowedOriginHeader(req.headers.origin, isLoopbackBind, req.headers.host) ||
          !isAllowedOriginHeader(req.headers.referer, isLoopbackBind, req.headers.host))
      ) {
        sendError(res, 403, 'Blocked cross-origin request.');
        return;
      }

      // Healthcheck endpoint (useful for Docker & process monitors)
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true, status: 'healthy', ts: new Date().toISOString() });
        return;
      }

      // Optional Access Token authentication status & login/logout
      if (method === 'GET' && pathname === '/api/auth/status') {
        sendJson(res, 200, {
          ok: true,
          authRequired: Boolean(accessToken),
          authenticated: isAuthorizedRequest(req, accessToken)
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        if (!rateLimiter.allow(`auth:${clientIp}`, 15, 60_000)) {
          sendError(res, 429, 'Terlalu banyak percobaan login. Tunggu 1 menit.');
          return;
        }
        if (!accessToken) {
          sendJson(res, 200, { ok: true, authRequired: false, authenticated: true });
          return;
        }
        const body = await readJsonBody(req);
        const candidate = String(body.token || '').trim();
        if (!candidate || !constantTimeEqual(candidate, accessToken)) {
          sendJson(res, 401, { ok: false, error: 'Access token salah.', authRequired: true });
          return;
        }
        const cookieSig = signAuthCookie(accessToken);
        applySecurityHeaders(res, false);
        res.setHeader('Set-Cookie', `daybreak_auth=${cookieSig}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`);
        sendJson(res, 200, { ok: true, authRequired: true, authenticated: true });
        return;
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        applySecurityHeaders(res, false);
        res.setHeader('Set-Cookie', 'daybreak_auth=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Protect all other /api/* routes if DAYBREAK_ACCESS_TOKEN is set
      if (pathname.startsWith('/api/') && !isAuthorizedRequest(req, accessToken)) {
        sendJson(res, 401, {
          ok: false,
          error: 'Unauthorized: masukkan DAYBREAK_ACCESS_TOKEN terlebih dahulu.',
          authRequired: true
        });
        return;
      }

      // Rate-limit heavy AI, sync & link inspection routes
      if (
        method === 'POST' &&
        ['/api/ask', '/api/sync', '/api/connectors/inspect', '/api/connectors/notion/create-template'].includes(pathname) &&
        !rateLimiter.allow(`heavy:${pathname}:${clientIp}`, 60, 60_000)
      ) {
        sendError(res, 429, 'Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar.');
        return;
      }
      // SSE Live Events
      if (method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive'
        });
        res.write(`event: whatsapp\ndata: ${JSON.stringify(whatsappService.getSnapshot())}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      // Status & Overview
      if (method === 'GET' && pathname === '/api/status') {
        const config = loadConfig();
        const state = loadState();
        const audit = loadLastAudit();
        const workday = getWorkdayContext(new Date(), config.timezone, config.workdayRolloverHour);
        sendJson(res, 200, {
          ok: true,
          config: maskConfigSecrets(config),
          state,
          audit,
          workday,
          whatsapp: whatsappService.getSnapshot(),
          dataDir: getDataDir(),
          platform: process.platform
        });
        return;
      }

      // Update general config
      if ((method === 'PUT' || method === 'POST') && pathname === '/api/config') {
        const body = await readJsonBody(req);
        const current = loadConfig();
        const resolveIncomingSecret = (incoming: unknown, existingVal: string): string => {
          if (typeof incoming !== 'string') return existingVal;
          const trimmed = incoming.trim();
          if (isMaskedSecret(trimmed)) return existingVal;
          return trimmed;
        };

        const updated: DaybreakConfig = {
          ...current,
          language: body.language === 'en' ? 'en' : body.language === 'id' ? 'id' : current.language,
          timezone: typeof body.timezone === 'string' && body.timezone.trim() ? body.timezone.trim() : current.timezone,
          workdayRolloverHour:
            body.workdayRolloverHour !== undefined ? Number(body.workdayRolloverHour) : current.workdayRolloverHour,
          radarDaysAhead:
            body.radarDaysAhead !== undefined ? Number(body.radarDaysAhead) : current.radarDaysAhead,
          urgentThresholdDays:
            body.urgentThresholdDays !== undefined ? Number(body.urgentThresholdDays) : current.urgentThresholdDays,
          missedCatchupMinutes:
            body.missedCatchupMinutes !== undefined ? Number(body.missedCatchupMinutes) : current.missedCatchupMinutes,
          scheduleTimes: Array.isArray(body.scheduleTimes)
            ? body.scheduleTimes.map(String).map((s) => s.trim()).filter(Boolean)
            : current.scheduleTimes,
          notionToken: resolveIncomingSecret(body.notionToken, current.notionToken),
          notifiers:
            body.notifiers && typeof body.notifiers === 'object' && !Array.isArray(body.notifiers)
              ? (() => {
                  const n = body.notifiers as Record<string, unknown>;
                  const pickObj = (v: unknown) =>
                    v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
                  const nextTg = pickObj(n.telegram);
                  const mergedTg = { ...current.notifiers.telegram, ...nextTg };
                  mergedTg.botToken = resolveIncomingSecret(nextTg.botToken, current.notifiers.telegram.botToken);
                  return {
                    whatsapp: { ...current.notifiers.whatsapp, ...pickObj(n.whatsapp) },
                    telegram: mergedTg,
                    desktop: { ...current.notifiers.desktop, ...pickObj(n.desktop) }
                  };
                })()
              : current.notifiers,
          ai:
            body.ai && typeof body.ai === 'object' && !Array.isArray(body.ai)
              ? (() => {
                  const rawAi = body.ai as Record<string, unknown>;
                  const validProviders: AiProviderType[] = ['local', 'openai', 'anthropic', 'gemini', 'ollama'];
                  const prov = validProviders.includes(rawAi.provider as AiProviderType)
                    ? (rawAi.provider as AiProviderType)
                    : current.ai.provider;
                  return {
                    provider: prov,
                    apiKey: resolveIncomingSecret(rawAi.apiKey, current.ai.apiKey),
                    model: typeof rawAi.model === 'string' ? rawAi.model.trim() : current.ai.model,
                    baseUrl: typeof rawAi.baseUrl === 'string' ? rawAi.baseUrl.trim() : current.ai.baseUrl
                  };
                })()
              : current.ai
        };
        const saved = saveConfig(updated);
        telegramPoller.syncWithConfig(saved);
        sendJson(res, 200, { ok: true, config: maskConfigSecrets(saved) });
        return;
      }

      // Auto-create a ready-to-use Notion Database inside an existing Notion Page
      if (method === 'POST' && pathname === '/api/connectors/notion/create-template') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const rawTok = String(body.token || '').trim();
        const token = !rawTok || isMaskedSecret(rawTok) ? config.notionToken : rawTok;
        const pageUrl = String(body.url || '').trim();
        const created = await createNotionStarterDatabase(token, pageUrl, config.language, config.timezone);

        if (token) {
          config.notionToken = token;
        }
        const newConnector: ConnectorConfig = {
          id: `conn_${Date.now()}`,
          type: 'notion',
          name: created.title,
          enabled: true,
          url: created.url,
          databaseId: created.databaseId,
          mapping: created.mapping
        };
        config.connectors.push(newConnector);
        const saved = saveConfig(config);
        const { audit } = await scheduler.runSync({ notify: false });
        sendJson(res, 200, {
          ok: true,
          connector: maskConnectorSecrets(newConnector),
          config: maskConfigSecrets(saved),
          audit
        });
        return;
      }

      // Activate built-in Demo Mode (instant sample tasks)
      if (method === 'POST' && pathname === '/api/demo') {
        const config = loadConfig();
        seedDemoItems(config.timezone, config.language, true);
        let demoConn = config.connectors.find((c) => c.type === 'demo');
        if (!demoConn) {
          demoConn = {
            id: 'demo_workspace',
            type: 'demo',
            name: config.language === 'id' ? 'Demo Workspace (Contoh)' : 'Demo Workspace (Sample)',
            enabled: true,
            url: 'daybreak://demo'
          };
          config.connectors.push(demoConn);
        } else {
          demoConn.enabled = true;
        }
        const saved = saveConfig(config);
        const { audit } = await scheduler.runSync({ notify: false });
        sendJson(res, 200, { ok: true, config: maskConfigSecrets(saved), audit });
        return;
      }

      // Quick Actions directly from Dashboard (Mark Done / Tomorrow +1d)
      if (method === 'POST' && pathname === '/api/items/action') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const sourceId = String(body.sourceId || '');
        const itemId = String(body.itemId || '');
        const action = body.action === 'tomorrow' ? 'tomorrow' : 'done';
        const currentDue = String(body.dueDate || '');

        const conn = config.connectors.find((c) => c.id === sourceId);
        if (!conn) {
          sendError(res, 404, 'Sumber tugas tidak ditemukan.');
          return;
        }

        if (conn.type === 'demo') {
          mutateDemoItem(itemId, action, config.language, config.timezone);
        } else if (conn.type === 'notion') {
          if (action === 'done') {
            await markNotionPageDone(conn, config.notionToken, itemId);
          } else {
            const baseDate = currentDue || getWorkdayContext(new Date(), config.timezone, config.workdayRolloverHour).workdayDate;
            await rescheduleNotionPage(conn, config.notionToken, itemId, addDaysToYMD(baseDate, 1));
          }
        } else {
          sendError(res, 400, 'Aksi cepat hanya tersedia untuk konektor Notion dan Demo.');
          return;
        }

        const { audit } = await scheduler.runSync({ notify: false });
        sendJson(res, 200, { ok: true, audit });
        return;
      }

      // Inspect any link before saving connector
      if (method === 'POST' && pathname === '/api/connectors/inspect') {
        const body = await readJsonBody(req);
        const type = String(body.type || '');
        const config = loadConfig();

        if (type === 'notion') {
          const rawToken = String(body.token || '').trim();
          const token = !rawToken || isMaskedSecret(rawToken) ? config.notionToken : rawToken;
          const url = String(body.url || '').trim();
          const result = await inspectNotionLink(token, url);
          sendJson(res, 200, { ok: true, result });
          return;
        }
        if (type === 'google-sheet') {
          const url = String(body.url || '').trim();
          const preferDMY = body.preferDMY !== false;
          const result = await inspectGoogleSheet(url, preferDMY, config.timezone);
          sendJson(res, 200, { ok: true, result });
          return;
        }
        if (type === 'ical') {
          const url = String(body.url || '').trim();
          const result = await inspectIcalUrl(url, config.timezone, config.language);
          sendJson(res, 200, { ok: true, result });
          return;
        }
        if (type === 'json') {
          const url = String(body.url || '').trim();
          const arrayPath = typeof body.arrayPath === 'string' ? body.arrayPath : undefined;
          const result = await inspectJsonUrl(url, arrayPath);
          sendJson(res, 200, { ok: true, result });
          return;
        }
        sendError(res, 400, 'Tipe connector tidak dikenali.');
        return;
      }

      // Add a new connector
      if (method === 'POST' && pathname === '/api/connectors') {
        const body = await readJsonBody(req);
        const config = loadConfig();

        if (
          typeof body.saveGlobalNotionToken === 'string' &&
          body.saveGlobalNotionToken.trim() &&
          !isMaskedSecret(body.saveGlobalNotionToken)
        ) {
          config.notionToken = body.saveGlobalNotionToken.trim();
        }

        const connector = body.connector as ConnectorConfig | undefined;
        if (!connector || !connector.type || !connector.name) {
          sendError(res, 400, 'Data connector tidak lengkap.');
          return;
        }

        const withId: ConnectorConfig = {
          ...connector,
          id: connector.id || `conn_${Date.now()}`,
          enabled: connector.enabled !== false
        };

        const existingIdx = config.connectors.findIndex((c) => c.id === withId.id);
        if (existingIdx >= 0) {
          const prev = config.connectors[existingIdx];
          if (prev.type === 'notion' && withId.type === 'notion' && isMaskedSecret(withId.token)) {
            withId.token = prev.token;
          }
          config.connectors[existingIdx] = withId;
        } else {
          config.connectors.push(withId);
        }
        const saved = saveConfig(config);
        sendJson(res, 200, {
          ok: true,
          connector: maskConnectorSecrets(withId),
          config: maskConfigSecrets(saved)
        });
        return;
      }

      // Toggle / delete connector
      const connMatch = pathname.match(/^\/api\/connectors\/([^/]+)$/);
      if (connMatch) {
        const id = decodeURIComponent(connMatch[1]);
        const config = loadConfig();
        const idx = config.connectors.findIndex((c) => c.id === id);
        if (idx === -1) {
          sendError(res, 404, 'Connector tidak ditemukan.');
          return;
        }
        if (method === 'DELETE') {
          const removed = config.connectors[idx];
          config.connectors.splice(idx, 1);
          if (removed?.type === 'demo') {
            clearDemoItems();
          }
          const saved = saveConfig(config);
          sendJson(res, 200, { ok: true, config: maskConfigSecrets(saved) });
          return;
        }
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const existing = config.connectors[idx];
          const merged = { ...existing, ...body, id: existing.id, type: existing.type } as ConnectorConfig;
          if (existing.type === 'notion' && merged.type === 'notion' && isMaskedSecret(merged.token)) {
            merged.token = existing.token;
          }
          config.connectors[idx] = merged;
          const saved = saveConfig(config);
          sendJson(res, 200, {
            ok: true,
            connector: maskConnectorSecrets(saved.connectors[idx]),
            config: maskConfigSecrets(saved)
          });
          return;
        }
      }

      // Sync now (with optional notify)
      if (method === 'POST' && pathname === '/api/sync') {
        const body = await readJsonBody(req);
        const result = await scheduler.runSync({ notify: Boolean(body.notify) });
        sendJson(res, 200, { ok: true, ...result });
        return;
      }

      // WhatsApp endpoints
      if (method === 'POST' && pathname === '/api/notifiers/whatsapp/connect') {
        await whatsappService.connect();
        sendJson(res, 200, { ok: true, whatsapp: whatsappService.getSnapshot() });
        return;
      }
      if (method === 'POST' && pathname === '/api/notifiers/whatsapp/disconnect') {
        const body = await readJsonBody(req);
        await whatsappService.disconnect(Boolean(body.clearSession));
        sendJson(res, 200, { ok: true, whatsapp: whatsappService.getSnapshot() });
        return;
      }
      if (method === 'POST' && pathname === '/api/notifiers/whatsapp/test') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const phone = String(body.targetPhone ?? config.notifiers.whatsapp.targetPhone ?? '');
        const cc = String(body.defaultCountryCode ?? config.notifiers.whatsapp.defaultCountryCode ?? '62');
        const msg =
          config.language === 'id'
            ? 'Daybreak terhubung! Ini pesan tes dari asisten pengingat lokalmu.'
            : 'Daybreak connected! This is a test message from your local assistant.';
        const msgId = await whatsappService.sendText(phone, cc, msg);
        sendJson(res, 200, { ok: true, msgId });
        return;
      }

      // Telegram endpoints
      if (method === 'POST' && pathname === '/api/notifiers/telegram/verify') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const rawTok = String(body.botToken || '').trim();
        const token = !rawTok || isMaskedSecret(rawTok) ? config.notifiers.telegram.botToken : rawTok;
        const bot = await verifyTelegramBot(token);
        sendJson(res, 200, { ok: true, bot });
        return;
      }
      if (method === 'POST' && pathname === '/api/notifiers/telegram/detect-chat') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const rawTok = String(body.botToken || '').trim();
        const token = !rawTok || isMaskedSecret(rawTok) ? config.notifiers.telegram.botToken : rawTok;
        const chats = await detectTelegramChats(token);
        sendJson(res, 200, { ok: true, chats });
        return;
      }
      if (method === 'POST' && pathname === '/api/notifiers/telegram/test') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const rawTok = String(body.botToken || '').trim();
        const token = !rawTok || isMaskedSecret(rawTok) ? config.notifiers.telegram.botToken : rawTok;
        const chatId = String(body.chatId || config.notifiers.telegram.chatId || '');
        const msg =
          config.language === 'id'
            ? 'Daybreak terhubung! Ini pesan tes Telegram dari asisten lokalmu.'
            : 'Daybreak connected! This is a Telegram test message from your local assistant.';
        await sendTelegramMessage(token, chatId, msg);
        sendJson(res, 200, { ok: true });
        return;
      }

      // Desktop Notification test
      if (method === 'POST' && pathname === '/api/notifiers/desktop/test') {
        const config = loadConfig();
        await sendDesktopNotification(
          'Daybreak',
          config.language === 'id'
            ? 'Notifikasi desktop lintas OS aktif dan siap digunakan!'
            : 'Cross-OS desktop notifications are active!'
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // Ask Assistant / Quick Question Shortcuts
      if (method === 'POST' && pathname === '/api/ask') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const question = String(body.question || 'overview').trim() || 'overview';
        const forceRefresh = Boolean(body.refresh);
        let audit = !forceRefresh ? loadLastAudit() : null;
        if (!audit) {
          if (config.connectors.some((c) => c.enabled)) {
            audit = (await scheduler.runSync({ notify: false })).audit;
          } else {
            audit = bucketItems([], [], config, new Date());
          }
        }
        const validProviders: AiProviderType[] = ['local', 'openai', 'anthropic', 'gemini', 'ollama'];
        const overrideProvider = validProviders.includes(body.providerOverride as AiProviderType)
          ? (body.providerOverride as AiProviderType)
          : undefined;
        const result = await askAssistant(audit, config, question, {
          overrideProvider,
          allowLocalFallback: body.allowFallback === true
        });
        const copyablePrompt = buildCopyablePrompt(audit, config, question);
        sendJson(res, 200, { ok: true, ...result, copyablePrompt, shortcuts: QUESTION_SHORTCUTS });
        return;
      }

      if (method === 'POST' && pathname === '/api/ask/prompt') {
        const body = await readJsonBody(req);
        const config = loadConfig();
        const question = String(body.question || 'Hari ini apa yang belum dan apa yang harus kuprioritaskan?').trim();
        let audit = loadLastAudit();
        if (!audit) {
          audit = config.connectors.some((c) => c.enabled)
            ? (await scheduler.runSync({ notify: false })).audit
            : bucketItems([], [], config, new Date());
        }
        sendJson(res, 200, {
          ok: true,
          prompt: buildCopyablePrompt(audit, config, question),
          contextMarkdown: buildAiContextMarkdown(audit, config)
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/mcp/config') {
        const cliEntry = path.resolve(__dirname, '../index.js');
        const dataDir = getDataDir();
        const mcpJson = JSON.stringify(
          {
            mcpServers: {
              daybreak: {
                command: 'node',
                args: [cliEntry, '--mcp'],
                env: {
                  DAYBREAK_HOME: dataDir
                }
              }
            }
          },
          null,
          2
        );
        const npxJson = JSON.stringify(
          {
            mcpServers: {
              daybreak: {
                command: 'npx',
                args: ['-y', 'daybreak-pa', '--mcp']
              }
            }
          },
          null,
          2
        );
        const codexToml = `[mcp_servers.daybreak]\ncommand = "node"\nargs = [${JSON.stringify(cliEntry)}, "--mcp"]\n\n[mcp_servers.daybreak.env]\nDAYBREAK_HOME = ${JSON.stringify(dataDir)}`;
        const claudeCli = `claude mcp add daybreak -- node ${JSON.stringify(cliEntry)} --mcp`;
        sendJson(res, 200, { ok: true, mcpJson, npxJson, codexToml, claudeCli, cliEntry, dataDir });
        return;
      }

      if (method === 'GET' && pathname === '/api/mcp/clients') {
        sendJson(res, 200, { ok: true, clients: detectMcpClients() });
        return;
      }

      if (method === 'POST' && pathname === '/api/mcp/install') {
        const body = await readJsonBody(req);
        const clientId = String(body.clientId || '') as McpClientId;
        if (!['claude-desktop', 'cursor', 'claude-code', 'codex'].includes(clientId)) {
          sendError(res, 400, 'Client MCP tidak dikenali.');
          return;
        }
        const installed = installMcpForClient(clientId);
        sendJson(res, 200, { ok: true, ...installed, clients: detectMcpClients() });
        return;
      }

      if (method === 'GET' && pathname === '/api/autostart') {
        sendJson(res, 200, { ok: true, autostart: getAutostartStatus() });
        return;
      }

      if (method === 'POST' && pathname === '/api/autostart') {
        const body = await readJsonBody(req);
        const status = body.enabled ? enableAutostart() : disableAutostart();
        sendJson(res, 200, { ok: true, autostart: status });
        return;
      }

      // Export snapshots
      if (method === 'GET' && pathname === '/api/export/focus.json') {
        const audit = loadLastAudit();
        sendJson(res, audit ? 200 : 404, audit ?? { error: 'Belum ada data audit.' });
        return;
      }
      if (method === 'GET' && pathname === '/api/export/focus.txt') {
        const audit = loadLastAudit();
        res.writeHead(audit ? 200 : 404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(audit?.summaryText ?? 'Belum ada data audit.');
        return;
      }
      if (method === 'GET' && pathname === '/api/export/context.md') {
        const config = loadConfig();
        const audit = loadLastAudit() ?? bucketItems([], [], config, new Date());
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
        res.end(buildAiContextMarkdown(audit, config));
        return;
      }

      // Static frontend
      if (method === 'GET' && serveStatic(res, publicDir, pathname)) {
        return;
      }

      sendError(res, 404, `Endpoint tidak ditemukan: ${method} ${pathname}`);
    } catch (err) {
      sendError(res, 400, err);
    }
  });

  server.on('close', () => {
    telegramPoller.stop();
    whatsappService.off('update', onWaUpdate);
    scheduler.off('audit', onAudit);
    scheduler.off('log', onLog);
    for (const client of sseClients) {
      try {
        client.end();
      } catch {
        // ignore
      }
    }
    sseClients.clear();
  });

  return new Promise((resolve, reject) => {
    let candidatePort = startPort;
    const maxAttempts = explicitPort || startPort === 0 ? 1 : 6;
    let attempt = 0;

    const tryListen = () => {
      attempt += 1;
      const onError = (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE' && attempt < maxAttempts) {
          candidatePort += 1;
          tryListen();
        } else {
          reject(err);
        }
      };
      server.once('error', onError);
      server.listen(candidatePort, host, () => {
        server.off('error', onError);
        const addr = server.address();
        const actualPort = typeof addr === 'object' && addr ? addr.port : candidatePort;
        const displayHost = host === '0.0.0.0' ? 'localhost' : host;
        resolve({
          server,
          port: actualPort,
          url: `http://${displayHost}:${actualPort}`
        });
      });
    };

    tryListen();
  });
}
