import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stripDangerousKeys } from './security.js';
import type { AuditResult, DaybreakConfig, DaybreakState } from './types.js';

function chmodSafe(targetPath: string, mode: number): void {
  if (process.platform === 'win32') return;
  try {
    fs.chmodSync(targetPath, mode);
  } catch {
    // Ignore on filesystems without POSIX permissions
  }
}

export function getDataDir(): string {
  const custom = process.env.DAYBREAK_HOME?.trim();
  if (custom) {
    return path.resolve(custom);
  }
  return path.join(os.homedir(), '.daybreak');
}

export function ensureDataDir(): string {
  const dir = getDataDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  chmodSafe(dir, 0o700);
  return dir;
}

export function getConfigPath(): string {
  return path.join(ensureDataDir(), 'config.json');
}

export function getStatePath(): string {
  return path.join(ensureDataDir(), 'state.json');
}

export function getWaAuthDir(): string {
  const dir = path.join(ensureDataDir(), 'wa_auth');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  chmodSafe(dir, 0o700);
  return dir;
}

function detectDefaultLanguage(): 'id' | 'en' {
  const envLang = (process.env.DAYBREAK_LANG || process.env.LANG || '').toLowerCase();
  if (envLang.startsWith('id')) return 'id';
  const intlLocale = (Intl.DateTimeFormat().resolvedOptions().locale || '').toLowerCase();
  return intlLocale.startsWith('id') ? 'id' : 'en';
}

export function createDefaultConfig(): DaybreakConfig {
  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const lang = detectDefaultLanguage();
  return {
    version: 1,
    language: lang,
    timezone: detectedTz,
    workdayRolloverHour: 6,
    radarDaysAhead: 4,
    urgentThresholdDays: 3,
    scheduleTimes: ['08:00', '20:00'],
    missedCatchupMinutes: 180,
    notionToken: '',
    connectors: [],
    notifiers: {
      whatsapp: {
        enabled: false,
        targetPhone: '',
        defaultCountryCode: lang === 'id' ? '62' : '',
        interactiveBot: true
      },
      telegram: {
        enabled: false,
        botToken: '',
        chatId: '',
        interactiveBot: true
      },
      desktop: {
        enabled: true
      }
    },
    ai: {
      provider: 'local',
      apiKey: '',
      model: '',
      baseUrl: ''
    }
  };
}

function writeJsonSafe(filePath: string, data: unknown, secure = false): void {
  ensureDataDir();
  const uniqueSuffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}`;
  const tmpPath = `${filePath}.${uniqueSuffix}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  if (secure && process.platform !== 'win32') {
    try {
      fs.chmodSync(tmpPath, 0o600);
    } catch {
      // Ignore chmod failures on filesystems that do not support POSIX modes
    }
  }
  fs.renameSync(tmpPath, filePath);
}

export function loadConfig(): DaybreakConfig {
  const filePath = getConfigPath();
  const defaults = createDefaultConfig();
  if (!fs.existsSync(filePath)) {
    return defaults;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = stripDangerousKeys(JSON.parse(raw) as Partial<DaybreakConfig>);
    return {
      ...defaults,
      ...parsed,
      connectors: Array.isArray(parsed.connectors) ? parsed.connectors : defaults.connectors,
      scheduleTimes: Array.isArray(parsed.scheduleTimes)
        ? parsed.scheduleTimes
        : defaults.scheduleTimes,
      notifiers: {
        whatsapp: { ...defaults.notifiers.whatsapp, ...(parsed.notifiers?.whatsapp ?? {}) },
        telegram: { ...defaults.notifiers.telegram, ...(parsed.notifiers?.telegram ?? {}) },
        desktop: { ...defaults.notifiers.desktop, ...(parsed.notifiers?.desktop ?? {}) }
      },
      ai: { ...defaults.ai, ...(parsed.ai ?? {}) }
    };
  } catch {
    return defaults;
  }
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(num)));
}

function normalizeScheduleTimes(times: string[]): string[] {
  const valid = new Set<string>();
  for (const t of times) {
    const m = String(t).trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) continue;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      valid.add(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
    }
  }
  return Array.from(valid).sort();
}

export function saveConfig(config: DaybreakConfig): DaybreakConfig {
  const normalized: DaybreakConfig = {
    ...config,
    workdayRolloverHour: clampInt(config.workdayRolloverHour, 6, 0, 11),
    radarDaysAhead: clampInt(config.radarDaysAhead, 4, 1, 30),
    urgentThresholdDays: clampInt(config.urgentThresholdDays, 3, 0, 14),
    missedCatchupMinutes: clampInt(config.missedCatchupMinutes, 180, 0, 720),
    scheduleTimes: normalizeScheduleTimes(config.scheduleTimes ?? [])
  };
  writeJsonSafe(getConfigPath(), normalized, true);
  return normalized;
}

export function loadState(): DaybreakState {
  const filePath = getStatePath();
  if (!fs.existsSync(filePath)) {
    return { lastSentBySlot: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<DaybreakState>;
    return {
      lastSentBySlot: parsed.lastSentBySlot ?? {},
      lastAuditAt: parsed.lastAuditAt
    };
  } catch {
    return { lastSentBySlot: {} };
  }
}

export function saveState(state: DaybreakState): void {
  writeJsonSafe(getStatePath(), state, true);
}

export function saveAuditSnapshots(audit: AuditResult): { jsonPath: string; txtPath: string } {
  const dir = ensureDataDir();
  const jsonPath = path.join(dir, 'daily_focus.json');
  const txtPath = path.join(dir, 'daily_focus.txt');
  writeJsonSafe(jsonPath, audit, true);
  fs.writeFileSync(txtPath, audit.summaryText, { encoding: 'utf-8', mode: 0o600 });
  chmodSafe(txtPath, 0o600);
  return { jsonPath, txtPath };
}

export function loadLastAudit(): AuditResult | null {
  const jsonPath = path.join(getDataDir(), 'daily_focus.json');
  if (!fs.existsSync(jsonPath)) {
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as AuditResult;
  } catch {
    return null;
  }
}
