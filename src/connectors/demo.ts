import fs from 'node:fs';
import path from 'node:path';
import { ensureDataDir, getDataDir } from '../core/config.js';
import { addDaysToYMD, getWorkdayContext } from '../core/dates.js';
import type { DemoConnectorConfig, LocaleMode, NormalizedItem } from '../core/types.js';

interface DemoRecord {
  id: string;
  title: string;
  dueDate: string;
  submittedDate?: string;
  status: string;
  isDone: boolean;
  priority?: string;
  notes?: string;
}

function getDemoStorePath(): string {
  return path.join(ensureDataDir(), 'demo_items.json');
}

export function seedDemoItems(timezone: string, locale: LocaleMode = 'id', force = false): DemoRecord[] {
  const storePath = getDemoStorePath();
  if (!force && fs.existsSync(storePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8')) as DemoRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // Regenerate below
    }
  }

  const ctx = getWorkdayContext(new Date(), timezone, 6);
  const isId = locale === 'id';
  const records: DemoRecord[] = [
    {
      id: 'demo-1',
      title: isId ? 'Balas pesan penting pagi ini' : 'Reply to key messages this morning',
      dueDate: ctx.workdayDate,
      status: isId ? 'Selesai' : 'Done',
      isDone: true,
      notes: isId ? 'Contoh tugas selesai hari ini' : 'Sample completed task for today'
    },
    {
      id: 'demo-2',
      title: isId ? 'Finalisasi konsep proyek minggu ini' : 'Finalize this week project outline',
      dueDate: ctx.workdayDate,
      status: isId ? 'Belum Selesai' : 'Todo',
      isDone: false,
      priority: isId ? 'Tinggi' : 'High',
      notes: isId ? 'Coba klik ✓ Selesai atau +1h Besok!' : 'Try clicking ✓ Done or +1d Tomorrow!'
    },
    {
      id: 'demo-3',
      title: isId ? 'Cicil revisi materi presentasi' : 'Draft presentation slides',
      dueDate: addDaysToYMD(ctx.calendarDate, 1),
      status: isId ? 'Sedang Dikerjakan' : 'In Progress',
      isDone: false,
      notes: isId ? 'Muncul di shortcut "Apa yang kukerjakan?"' : 'Surfaced in "What am I working on?"'
    },
    {
      id: 'demo-4',
      title: isId ? 'Tagihan / laporan tertinggal' : 'Overdue weekly report',
      dueDate: addDaysToYMD(ctx.workdayDate, -2),
      status: isId ? 'Pending' : 'Pending',
      isDone: false,
      notes: isId ? 'Contoh tugas H+2 terlambat' : 'Sample overdue H+2 task'
    },
    {
      id: 'demo-5',
      title: isId ? 'Request klien dadakan (Fast Track)' : 'Urgent client request (Fast Track)',
      dueDate: addDaysToYMD(ctx.calendarDate, 2),
      submittedDate: ctx.calendarDate,
      status: isId ? 'Terjadwal' : 'Scheduled',
      isDone: false,
      notes: isId ? 'Masuk hari ini untuk H-2' : 'Submitted today for 2 days from now'
    }
  ];

  fs.writeFileSync(storePath, JSON.stringify(records, null, 2), { encoding: 'utf-8', mode: 0o600 });
  return records;
}

export function clearDemoItems(): void {
  const storePath = path.join(getDataDir(), 'demo_items.json');
  if (fs.existsSync(storePath)) {
    fs.unlinkSync(storePath);
  }
}

export function fetchDemoItems(
  connector: DemoConnectorConfig,
  timezone: string,
  locale: LocaleMode
): NormalizedItem[] {
  const records = seedDemoItems(timezone, locale, false);
  return records.map((r) => ({
    id: `${connector.id}:${r.id}`,
    externalId: r.id,
    actionable: true,
    sourceId: connector.id,
    sourceName: connector.name,
    sourceType: 'demo',
    title: r.title,
    dueDate: r.dueDate,
    submittedDate: r.submittedDate,
    status: r.status,
    isDone: r.isDone,
    priority: r.priority,
    notes: r.notes
  }));
}

export function mutateDemoItem(
  itemId: string,
  action: 'done' | 'tomorrow',
  locale: LocaleMode,
  timezone: string
): void {
  const records = seedDemoItems(timezone, locale, false);
  const target = records.find((r) => r.id === itemId);
  if (!target) {
    throw new Error('Item demo tidak ditemukan.');
  }
  if (action === 'done') {
    target.isDone = true;
    target.status = locale === 'id' ? 'Selesai' : 'Done';
  } else {
    target.dueDate = addDaysToYMD(target.dueDate, 1);
  }
  fs.writeFileSync(getDemoStorePath(), JSON.stringify(records, null, 2), { encoding: 'utf-8', mode: 0o600 });
}
