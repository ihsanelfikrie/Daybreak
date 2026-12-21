import { formatPrettyDate, formatYMD, getWorkdayContext, getZonedParts } from '../core/dates.js';
import type { IcalConnectorConfig, NormalizedItem } from '../core/types.js';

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

export function parseIcalText(
  text: string,
  timezone: string
): { calendarName: string; events: Array<{ uid: string; title: string; date: string; status: string; notes?: string; url?: string }> } {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  let calendarName = 'iCal Feed';
  const events: Array<{ uid: string; title: string; date: string; status: string; notes?: string; url?: string }> = [];
  let current: Record<string, string> | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (!current && trimmed.startsWith('X-WR-CALNAME:')) {
      calendarName = unescapeIcalText(trimmed.slice('X-WR-CALNAME:'.length)) || calendarName;
      continue;
    }

    if (trimmed === 'BEGIN:VEVENT') {
      current = {};
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (current && current.SUMMARY && current.DTSTART) {
        const date = parseIcalDate(current.DTSTART, timezone);
        if (date) {
          events.push({
            uid: current.UID || `${current.SUMMARY}-${date}`,
            title: unescapeIcalText(current.SUMMARY),
            date,
            status: (current.STATUS || 'CONFIRMED').trim(),
            notes: current.DESCRIPTION ? unescapeIcalText(current.DESCRIPTION) : undefined,
            url: current.URL?.trim() || undefined
          });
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
      current[key] = value;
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

export async function inspectIcalUrl(url: string, timezone = 'UTC'): Promise<IcalInspectResult> {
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
      prettyDate: formatPrettyDate(e.date, 'id', true)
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
