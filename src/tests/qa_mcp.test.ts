import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { askAssistant, buildCopyablePrompt } from '../core/ai.js';
import { bucketItems } from '../core/bucketing.js';
import { createDefaultConfig, saveAuditSnapshots } from '../core/config.js';
import { answerLocally } from '../core/qa.js';
import type { NormalizedItem } from '../core/types.js';
import { handleMcpRequest } from '../mcp/server.js';
import { startWebServer } from '../web/server.js';

function makeSampleAudit() {
  const cfg = createDefaultConfig();
  cfg.language = 'id';
  cfg.timezone = 'Asia/Makassar';
  cfg.workdayRolloverHour = 6;
  const now = new Date('2026-12-21T02:00:00Z'); // 10:00 WITA Dec 21

  const items: NormalizedItem[] = [
    {
      id: 'done-1',
      sourceId: 'n1',
      sourceName: 'Notion',
      sourceType: 'notion',
      title: 'Kirim Brief Klien',
      dueDate: '2026-12-21',
      status: 'Selesai',
      isDone: true
    },
    {
      id: 'todo-1',
      sourceId: 'n1',
      sourceName: 'Notion',
      sourceType: 'notion',
      title: 'Desain Slide Presentasi',
      dueDate: '2026-12-21',
      status: 'Belum Selesai',
      isDone: false
    },
    {
      id: 'wip-1',
      sourceId: 'n1',
      sourceName: 'Notion',
      sourceType: 'notion',
      title: 'Bangun Fitur Ask Daybreak',
      dueDate: '2026-12-22',
      status: 'Sedang Dikerjakan',
      isDone: false
    },
    {
      id: 'late-1',
      sourceId: 's1',
      sourceName: 'Sheet',
      sourceType: 'google-sheet',
      title: 'Revisi Frame Acara',
      dueDate: '2026-12-19',
      status: 'Pending',
      isDone: false
    }
  ];

  return { cfg, audit: bucketItems(items, [], cfg, now) };
}

test('bucketing and answerLocally handle done, todo, inProgress, and overdue questions', () => {
  const { audit } = makeSampleAudit();
  assert.equal(audit.completedToday.length, 1);
  assert.equal(audit.today.length, 1);
  assert.equal(audit.inProgress.length, 1);
  assert.equal(audit.overdue.length, 1);

  const qDone = answerLocally(audit, 'Hari ini apa yang sudah?', 'id');
  assert.equal(qDone.intent, 'done_today');
  assert.ok(qDone.answer.includes('Kirim Brief Klien'));

  const qTodo = answerLocally(audit, 'Hari ini apa yang belum?', 'id');
  assert.equal(qTodo.intent, 'todo_today');
  assert.ok(qTodo.answer.includes('Desain Slide Presentasi'));

  const qWip = answerLocally(audit, 'Hari ini apa yang kukerjakan?', 'id');
  assert.equal(qWip.intent, 'in_progress');
  assert.ok(qWip.answer.includes('Bangun Fitur Ask Daybreak'));

  const qLate = answerLocally(audit, 'Apa pekerjaan yang tertinggal?', 'id');
  assert.equal(qLate.intent, 'overdue');
  assert.ok(qLate.answer.includes('Revisi Frame Acara'));
});

test('askAssistant connects to OpenAI-compatible AI endpoint and supports fallback', async () => {
  const { cfg, audit } = makeSampleAudit();

  const mockAiServer = http.createServer(async (req, res) => {
    if (req.url === '/v1/chat/completions') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: 'Hari ini kamu sudah beres Kirim Brief Klien, tinggal Desain Slide.' } }]
        })
      );
      return;
    }
    res.writeHead(500).end();
  });
  await new Promise<void>((resolve) => mockAiServer.listen(0, '127.0.0.1', resolve));
  const port = (mockAiServer.address() as { port: number }).port;

  try {
    cfg.ai = {
      provider: 'openai',
      apiKey: 'sk-test',
      model: 'gpt-4o-mini',
      baseUrl: `http://127.0.0.1:${port}/v1`
    };
    const res = await askAssistant(audit, cfg, 'Hari ini apa yang sudah?');
    assert.equal(res.provider, 'openai');
    assert.ok(res.answer.includes('Kirim Brief Klien'));

    const prompt = buildCopyablePrompt(audit, cfg, 'Ringkas hari ini');
    assert.ok(prompt.includes('Completed Today (1)'));
    assert.ok(prompt.includes('Overdue Backlog (1)'));

    // Fallback when remote AI fails
    cfg.ai.baseUrl = `http://127.0.0.1:${port}/broken`;
    const fb = await askAssistant(audit, cfg, 'Apa pekerjaan yang tertinggal?', { allowLocalFallback: true });
    assert.equal(fb.usedFallback, true);
    assert.equal(fb.provider, 'local');
    assert.ok(fb.answer.includes('Revisi Frame Acara'));
  } finally {
    await new Promise<void>((resolve) => mockAiServer.close(() => resolve()));
  }
});

test('MCP stdio handler responds to initialize, tools/list, and tools/call', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-mcp-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;

  try {
    const { audit } = makeSampleAudit();
    saveAuditSnapshots(audit);

    const initRes = (await handleMcpRequest({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05' }
    })) as { result: { serverInfo: { name: string } } };
    assert.equal(initRes.result.serverInfo.name, 'daybreak-pa');

    const notifRes = await handleMcpRequest({
      jsonrpc: '2.0',
      method: 'notifications/initialized'
    });
    assert.equal(notifRes, null);

    const listRes = (await handleMcpRequest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list'
    })) as { result: { tools: Array<{ name: string }> } };
    const names = listRes.result.tools.map((t) => t.name);
    assert.deepEqual(names, ['daybreak_daily_brief', 'daybreak_ask', 'daybreak_sync']);

    const callRes = (await handleMcpRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'daybreak_ask',
        arguments: { question: 'Apa pekerjaan yang tertinggal?', refresh: false }
      }
    })) as { result: { content: Array<{ text: string }> } };
    assert.ok(callRes.result.content[0].text.includes('Revisi Frame Acara'));
  } finally {
    if (prevHome === undefined) delete process.env.DAYBREAK_HOME;
    else process.env.DAYBREAK_HOME = prevHome;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Web API exposes /api/ask, /api/ask/prompt, /api/mcp/config, and /api/export/context.md', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-ask-api-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;
  const app = await startWebServer({ port: 0, host: '127.0.0.1' });

  try {
    const { audit } = makeSampleAudit();
    saveAuditSnapshots(audit);

    const askRes = await fetch(`${app.url}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'done_today' })
    });
    assert.equal(askRes.status, 200);
    const askJson = (await askRes.json()) as { ok: boolean; answer: string; copyablePrompt: string };
    assert.equal(askJson.ok, true);
    assert.ok(askJson.answer.includes('Kirim Brief Klien'));
    assert.ok(askJson.copyablePrompt.includes('Daybreak'));

    const mcpRes = await fetch(`${app.url}/api/mcp/config`);
    assert.equal(mcpRes.status, 200);
    const mcpJson = (await mcpRes.json()) as { ok: boolean; mcpJson: string; codexToml: string; claudeCli: string };
    assert.ok(mcpJson.mcpJson.includes('--mcp'));
    assert.ok(mcpJson.codexToml.includes('[mcp_servers.daybreak]'));
    assert.ok(mcpJson.claudeCli.includes('claude mcp add'));

    const ctxRes = await fetch(`${app.url}/api/export/context.md`);
    assert.equal(ctxRes.status, 200);
    const ctxMd = await ctxRes.text();
    assert.ok(ctxMd.includes('# Daybreak Daily Work Context'));
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
    if (prevHome === undefined) delete process.env.DAYBREAK_HOME;
    else process.env.DAYBREAK_HOME = prevHome;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
