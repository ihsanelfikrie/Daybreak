import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  createNotionStarterDatabase,
  markNotionPageDone,
  rescheduleNotionPage
} from '../connectors/notion.js';
import {
  disableAutostart,
  enableAutostart,
  getAutostartStatus
} from '../core/autostart.js';
import { loadConfig, saveConfig } from '../core/config.js';
import type { NotionConnectorConfig } from '../core/types.js';
import { detectMcpClients, installMcpForClient } from '../mcp/installer.js';
import { handleIncomingBotQuery } from '../notifiers/bot-handler.js';
import { startWebServer } from '../web/server.js';

function withTempHome<T>(fn: (tmpDir: string) => Promise<T> | T): Promise<T> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-practical-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;
  return Promise.resolve()
    .then(() => fn(tmpDir))
    .finally(() => {
      if (prevHome === undefined) {
        delete process.env.DAYBREAK_HOME;
      } else {
        process.env.DAYBREAK_HOME = prevHome;
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
}

test('Demo mode, PWA assets, Quick Actions, and read-only endpoints work via HTTP', async () => {
  await withTempHome(async (tmpDir) => {
    const { server, url } = await startWebServer({ port: 0, host: '127.0.0.1' });
    try {
      // PWA assets
      const manifestRes = await fetch(`${url}/manifest.json`);
      assert.equal(manifestRes.status, 200);
      const manifest = (await manifestRes.json()) as { name: string; icons: unknown[] };
      assert.equal(manifest.name, 'Daybreak');
      assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0);

      const iconRes = await fetch(`${url}/icon.svg`);
      assert.equal(iconRes.status, 200);
      const svg = await iconRes.text();
      assert.ok(svg.includes('<svg'));

      // Read-only status endpoints
      const clientsRes = await fetch(`${url}/api/mcp/clients`);
      assert.equal(clientsRes.status, 200);
      const clientsJson = (await clientsRes.json()) as {
        ok: boolean;
        clients: Array<{ id: string; name: string }>;
      };
      assert.equal(clientsJson.ok, true);
      assert.deepEqual(
        clientsJson.clients.map((c) => c.id),
        ['claude-desktop', 'cursor', 'claude-code', 'codex']
      );

      const badInstallRes = await fetch(`${url}/api/mcp/install`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: 'invalid-client' })
      });
      assert.equal(badInstallRes.status, 400);

      const asRes = await fetch(`${url}/api/autostart`);
      assert.equal(asRes.status, 200);
      const asJson = (await asRes.json()) as {
        ok: boolean;
        autostart: { supported: boolean; platform: string; mechanism: string };
      };
      assert.equal(asJson.ok, true);
      assert.ok(typeof asJson.autostart.mechanism === 'string');

      // Load Demo Data (1-Click)
      const demoRes = await fetch(`${url}/api/demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      assert.equal(demoRes.status, 200);
      const demoJson = (await demoRes.json()) as {
        ok: boolean;
        config: { connectors: Array<{ id: string; type: string }> };
        audit: {
          overdue: Array<{ sourceId: string; externalId?: string; actionable?: boolean }>;
          today: Array<{ sourceId: string; externalId?: string; actionable?: boolean }>;
          upcomingRadar: Array<{ sourceId: string; externalId?: string }>;
        };
      };
      assert.equal(demoJson.ok, true);
      const demoConn = demoJson.config.connectors.find((c) => c.type === 'demo');
      assert.ok(demoConn, 'demo connector should be added');
      assert.ok(fs.existsSync(path.join(tmpDir, 'demo_items.json')));

      const todoItem = demoJson.audit.today.find((i) => i.externalId === 'demo-2');
      const overdueItem = demoJson.audit.overdue.find((i) => i.externalId === 'demo-4');
      assert.ok(todoItem && todoItem.actionable);
      assert.ok(overdueItem && overdueItem.actionable);

      // Quick Action: Move demo-2 to tomorrow (+1h/+1d)
      const moveRes = await fetch(`${url}/api/items/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: todoItem.sourceId,
          itemId: 'demo-2',
          action: 'tomorrow'
        })
      });
      assert.equal(moveRes.status, 200);
      const moveJson = (await moveRes.json()) as {
        ok: boolean;
        audit: {
          today: Array<{ externalId?: string }>;
          upcomingRadar: Array<{ externalId?: string }>;
        };
      };
      assert.ok(!moveJson.audit.today.some((i) => i.externalId === 'demo-2'));
      assert.ok(moveJson.audit.upcomingRadar.some((i) => i.externalId === 'demo-2'));

      // Quick Action: Mark demo-4 done
      const doneRes = await fetch(`${url}/api/items/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: overdueItem.sourceId,
          itemId: 'demo-4',
          action: 'done'
        })
      });
      assert.equal(doneRes.status, 200);
      const doneJson = (await doneRes.json()) as {
        ok: boolean;
        audit: { overdue: Array<{ externalId?: string }> };
      };
      assert.ok(!doneJson.audit.overdue.some((i) => i.externalId === 'demo-4'));

      // Removing demo connector cleans up demo_items.json
      const delRes = await fetch(`${url}/api/connectors/${encodeURIComponent(demoConn.id)}`, {
        method: 'DELETE'
      });
      assert.equal(delRes.status, 200);
      assert.equal(fs.existsSync(path.join(tmpDir, 'demo_items.json')), false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

test('Interactive 2-way bot handler answers commands in ID and EN', async () => {
  await withTempHome(async () => {
    const cfg = loadConfig();
    cfg.language = 'id';
    cfg.connectors.push({
      id: 'demo-bot-test',
      type: 'demo',
      name: 'Demo Workspace',
      enabled: true,
      url: 'daybreak://demo'
    });
    saveConfig(cfg);

    const helpId = await handleIncomingBotQuery('/help');
    assert.ok(helpId.includes('/sudah'));
    assert.ok(helpId.includes('/belum'));
    assert.ok(helpId.includes('/tertinggal'));

    const syncRes = await handleIncomingBotQuery('/sync');
    assert.ok(syncRes.length > 0);

    const doneAns = await handleIncomingBotQuery('/sudah');
    assert.ok(doneAns.includes('Balas pesan penting pagi ini'));

    const todoAns = await handleIncomingBotQuery('/belum');
    assert.ok(todoAns.includes('Finalisasi konsep proyek minggu ini'));

    const wipAns = await handleIncomingBotQuery('/kerja');
    assert.ok(wipAns.includes('Cicil revisi materi presentasi'));

    const overdueAns = await handleIncomingBotQuery('/tertinggal');
    assert.ok(overdueAns.includes('Tagihan / laporan tertinggal'));

    const prioAns = await handleIncomingBotQuery('/prioritas');
    assert.ok(prioAns.length > 10);

    const freeAns = await handleIncomingBotQuery('/tanya apa yang tertinggal?');
    assert.ok(freeAns.includes('Tagihan / laporan tertinggal'));

    // English mode
    const enCfg = loadConfig();
    enCfg.language = 'en';
    saveConfig(enCfg);
    const helpEn = await handleIncomingBotQuery('/start');
    assert.ok(helpEn.includes('/done'));
    assert.ok(helpEn.includes('/overdue'));
  });
});

test('Notion two-way mutations and starter DB creation send correct API payloads', async () => {
  const prevFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body: unknown }> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ url, method, body });

    if (method === 'GET' && url.includes('/databases/')) {
      return new Response(
        JSON.stringify({
          id: 'db-1',
          properties: {
            Status: { type: 'checkbox' }
          }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (method === 'POST' && url.endsWith('/databases')) {
      return new Response(
        JSON.stringify({
          id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
          url: 'https://www.notion.so/created-starter-db'
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ id: 'ok-id' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }) as typeof fetch;

  try {
    const baseConn: NotionConnectorConfig = {
      id: 'n1',
      type: 'notion',
      name: 'Notion Test',
      enabled: true,
      url: 'https://www.notion.so/db-1',
      databaseId: 'db-1',
      mapping: {
        titleProp: 'Tugas',
        dateProp: 'Jadwal',
        statusProp: 'Status',
        statusPropType: 'status',
        doneValues: ['Selesai', 'Done']
      }
    };

    await markNotionPageDone(baseConn, 'ntn_test', 'page-status');
    assert.equal(calls.at(-1)?.method, 'PATCH');
    assert.deepEqual((calls.at(-1)?.body as { properties: unknown }).properties, {
      Status: { status: { name: 'Selesai' } }
    });

    await markNotionPageDone(
      { ...baseConn, mapping: { ...baseConn.mapping, statusPropType: 'select', doneValues: ['Done'] } },
      'ntn_test',
      'page-select'
    );
    assert.deepEqual((calls.at(-1)?.body as { properties: unknown }).properties, {
      Status: { select: { name: 'Done' } }
    });

    // Without statusPropType cached: resolves via GET /databases/:id (returns checkbox)
    await markNotionPageDone(
      { ...baseConn, mapping: { ...baseConn.mapping, statusPropType: undefined } },
      'ntn_test',
      'page-checkbox'
    );
    assert.ok(calls.some((c) => c.method === 'GET' && c.url.includes('/databases/db-1')));
    assert.deepEqual((calls.at(-1)?.body as { properties: unknown }).properties, {
      Status: { checkbox: true }
    });

    await rescheduleNotionPage(baseConn, 'ntn_test', 'page-resched', '2026-12-28');
    assert.deepEqual((calls.at(-1)?.body as { properties: unknown }).properties, {
      Jadwal: { date: { start: '2026-12-28' } }
    });

    const created = await createNotionStarterDatabase(
      'ntn_test',
      'https://www.notion.so/Parent-Page-1234567890abcdef1234567890abcdef',
      'id',
      'Asia/Makassar'
    );
    assert.equal(created.databaseId, 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    assert.equal(created.mapping.titleProp, 'Tugas');
    assert.equal(created.mapping.dateProp, 'Jadwal');
    const pageCreates = calls.filter((c) => c.method === 'POST' && c.url.endsWith('/pages'));
    assert.equal(pageCreates.length, 2);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('Cross-OS autostart creates and cleans up LaunchAgent, VBS, and systemd files safely', async () => {
  await withTempHome((tmpDir) => {
    const fakeHome = path.join(tmpDir, 'fake-home');
    fs.mkdirSync(fakeHome, { recursive: true });

    for (const platform of ['darwin', 'win32', 'linux'] as const) {
      const before = getAutostartStatus(platform, fakeHome);
      assert.equal(before.supported, true);
      assert.equal(before.enabled, false);

      const afterEnable = enableAutostart({ platform, homeOverride: fakeHome, skipOsRegister: true });
      assert.equal(afterEnable.enabled, true);
      assert.ok(fs.existsSync(afterEnable.filePath));
      const content = fs.readFileSync(afterEnable.filePath, 'utf-8');
      assert.ok(content.includes('--daemon'));
      if (platform === 'darwin') assert.ok(content.includes('com.daybreak.assistant'));
      if (platform === 'win32') assert.ok(content.includes('WScript.Shell'));
      if (platform === 'linux') assert.ok(content.includes('ExecStart='));

      const afterDisable = disableAutostart({ platform, homeOverride: fakeHome, skipOsUnregister: true });
      assert.equal(afterDisable.enabled, false);
      assert.equal(fs.existsSync(afterDisable.filePath), false);
    }
  });
});

test('MCP client detector & 1-click installer writes safely with backups and idempotency', async () => {
  await withTempHome((tmpDir) => {
    const fakeHome = path.join(tmpDir, 'fake-home');
    const cursorDir = path.join(fakeHome, '.cursor');
    const codexDir = path.join(fakeHome, '.codex');
    fs.mkdirSync(cursorDir, { recursive: true });
    fs.mkdirSync(codexDir, { recursive: true });

    const cursorFile = path.join(cursorDir, 'mcp.json');
    fs.writeFileSync(
      cursorFile,
      JSON.stringify({ mcpServers: { existingTool: { command: 'npx', args: ['foo'] } } }, null, 2),
      'utf-8'
    );
    const codexFile = path.join(codexDir, 'config.toml');
    fs.writeFileSync(codexFile, 'model = "gpt-5"\n', 'utf-8');

    const before = detectMcpClients('darwin', fakeHome);
    const cursorBefore = before.find((c) => c.id === 'cursor');
    assert.ok(cursorBefore?.exists);
    assert.equal(cursorBefore?.installed, false);

    // Install into all 4 clients inside isolated fakeHome
    const cursorRes = installMcpForClient('cursor', { platform: 'darwin', homeOverride: fakeHome });
    assert.ok(cursorRes.backupPath && fs.existsSync(cursorRes.backupPath));
    const parsedCursor = JSON.parse(fs.readFileSync(cursorRes.configPath, 'utf-8')) as {
      mcpServers: Record<string, { args: string[] }>;
    };
    assert.ok(parsedCursor.mcpServers.existingTool, 'existing MCP entries must be preserved');
    assert.ok(parsedCursor.mcpServers.daybreak.args.includes('--mcp'));

    installMcpForClient('claude-desktop', { platform: 'darwin', homeOverride: fakeHome });
    installMcpForClient('claude-code', { platform: 'darwin', homeOverride: fakeHome });

    const codexRes1 = installMcpForClient('codex', { platform: 'darwin', homeOverride: fakeHome });
    const codexRes2 = installMcpForClient('codex', { platform: 'darwin', homeOverride: fakeHome });
    const codexToml = fs.readFileSync(codexRes2.configPath, 'utf-8');
    assert.ok(codexRes1.configPath === codexRes2.configPath);
    assert.ok(codexToml.includes('model = "gpt-5"'));
    assert.equal(codexToml.split('[mcp_servers.daybreak]').length - 1, 1, 'Codex TOML install should be idempotent');

    const after = detectMcpClients('darwin', fakeHome);
    assert.ok(after.every((c) => c.installed), 'All 4 clients should now report installed');
  });
});
