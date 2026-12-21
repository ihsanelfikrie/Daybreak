import type { AuditResult, DaybreakConfig } from '../core/types.js';
import { sendDesktopNotification } from './desktop.js';
import { sendTelegramMessage } from './telegram.js';
import { whatsappService } from './whatsapp.js';

export interface NotificationDeliveryResult {
  channel: 'whatsapp' | 'telegram' | 'desktop';
  ok: boolean;
  error?: string;
}

export async function dispatchNotifications(
  audit: AuditResult,
  config: DaybreakConfig
): Promise<NotificationDeliveryResult[]> {
  const results: NotificationDeliveryResult[] = [];

  if (config.notifiers.whatsapp.enabled) {
    try {
      await whatsappService.sendText(
        config.notifiers.whatsapp.targetPhone,
        config.notifiers.whatsapp.defaultCountryCode,
        audit.summaryText
      );
      results.push({ channel: 'whatsapp', ok: true });
    } catch (err) {
      results.push({
        channel: 'whatsapp',
        ok: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  if (config.notifiers.telegram.enabled) {
    try {
      await sendTelegramMessage(
        config.notifiers.telegram.botToken,
        config.notifiers.telegram.chatId,
        audit.summaryText
      );
      results.push({ channel: 'telegram', ok: true });
    } catch (err) {
      results.push({
        channel: 'telegram',
        ok: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  if (config.notifiers.desktop.enabled) {
    try {
      const isId = config.language === 'id';
      const title = isId ? 'Daybreak — Fokus Harian' : 'Daybreak — Daily Focus';
      const body = isId
        ? `Tertinggal: ${audit.overdue.length} | Hari Ini: ${audit.today.length} | Radar: ${audit.upcomingRadar.length}`
        : `Overdue: ${audit.overdue.length} | Today: ${audit.today.length} | Upcoming: ${audit.upcomingRadar.length}`;
      await sendDesktopNotification(title, body);
      results.push({ channel: 'desktop', ok: true });
    } catch (err) {
      results.push({
        channel: 'desktop',
        ok: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  return results;
}
