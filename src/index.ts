#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { askAssistant } from './core/ai.js';
import { disableAutostart, enableAutostart, getAutostartStatus } from './core/autostart.js';
import { getDataDir, loadConfig, loadLastAudit } from './core/config.js';
import { scheduler } from './core/scheduler.js';
import { startMcpServer } from './mcp/server.js';
import { telegramPoller } from './notifiers/telegram.js';
import { whatsappService } from './notifiers/whatsapp.js';
import { startWebServer } from './web/server.js';

function readPackageVersion(): string {
  try {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const pkgPath = path.resolve(__dirname, '../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { version?: string };
    return pkg.version ?? '0.1.0';
  } catch {
    return '0.1.0';
  }
}

function openBrowser(url: string): void {
  try {
    if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Ignore if headless environment has no browser
  }
}

function printHelp(): void {
  console.log(`
Daybreak — Local-first personal assistant & link-based reminder hub

Usage:
  daybreak                 Start local Web Setup Wizard, Dashboard & Scheduler
  daybreak --audit         Run one-time sync, save daily_focus.json/.txt, print summary
  daybreak --ask "<q>"     Ask Daybreak about today's tasks (done, pending, overdue, etc.)
  daybreak --mcp           Start stdio MCP server for Antigravity, Claude, Codex, and Cursor
  daybreak --autostart <on|off|status>  Configure run-on-login background service (Mac/Win/Linux)
  daybreak --send          Run sync and send notifications immediately, then exit
  daybreak --daemon        Run scheduler headlessly (no browser auto-open)
  daybreak --port <num>    Custom Web UI port (default: 3456)
  daybreak --token <sec>   Protect Web UI/API with an access token (or DAYBREAK_ACCESS_TOKEN)
  daybreak --no-open       Start Web UI without auto-opening the browser
  daybreak --version       Show version
  daybreak --help          Show this help

Environment variables:
  DAYBREAK_HOME            Custom config/data directory (default: ~/.daybreak)
  DAYBREAK_PORT            Web UI port (default: 3456)
  DAYBREAK_HOST            Bind host (default: 127.0.0.1, use 0.0.0.0 in Docker)
  DAYBREAK_ACCESS_TOKEN    Optional access token required for Web UI & /api/* routes
  DAYBREAK_BLOCK_PRIVATE_FETCH  Set to "1" to block private/loopback URLs in remote connectors
`);
}

async function main(): Promise<void> {
  const majorNode = Number(process.versions.node.split('.')[0]);
  if (Number.isFinite(majorNode) && majorNode < 20) {
    console.error(`Daybreak requires Node.js >= 20. Current version: v${process.versions.node}`);
    process.exit(1);
  }

  const args = process.argv.slice(2);
  if (args.includes('--version') || args.includes('-v')) {
    console.log(`daybreak-pa v${readPackageVersion()}`);
    return;
  }
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  if (args.includes('--mcp')) {
    startMcpServer();
    return;
  }

  const autoIdx = args.indexOf('--autostart');
  if (autoIdx !== -1) {
    const mode = (args[autoIdx + 1] || 'status').toLowerCase();
    const st =
      mode === 'on' || mode === 'enable'
        ? enableAutostart()
        : mode === 'off' || mode === 'disable'
        ? disableAutostart()
        : getAutostartStatus();
    console.log(
      `Autostart (${st.mechanism}): ${st.enabled ? 'ENABLED' : 'DISABLED'}\nFile: ${st.filePath}`
    );
    return;
  }

  const askIdx = args.indexOf('--ask');
  if (askIdx !== -1) {
    const question = args[askIdx + 1] || 'overview';
    const config = loadConfig();
    const cached = args.includes('--cached') ? loadLastAudit() : null;
    const audit = cached ?? (await scheduler.runSync({ notify: false })).audit;
    const res = await askAssistant(audit, config, question, { allowLocalFallback: true });
    console.log('\n' + res.answer + '\n');
    return;
  }

  const portIdx = args.indexOf('--port');
  const customPort = portIdx !== -1 && args[portIdx + 1] ? Number(args[portIdx + 1]) : undefined;
  const tokIdx = args.indexOf('--token');
  const cliToken = tokIdx !== -1 && args[tokIdx + 1] ? args[tokIdx + 1] : undefined;
  const isAudit = args.includes('--audit') || args.includes('--no-wa');
  const isSend = args.includes('--send');
  const isDaemon = args.includes('--daemon');
  const noOpen = args.includes('--no-open') || isDaemon;

  if (isAudit || isSend) {
    const result = await scheduler.runSync({ notify: isSend });
    console.log('\n' + '='.repeat(60));
    console.log(result.audit.summaryText);
    console.log('='.repeat(60));
    if (isSend && result.deliveries.length > 0) {
      console.log('\nDelivery results:');
      for (const d of result.deliveries) {
        console.log(`- ${d.channel}: ${d.ok ? 'OK' : `FAILED (${d.error})`}`);
      }
      await whatsappService.disconnect(false);
    }
    return;
  }

  const config = loadConfig();
  if (config.notifiers.whatsapp.enabled && whatsappService.hasSavedSession()) {
    void whatsappService.connect().catch(() => {
      // Errors are surfaced via WhatsApp snapshot in UI
    });
  }

  const { url } = await startWebServer({ port: customPort, accessToken: cliToken });
  const bindHost = process.env.DAYBREAK_HOST ?? '127.0.0.1';
  const isLoopback = bindHost === '127.0.0.1' || bindHost === 'localhost' || bindHost === '::1';
  if (!isLoopback && !(cliToken || process.env.DAYBREAK_ACCESS_TOKEN)) {
    console.warn(
      '⚠️  WARNING: Daybreak is bound to a non-loopback address without DAYBREAK_ACCESS_TOKEN set!'
    );
  }
  scheduler.start();
  telegramPoller.syncWithConfig(config);

  console.log(`\n☀️  Daybreak is running at ${url}`);
  console.log(`📁 Local data directory: ${getDataDir()}`);
  console.log('   Press Ctrl+C to stop.\n');

  if (!noOpen) {
    openBrowser(url);
  }

  const shutdown = async () => {
    scheduler.stop();
    telegramPoller.stop();
    await whatsappService.disconnect(false);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('Fatal error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
