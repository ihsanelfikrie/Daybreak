import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { inspectJsonUrl } from '../connectors/json-link.js';
import { getDataDir, loadConfig } from '../core/config.js';
import {
  assertSafeHttpUrl,
  redactSensitiveText,
  safeFetch,
  sanitizeTaskUrl,
  stripDangerousKeys
} from '../core/security.js';
import { startWebServer } from '../web/server.js';

function withTempHome<T>(fn: (tmpDir: string) => Promise<T> | T): Promise<T> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daybreak-sec-'));
  const prevHome = process.env.DAYBREAK_HOME;
  process.env.DAYBREAK_HOME = tmpDir;
  return Promise.resolve()
    .then(() => fn(tmpDir))
    .finally(() => {
      if (prevHome === undefined) delete process.env.DAYBREAK_HOME;
      else process.env.DAYBREAK_HOME = prevHome;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
}

test('Security headers, CSP, path traversal containment, and Origin/Referer CSRF guards', async () => {
  await withTempHome(async () => {
    const { server, url } = await startWebServer({ port: 0, host: '127.0.0.1' });
    try {
      const htmlRes = await fetch(`${url}/`);
      assert.equal(htmlRes.status, 200);
      assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(htmlRes.headers.get('x-frame-options'), 'DENY');
      assert.equal(htmlRes.headers.get('referrer-policy'), 'no-referrer');
      const csp = htmlRes.headers.get('content-security-policy') || '';
      assert.ok(csp.includes("script-src 'self'"));
      assert.ok(csp.includes("frame-ancestors 'none'"));

      // Traversal / null byte
      for (const badPath of ['/%2e%2e/package.json', '/../../../etc/passwd', '/%00index.html']) {
        const res = await fetch(`${url}${badPath}`);
        assert.equal(res.status, 404, `Expected 404 for ${badPath}`);
      }

      // Cross-origin & null-origin & malicious Referer blocks
      const badOriginRes = await fetch(`${url}/api/sync`, {
        method: 'POST',
        headers: { Origin: 'https://evil.example' },
        body: '{}'
      });
      assert.equal(badOriginRes.status, 403);

      const nullOriginRes = await fetch(`${url}/api/sync`, {
        method: 'POST',
        headers: { Origin: 'null' },
        body: '{}'
      });
      assert.equal(nullOriginRes.status, 403);

      const badRefererRes = await fetch(`${url}/api/config`, {
        method: 'PUT',
        headers: { Referer: 'https://attacker.invalid/csrf.html', 'Content-Type': 'application/json' },
        body: '{"language":"en"}'
      });
      assert.equal(badRefererRes.status, 403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

test('Secret masking hides plaintext tokens on HTTP reads and preserves them across saves', async () => {
  await withTempHome(async () => {
    const { server, url } = await startWebServer({ port: 0, host: '127.0.0.1' });
    try {
      const saveRes = await fetch(`${url}/api/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notionToken: 'ntn_real_secret_token_1234',
          notifiers: {
            telegram: {
              enabled: false,
              botToken: '987654:tg_super_secret_4321',
              chatId: '111222'
            }
          },
          ai: {
            provider: 'openai',
            apiKey: 'sk-real-openai-key-9876',
            model: 'gpt-4o-mini',
            baseUrl: ''
          }
        })
      });
      assert.equal(saveRes.status, 200);
      const saveJson = (await saveRes.json()) as {
        config: { notionToken: string; notifiers: { telegram: { botToken: string } }; ai: { apiKey: string } };
      };
      assert.equal(saveJson.config.notionToken, '••••1234');
      assert.equal(saveJson.config.notifiers.telegram.botToken, '••••4321');
      assert.equal(saveJson.config.ai.apiKey, '••••9876');

      const statusRes = await fetch(`${url}/api/status`);
      const statusText = await statusRes.text();
      assert.equal(statusText.includes('ntn_real_secret_token_1234'), false);
      assert.equal(statusText.includes('tg_super_secret_4321'), false);
      assert.equal(statusText.includes('sk-real-openai-key-9876'), false);

      // Update unrelated setting while sending masked tokens back (like the Web UI does)
      const relRes = await fetch(`${url}/api/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: 'en',
          notionToken: '••••1234',
          notifiers: { telegram: { botToken: '••••4321' } },
          ai: { provider: 'openai', apiKey: '••••9876', model: 'gpt-4o', baseUrl: '' }
        })
      });
      assert.equal(relRes.status, 200);

      // Verify on disk real secrets are intact & permissions are 0700/0600 on POSIX
      const diskCfg = loadConfig();
      assert.equal(diskCfg.language, 'en');
      assert.equal(diskCfg.notionToken, 'ntn_real_secret_token_1234');
      assert.equal(diskCfg.notifiers.telegram.botToken, '987654:tg_super_secret_4321');
      assert.equal(diskCfg.ai.apiKey, 'sk-real-openai-key-9876');

      if (process.platform !== 'win32') {
        const dirMode = fs.statSync(getDataDir()).mode & 0o777;
        const cfgMode = fs.statSync(path.join(getDataDir(), 'config.json')).mode & 0o777;
        assert.equal(dirMode, 0o700);
        assert.equal(cfgMode, 0o600);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

test('Optional DAYBREAK_ACCESS_TOKEN protects /api/* endpoints and issues HttpOnly signed cookies', async () => {
  await withTempHome(async () => {
    const token = 'ultra-secret-access-token-2026';
    const { server, url } = await startWebServer({ port: 0, host: '127.0.0.1', accessToken: token });
    try {
      const healthRes = await fetch(`${url}/api/health`);
      assert.equal(healthRes.status, 200);

      const unauthRes = await fetch(`${url}/api/status`);
      assert.equal(unauthRes.status, 401);

      const unauthExport = await fetch(`${url}/api/export/context.md`);
      assert.equal(unauthExport.status, 401);

      const badLogin = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'wrong-token' })
      });
      assert.equal(badLogin.status, 401);

      const goodLogin = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      assert.equal(goodLogin.status, 200);
      const setCookie = goodLogin.headers.get('set-cookie') || '';
      assert.ok(setCookie.includes('daybreak_auth='));
      assert.ok(setCookie.includes('HttpOnly'));
      assert.ok(setCookie.includes('SameSite=Strict'));
      assert.equal(setCookie.includes(token), false, 'Raw access token must never appear in cookie');

      const cookiePair = setCookie.split(';')[0];
      const cookieAuthRes = await fetch(`${url}/api/status`, {
        headers: { Cookie: cookiePair }
      });
      assert.equal(cookieAuthRes.status, 200);

      const bearerAuthRes = await fetch(`${url}/api/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(bearerAuthRes.status, 200);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

test('SSRF guards block cloud metadata, unsafe protocols, malicious redirects, and prototype keys', async () => {
  assert.throws(() => assertSafeHttpUrl('file:///etc/passwd'));
  assert.throws(() => assertSafeHttpUrl('javascript:alert(1)'));
  assert.throws(() => assertSafeHttpUrl('http://169.254.169.254/latest/meta-data/'));
  assert.throws(() => assertSafeHttpUrl('http://metadata.google.internal/computeMetadata/v1/'));
  assert.throws(() => assertSafeHttpUrl('http://0.0.0.0:3456/'));
  assert.throws(() => assertSafeHttpUrl('http://127.0.0.1:8080/', { blockPrivate: true }));
  assert.throws(() => assertSafeHttpUrl('http://192.168.1.10/api', { blockPrivate: true }));

  assert.equal(sanitizeTaskUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeTaskUrl('data:text/html,<script>'), undefined);
  assert.equal(sanitizeTaskUrl('https://notion.so/task-123'), 'https://notion.so/task-123');

  const redacted = redactSensitiveText(
    'request failed for https://api.telegram.org/bot123456789:AAH_realSecretTokenValue/getMe and ntn_mySecret999 and sk-proj-myKey1234567'
  );
  assert.equal(redacted.includes('AAH_realSecretTokenValue'), false);
  assert.equal(redacted.includes('ntn_mySecret999'), false);
  assert.equal(redacted.includes('myKey1234567'), false);

  const sanitizedObj = stripDangerousKeys(JSON.parse('{"name":"ok","__proto__":{"polluted":true}}')) as Record<
    string,
    unknown
  >;
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitizedObj, '__proto__'), false);

  // Redirect to metadata IP must be blocked
  const redirServer = http.createServer((_req, res) => {
    res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
    res.end();
  });
  await new Promise<void>((resolve) => redirServer.listen(0, '127.0.0.1', resolve));
  const redirPort = (redirServer.address() as { port: number }).port;
  try {
    await assert.rejects(
      () => safeFetch(`http://127.0.0.1:${redirPort}/start`),
      /diblokir|link-local/i
    );
  } finally {
    await new Promise<void>((resolve) => redirServer.close(() => resolve()));
  }

  // Prototype-pollution path on JSON link connector must be ignored safely
  const jsonServer = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ items: [{ title: 'Safe', due: '2026-12-21', url: 'javascript:alert(1)' }] }));
  });
  await new Promise<void>((resolve) => jsonServer.listen(0, '127.0.0.1', resolve));
  const jsonPort = (jsonServer.address() as { port: number }).port;
  try {
    await assert.rejects(() => inspectJsonUrl(`http://127.0.0.1:${jsonPort}/`, '__proto__.items'));
  } finally {
    await new Promise<void>((resolve) => jsonServer.close(() => resolve()));
  }
});
