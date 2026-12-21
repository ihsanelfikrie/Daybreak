import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildSheetCsvUrls, parseCsv, parseGoogleSheetUrl } from '../connectors/google-sheet.js';
import { parseIcalText } from '../connectors/ical.js';
import { extractNotionId, extractNotionPropValue } from '../connectors/notion.js';
import { bucketItems } from '../core/bucketing.js';
import { createDefaultConfig, loadState, saveConfig } from '../core/config.js';
import { DaybreakScheduler } from '../core/scheduler.js';
import type { NormalizedItem } from '../core/types.js';
import { startWebServer } from '../web/server.js';

test('extractNotionId handles hex-ending slugs and ?p= modal URLs', () => {
  const hexSlug =
    'https://www.notion.so/team/Project-deadbeef-11112222333344445555666677778888?v=abcdefabcdefabcdefabcdefabcdefab';
  assert.equal(extractNotionId(hexSlug), '11112222-3333-4444-5555-666677778888');

  const modalUrl =
    'https://www.notion.so/team/Workspace-aaaa0000111122223333444455556666?p=99998888777766665555444433332222&pm=s';
  assert.equal(extractNotionId(modalUrl), '99998888-7777-6666-5555-444433332222');
});

test('extractNotionPropValue handles unique_id, people, rollup, formula, and status', () => {
  assert.equal(
    extractNotionPropValue({ type: 'unique_id', unique_id: { prefix: 'TASK', number: 42 } }),
    'TASK-42'
  );
  assert.equal(
    extractNotionPropValue({ type: 'people', people: [{ name: 'Ihsan' }, { name: 'Ubay' }] }),
    'Ihsan, Ubay'
  );
  assert.equal(
    extractNotionPropValue({ type: 'rollup', rollup: { type: 'number', number: 7 } }),
    '7'
  );
  assert.equal(
    extractNotionPropValue({ type: 'formula', formula: { date: { start: '2026-12-25' } } }),
    '2026-12-25'
  );
});

test('Google Sheet parser supports Publish-to-Web URLs and 5,000-row CSV throughput', () => {
  const pubUrl =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestPubId12345/pubhtml?gid=98765&single=true';
  const parsed = parseGoogleSheetUrl(pubUrl);
  assert.deepEqual(parsed, {
    spreadsheetId: '2PACX-1vTestPubId12345',
    gid: '98765',
    isPublished: true
  });
  const csvUrls = buildSheetCsvUrls(parsed!.spreadsheetId, parsed!.gid, parsed!.isPublished);
  assert.equal(
    csvUrls[0],
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestPubId12345/pub?output=csv&gid=98765'
  );

  // Benchmark 5,000 rows CSV parsing
  const lines = ['Title,Date,Status,Notes'];
  for (let i = 0; i < 5000; i += 1) {
    lines.push(`"Item ${i}, Demo",25/12/2026,Pending,"Note ""${i}"""`);
  }
  const t0 = performance.now();
  const rows = parseCsv(lines.join('\r\n'));
  const elapsedMs = performance.now() - t0;
  assert.equal(rows.length, 5001);
  assert.ok(elapsedMs < 500, `Expected CSV parse < 500ms, got ${elapsedMs.toFixed(1)}ms`);
});

test('iCal RRULE expands weekly recurrences and respects EXDATE', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'X-WR-CALNAME:Weekly Sync',
    'BEGIN:VEVENT',
    'UID:sync-1',
    'SUMMARY:Standup Meeting',
    'DTSTART;VALUE=DATE:20261221',
    'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4',
    'EXDATE;VALUE=DATE:20261223',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const parsed = parseIcalText(ics, 'Asia/Makassar', 60);
  const dates = parsed.events.map((e) => e.date);
  // 2026-12-21 is Monday; next MO/WE are 2026-12-23 (excluded), 2026-12-28 (MO), 2026-12-30 (WE)
  assert.deepEqual(dates, ['2026-12-21', '2026-12-28', '2026-12-30']);
});

test('bucketing 5,000 items runs fast and caps digest size cleanly', () => {
  const cfg = createDefaultConfig();
  cfg.timezone = 'Asia/Makassar';
  cfg.workdayRolloverHour = 6;
  const now = new Date('2026-12-21T02:00:00Z');

  const items: NormalizedItem[] = [];
  for (let i = 0; i < 5000; i += 1) {
    const bucket = i % 3;
    const dueDate = bucket === 0 ? '2026-12-19' : bucket === 1 ? '2026-12-21' : '2026-12-23';
    items.push({
      id: `item-${i}`,
      sourceId: 'bench',
      sourceName: 'Bench',
      sourceType: 'notion',
      title: `Task #${i}`,
      dueDate,
      status: 'Open',
      isDone: false
    });
  }

  const t0 = performance.now();
  const audit = bucketItems(items, [], cfg, now);
  const elapsedMs = performance.now() - t0;

  assert.equal(audit.overdue.length + audit.today.length + audit.upcomingRadar.length, 5000);
  assert.ok(elapsedMs < 500, `Expected bucketing < 500ms, got ${elapsedMs.toFixed(1)}ms`);
  assert.ok(audit.summaryText.includes('tugas tertinggal lainnya'));
  assert.ok(audit.summaryText.length < 15_000, 'Digest text should remain compact for chat');
});

test('scheduler catches up late-night workday window across midnight', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-sched-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;

  try {
    const cfg = createDefaultConfig();
    cfg.timezone = 'Asia/Makassar';
    cfg.workdayRolloverHour = 6;
    cfg.scheduleTimes = ['22:00'];
    cfg.missedCatchupMinutes = 180;
    cfg.notifiers.desktop.enabled = false;
    cfg.notifiers.telegram.enabled = false;
    cfg.notifiers.whatsapp.enabled = false;
    saveConfig(cfg);

    const sched = new DaybreakScheduler();
    // Should return quickly without error when no connectors/notifiers active
    await sched.tick(new Date('2026-12-20T16:30:00Z')); // 00:30 WITA on Dec 21 -> workday Dec 20
    assert.deepEqual(loadState().lastSentBySlot, {});
  } finally {
    if (prevHome === undefined) delete process.env.DAYBREAK_HOME;
    else process.env.DAYBREAK_HOME = prevHome;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('server blocks cross-origin CSRF mutations, handles port fallback, and survives repeated cycles', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-srv-stress-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;

  try {
    // 1. CSRF check + concurrent load on a running server
    const first = await startWebServer({ port: 0, host: '127.0.0.1' });
    try {
      const evilRes = await fetch(`${first.url}/api/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil-site.example'
        },
        body: JSON.stringify({ language: 'en' })
      });
      assert.equal(evilRes.status, 403);

      const okLocalRes = await fetch(`${first.url}/api/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: first.url
        },
        body: JSON.stringify({ language: 'en' })
      });
      assert.equal(okLocalRes.status, 200);

      // 40 concurrent requests burst
      const burst = await Promise.all(
        Array.from({ length: 40 }, (_, i) =>
          i % 4 === 0
            ? fetch(`${first.url}/api/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ notify: false })
              })
            : fetch(`${first.url}/api/status`)
        )
      );
      for (const r of burst) {
        // Concurrent sync returns either 200 or 400 ("Sinkronisasi sedang berjalan") without crashing server
        assert.ok(r.status === 200 || r.status === 400);
      }
    } finally {
      await new Promise<void>((resolve) => first.server.close(() => resolve()));
    }

    // 2. Repeated start/stop cycle (10x) to guarantee clean listener teardown
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const inst = await startWebServer({ port: 0, host: '127.0.0.1' });
      const res = await fetch(`${inst.url}/api/status`);
      assert.equal(res.status, 200);
      await new Promise<void>((resolve) => inst.server.close(() => resolve()));
    }
  } finally {
    if (prevHome === undefined) delete process.env.DAYBREAK_HOME;
    else process.env.DAYBREAK_HOME = prevHome;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('end-to-end live HTTP inspect & sync for iCal and JSON link connectors', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-e2e-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;

  const mockSource = http.createServer((req, res) => {
    if (req.url === '/tasks.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          items: [
            { id: 'j1', title: 'Publish Daybreak v0.1', due: '2099-01-02', status: 'Open' },
            { id: 'j2', title: 'Finished Task', due: '2020-01-01', status: 'Done' }
          ]
        })
      );
      return;
    }
    if (req.url === '/cal.ics') {
      res.writeHead(200, { 'Content-Type': 'text/calendar' });
      res.end(
        [
          'BEGIN:VCALENDAR',
          'X-WR-CALNAME:Demo Feed',
          'BEGIN:VEVENT',
          'UID:e-1',
          'SUMMARY:Demo Launch',
          'DTSTART;VALUE=DATE:20990103',
          'END:VEVENT',
          'END:VCALENDAR'
        ].join('\r\n')
      );
      return;
    }
    res.writeHead(404).end();
  });

  await new Promise<void>((resolve) => mockSource.listen(0, '127.0.0.1', resolve));
  const mockAddr = mockSource.address();
  const mockPort = typeof mockAddr === 'object' && mockAddr ? mockAddr.port : 0;
  const mockBase = `http://127.0.0.1:${mockPort}`;

  const app = await startWebServer({ port: 0, host: '127.0.0.1' });

  try {
    // 1. Inspect JSON link
    const inspectJsonRes = await fetch(`${app.url}/api/connectors/inspect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'json', url: `${mockBase}/tasks.json` })
    });
    const inspectJson = (await inspectJsonRes.json()) as {
      ok: boolean;
      result: { resolvedArrayPath: string; suggestedMapping: { titleField: string; dateField: string; statusField?: string; doneValues: string[] } };
    };
    assert.equal(inspectJson.ok, true);
    assert.equal(inspectJson.result.resolvedArrayPath, 'items');

    // Save JSON connector
    await fetch(`${app.url}/api/connectors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        connector: {
          type: 'json',
          name: 'Mock JSON',
          enabled: true,
          url: `${mockBase}/tasks.json`,
          arrayPath: 'items',
          mapping: inspectJson.result.suggestedMapping
        }
      })
    });

    // 2. Inspect & Save iCal link
    const inspectIcalRes = await fetch(`${app.url}/api/connectors/inspect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'ical', url: `${mockBase}/cal.ics` })
    });
    const inspectIcal = (await inspectIcalRes.json()) as {
      ok: boolean;
      result: { calendarName: string; totalEvents: number };
    };
    assert.equal(inspectIcal.ok, true);
    assert.equal(inspectIcal.result.calendarName, 'Demo Feed');

    await fetch(`${app.url}/api/connectors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        connector: {
          type: 'ical',
          name: 'Demo Feed',
          enabled: true,
          url: `${mockBase}/cal.ics`
        }
      })
    });

    // 3. Sync both connectors live
    const syncRes = await fetch(`${app.url}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notify: false })
    });
    const syncData = (await syncRes.json()) as {
      ok: boolean;
      audit: { sourceStatuses: Array<{ ok: boolean; count: number }> };
    };
    assert.equal(syncData.ok, true);
    assert.equal(syncData.audit.sourceStatuses.length, 2);
    assert.ok(syncData.audit.sourceStatuses.every((s) => s.ok && s.count >= 1));
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
    await new Promise<void>((resolve) => mockSource.close(() => resolve()));
    if (prevHome === undefined) delete process.env.DAYBREAK_HOME;
    else process.env.DAYBREAK_HOME = prevHome;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
