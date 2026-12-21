import { diffDays, formatPrettyDate, getWorkdayContext } from './dates.js';
import type {
  AuditResult,
  BucketedItem,
  DaybreakConfig,
  LocaleMode,
  NormalizedItem,
  SourceStatus
} from './types.js';

const MAX_DIGEST_ITEMS_PER_SECTION = 25;

export function buildSummaryText(
  audit: Omit<AuditResult, 'summaryText'>,
  locale: LocaleMode
): string {
  const isId = locale === 'id';
  const lines: string[] = [];

  lines.push(isId ? '*DAYBREAK — RADAR FOKUS HARIAN*' : '*DAYBREAK — DAILY FOCUS RADAR*');
  lines.push(
    (isId ? `Hari Kerja: ${audit.prettyWorkdayDate}` : `Workday: ${audit.prettyWorkdayDate}`) +
      (audit.isLateNightSession
        ? isId
          ? ' (Sesi Dini Hari)'
          : ' (Late-Night Session)'
        : '')
  );
  lines.push('');

  lines.push(
    isId
      ? `*TUGAS TERTINGGAL (${audit.overdue.length}):*`
      : `*OVERDUE BACKLOG (${audit.overdue.length}):*`
  );
  if (audit.overdue.length === 0) {
    lines.push(isId ? '• Bersih! Tidak ada utang tugas.' : '• Clean! No overdue tasks.');
  } else {
    for (const item of audit.overdue.slice(0, MAX_DIGEST_ITEMS_PER_SECTION)) {
      const urgentTag = item.isUrgent ? ' [URGENT]' : '';
      lines.push(
        `• [${item.badge} | ${item.prettyDate}]${urgentTag} ${item.title} (${item.sourceName})`
      );
      if (item.notes) {
        lines.push(`  ↳ ${item.notes.slice(0, 100)}`);
      }
    }
    if (audit.overdue.length > MAX_DIGEST_ITEMS_PER_SECTION) {
      const extra = audit.overdue.length - MAX_DIGEST_ITEMS_PER_SECTION;
      lines.push(isId ? `  … dan ${extra} tugas tertinggal lainnya.` : `  … and ${extra} more overdue tasks.`);
    }
  }

  lines.push('');
  lines.push(
    isId
      ? `*FOKUS HARI INI (${audit.today.length}):*`
      : `*TODAY'S FOCUS (${audit.today.length}):*`
  );
  if (audit.today.length === 0) {
    lines.push(
      isId
        ? '• Tidak ada jadwal jatuh tempo tepat hari ini.'
        : '• Nothing scheduled specifically for today.'
    );
  } else {
    for (const item of audit.today.slice(0, MAX_DIGEST_ITEMS_PER_SECTION)) {
      const urgentTag = item.isUrgent ? ' [URGENT]' : '';
      lines.push(
        `• [${item.badge}]${urgentTag} ${item.title} [${item.status || '-'}] (${item.sourceName})`
      );
      if (item.notes) {
        lines.push(`  ↳ ${item.notes.slice(0, 100)}`);
      }
    }
    if (audit.today.length > MAX_DIGEST_ITEMS_PER_SECTION) {
      const extra = audit.today.length - MAX_DIGEST_ITEMS_PER_SECTION;
      lines.push(isId ? `  … dan ${extra} tugas hari ini lainnya.` : `  … and ${extra} more tasks today.`);
    }
  }

  if (audit.upcomingRadar.length > 0) {
    lines.push('');
    lines.push(
      isId
        ? `*RADAR MENDATANG (${audit.upcomingRadar.length}):*`
        : `*UPCOMING RADAR (${audit.upcomingRadar.length}):*`
    );
    for (const item of audit.upcomingRadar.slice(0, MAX_DIGEST_ITEMS_PER_SECTION)) {
      const urgentNote = item.urgentReason ? ` — ${item.urgentReason}` : '';
      lines.push(
        `• [${item.badge} | ${item.prettyDate}] ${item.title} (${item.sourceName})${urgentNote}`
      );
    }
    if (audit.upcomingRadar.length > MAX_DIGEST_ITEMS_PER_SECTION) {
      const extra = audit.upcomingRadar.length - MAX_DIGEST_ITEMS_PER_SECTION;
      lines.push(isId ? `  … dan ${extra} agenda mendatang lainnya.` : `  … and ${extra} more upcoming items.`);
    }
  }

  if (audit.completedNear.length > 0) {
    lines.push('');
    const donePreview = audit.completedNear
      .slice(0, 5)
      .map((i) => `${i.title} (${i.prettyDate})`)
      .join(', ');
    lines.push(
      isId
        ? `Selesai terdekat: ${donePreview}`
        : `Completed near-term: ${donePreview}`
    );
  }

  const failedSources = audit.sourceStatuses.filter((s) => !s.ok);
  if (failedSources.length > 0) {
    lines.push('');
    lines.push(isId ? '*KONEKSI BERMASALAH:*' : '*SOURCE WARNINGS:*');
    for (const s of failedSources) {
      lines.push(`• ${s.name}: ${s.error ?? 'Unknown error'}`);
    }
  }

  return lines.join('\n');
}

export function bucketItems(
  items: NormalizedItem[],
  sourceStatuses: SourceStatus[],
  config: DaybreakConfig,
  now: Date = new Date()
): AuditResult {
  const ctx = getWorkdayContext(now, config.timezone, config.workdayRolloverHour);
  const overdue: BucketedItem[] = [];
  const today: BucketedItem[] = [];
  const inProgress: BucketedItem[] = [];
  const completedToday: BucketedItem[] = [];
  const upcomingRadar: BucketedItem[] = [];
  const completedNear: BucketedItem[] = [];

  const isInProgressStatus = (status: string): boolean =>
    /sedang|progress|working|doing|pekerjaan hari ini|active|dikerjakan|wip/i.test(status);

  for (const item of items) {
    if (!item.dueDate) {
      continue;
    }
    const diffWorkday = diffDays(item.dueDate, ctx.workdayDate);
    const diffCalendar = diffDays(item.dueDate, ctx.calendarDate);
    const prettyDate = formatPrettyDate(item.dueDate, config.language, true);

    if (item.isDone) {
      const doneItem: BucketedItem = {
        ...item,
        prettyDate,
        diffWorkday,
        diffCalendar,
        badge:
          diffWorkday === 0
            ? config.language === 'id'
              ? 'Hari Ini'
              : 'Today'
            : `H-${diffCalendar}`,
        isUrgent: false
      };
      if (diffWorkday === 0) {
        completedToday.push(doneItem);
      }
      if (diffCalendar >= 0 && diffCalendar <= config.radarDaysAhead) {
        completedNear.push(doneItem);
      }
      continue;
    }

    let isUrgent = diffCalendar <= config.urgentThresholdDays;
    let urgentReason: string | undefined;

    if (item.submittedDate) {
      const leadDays = diffDays(item.dueDate, item.submittedDate);
      if (leadDays <= config.urgentThresholdDays) {
        isUrgent = true;
        urgentReason =
          config.language === 'id'
            ? `Fast Track (Masuk H-${Math.max(0, leadDays)} sebelum deadline)`
            : `Fast Track (Submitted ${Math.max(0, leadDays)}d before deadline)`;
      }
    } else if (diffWorkday < 0) {
      urgentReason =
        config.language === 'id'
          ? `Terlambat ${Math.abs(diffWorkday)} hari`
          : `Overdue ${Math.abs(diffWorkday)}d`;
    } else if (diffCalendar >= 0 && diffCalendar <= config.urgentThresholdDays) {
      urgentReason =
        config.language === 'id'
          ? `Mepet (<= H-${config.urgentThresholdDays})`
          : `Due soon (<= ${config.urgentThresholdDays}d)`;
    }

    if (isInProgressStatus(item.status)) {
      const ipBadge =
        diffWorkday < 0
          ? `H+${Math.abs(diffWorkday)}`
          : diffWorkday === 0
          ? config.language === 'id'
            ? 'HARI INI'
            : 'TODAY'
          : `H-${diffCalendar}`;
      inProgress.push({
        ...item,
        prettyDate,
        diffWorkday,
        diffCalendar,
        badge: ipBadge,
        isUrgent,
        urgentReason
      });
    }

    if (diffWorkday < 0) {
      const daysLate = Math.abs(diffWorkday);
      overdue.push({
        ...item,
        prettyDate,
        diffWorkday,
        diffCalendar,
        badge: `H+${daysLate}`,
        isUrgent: true,
        urgentReason
      });
    } else if (diffWorkday === 0) {
      today.push({
        ...item,
        prettyDate,
        diffWorkday,
        diffCalendar,
        badge: config.language === 'id' ? 'HARI INI' : 'TODAY',
        isUrgent,
        urgentReason
      });
    } else if (diffCalendar >= 1 && diffCalendar <= config.radarDaysAhead) {
      upcomingRadar.push({
        ...item,
        prettyDate,
        diffWorkday,
        diffCalendar,
        badge: `H-${diffCalendar}`,
        isUrgent,
        urgentReason
      });
    }
  }

  overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
  today.sort((a, b) => Number(b.isUrgent) - Number(a.isUrgent) || a.title.localeCompare(b.title));
  inProgress.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
  completedToday.sort((a, b) => a.title.localeCompare(b.title));
  upcomingRadar.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
  completedNear.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const urgentCount =
    overdue.length +
    today.filter((i) => i.isUrgent).length +
    upcomingRadar.filter((i) => i.isUrgent).length;

  const partial: Omit<AuditResult, 'summaryText'> = {
    generatedAt: now.toISOString(),
    timezone: config.timezone,
    calendarDate: ctx.calendarDate,
    workdayDate: ctx.workdayDate,
    prettyWorkdayDate: formatPrettyDate(ctx.workdayDate, config.language, false),
    isLateNightSession: ctx.isLateNightSession,
    overdue,
    today,
    inProgress,
    completedToday,
    upcomingRadar,
    completedNear,
    urgentCount,
    sourceStatuses
  };

  return {
    ...partial,
    summaryText: buildSummaryText(partial, config.language)
  };
}
