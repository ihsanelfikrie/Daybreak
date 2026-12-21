import { addDaysToYMD, formatPrettyDate, formatYMD, getWorkdayContext, getZonedParts } from '../core/dates.js';
import type { IcalConnectorConfig, LocaleMode, NormalizedItem } from '../core/types.js';

export interface IcalInspectResult {
  normalizedUrl: string;
  calendarName: string;
  totalEvents: number;
  previewEvents: Array<{ title: string; date: string; prettyDate: string }>;
}

function normalizeIcalUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.toLowerCase().startsWith('webcal://')) {
    return 'https://' + trimmed.slice('webcal://'.length);
  }
  return trimmed;
}

function unescapeIcalText(val: string): string {
  return val
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcalDate(rawVal: string, timezone: string): string | null {
  const clean = rawVal.trim();
  // Format: YYYYMMDD
  const dateOnly = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  }
  // Format: YYYYMMDDTHHMMSSZ (UTC) or YYYYMMDDTHHMMSS (local floating)
  const dtMatch = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (dtMatch) {
    const [, y, m, d, hh, mm, ss, z] = dtMatch;
    if (z === 'Z') {
      const utcDate = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)));
      const zoned = getZonedParts(utcDate, timezone);
      return formatYMD(zoned.year, zoned.month, zoned.day);
    }
    return `${y}-${m}-${d}`;
  }
  return null;
}

const ICAL_WEEKDAYS: Record<string, number> = {
  SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6
};

function expandSimpleRrule(
  startYmd: string,
  rruleRaw: string,
  exdates: Set<string>,
  horizonEndYmd: string
): string[] {
  const parts: Record<string, string> = {};
  for (const seg of rruleRaw.split(';')) {
    const [k, v] = seg.split('=');
    if (k && v) parts[k.trim().toUpperCase()] = v.trim().toUpperCase();
  }

  const freq = parts.FREQ;
  if (freq !== 'DAILY' && freq !== 'WEEKLY') {
    return [startYmd];
  }

  const interval = Math.max(1, Number(parts.INTERVAL || '1') || 1);
  const maxCount = parts.COUNT ? Math.min(500, Math.max(1, Number(parts.COUNT) || 1)) : 500;
  let untilYmd = horizonEndYmd;
  if (parts.UNTIL) {
    const uMatch = parts.UNTIL.match(/^(\d{4})(\d{2})(\d{2})/);
    if (uMatch) {
      const parsedUntil = `${uMatch[1]}-${uMatch[2]}-${uMatch[3]}`;
      if (parsedUntil < untilYmd) untilYmd = parsedUntil;
    }
  }

  const dates: string[] = [];
  let emitted = 0;

  if (freq === 'DAILY') {
    for (let cursor = startYmd; cursor <= untilYmd && emitted < maxCount; cursor = addDaysToYMD(cursor, interval)) {
      emitted += 1;
      if (!exdates.has(cursor)) dates.push(cursor);
    }
    return dates;
  }

  // WEEKLY expansion
  const byDays = parts.BYDAY
    ? parts.BYDAY.split(',').map((d) => ICAL_WEEKDAYS[d.slice(-2)]).filter((d) => d !== undefined)
    : [];

  if (byDays.length === 0) {
    for (let cursor = startYmd; cursor <= untilYmd && emitted < maxCount; cursor = addDaysToYMD(cursor, 7 * interval)) {
      emitted += 1;
      if (!exdates.has(cursor)) dates.push(cursor);
    }
    return dates;
  }

  const [sy, sm, sd] = startYmd.split('-').map(Number);
  const startDay = new Date(Date.UTC(sy, sm - 1, sd)).getUTCDay();
  const weekBase = addDaysToYMD(startYmd, -startDay);

  for (let w = 0; w < 260 && emitted < maxCount; w += interval) {
    const base = addDaysToYMD(weekBase, w * 7);
    if (base > untilYmd) break;
    const sortedDays = [...byDays].sort((a, b) => a - b);
    for (const wd of sortedDays) {
      const candidate = addDaysToYMD(base, wd);
      if (candidate < startYmd) continue;
      if (candidate > untilYmd || emitted >= maxCount) break;
      emitted += 1;
      if (!exdates.has(candidate)) dates.push(candidate);
    }
  }

  return dates;
}

export function parseIcalText(
  text: string,
  timezone: string,
  horizonDays = 35
): { calendarName: string; events: Array<{ uid: string; title: string; date: string; status: string; notes?: string; url?: string }> } {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const todayCtx = getWorkdayContext(new Date(), timezone, 0);
  const horizonEnd = addDaysToYMD(todayCtx.calendarDate, horizonDays);

  let calendarName = 'iCal Feed';
  const events: Array<{ uid: string; title: string; date: string; status: string; notes?: string; url?: string }> = [];
  let current: Record<string, string> | null = null;
  let exdates: Set<string> = new Set();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (!current && trimmed.startsWith('X-WR-CALNAME:')) {
      calendarName = unescapeIcalText(trimmed.slice('X-WR-CALNAME:'.length)) || calendarName;
      continue;
    }

    if (trimmed === 'BEGIN:VEVENT') {
      current = {};
      exdates = new Set();
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (current && current.SUMMARY && current.DTSTART) {
        const baseDate = parseIcalDate(current.DTSTART, timezone);
        if (baseDate) {
          const occurrenceDates = current.RRULE
            ? expandSimpleRrule(baseDate, current.RRULE, exdates, horizonEnd)
            : exdates.has(baseDate)
            ? []
            : [baseDate];

          for (const date of occurrenceDates) {
            events.push({
              uid: `${current.UID || current.SUMMARY}-${date}`,
              title: unescapeIcalText(current.SUMMARY),
              date,
              status: (current.STATUS || 'CONFIRMED').trim(),
              notes: current.DESCRIPTION ? unescapeIcalText(current.DESCRIPTION) : undefined,
              url: current.URL?.trim() || undefined
            });
          }
        }
      }
      current = null;
      continue;
    }

    if (current) {
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx === -1) continue;
      const rawKey = trimmed.slice(0, colonIdx);
      const key = rawKey.split(';')[0].toUpperCase();
      const value = trimmed.slice(colonIdx + 1);
      if (key === 'EXDATE') {
        for (const rawEx of value.split(',')) {
          const ex = parseIcalDate(rawEx, timezone);
          if (ex) exdates.add(ex);
        }
      } else {
        current[key] = value;
      }
    }
  }

  return { calendarName, events };
}

async function fetchIcalRaw(url: string): Promise<string> {
  const normalized = normalizeIcalUrl(url);
  if (!/^https?:\/\//i.test(normalized)) {
    throw new Error('Link kalender harus berupa URL http://, https://, atau webcal:// (.ics).');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(normalized, {
      headers: { 'User-Agent': 'Daybreak/0.1 (+https://github.com/ihsanelfikrie/Daybreak)' },
      redirect: 'follow',
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`Gagal mengambil kalender .ics (HTTP ${res.status}).`);
    }
    const text = await res.text();
    if (!text.includes('BEGIN:VCALENDAR')) {
      throw new Error('Link tidak mengembalikan format kalender iCal (.ics) yang valid.');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function inspectIcalUrl(
  url: string,
  timezone = 'UTC',
  locale: LocaleMode = 'id'
): Promise<IcalInspectResult> {
  const normalizedUrl = normalizeIcalUrl(url);
  const raw = await fetchIcalRaw(normalizedUrl);
  const { calendarName, events } = parseIcalText(raw, timezone);
  const ctx = getWorkdayContext(new Date(), timezone, 0);

  const upcoming = events
    .filter((e) => e.date >= ctx.calendarDate)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const previewSource = upcoming.length > 0 ? upcoming : events.slice(-3);

  return {
    normalizedUrl,
    calendarName,
    totalEvents: events.length,
    previewEvents: previewSource.map((e) => ({
      title: e.title,
      date: e.date,
      prettyDate: formatPrettyDate(e.date, locale, true)
    }))
  };
}

export async function fetchIcalItems(
  connector: IcalConnectorConfig,
  timezone: string
): Promise<NormalizedItem[]> {
  const raw = await fetchIcalRaw(connector.url);
  const { events } = parseIcalText(raw, timezone);
  const ctx = getWorkdayContext(new Date(), timezone, 0);

  // Calendar events from the past are marked done so they do not pile up as overdue tasks
  return events
    .filter((e) => e.status.toUpperCase() !== 'CANCELLED')
    .map((e) => ({
      id: `${connector.id}:${e.uid}`,
      sourceId: connector.id,
      sourceName: connector.name,
      sourceType: 'ical',
      title: e.title,
      dueDate: e.date,
      status: e.date < ctx.calendarDate ? 'Past Event' : e.status,
      isDone: e.date < ctx.calendarDate,
      notes: e.notes,
      url: e.url
    }));
}
