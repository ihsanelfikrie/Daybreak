import crypto from 'node:crypto';
import type { DaybreakConfig } from './types.js';

export const SECRET_MASK_PREFIX = '••••';

export function maskSecret(raw: string | undefined): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (clean.length <= 6) return '••••••';
  return `${SECRET_MASK_PREFIX}${clean.slice(-4)}`;
}

export function isMaskedSecret(raw: unknown): boolean {
  return typeof raw === 'string' && raw.trim().startsWith(SECRET_MASK_PREFIX);
}

export function maskConnectorSecrets<T extends DaybreakConfig['connectors'][number]>(connector: T): T {
  if (connector.type === 'notion' && connector.token) {
    return { ...connector, token: maskSecret(connector.token) };
  }
  if (connector.type === 'json' && connector.headers) {
    const maskedHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(connector.headers)) {
      maskedHeaders[k] = maskSecret(v);
    }
    return { ...connector, headers: maskedHeaders };
  }
  return connector;
}

export function maskConfigSecrets(config: DaybreakConfig): DaybreakConfig {
  return {
    ...config,
    notionToken: maskSecret(config.notionToken),
    connectors: config.connectors.map((c) => maskConnectorSecrets(c)),
    notifiers: {
      ...config.notifiers,
      telegram: {
        ...config.notifiers.telegram,
        botToken: maskSecret(config.notifiers.telegram.botToken)
      }
    },
    ai: {
      ...config.ai,
      apiKey: maskSecret(config.ai.apiKey)
    }
  };
}

export function sanitizeTaskUrl(rawUrl: string | undefined): string | undefined {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  '169.254.170.2',
  'metadata.google.internal',
  'metadata.goog',
  'metadata.azure.internal',
  'fd00:ec2::254',
  '[fd00:ec2::254]',
  '0.0.0.0',
  '::',
  '[::]'
]);

function isIpv4PrivateOrLinkLocal(host: string): { isPrivate: boolean; isLinkLocal: boolean; isLoopback: boolean } {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return { isPrivate: false, isLinkLocal: false, isLoopback: false };
  const octets = m.slice(1).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) {
    return { isPrivate: false, isLinkLocal: false, isLoopback: false };
  }
  const [a, b] = octets;
  const isLoopback = a === 127;
  const isLinkLocal = a === 169 && b === 254;
  const isPrivate = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 0;
  return { isPrivate, isLinkLocal, isLoopback };
}

export function assertSafeHttpUrl(
  rawUrl: string,
  options: { blockPrivate?: boolean } = {}
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('URL tidak valid.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protokol URL tidak diizinkan (${parsed.protocol}). Gunakan http:// atau https://.`);
  }

  const hostLower = parsed.hostname.toLowerCase();
  if (!hostLower) {
    throw new Error('Hostname URL tidak valid.');
  }

  if (BLOCKED_METADATA_HOSTS.has(hostLower) || hostLower.startsWith('169.254.')) {
    throw new Error('Akses ke host metadata / link-local diblokir demi keamanan.');
  }

  const ipv4 = isIpv4PrivateOrLinkLocal(hostLower);
  if (ipv4.isLinkLocal) {
    throw new Error('Akses ke alamat link-local (169.254.x.x) diblokir demi keamanan.');
  }

  const blockPrivate = options.blockPrivate ?? process.env.DAYBREAK_BLOCK_PRIVATE_FETCH === '1';
  if (blockPrivate) {
    const isLocalHost =
      hostLower === 'localhost' ||
      hostLower === '::1' ||
      hostLower === '[::1]' ||
      hostLower.endsWith('.local') ||
      ipv4.isLoopback ||
      ipv4.isPrivate ||
      hostLower.startsWith('fe80:') ||
      hostLower.startsWith('fc') ||
      hostLower.startsWith('fd');
    if (isLocalHost) {
      throw new Error('Akses ke jaringan privat/lokal dinonaktifkan oleh DAYBREAK_BLOCK_PRIVATE_FETCH.');
    }
  }

  return parsed;
}

export async function safeFetch(
  rawUrl: string,
  init: RequestInit = {},
  options: { timeoutMs?: number; maxRedirects?: number; blockPrivate?: boolean } = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 25_000;
  const maxRedirects = options.maxRedirects ?? 5;
  let currentUrl = assertSafeHttpUrl(rawUrl, options);
  const initialOrigin = currentUrl.origin;

  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const headers = new Headers(init.headers);
      if (currentUrl.origin !== initialOrigin) {
        headers.delete('authorization');
        headers.delete('x-api-key');
        headers.delete('cookie');
      }

      const res = await fetch(currentUrl.toString(), {
        ...init,
        headers,
        redirect: 'manual',
        signal: controller.signal
      });

      if (res.status >= 300 && res.status < 400) {
        await res.body?.cancel().catch(() => {});
        const location = res.headers.get('location');
        if (!location) return res;
        if (hop === maxRedirects) {
          throw new Error('Terlalu banyak redirect HTTP.');
        }
        const resolved = new URL(location, currentUrl).toString();
        currentUrl = assertSafeHttpUrl(resolved, options);
        continue;
      }

      return res;
    }
    throw new Error('Terlalu banyak redirect HTTP.');
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export function redactSensitiveText(input: string, extraSecrets: string[] = []): string {
  let out = String(input || '');
  out = out.replace(/bot\d{5,}:[A-Za-z0-9_-]{15,}/g, 'bot***REDACTED***');
  out = out.replace(/\b(?:ntn|secret)_[A-Za-z0-9_-]{8,}\b/g, 'ntn_***REDACTED***');
  out = out.replace(/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{10,}\b/g, 'sk-***REDACTED***');
  out = out.replace(/\bAIza[A-Za-z0-9_-]{16,}\b/g, 'AIza***REDACTED***');
  out = out.replace(/([?&](?:key|token|api_key|access_token)=)[^&\s]+/gi, '$1***REDACTED***');
  for (const s of extraSecrets) {
    const clean = (s || '').trim();
    if (clean.length >= 6) {
      out = out.split(clean).join('***REDACTED***');
    }
  }
  return out;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeObjectKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

export function stripDangerousKeys<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripDangerousKeys(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (!isSafeObjectKey(k)) continue;
      out[k] = stripDangerousKeys(v);
    }
    return out as T;
  }
  return val;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf-8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf-8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signAuthCookie(token: string): string {
  return crypto.createHmac('sha256', token).update('daybreak-session-v1').digest('hex');
}

export function parseCookieValue(cookieHeader: string | undefined, cookieName: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === cookieName) {
      return part.slice(idx + 1).trim();
    }
  }
  return undefined;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  allow(bucketKey: string, maxHits: number, windowMs: number, nowMs = Date.now()): boolean {
    const cutoff = nowMs - windowMs;
    const prev = this.hits.get(bucketKey) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);
    if (recent.length >= maxHits) {
      this.hits.set(bucketKey, recent);
      return false;
    }
    recent.push(nowMs);
    this.hits.set(bucketKey, recent);
    if (this.hits.size > 500) {
      for (const [k, timestamps] of this.hits.entries()) {
        if (timestamps.every((ts) => ts <= cutoff)) {
          this.hits.delete(k);
        }
      }
    }
    return true;
  }
}
