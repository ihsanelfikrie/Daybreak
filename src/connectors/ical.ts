import { addDaysToYMD, diffDays, formatPrettyDate, formatYMD, getWorkdayContext, getZonedParts, isValidYMD } from '../core/dates.js';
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
  windowStartYmd: string,
  horizonEndYmd: string
): string[] {
  const parts: Record<string, string> = {};
  for (const seg of rruleRaw.split(';')) {
    const [k, v] = seg.split('=');
    if (k && v) parts[k.trim().toUpperCase()] = v.trim().toUpperCase();
  }

  const freq = parts.FREQ;
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY') {
    return [startYmd];
  }

  const interval = Math.max(1, Number(parts.INTERVAL || '1') || 1);
  const hasCount = Boolean(parts.COUNT);
  const maxCount = hasCount ? Math.min(2000, Math.max(1, Number(parts.COUNT) || 1)) : Number.POSITIVE_INFINITY;
  let untilYmd = horizonEndYmd;
  if (parts.UNTIL) {
    const uMatch = parts.UNTIL.match(/^(\d{4})(\d{2})(\d{2})/);
    if (uMatch) {
      const parsedUntil = `${uMatch[1]}-${uMatch[2]}-${uMatch[3]}`;
      if (parsedUntil < untilYmd) untilYmd = parsedUntil;
    }
  }

  if (untilYmd < startYmd) {
    return [];
  }

  const dates: string[] = [];
  let emitted = 0;

  if (freq === 'DAILY') {
    let cursor = startYmd;
    if (!hasCount && cursor < windowStartYmd) {
      const skip = Math.floor(diffDays(windowStartYmd, cursor) / interval);
      cursor = addDaysToYMD(cursor, skip * interval);
    }
    while (cursor <= untilYmd && emitted < maxCount && dates.length < 500) {
      emitted += 1;
      if (cursor >= windowStartYmd && !exdates.has(cursor)) {
        dates.push(cursor);
      }
      cursor = addDaysToYMD(cursor, interval);
    }
    return dates;
  }

  if (freq === 'MONTHLY') {
    const [sy, sm, sd] = startYmd.split('-').map(Number);
    let step = 0;
    if (!hasCount && startYmd < windowStartYmd) {
      const [wy, wm] = windowStartYmd.split('-').map(Number);
      const monthDiff = (wy - sy) * 12 + (wm - sm);
      step = Math.max(0, Math.floor(monthDiff / interval) * interval);
    }
    for (let guard = 0; guard < 500 && emitted < maxCount && dates.length < 500; guard += 1, step += interval) {
      const totalMonths = (sm - 1) + step;
      const y = sy + Math.floor(totalMonths / 12);
      const m = (totalMonths % 12) + 1;
      if (!isValidYMD(y, m, sd)) continue;
      const candidate = formatYMD(y, m, sd);
      if (candidate > untilYmd) break;
      emitted += 1;
      if (candidate >= windowStartYmd && !exdates.has(candidate)) {
        dates.push(candidate);
      }
    }
    return dates;
  }

  // WEEKLY expansion
  const byDays = parts.BYDAY
    ? parts.BYDAY.split(',').map((d) => ICAL_WEEKDAYS[d.slice(-2)]).filter((d) => d !== undefined)
    : [];

  if (byDays.length === 0) {
    let cursor = startYmd;
    if (!hasCount && cursor < windowStartYmd) {
      const skip = Math.floor(diffDays(windowStartYmd, cursor) / (7 * interval));
      cursor = addDaysToYMD(cursor, skip * 7 * interval);
    }
    while (cursor <= untilYmd && emitted < maxCount && dates.length < 500) {
      emitted += 1;
      if (cursor >= windowStartYmd && !exdates.has(cursor)) {
        dates.push(cursor);
      }
      cursor = addDaysToYMD(cursor, 7 * interval);
    }
    return dates;
  }

  const [sy, sm, sd] = startYmd.split('-').map(Number);
  const startDay = new Date(Date.UTC(sy, sm - 1, sd)).getUTCDay();
  const weekBase = addDaysToYMD(startYmd, -startDay);
  let startWeek = 0;
  if (!hasCount && weekBase < windowStartYmd) {
    const skip = Math.floor(diffDays(windowStartYmd, weekBase) / (7 * interval));
    startWeek = Math.max(0, skip * interval);
  }
  const sortedDays = [...byDays].sort((a, b) => a - b);

  for (let w = startWeek, guard = 0; guard < 500 && emitted < maxCount && dates.length < 500; w += interval, guard += 1) {
    const base = addDaysToYMD(weekBase, w * 7);
    if (base > untilYmd) break;
    for (const wd of sortedDays) {
      const candidate = addDaysToYMD(base, wd);
      if (candidate < startYmd) continue;
      if (candidate > untilYmd || emitted >= maxCount) break;
      emitted += 1;
      if (candidate >= windowStartYmd && !exdates.has(candidate)) {
        dates.push(candidate);
      }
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
  const windowStart = addDaysToYMD(todayCtx.calendarDate, -7);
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
            ? expandSimpleRrule(
                baseDate,
                current.RRULE,
                exdates,
                baseDate < windowStart ? windowStart : baseDate,
                horizonEnd
              )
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
