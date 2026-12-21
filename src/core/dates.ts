import type { LocaleMode } from './types.js';

export interface WorkdayContext {
  calendarDate: string;
  workdayDate: string;
  isLateNightSession: boolean;
  hour: number;
  minute: number;
  currentTimeHHMM: string;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11,
  des: 12, desember: 12, dec: 12, december: 12
};

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_ID_SHORT = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_ID_FULL = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN_SHORT = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_EN_FULL = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isValidYMD(year: number, month: number, day: number): boolean {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function formatYMD(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function addDaysToYMD(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDays(dateA: string, dateB: string): number {
  const [ya, ma, da] = dateA.split('-').map(Number);
  const [yb, mb, db] = dateB.split('-').map(Number);
  const msA = Date.UTC(ya, ma - 1, da);
  const msB = Date.UTC(yb, mb - 1, db);
  return Math.round((msA - msB) / 86_400_000);
}

export function getZonedParts(
  now: Date,
  timezone: string
): { year: number; month: number; day: number; hour: number; minute: number } {
  let tz = timezone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(now);
  } catch {
    tz = 'UTC';
  }
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });
  const parts = fmt.formatToParts(now);
  const lookup = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: lookup('year'),
    month: lookup('month'),
    day: lookup('day'),
    hour: lookup('hour') % 24,
    minute: lookup('minute')
  };
}

export function getWorkdayContext(
  now: Date,
  timezone: string,
  rolloverHour: number
): WorkdayContext {
  const { year, month, day, hour, minute } = getZonedParts(now, timezone);
  const calendarDate = formatYMD(year, month, day);
  const clampedRollover = Math.max(0, Math.min(11, rolloverHour));
  const isLateNightSession = clampedRollover > 0 && hour < clampedRollover;
  const workdayDate = isLateNightSession ? addDaysToYMD(calendarDate, -1) : calendarDate;
  return {
    calendarDate,
    workdayDate,
    isLateNightSession,
    hour,
    minute,
    currentTimeHHMM: `${pad2(hour)}:${pad2(minute)}`
  };
}

export function parseFlexibleDate(
  input: unknown,
  preferDMY = true,
  timezone = 'UTC'
): string | null {
  if (input === null || input === undefined) {
    return null;
  }
  const raw = String(input).trim();
  if (!raw) {
    return null;
  }

  // ISO datetime with explicit timezone or Z -> convert to user's timezone date
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) && (raw.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(raw))) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const p = getZonedParts(parsed, timezone);
      return formatYMD(p.year, p.month, p.day);
    }
  }

  // Unix epoch timestamp in seconds (10 digits) or milliseconds (13 digits)
  if (/^\d{10}$/.test(raw) || /^\d{13}$/.test(raw)) {
    const ms = raw.length === 10 ? Number(raw) * 1000 : Number(raw);
    const dt = new Date(ms);
    if (!Number.isNaN(dt.getTime()) && dt.getUTCFullYear() >= 1990 && dt.getUTCFullYear() <= 2100) {
      const p = getZonedParts(dt, timezone);
      return formatYMD(p.year, p.month, p.day);
    }
  }

  // Compact YYYYMMDD (8 digits)
  const compactMatch = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) {
    const y = Number(compactMatch[1]);
    const m = Number(compactMatch[2]);
    const d = Number(compactMatch[3]);
    if (isValidYMD(y, m, d)) {
      return formatYMD(y, m, d);
    }
  }

  // Leading ISO YYYY-MM-DD (also covers Notion date strings like 2026-12-21 or 2026-12-21T09:00:00)
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidYMD(y, m, d)) {
      return formatYMD(y, m, d);
    }
  }

  // Numeric slash or dash: DD/MM/YYYY or MM/DD/YYYY (ignore optional trailing timestamp)
  const numMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (numMatch) {
    const first = Number(numMatch[1]);
    const second = Number(numMatch[2]);
    let y = Number(numMatch[3]);
    if (y < 100) {
      y += 2000;
    }

    let d: number;
    let m: number;
    if (first > 12) {
      d = first;
      m = second;
    } else if (second > 12) {
      m = first;
      d = second;
    } else if (preferDMY) {
      d = first;
      m = second;
    } else {
      m = first;
      d = second;
    }

    if (isValidYMD(y, m, d)) {
      return formatYMD(y, m, d);
    }
  }

  // Text month: "21 Des 2026", "21 December 2026", "Dec 21, 2026"
  const cleaned = raw
    .replace(/,/g, ' ')
    .replace(/\b(senin|selasa|rabu|kamis|jumat|sabtu|minggu|mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/gi, '')
    .trim();

  const dmyText = cleaned.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
  if (dmyText) {
    const d = Number(dmyText[1]);
    const m = MONTH_MAP[dmyText[2].toLowerCase()];
    const y = Number(dmyText[3]);
    if (m && isValidYMD(y, m, d)) {
      return formatYMD(y, m, d);
    }
  }

  const mdyText = cleaned.match(/([a-zA-Z]+)\s+(\d{1,2})\s+(\d{4})/);
  if (mdyText) {
    const m = MONTH_MAP[mdyText[1].toLowerCase()];
    const d = Number(mdyText[2]);
    const y = Number(mdyText[3]);
    if (m && isValidYMD(y, m, d)) {
      return formatYMD(y, m, d);
    }
  }

  return null;
}

export function formatPrettyDate(
  ymd: string,
  locale: LocaleMode = 'id',
  shortMonth = true
): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    return locale === 'id' ? 'Tanpa Tanggal' : 'No Date';
  }
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = dt.getUTCDay();

  if (locale === 'en') {
    const dayName = DAYS_EN[weekday];
    const monthName = shortMonth ? MONTHS_EN_SHORT[m] : MONTHS_EN_FULL[m];
    return `${dayName}, ${monthName} ${d}, ${y}`;
  }

  const dayName = DAYS_ID[weekday];
  const monthName = shortMonth ? MONTHS_ID_SHORT[m] : MONTHS_ID_FULL[m];
  return `${dayName}, ${d} ${monthName} ${y}`;
}
