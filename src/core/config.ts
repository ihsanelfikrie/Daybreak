import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AuditResult, DaybreakConfig, DaybreakState } from './types.js';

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
    fs.mkdirSync(dir, { recursive: true });
  }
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
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function createDefaultConfig(): DaybreakConfig {
  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return {
    version: 1,
    language: 'id',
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
        defaultCountryCode: '62'
      },
      telegram: {
        enabled: false,
        botToken: '',
        chatId: ''
      },
      desktop: {
        enabled: true
      }
    }
  };
}

function writeJsonSafe(filePath: string, data: unknown, secure = false): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${process.pid}.tmp`;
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
    const parsed = JSON.parse(raw) as Partial<DaybreakConfig>;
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
      }
    };
  } catch {
    return defaults;
  }
}

export function saveConfig(config: DaybreakConfig): DaybreakConfig {
  const normalized: DaybreakConfig = {
    ...config,
    workdayRolloverHour: Math.max(0, Math.min(11, Number(config.workdayRolloverHour) || 0)),
    radarDaysAhead: Math.max(1, Math.min(30, Number(config.radarDaysAhead) || 4)),
    urgentThresholdDays: Math.max(0, Math.min(14, Number(config.urgentThresholdDays) || 3)),
    missedCatchupMinutes: Math.max(0, Math.min(720, Number(config.missedCatchupMinutes) || 0))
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
  writeJsonSafe(getStatePath(), state, false);
}

export function saveAuditSnapshots(audit: AuditResult): { jsonPath: string; txtPath: string } {
  const dir = ensureDataDir();
  const jsonPath = path.join(dir, 'daily_focus.json');
  const txtPath = path.join(dir, 'daily_focus.txt');
  writeJsonSafe(jsonPath, audit, false);
  fs.writeFileSync(txtPath, audit.summaryText, 'utf-8');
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
