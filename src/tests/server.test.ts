import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startWebServer } from '../web/server.js';

test('Web server serves frontend, status API, config updates, and sync cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-test-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;

  const { server, url } = await startWebServer({ port: 0, host: '127.0.0.1' });

  try {
    const htmlRes = await fetch(`${url}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('Daybreak'));

    const statusRes = await fetch(`${url}/api/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      ok: boolean;
      dataDir: string;
      config: { workdayRolloverHour: number };
    };
    assert.equal(statusJson.ok, true);
    assert.equal(statusJson.dataDir, tmpDir);
    assert.equal(statusJson.config.workdayRolloverHour, 6);

    const putRes = await fetch(`${url}/api/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'en',
        workdayRolloverHour: 5,
        scheduleTimes: ['09:00', '21:00']
      })
    });
    assert.equal(putRes.status, 200);
    const putJson = (await putRes.json()) as { ok: boolean; config: { language: string; workdayRolloverHour: number } };
    assert.equal(putJson.config.language, 'en');
    assert.equal(putJson.config.workdayRolloverHour, 5);

    const addConnRes = await fetch(`${url}/api/connectors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        connector: {
          type: 'ical',
          name: 'Test Calendar',
          enabled: true,
          url: 'https://example.com/test.ics'
        }
      })
    });
    assert.equal(addConnRes.status, 200);
    const addConnJson = (await addConnRes.json()) as { connector: { id: string } };
    const connId = addConnJson.connector.id;

    const delConnRes = await fetch(`${url}/api/connectors/${encodeURIComponent(connId)}`, {
      method: 'DELETE'
    });
    assert.equal(delConnRes.status, 200);

    const syncRes = await fetch(`${url}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notify: false })
    });
    assert.equal(syncRes.status, 200);
    const syncJson = (await syncRes.json()) as { ok: boolean; audit: { summaryText: string } };
    assert.equal(syncJson.ok, true);
    assert.ok(syncJson.audit.summaryText.includes('DAYBREAK'));

    const exportJsonRes = await fetch(`${url}/api/export/focus.json`);
    assert.equal(exportJsonRes.status, 200);
    const exportTxtRes = await fetch(`${url}/api/export/focus.txt`);
    assert.equal(exportTxtRes.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevHome === undefined) {
      delete process.env.DAYBREAK_HOME;
    } else {
      process.env.DAYBREAK_HOME = prevHome;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
