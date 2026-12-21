import { EventEmitter } from 'node:events';
import { fetchAllConnectors } from '../connectors/index.js';
import { dispatchNotifications, type NotificationDeliveryResult } from '../notifiers/index.js';
import { bucketItems } from './bucketing.js';
import { loadConfig, loadState, saveAuditSnapshots, saveState } from './config.js';
import { getWorkdayContext } from './dates.js';
import type { AuditResult } from './types.js';

export interface SyncRunResult {
  audit: AuditResult;
  deliveries: NotificationDeliveryResult[];
}

function hhmmToMinutes(hhmm: string): number | null {
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export class DaybreakScheduler extends EventEmitter {
  private timer: NodeJS.Timeout | null = null;
  private activeSyncPromise: Promise<SyncRunResult> | null = null;

  async runSync(options: { notify?: boolean; slotKey?: string } = {}): Promise<SyncRunResult> {
    if (this.activeSyncPromise) {
      if (!options.notify) {
        return this.activeSyncPromise;
      }
      await this.activeSyncPromise.catch(() => {});
    }

    const runPromise = this.executeSync(options);
    this.activeSyncPromise = runPromise;
    try {
      return await runPromise;
    } finally {
      if (this.activeSyncPromise === runPromise) {
        this.activeSyncPromise = null;
      }
    }
  }

  private async executeSync(options: { notify?: boolean; slotKey?: string }): Promise<SyncRunResult> {
    this.emit('log', 'Running source sync...');

    const config = loadConfig();
    const { items, sourceStatuses } = await fetchAllConnectors(config);
    const audit = bucketItems(items, sourceStatuses, config, new Date());
    saveAuditSnapshots(audit);

    let deliveries: NotificationDeliveryResult[] = [];
    if (options.notify) {
      deliveries = await dispatchNotifications(audit, config);
      const anySuccess = deliveries.some((d) => d.ok);
      if (options.slotKey && anySuccess) {
        const state = loadState();
        state.lastSentBySlot[options.slotKey] = new Date().toISOString();
        const cutoffMs = Date.now() - 30 * 86_400_000;
        for (const [k, iso] of Object.entries(state.lastSentBySlot)) {
          const ts = Date.parse(iso);
          if (!Number.isNaN(ts) && ts < cutoffMs) {
            delete state.lastSentBySlot[k];
          }
        }
        state.lastAuditAt = audit.generatedAt;
        saveState(state);
      }
    } else {
      const state = loadState();
      state.lastAuditAt = audit.generatedAt;
      saveState(state);
    }

    this.emit('audit', { audit, deliveries });
    return { audit, deliveries };
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, 60_000);
    // Run an initial check 5s after startup for missed schedule catch-up
    setTimeout(() => {
      void this.tick();
    }, 5_000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async tick(now: Date = new Date()): Promise<void> {
    if (this.activeSyncPromise) return;
    const config = loadConfig();
    if (config.connectors.filter((c) => c.enabled).length === 0) {
      return;
    }
    const anyNotifierEnabled =
      config.notifiers.whatsapp.enabled ||
      config.notifiers.telegram.enabled ||
      config.notifiers.desktop.enabled;
    if (!anyNotifierEnabled) {
      return;
    }

    const ctx = getWorkdayContext(now, config.timezone, config.workdayRolloverHour);
    const nowMinutes = ctx.hour * 60 + ctx.minute;
    const state = loadState();

    for (const rawTime of config.scheduleTimes) {
      const targetMin = hhmmToMinutes(rawTime);
      if (targetMin === null) continue;

      const slotKey = `${ctx.workdayDate}_${rawTime}`;
      if (state.lastSentBySlot[slotKey]) {
        continue;
      }

      const rolloverMin = Math.max(0, Math.min(11, config.workdayRolloverHour)) * 60;
      const toWorkdayMinutes = (mins: number) => (mins < rolloverMin ? mins + 1440 : mins);
      const delta = toWorkdayMinutes(nowMinutes) - toWorkdayMinutes(targetMin);
      const maxWindow = Math.max(1, config.missedCatchupMinutes);
      const isDue = delta >= 0 && delta <= maxWindow;

      if (isDue) {
        this.emit('log', `Jadwal pengingat ${rawTime} aktif (slot ${slotKey}).`);
        try {
          await this.runSync({ notify: true, slotKey });
        } catch (err) {
          this.emit('log', `Gagal menjalankan jadwal ${rawTime}: ${err instanceof Error ? err.message : String(err)}`);
        }
        break;
      }
    }
  }
}

export const scheduler = new DaybreakScheduler();
