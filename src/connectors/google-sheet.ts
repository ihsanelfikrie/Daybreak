import { parseFlexibleDate } from '../core/dates.js';
import type { GoogleSheetConnectorConfig, GoogleSheetMapping, NormalizedItem } from '../core/types.js';

export interface SheetInspectResult {
  spreadsheetId: string;
  gid?: string;
  headers: Array<{ index: number; name: string }>;
  suggestedMapping: GoogleSheetMapping;
  sampleRows: Array<Record<string, string>>;
  sampleParsedDates: string[];
}

const DEFAULT_DONE_WORDS = ['done', 'selesai', 'completed', 'complete', 'paid', 'lunas', 'ya', 'yes', 'true', 'ok'];

export function parseGoogleSheetUrl(
  rawUrl: string
): { spreadsheetId: string; gid?: string; isPublished?: boolean } | null {
  const trimmed = rawUrl.trim();
  const pubMatch = trimmed.match(/\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/);
  if (pubMatch) {
    const gidMatch = trimmed.match(/[?#&]gid=([0-9]+)/);
    return {
      spreadsheetId: pubMatch[1],
      gid: gidMatch ? gidMatch[1] : undefined,
      isPublished: true
    };
  }
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch) {
    return null;
  }
  const spreadsheetId = idMatch[1];
  const gidMatch = trimmed.match(/[?#&]gid=([0-9]+)/);
  return {
    spreadsheetId,
    gid: gidMatch ? gidMatch[1] : undefined,
    isPublished: false
  };
}

export function buildSheetCsvUrls(spreadsheetId: string, gid?: string, isPublished = false): string[] {
  const gidSuffix = gid ? `&gid=${gid}` : '';
  if (isPublished || spreadsheetId.startsWith('2PACX-')) {
    return [
      `https://docs.google.com/spreadsheets/d/e/${spreadsheetId}/pub?output=csv${gidSuffix}`
    ];
  }
  return [
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv${gidSuffix}`,
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv${gidSuffix}`
  ];
}

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

async function fetchCsvRows(
  spreadsheetId: string,
  gid?: string,
  isPublished = false
): Promise<string[][]> {
  const urls = buildSheetCsvUrls(spreadsheetId, gid, isPublished);
  let lastErr: Error | null = null;

  for (const url of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Daybreak/0.1 (+https://github.com/ihsanelfikrie/Daybreak)' },
        redirect: 'follow',
        signal: controller.signal
      });
      if (!res.ok) {
        lastErr = new Error(`Google Sheet HTTP ${res.status}`);
        continue;
      }
      const lenHeader = Number(res.headers.get('content-length') || '0');
      if (lenHeader > 10_000_000) {
        throw new Error('Ukuran Google Sheet terlalu besar (> 10 MB).');
      }
      const body = await res.text();
      if (body.length > 10_000_000) {
        throw new Error('Ukuran Google Sheet terlalu besar (> 10 MB).');
      }
      if (/^\s*<!doctype\s+html/i.test(body) || body.includes('accounts.google.com')) {
        throw new Error(
          'Google Sheet bersifat privat. Ubah akses Share menjadi "Anyone with the link (Viewer)" terlebih dahulu.'
        );
      }
      const rows = parseCsv(body);
      if (rows.length > 0) {
        return rows;
      }
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (lastErr.message.includes('privat')) {
        throw lastErr;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr ?? new Error('Gagal mengunduh CSV dari Google Sheet.');
}

function guessSheetMapping(headers: Array<{ index: number; name: string }>): GoogleSheetMapping {
  const findCol = (regex: RegExp, excludeIdx?: number): number | undefined =>
    headers.find((h) => h.index !== excludeIdx && regex.test(h.name))?.index;

  const titleCol =
    findCol(/nama|judul|title|task|tugas|acara|event|item|kegiatan/i) ??
    headers.find((h) => !/timestamp|waktu|date|tanggal/i.test(h.name))?.index ??
    0;

  const dateCol =
    findCol(/deadline|due|tanggal foto|tgl foto|tanggal|tgl|date|jadwal|target/i, titleCol) ??
    findCol(/timestamp|waktu/i, titleCol) ??
    Math.min(1, Math.max(0, headers.length - 1));

  const statusCol = findCol(/status|progres|progress|selesai|hasil|done|state/i);
  const submittedDateCol = findCol(/timestamp|tgl form|tanggal masuk|submit|created/i, dateCol);
  const notesCol = findCol(/brief|catatan|note|lokasi|keterangan|detail|desc/i);
  const urlCol = findCol(/link|url|drive|bahan|referensi/i);

  return {
    titleCol,
    dateCol,
    statusCol,
    doneValues: ['Selesai', 'Done', 'Completed', 'Lunas', 'OK'],
    submittedDateCol,
    notesCol,
    urlCol
  };
}

export async function inspectGoogleSheet(
  rawUrl: string,
  preferDMY = true,
  timezone = 'UTC'
): Promise<SheetInspectResult> {
  const parsed = parseGoogleSheetUrl(rawUrl);
  if (!parsed) {
    throw new Error('Link Google Sheet tidak valid. Contoh format: https://docs.google.com/spreadsheets/d/.../edit');
  }

  const rows = await fetchCsvRows(parsed.spreadsheetId, parsed.gid, Boolean(parsed.isPublished));
  const headerRow = rows[0] ?? [];
  const headers = headerRow.map((name, index) => ({
    index,
    name: name.trim() || `Column ${index + 1}`
  }));

  if (headers.length === 0) {
    throw new Error('Sheet kosong atau baris header pertama tidak ditemukan.');
  }

  const suggestedMapping = guessSheetMapping(headers);
  const dataRows = rows.slice(1, 4);

  const sampleRows = dataRows.map((r) => {
    const obj: Record<string, string> = {};
    for (const h of headers) {
      const val = (r[h.index] ?? '').trim();
      if (val) obj[h.name] = val;
    }
    return obj;
  });

  const sampleParsedDates = dataRows.map((r) => {
    const raw = (r[suggestedMapping.dateCol] ?? '').trim();
    const parsedDate = parseFlexibleDate(raw, preferDMY, timezone);
    return parsedDate ? `${raw} -> ${parsedDate}` : `${raw || '(kosong)'} -> tidak terbaca`;
  });

  return {
    spreadsheetId: parsed.spreadsheetId,
    gid: parsed.gid,
    headers,
    suggestedMapping,
    sampleRows,
    sampleParsedDates
  };
}

export async function fetchGoogleSheetItems(
  connector: GoogleSheetConnectorConfig,
  timezone: string
): Promise<NormalizedItem[]> {
  const isPublished = (connector.url || '').includes('/spreadsheets/d/e/');
  const rows = await fetchCsvRows(connector.spreadsheetId, connector.gid, isPublished);
  if (rows.length <= 1) return [];

  const doneSet = new Set(
    (connector.mapping.doneValues.length > 0 ? connector.mapping.doneValues : DEFAULT_DONE_WORDS)
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean)
  );

  const normalizedStartFilter = connector.startDateFilter
    ? parseFlexibleDate(connector.startDateFilter, connector.preferDMY, timezone)
    : null;

  const items: NormalizedItem[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const title = (r[connector.mapping.titleCol] ?? '').trim();
    if (!title) continue;

    const rawDate = (r[connector.mapping.dateCol] ?? '').trim();
    const dueDate = parseFlexibleDate(rawDate, connector.preferDMY, timezone);
    if (!dueDate) continue;

    if (normalizedStartFilter && dueDate < normalizedStartFilter) {
      continue;
    }

    const status =
      connector.mapping.statusCol !== undefined
        ? (r[connector.mapping.statusCol] ?? '').trim()
        : '';

    const isDone = status ? doneSet.has(status.toLowerCase()) : false;

    let submittedDate: string | undefined;
    if (connector.mapping.submittedDateCol !== undefined) {
      const rawSub = (r[connector.mapping.submittedDateCol] ?? '').trim();
      submittedDate = parseFlexibleDate(rawSub, connector.preferDMY, timezone) ?? undefined;
    }

    const notes =
      connector.mapping.notesCol !== undefined
        ? (r[connector.mapping.notesCol] ?? '').trim() || undefined
        : undefined;

    const url =
      connector.mapping.urlCol !== undefined
        ? (r[connector.mapping.urlCol] ?? '').trim() || undefined
        : undefined;

    items.push({
      id: `${connector.id}:row-${i + 1}`,
      sourceId: connector.id,
      sourceName: connector.name,
      sourceType: 'google-sheet',
      title,
      dueDate,
      submittedDate,
      status,
      isDone,
      notes,
      url
    });
  }

  return items;
}
