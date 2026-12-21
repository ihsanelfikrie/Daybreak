import { parseFlexibleDate } from '../core/dates.js';
import { isSafeObjectKey, safeFetch, sanitizeTaskUrl } from '../core/security.js';
import type { JsonConnectorConfig, JsonMapping, NormalizedItem } from '../core/types.js';

export interface JsonInspectResult {
  resolvedArrayPath: string;
  fields: string[];
  suggestedMapping: JsonMapping;
  sampleRows: Array<Record<string, unknown>>;
  totalRecords: number;
}

const DEFAULT_DONE_WORDS = ['done', 'selesai', 'completed', 'complete', 'closed', 'true'];

function getByPath(obj: unknown, dotPath: string): unknown {
  if (!dotPath.trim()) return obj;
  let curr: unknown = obj;
  for (const part of dotPath.split('.')) {
    if (!isSafeObjectKey(part)) {
      return undefined;
    }
    if (
      curr &&
      typeof curr === 'object' &&
      !Array.isArray(curr) &&
      Object.prototype.hasOwnProperty.call(curr, part)
    ) {
      curr = (curr as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return curr;
}

function locateRecordArray(
  payload: unknown,
  explicitPath?: string
): { path: string; records: Array<Record<string, unknown>> } {
  if (explicitPath?.trim()) {
    const target = getByPath(payload, explicitPath.trim());
    if (Array.isArray(target)) {
      return {
        path: explicitPath.trim(),
        records: target.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      };
    }
    throw new Error(`Path JSON "${explicitPath}" bukan array.`);
  }

  if (Array.isArray(payload)) {
    return {
      path: '(root)',
      records: payload.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    };
  }

  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const candidate of ['data', 'items', 'results', 'records', 'rows', 'tasks', 'events']) {
      if (Array.isArray(obj[candidate])) {
        return {
          path: candidate,
          records: (obj[candidate] as unknown[]).filter(
            (r): r is Record<string, unknown> => Boolean(r && typeof r === 'object')
          )
        };
      }
    }
  }

  throw new Error('Tidak ditemukan array data di JSON tersebut. Isi Array Path secara manual jika bersarang.');
}

function guessJsonMapping(fields: string[]): JsonMapping {
  const pick = (re: RegExp, exclude?: string): string | undefined =>
    fields.find((f) => f !== exclude && re.test(f));

  const titleField = pick(/title|name|nama|subject|summary|task|judul/i) ?? fields[0] ?? 'title';
  const dateField =
    pick(/due|deadline|date|jadwal|tanggal|start|created_at/i, titleField) ??
    fields[1] ??
    fields[0] ??
    'date';
  const statusField = pick(/status|state|done|completed|stage/i);
  const notesField = pick(/note|desc|description|body|catatan/i);
  const urlField = pick(/url|link|html_url|href/i);
  const submittedDateField = pick(/created|submit/i, dateField);

  return {
    titleField,
    dateField,
    statusField,
    doneValues: ['done', 'completed', 'closed', 'selesai', 'true'],
    notesField,
    urlField,
    submittedDateField
  };
}

async function fetchJsonPayload(url: string, headers?: Record<string, string>): Promise<unknown> {
  if (!/^https?:\/\//i.test(url.trim())) {
    throw new Error('Link JSON harus diawali http:// atau https://.');
  }
  const res = await safeFetch(
    url.trim(),
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Daybreak/0.1 (+https://github.com/ihsanelfikrie/Daybreak)',
        ...(headers ?? {})
      }
    },
    { timeoutMs: 25000 }
  );
  if (!res.ok) {
    throw new Error(`JSON endpoint error (HTTP ${res.status}).`);
  }
  const text = await res.text();
  if (text.length > 10_000_000) {
    throw new Error('Respons JSON terlalu besar (> 10 MB).');
  }
  return JSON.parse(text) as unknown;
}

function collectFlattenedFields(
  obj: Record<string, unknown>,
  prefix = '',
  depth = 0
): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && depth < 2) {
      keys.push(...collectFlattenedFields(v as Record<string, unknown>, path, depth + 1));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

export async function inspectJsonUrl(
  url: string,
  arrayPath?: string,
  headers?: Record<string, string>
): Promise<JsonInspectResult> {
  const payload = await fetchJsonPayload(url, headers);
  const { path, records } = locateRecordArray(payload, arrayPath);
  const fieldsSet = new Set<string>();
  for (const r of records.slice(0, 10)) {
    for (const k of collectFlattenedFields(r)) {
      fieldsSet.add(k);
    }
  }
  const fields = Array.from(fieldsSet);
  if (fields.length === 0) {
    throw new Error('Array JSON ditemukan tetapi kosong (belum ada record).');
  }

  return {
    resolvedArrayPath: path,
    fields,
    suggestedMapping: guessJsonMapping(fields),
    sampleRows: records.slice(0, 3),
    totalRecords: records.length
  };
}

export async function fetchJsonItems(
  connector: JsonConnectorConfig,
  timezone: string
): Promise<NormalizedItem[]> {
  const payload = await fetchJsonPayload(connector.url, connector.headers);
  const { records } = locateRecordArray(payload, connector.arrayPath);
  const doneSet = new Set(
    (connector.mapping.doneValues.length > 0 ? connector.mapping.doneValues : DEFAULT_DONE_WORDS)
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean)
  );

  const items: NormalizedItem[] = [];
  records.forEach((rec, idx) => {
    const rawTitle = getByPath(rec, connector.mapping.titleField);
    const title = rawTitle !== undefined && rawTitle !== null ? String(rawTitle).trim() : '';
    if (!title) return;

    const dueDate = parseFlexibleDate(getByPath(rec, connector.mapping.dateField), true, timezone);
    if (!dueDate) return;

    const rawStatus = connector.mapping.statusField
      ? getByPath(rec, connector.mapping.statusField)
      : undefined;
    const status = rawStatus !== undefined && rawStatus !== null ? String(rawStatus).trim() : '';
    const isDone = status ? doneSet.has(status.toLowerCase()) : false;

    const submittedDate = connector.mapping.submittedDateField
      ? parseFlexibleDate(getByPath(rec, connector.mapping.submittedDateField), true, timezone) ?? undefined
      : undefined;

    const rawNotes = connector.mapping.notesField ? getByPath(rec, connector.mapping.notesField) : undefined;
    const rawUrl = connector.mapping.urlField ? getByPath(rec, connector.mapping.urlField) : undefined;

    items.push({
      id: `${connector.id}:${String(rec.id ?? idx)}`,
      sourceId: connector.id,
      sourceName: connector.name,
      sourceType: 'json',
      title,
      dueDate,
      submittedDate,
      status,
      isDone,
      notes: rawNotes ? String(rawNotes).trim() : undefined,
      url: rawUrl ? sanitizeTaskUrl(String(rawUrl)) : undefined
    });
  });

  return items;
}
