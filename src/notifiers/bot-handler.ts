import { askAssistant } from '../core/ai.js';
import { bucketItems } from '../core/bucketing.js';
import { loadConfig, loadLastAudit } from '../core/config.js';
import { scheduler } from '../core/scheduler.js';
import type { AuditResult } from '../core/types.js';

function helpMessage(isId: boolean): string {
  if (isId) {
    return [
      'Halo! Ini perintah cepat Daybreak:',
      '• /sudah — Apa yang sudah selesai hari ini?',
      '• /belum — Apa yang belum selesai hari ini?',
      '• /kerja — Apa yang sedang dikerjakan sekarang?',
      '• /tertinggal — Daftar pekerjaan yang tertinggal',
      '• /prioritas — Urutan tugas paling mendesak',
      '• /sync — Tarik data terbaru sekarang',
      '• Atau ketik pertanyaan bebas (pakai /tanya ... di WA)'
    ].join('\n');
  }
  return [
    'Daybreak Quick Commands:',
    '• /done — What have I finished today?',
    '• /todo — What is still unfinished today?',
    '• /working — What am I actively working on?',
    '• /overdue — Overdue tasks from earlier days',
    '• /priorities — Most urgent items first',
    '• /sync — Refresh all sources right now',
    '• Or ask any question directly!'
  ].join('\n');
}

async function getFreshAudit(forceSync: boolean): Promise<AuditResult> {
  const config = loadConfig();
  const cached = !forceSync ? loadLastAudit() : null;
  const isStale = !cached || Date.now() - Date.parse(cached.generatedAt) > 5 * 60_000;
  if (forceSync || isStale) {
    if (config.connectors.some((c) => c.enabled)) {
      return (await scheduler.runSync({ notify: false })).audit;
    }
    return bucketItems([], [], config, new Date());
  }
  return cached;
}

export async function handleIncomingBotQuery(rawText: string): Promise<string> {
  const config = loadConfig();
  const isId = config.language === 'id';
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower === '/start' ||
    lower === '/help' ||
    lower === '/menu' ||
    lower === '!help' ||
    lower === '!menu'
  ) {
    return helpMessage(isId);
  }

  let mappedQuestion = trimmed;
  let forceSync = false;

  if (/^[/!](sudah|done)\b/i.test(lower)) {
    mappedQuestion = 'done_today';
  } else if (/^[/!](belum|todo|sisa)\b/i.test(lower)) {
    mappedQuestion = 'todo_today';
  } else if (/^[/!](kerja|fokus|working|wip)\b/i.test(lower)) {
    mappedQuestion = 'in_progress';
  } else if (/^[/!](tertinggal|overdue|telat)\b/i.test(lower)) {
    mappedQuestion = 'overdue';
  } else if (/^[/!](prioritas|priorities|urgent)\b/i.test(lower)) {
    mappedQuestion = 'priorities';
  } else if (/^[/!]sync\b/i.test(lower)) {
    forceSync = true;
    mappedQuestion = 'overview';
  } else if (/^[/!](tanya|ask)\s+/i.test(trimmed)) {
    mappedQuestion = trimmed.replace(/^[/!](tanya|ask)\s+/i, '').trim() || 'overview';
  } else if (trimmed.startsWith('/') || trimmed.startsWith('!')) {
    mappedQuestion = trimmed.slice(1).trim() || 'overview';
  }

  const audit = await getFreshAudit(forceSync);
  const res = await askAssistant(audit, config, mappedQuestion, {
    allowLocalFallback: true
  });
  return res.answer;
}
