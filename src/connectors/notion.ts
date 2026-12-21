import { addDaysToYMD, getWorkdayContext, parseFlexibleDate } from '../core/dates.js';
import { redactSensitiveText, sanitizeTaskUrl } from '../core/security.js';
import type { LocaleMode, NormalizedItem, NotionConnectorConfig, NotionMapping } from '../core/types.js';

const NOTION_VERSION = '2022-06-28';
const DEFAULT_DONE_WORDS = ['done', 'selesai', 'completed', 'complete', 'posted', 'closed', 'finished', 'archived', 'true'];

export interface NotionPropertySchema {
  name: string;
  type: string;
  options: string[];
}

export interface NotionInspectResult {
  databaseId: string;
  title: string;
  properties: NotionPropertySchema[];
  suggestedMapping: NotionMapping;
  sampleRows: Array<Record<string, string>>;
  discoveredFromPage?: boolean;
  availableChildDatabases?: Array<{ id: string; title: string }>;
}

export function formatUuid32(hex32: string): string {
  const clean = hex32.replace(/-/g, '').toLowerCase();
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20, 32)}`;
}

export function extractNotionId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Direct hyphenated UUID anywhere in raw input or query (?p=...)
  const uuidRegex = /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/;

  // 2. Try parsing as URL first so we grab the path ID, not ?v=<viewId>
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const pParam = parsed.searchParams.get('p');
      if (pParam) {
        const pUuid = pParam.match(uuidRegex);
        if (pUuid) return pUuid[0].toLowerCase();
        const pRuns = pParam.replace(/-/g, '').match(/[0-9a-fA-F]{32,}/g);
        if (pRuns && pRuns.length > 0) return formatUuid32(pRuns[pRuns.length - 1].slice(-32));
      }

      const pathUuid = parsed.pathname.match(uuidRegex);
      if (pathUuid) return pathUuid[0].toLowerCase();

      // Match 32-hex ID at the end of a Notion slug (handles slugs ending in hex characters)
      const segments = parsed.pathname.split('/').filter(Boolean);
      for (let i = segments.length - 1; i >= 0; i -= 1) {
        const hexRuns = segments[i].replace(/-/g, '').match(/[0-9a-fA-F]{32,}/g);
        if (hexRuns && hexRuns.length > 0) {
          return formatUuid32(hexRuns[hexRuns.length - 1].slice(-32));
        }
      }
    } catch {
      // Fallback to raw extraction below
    }
  }

  const rawUuid = trimmed.match(uuidRegex);
  if (rawUuid) return rawUuid[0].toLowerCase();

  const rawRuns = trimmed.replace(/-/g, '').match(/[0-9a-fA-F]{32,}/g);
  return rawRuns && rawRuns.length > 0 ? formatUuid32(rawRuns[rawRuns.length - 1].slice(-32)) : null;
}

function notionHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json'
  };
}

async function notionFetch<T>(
  endpoint: string,
  token: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(`https://api.notion.com/v1${endpoint}`, {
        method: options.method ?? 'GET',
        headers: notionHeaders(token),
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal
      });
      if ((res.status === 429 || res.status === 502 || res.status === 503) && attempt < maxAttempts) {
        const retrySec = Number(res.headers.get('retry-after') || '0');
        const delayMs = retrySec > 0 ? Math.min(10_000, retrySec * 1000) : attempt * 1200;
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }

      const text = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        json = {};
      }
      if (!res.ok) {
        const code = typeof json.code === 'string' ? json.code : String(res.status);
        const msg = typeof json.message === 'string' ? json.message : res.statusText;
        if (res.status === 401) {
          throw new Error('Notion Token tidak valid atau kedaluwarsa (401 Unauthorized).');
        }
        if (res.status === 404 || code === 'object_not_found') {
          throw new Error(
            'Database/Halaman Notion tidak ditemukan (404). Pastikan halaman sudah di-share ke Integration milikmu lewat menu "..." -> Connections.'
          );
        }
        throw new Error(`Notion API error (${code}): ${redactSensitiveText(msg, [token])}`);
      }
      return json as T;
    } catch (err) {
      if (attempt < maxAttempts && !(err instanceof Error && err.message.includes('Notion'))) {
        // Retry only transient network errors if needed
      }
      if (err instanceof Error) {
        throw new Error(redactSensitiveText(err.message, [token]));
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Notion API tidak merespons setelah beberapa percobaan.');
}

function extractRichTextPlain(arr: unknown): string {
  if (!Array.isArray(arr)) return '';
  return arr
    .map((part) => {
      if (part && typeof part === 'object') {
        const obj = part as Record<string, unknown>;
        if (typeof obj.plain_text === 'string') return obj.plain_text;
        const textObj = obj.text as Record<string, unknown> | undefined;
        if (textObj && typeof textObj.content === 'string') return textObj.content;
      }
      return '';
    })
    .join('')
    .trim();
}

export function extractNotionPropValue(prop: unknown): string {
  if (!prop || typeof prop !== 'object') return '';
  const p = prop as Record<string, unknown>;
  const type = typeof p.type === 'string' ? p.type : '';

  switch (type) {
    case 'title':
      return extractRichTextPlain(p.title);
    case 'rich_text':
      return extractRichTextPlain(p.rich_text);
    case 'date': {
      const d = p.date as Record<string, unknown> | null;
      return d && typeof d.start === 'string' ? d.start : '';
    }
    case 'select': {
      const s = p.select as Record<string, unknown> | null;
      return s && typeof s.name === 'string' ? s.name : '';
    }
    case 'status': {
      const s = p.status as Record<string, unknown> | null;
      return s && typeof s.name === 'string' ? s.name : '';
    }
    case 'multi_select': {
      const arr = Array.isArray(p.multi_select) ? p.multi_select : [];
      return arr
        .map((item) => (item && typeof item === 'object' ? String((item as Record<string, unknown>).name ?? '') : ''))
        .filter(Boolean)
        .join(', ');
    }
    case 'checkbox':
      return p.checkbox === true ? 'true' : 'false';
    case 'number':
      return typeof p.number === 'number' ? String(p.number) : '';
    case 'url':
      return typeof p.url === 'string' ? p.url : '';
    case 'email':
      return typeof p.email === 'string' ? p.email : '';
    case 'phone_number':
      return typeof p.phone_number === 'string' ? p.phone_number : '';
    case 'created_time':
      return typeof p.created_time === 'string' ? p.created_time : '';
    case 'last_edited_time':
      return typeof p.last_edited_time === 'string' ? p.last_edited_time : '';
    case 'formula': {
      const f = p.formula as Record<string, unknown> | null;
      if (!f) return '';
      if (typeof f.string === 'string') return f.string;
      if (typeof f.number === 'number') return String(f.number);
      if (typeof f.boolean === 'boolean') return String(f.boolean);
      if (f.date && typeof f.date === 'object') {
        return String((f.date as Record<string, unknown>).start ?? '');
      }
      return '';
    }
    case 'people': {
      const arr = Array.isArray(p.people) ? p.people : [];
      return arr
        .map((item) => (item && typeof item === 'object' ? String((item as Record<string, unknown>).name ?? '') : ''))
        .filter(Boolean)
        .join(', ');
    }
    case 'unique_id': {
      const u = p.unique_id as Record<string, unknown> | null;
      if (!u || typeof u.number !== 'number') return '';
      return u.prefix ? `${String(u.prefix)}-${u.number}` : String(u.number);
    }
    case 'rollup': {
      const r = p.rollup as Record<string, unknown> | null;
      if (!r) return '';
      if (r.type === 'number' && typeof r.number === 'number') return String(r.number);
      if (r.type === 'date' && r.date && typeof r.date === 'object') {
        return String((r.date as Record<string, unknown>).start ?? '');
      }
      if (r.type === 'array' && Array.isArray(r.array)) {
        return r.array.map((el) => extractNotionPropValue(el)).filter(Boolean).join(', ');
      }
      return '';
    }
    default:
      return '';
  }
}

function guessMapping(properties: NotionPropertySchema[]): NotionMapping {
  const titleProp = properties.find((p) => p.type === 'title')?.name ?? properties[0]?.name ?? 'Name';

  const dateCandidates = properties.filter((p) => p.type === 'date');
  const preferredDate =
    dateCandidates.find((p) => /jadwal|deadline|due|target|tanggal|date|schedule/i.test(p.name)) ??
    dateCandidates[0];

  const statusCandidates = properties.filter((p) =>
    ['status', 'select', 'checkbox'].includes(p.type)
  );
  const preferredStatus =
    statusCandidates.find((p) => /status|progres|progress|state|stage|done|selesai/i.test(p.name)) ??
    statusCandidates.find((p) => p.type === 'status') ??
    statusCandidates[0];

  let doneValues = ['Done', 'Selesai', 'Completed', 'Posted'];
  if (preferredStatus) {
    if (preferredStatus.type === 'checkbox') {
      doneValues = ['true'];
    } else if (preferredStatus.options.length > 0) {
      const matched = preferredStatus.options.filter((opt) =>
        DEFAULT_DONE_WORDS.some((w) => opt.toLowerCase().includes(w))
      );
      if (matched.length > 0) {
        doneValues = matched;
      }
    }
  }

  const priorityProp = properties.find(
    (p) => ['select', 'status'].includes(p.type) && /prio|prioritas|urgency/i.test(p.name)
  )?.name;

  const notesProp = properties.find(
    (p) => p.type === 'rich_text' && /catatan|note|brief|desc|keterangan/i.test(p.name)
  )?.name;

  const submittedDateProp = properties.find(
    (p) =>
      ['date', 'created_time'].includes(p.type) &&
      p.name !== preferredDate?.name &&
      /submit|form|masuk|created|order/i.test(p.name)
  )?.name;

  const statusPropType =
    preferredStatus && ['status', 'select', 'checkbox'].includes(preferredStatus.type)
      ? (preferredStatus.type as 'status' | 'select' | 'checkbox')
      : undefined;

  return {
    titleProp,
    dateProp: preferredDate?.name ?? '',
    statusProp: preferredStatus?.name,
    statusPropType,
    doneValues,
    priorityProp,
    notesProp,
    submittedDateProp
  };
}

interface RawNotionDatabase {
  id: string;
  title?: unknown;
  properties?: Record<string, Record<string, unknown>>;
}

interface RawNotionBlockList {
  results?: Array<{
    id: string;
    type: string;
    child_database?: { title?: string };
    link_to_page?: { type?: string; database_id?: string };
  }>;
}

interface RawNotionQueryResponse {
  results?: Array<{
    id: string;
    url?: string;
    created_time?: string;
    properties?: Record<string, unknown>;
  }>;
  has_more?: boolean;
  next_cursor?: string | null;
}

export async function inspectNotionLink(
  token: string,
  linkOrId: string
): Promise<NotionInspectResult> {
  if (!token.trim()) {
    throw new Error('Notion Integration Token wajib diisi.');
  }
  const extractedId = extractNotionId(linkOrId);
  if (!extractedId) {
    throw new Error('Link atau ID database Notion tidak valid. Tempel link langsung dari halaman database Notion.');
  }

  let dbId = extractedId;
  let discoveredFromPage = false;
  let availableChildDatabases: Array<{ id: string; title: string }> | undefined;
  let dbMeta: RawNotionDatabase;

  try {
    dbMeta = await notionFetch<RawNotionDatabase>(`/databases/${dbId}`, token);
  } catch (err) {
    // If the user pasted a Notion Page link containing an inline database, discover child_database blocks automatically!
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('404') || msg.includes('object_not_found') || msg.includes('validation_error')) {
      try {
        const blocks = await notionFetch<RawNotionBlockList>(`/blocks/${extractedId}/children?page_size=50`, token);
        const childDbs: Array<{ id: string; title: string }> = [];
        for (const b of blocks.results ?? []) {
          if (b.type === 'child_database') {
            childDbs.push({ id: b.id, title: b.child_database?.title || 'Untitled Database' });
          } else if (b.type === 'link_to_page' && b.link_to_page?.type === 'database_id' && b.link_to_page.database_id) {
            childDbs.push({ id: b.link_to_page.database_id, title: 'Linked Database' });
          }
        }

        if (childDbs.length === 0) {
          throw err;
        }
        discoveredFromPage = true;
        availableChildDatabases = childDbs;
        dbId = childDbs[0].id;
        dbMeta = await notionFetch<RawNotionDatabase>(`/databases/${dbId}`, token);
      } catch {
        throw err;
      }
    } else {
      throw err;
    }
  }

  const dbTitle = extractRichTextPlain(dbMeta.title) || 'Untitled Notion Database';
  const rawProps = dbMeta.properties ?? {};
  const properties: NotionPropertySchema[] = Object.entries(rawProps).map(([name, meta]) => {
    const type = typeof meta.type === 'string' ? meta.type : 'unknown';
    let options: string[] = [];
    if (type === 'select' && meta.select && typeof meta.select === 'object') {
      const opts = (meta.select as { options?: Array<{ name?: string }> }).options ?? [];
      options = opts.map((o) => o.name ?? '').filter(Boolean);
    } else if (type === 'status' && meta.status && typeof meta.status === 'object') {
      const opts = (meta.status as { options?: Array<{ name?: string }> }).options ?? [];
      options = opts.map((o) => o.name ?? '').filter(Boolean);
    }
    return { name, type, options };
  });

  const suggestedMapping = guessMapping(properties);

  const preview = await notionFetch<RawNotionQueryResponse>(`/databases/${dbId}/query`, token, {
    method: 'POST',
    body: { page_size: 3 }
  });

  const sampleRows = (preview.results ?? []).map((page) => {
    const row: Record<string, string> = {};
    for (const [k, v] of Object.entries(page.properties ?? {})) {
      const val = extractNotionPropValue(v);
      if (val) row[k] = val;
    }
    return row;
  });

  return {
    databaseId: dbId,
    title: dbTitle,
    properties,
    suggestedMapping,
    sampleRows,
    discoveredFromPage,
    availableChildDatabases
  };
}

export async function fetchNotionItems(
  connector: NotionConnectorConfig,
  globalToken: string,
  timezone: string
): Promise<NormalizedItem[]> {
  const token = (connector.token || globalToken || '').trim();
  if (!token) {
    throw new Error(`Token Notion belum diisi untuk "${connector.name}".`);
  }

  const items: NormalizedItem[] = [];
  let cursor: string | undefined;
  let pagesFetched = 0;
  const maxPages = 10;

  while (pagesFetched < maxPages) {
    const payload: Record<string, unknown> = {
      page_size: 100,
      sorts: [{ timestamp: 'last_edited_time', direction: 'descending' }]
    };
    if (cursor) {
      payload.start_cursor = cursor;
    }

    const res = await notionFetch<RawNotionQueryResponse>(
      `/databases/${connector.databaseId}/query`,
      token,
      { method: 'POST', body: payload }
    );

    for (const page of res.results ?? []) {
      const props = page.properties ?? {};
      const title = extractNotionPropValue(props[connector.mapping.titleProp]);
      if (!title) continue;

      const rawDue = connector.mapping.dateProp
        ? extractNotionPropValue(props[connector.mapping.dateProp])
        : '';
      const dueDate = parseFlexibleDate(rawDue, true, timezone);
      if (!dueDate) continue;

      const status = connector.mapping.statusProp
        ? extractNotionPropValue(props[connector.mapping.statusProp])
        : '';

      const doneList = connector.mapping.doneValues.map((v) => v.trim().toLowerCase()).filter(Boolean);
      const isDone = status ? doneList.includes(status.trim().toLowerCase()) : false;

      const priority = connector.mapping.priorityProp
        ? extractNotionPropValue(props[connector.mapping.priorityProp])
        : undefined;
      const notes = connector.mapping.notesProp
        ? extractNotionPropValue(props[connector.mapping.notesProp])
        : undefined;

      let submittedDate: string | undefined;
      if (connector.mapping.submittedDateProp) {
        const rawSub = extractNotionPropValue(props[connector.mapping.submittedDateProp]);
        submittedDate = parseFlexibleDate(rawSub, true, timezone) ?? undefined;
      }

      items.push({
        id: `${connector.id}:${page.id}`,
        externalId: page.id,
        actionable: true,
        sourceId: connector.id,
        sourceName: connector.name,
        sourceType: 'notion',
        title,
        dueDate,
        submittedDate,
        status,
        isDone,
        priority: priority || undefined,
        notes: notes || undefined,
        url: sanitizeTaskUrl(page.url)
      });
    }

    pagesFetched += 1;
    if (!res.has_more || !res.next_cursor) {
      break;
    }
    cursor = res.next_cursor;
  }

  return items;
}

async function resolveStatusPropType(
  connector: NotionConnectorConfig,
  token: string
): Promise<'status' | 'select' | 'checkbox'> {
  if (connector.mapping.statusPropType) {
    return connector.mapping.statusPropType;
  }
  if (!connector.mapping.statusProp) {
    return 'select';
  }
  const dbMeta = await notionFetch<RawNotionDatabase>(`/databases/${connector.databaseId}`, token);
  const propMeta = dbMeta.properties?.[connector.mapping.statusProp];
  const pType = typeof propMeta?.type === 'string' ? propMeta.type : 'select';
  if (pType === 'status' || pType === 'checkbox' || pType === 'select') {
    return pType;
  }
  return 'select';
}

export async function markNotionPageDone(
  connector: NotionConnectorConfig,
  globalToken: string,
  pageId: string
): Promise<void> {
  const token = (connector.token || globalToken || '').trim();
  if (!token) throw new Error('Notion Token belum diisi.');
  if (!connector.mapping.statusProp) {
    throw new Error(`Konektor "${connector.name}" belum memetakan kolom Status.`);
  }

  const propType = await resolveStatusPropType(connector, token);
  const doneValue = connector.mapping.doneValues[0] || 'Done';
  const propPayload =
    propType === 'checkbox'
      ? { checkbox: true }
      : propType === 'status'
      ? { status: { name: doneValue } }
      : { select: { name: doneValue } };

  await notionFetch(`/pages/${pageId}`, token, {
    method: 'PATCH',
    body: {
      properties: {
        [connector.mapping.statusProp]: propPayload
      }
    }
  });
}

export async function rescheduleNotionPage(
  connector: NotionConnectorConfig,
  globalToken: string,
  pageId: string,
  newYmd: string
): Promise<void> {
  const token = (connector.token || globalToken || '').trim();
  if (!token) throw new Error('Notion Token belum diisi.');
  if (!connector.mapping.dateProp) {
    throw new Error(`Konektor "${connector.name}" belum memetakan kolom Tanggal.`);
  }

  await notionFetch(`/pages/${pageId}`, token, {
    method: 'PATCH',
    body: {
      properties: {
        [connector.mapping.dateProp]: {
          date: { start: newYmd }
        }
      }
    }
  });
}

export async function createNotionStarterDatabase(
  token: string,
  parentPageUrlOrId: string,
  locale: LocaleMode = 'id',
  timezone = 'UTC'
): Promise<{
  databaseId: string;
  url: string;
  title: string;
  mapping: NotionMapping;
}> {
  if (!token.trim()) {
    throw new Error('Notion Integration Token wajib diisi.');
  }
  const pageId = extractNotionId(parentPageUrlOrId);
  if (!pageId) {
    throw new Error('Link halaman Notion induk tidak valid.');
  }

  const isId = locale === 'id';
  const dbTitle = isId ? 'Daybreak — Command Center' : 'Daybreak — Task Command Center';
  const titleProp = isId ? 'Tugas' : 'Task';
  const dateProp = isId ? 'Jadwal' : 'Due Date';
  const statusProp = 'Status';
  const prioProp = isId ? 'Prioritas' : 'Priority';
  const notesProp = isId ? 'Catatan' : 'Notes';

  const statusTodo = isId ? 'Belum Selesai' : 'Todo';
  const statusDoing = isId ? 'Sedang Dikerjakan' : 'In Progress';
  const statusDone = isId ? 'Selesai' : 'Done';

  const createdDb = await notionFetch<{ id: string; url?: string }>('/databases', token, {
    method: 'POST',
    body: {
      parent: { type: 'page_id', page_id: pageId },
      title: [{ type: 'text', text: { content: dbTitle } }],
      properties: {
        [titleProp]: { title: {} },
        [dateProp]: { date: {} },
        [statusProp]: {
          select: {
            options: [
              { name: statusTodo, color: 'gray' },
              { name: statusDoing, color: 'blue' },
              { name: statusDone, color: 'green' }
            ]
          }
        },
        [prioProp]: {
          select: {
            options: [
              { name: isId ? 'Tinggi' : 'High', color: 'red' },
              { name: isId ? 'Sedang' : 'Medium', color: 'yellow' },
              { name: isId ? 'Rendah' : 'Low', color: 'default' }
            ]
          }
        },
        [notesProp]: { rich_text: {} }
      }
    }
  });

  const ctx = getWorkdayContext(new Date(), timezone, 6);
  const sampleItems = [
    {
      title: isId ? 'Coba klik ✓ Selesai di Daybreak' : 'Try clicking ✓ Done inside Daybreak',
      date: ctx.workdayDate,
      status: statusDoing,
      notes: isId ? 'Database ini dibuat otomatis oleh Daybreak.' : 'Auto-created starter task by Daybreak.'
    },
    {
      title: isId ? 'Jadwal contoh H-2 (Mendatang)' : 'Sample upcoming task (+2d)',
      date: addDaysToYMD(ctx.calendarDate, 2),
      status: statusTodo,
      notes: ''
    }
  ];

  for (const s of sampleItems) {
    await notionFetch('/pages', token, {
      method: 'POST',
      body: {
        parent: { database_id: createdDb.id },
        properties: {
          [titleProp]: { title: [{ text: { content: s.title } }] },
          [dateProp]: { date: { start: s.date } },
          [statusProp]: { select: { name: s.status } },
          ...(s.notes ? { [notesProp]: { rich_text: [{ text: { content: s.notes } }] } } : {})
        }
      }
    }).catch(() => {});
  }

  return {
    databaseId: createdDb.id,
    url: createdDb.url ?? `https://www.notion.so/${createdDb.id.replace(/-/g, '')}`,
    title: dbTitle,
    mapping: {
      titleProp,
      dateProp,
      statusProp,
      statusPropType: 'select',
      doneValues: [statusDone],
      priorityProp: prioProp,
      notesProp
    }
  };
}
