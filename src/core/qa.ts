import type { AuditResult, BucketedItem, DaybreakConfig, LocaleMode } from './types.js';

export type QuestionShortcutId =
  | 'done_today'
  | 'todo_today'
  | 'in_progress'
  | 'overdue'
  | 'priorities'
  | 'overview';

export interface QuestionShortcut {
  id: QuestionShortcutId;
  labelId: string;
  labelEn: string;
  promptId: string;
  promptEn: string;
}

export const QUESTION_SHORTCUTS: QuestionShortcut[] = [
  {
    id: 'done_today',
    labelId: 'Hari ini apa yang sudah?',
    labelEn: 'What have I finished today?',
    promptId: 'Hari ini apa saja pekerjaan yang sudah selesai?',
    promptEn: 'What tasks have I already completed today?'
  },
  {
    id: 'todo_today',
    labelId: 'Hari ini apa yang belum?',
    labelEn: 'What is still left today?',
    promptId: 'Hari ini apa saja pekerjaan yang belum selesai?',
    promptEn: 'What tasks scheduled for today are still unfinished?'
  },
  {
    id: 'in_progress',
    labelId: 'Hari ini apa yang kukerjakan?',
    labelEn: 'What am I working on today?',
    promptId: 'Hari ini apa yang sedang aku kerjakan atau fokuskan sekarang?',
    promptEn: 'What am I actively working on or supposed to focus on right now?'
  },
  {
    id: 'overdue',
    labelId: 'Apa pekerjaan yang tertinggal?',
    labelEn: 'What tasks are overdue?',
    promptId: 'Apa saja pekerjaan yang tertinggal dari hari-hari sebelumnya?',
    promptEn: 'What overdue tasks are carried over from previous days?'
  },
  {
    id: 'priorities',
    labelId: 'Apa yang paling mendesak?',
    labelEn: 'What should I prioritize first?',
    promptId: 'Dari semua tugas hari ini, tertinggal, dan radar mendatang, mana yang paling mendesak dan harus kukerjakan duluan?',
    promptEn: 'Across overdue, today, and upcoming radar, what is most urgent and should I tackle first?'
  }
];

function formatBulletList(items: BucketedItem[], limit = 20): string[] {
  const lines = items.slice(0, limit).map((i) => {
    const urgent = i.urgentReason ? ` [${i.urgentReason}]` : '';
    const status = i.status ? ` (${i.status})` : '';
    const note = i.notes ? ` — ${i.notes.slice(0, 90)}` : '';
    return `- [${i.badge} | ${i.prettyDate}] ${i.title}${status}${urgent} · ${i.sourceName}${note}`;
  });
  if (items.length > limit) {
    lines.push(`- ... (+${items.length - limit} more)`);
  }
  return lines;
}

export function buildAiContextMarkdown(audit: AuditResult, config: DaybreakConfig): string {
  const lines: string[] = [
    `# Daybreak Daily Work Context`,
    `- Active Workday: ${audit.prettyWorkdayDate} (${audit.workdayDate})${audit.isLateNightSession ? ' [Late-Night Session before rollover]' : ''}`,
    `- Calendar Date: ${audit.calendarDate} (${config.timezone})`,
    `- Workday Rollover Hour: ${String(config.workdayRolloverHour).padStart(2, '0')}:00`,
    `- Last Synced: ${audit.generatedAt}`,
    ''
  ];

  lines.push(`## 1. Completed Today (${audit.completedToday.length})`);
  lines.push(...(audit.completedToday.length ? formatBulletList(audit.completedToday) : ['- None']));
  lines.push('');

  lines.push(`## 2. Unfinished Today (${audit.today.length})`);
  lines.push(...(audit.today.length ? formatBulletList(audit.today) : ['- None']));
  lines.push('');

  lines.push(`## 3. Actively In Progress (${audit.inProgress.length})`);
  lines.push(...(audit.inProgress.length ? formatBulletList(audit.inProgress) : ['- None']));
  lines.push('');

  lines.push(`## 4. Overdue Backlog (${audit.overdue.length})`);
  lines.push(...(audit.overdue.length ? formatBulletList(audit.overdue) : ['- None']));
  lines.push('');

  lines.push(`## 5. Upcoming Radar Next ${config.radarDaysAhead} Days (${audit.upcomingRadar.length})`);
  lines.push(...(audit.upcomingRadar.length ? formatBulletList(audit.upcomingRadar) : ['- None']));

  const errs = audit.sourceStatuses.filter((s) => !s.ok);
  if (errs.length > 0) {
    lines.push('');
    lines.push(`## Source Warnings`);
    for (const e of errs) {
      lines.push(`- ${e.name}: ${e.error ?? 'Error'}`);
    }
  }

  return lines.join('\n');
}

export function detectShortcutFromText(input: string): QuestionShortcutId {
  const q = input.trim().toLowerCase();
  if (!q) return 'overview';
  if (q === 'done_today' || q === 'todo_today' || q === 'in_progress' || q === 'overdue' || q === 'priorities' || q === 'overview') {
    return q;
  }
  if (/tertinggal|overdue|telat|lewat|utang|backlog|missed|behind/.test(q)) {
    return 'overdue';
  }
  if (/sudah|selesai|kelar|beres|done|finished|completed/.test(q)) {
    return 'done_today';
  }
  if (/kukerjakan|dikerjakan|sedang|progress|working on|doing|fokus sekarang|fokus saat ini/.test(q)) {
    return 'in_progress';
  }
  if (/belum|sisa|unfinished|remaining|left|todo|pending/.test(q)) {
    return 'todo_today';
  }
  if (/prioritas|urgent|mepet|duluan|penting|fast.?track|radar|upcoming|mendatang/.test(q)) {
    return 'priorities';
  }
  return 'overview';
}

export function answerLocally(
  audit: AuditResult,
  queryOrShortcut: string,
  locale: LocaleMode
): { intent: QuestionShortcutId; answer: string } {
  const intent = detectShortcutFromText(queryOrShortcut);
  const isId = locale === 'id';

  const header = isId
    ? `Hari kerja aktif: ${audit.prettyWorkdayDate}${audit.isLateNightSession ? ' (Sesi Dini Hari)' : ''}`
    : `Active workday: ${audit.prettyWorkdayDate}${audit.isLateNightSession ? ' (Late-Night Session)' : ''}`;

  if (intent === 'done_today') {
    if (audit.completedToday.length === 0) {
      return {
        intent,
        answer: isId
          ? `${header}\n\nBelum ada tugas dengan jadwal hari ini yang tercatat selesai. Saat ini masih ada ${audit.today.length} tugas hari ini dan ${audit.overdue.length} tugas tertinggal.`
          : `${header}\n\nNo tasks due today are marked completed yet. You currently have ${audit.today.length} task(s) due today and ${audit.overdue.length} overdue.`
      };
    }
    return {
      intent,
      answer: [
        header,
        '',
        isId
          ? `Yang sudah selesai hari ini (${audit.completedToday.length}):`
          : `Completed today (${audit.completedToday.length}):`,
        ...formatBulletList(audit.completedToday)
      ].join('\n')
    };
  }

  if (intent === 'todo_today') {
    if (audit.today.length === 0) {
      const extra =
        audit.overdue.length > 0
          ? isId
            ? ` Tapi masih ada ${audit.overdue.length} tugas tertinggal dari hari sebelumnya yang perlu dicek.`
            : ` However, you still have ${audit.overdue.length} overdue task(s) from earlier days.`
          : '';
      return {
        intent,
        answer:
          (isId
            ? `${header}\n\nSemua jadwal khusus hari ini sudah beres (0 yang belum selesai).`
            : `${header}\n\nNo unfinished tasks specifically due today.`) + extra
      };
    }
    return {
      intent,
      answer: [
        header,
        '',
        isId
          ? `Yang belum selesai hari ini (${audit.today.length}):`
          : `Still unfinished for today (${audit.today.length}):`,
        ...formatBulletList(audit.today)
      ].join('\n')
    };
  }

  if (intent === 'in_progress') {
    const activeMap = new Map<string, BucketedItem>();
    for (const item of audit.inProgress) activeMap.set(item.id, item);
    for (const item of audit.today) activeMap.set(item.id, item);
    const activeList = Array.from(activeMap.values());

    if (activeList.length === 0) {
      return {
        intent,
        answer: isId
          ? `${header}\n\nBelum ada tugas berstatus sedang dikerjakan atau jatuh tempo hari ini.${audit.overdue.length ? ` Kamu bisa mulai nyicil ${audit.overdue.length} tugas tertinggal atau ${audit.upcomingRadar.length} agenda mendatang.` : ''}`
          : `${header}\n\nNo items are currently marked In Progress or due today.${audit.overdue.length ? ` You can tackle ${audit.overdue.length} overdue item(s) or ${audit.upcomingRadar.length} upcoming item(s).` : ''}`
      };
    }

    return {
      intent,
      answer: [
        header,
        '',
        isId
          ? `Yang perlu / sedang kamu kerjakan sekarang (${activeList.length}):`
          : `What you're working on / focusing on today (${activeList.length}):`,
        ...formatBulletList(activeList)
      ].join('\n')
    };
  }

  if (intent === 'overdue') {
    if (audit.overdue.length === 0) {
      return {
        intent,
        answer: isId
          ? `${header}\n\nBersih! Tidak ada pekerjaan yang tertinggal dari hari-hari sebelumnya.`
          : `${header}\n\nClean! There are no overdue tasks from previous days.`
      };
    }
    return {
      intent,
      answer: [
        header,
        '',
        isId
          ? `Pekerjaan yang tertinggal (${audit.overdue.length}):`
          : `Overdue tasks (${audit.overdue.length}):`,
        ...formatBulletList(audit.overdue)
      ].join('\n')
    };
  }

  if (intent === 'priorities') {
    const urgentItems = [
      ...audit.overdue,
      ...audit.today.filter((i) => i.isUrgent),
      ...audit.upcomingRadar.filter((i) => i.isUrgent)
    ];
    if (urgentItems.length === 0) {
      return {
        intent,
        answer: isId
          ? `${header}\n\nAman! Tidak ada tugas tertinggal maupun deadline mepet. Fokus saja ke ${audit.today.length} tugas hari ini dan ${audit.upcomingRadar.length} agenda mendatang.`
          : `${header}\n\nAll clear! No overdue or urgent deadlines right now. Focus on your ${audit.today.length} today item(s) and ${audit.upcomingRadar.length} upcoming item(s).`
      };
    }
    return {
      intent,
      answer: [
        header,
        '',
        isId
          ? `Prioritas paling mendesak (${urgentItems.length}):`
          : `Most urgent priorities (${urgentItems.length}):`,
        ...formatBulletList(urgentItems)
      ].join('\n')
    };
  }

  // Overview
  const lines = [
    header,
    '',
    isId
      ? `Ringkasan statusmu: Selesai hari ini ${audit.completedToday.length} | Belum hari ini ${audit.today.length} | Sedang dikerjakan ${audit.inProgress.length} | Tertinggal ${audit.overdue.length} | Radar mendatang ${audit.upcomingRadar.length}.`
      : `Status snapshot: Done today ${audit.completedToday.length} | Unfinished today ${audit.today.length} | In Progress ${audit.inProgress.length} | Overdue ${audit.overdue.length} | Upcoming ${audit.upcomingRadar.length}.`
  ];
  if (audit.overdue.length > 0) {
    lines.push('', isId ? 'Tertinggal:' : 'Overdue:', ...formatBulletList(audit.overdue, 5));
  }
  if (audit.today.length > 0) {
    lines.push('', isId ? 'Fokus Hari Ini:' : 'Due Today:', ...formatBulletList(audit.today, 5));
  }
  if (audit.inProgress.length > 0) {
    lines.push('', isId ? 'Sedang Dikerjakan:' : 'In Progress:', ...formatBulletList(audit.inProgress, 5));
  }
  if (audit.completedToday.length > 0) {
    lines.push('', isId ? 'Selesai Hari Ini:' : 'Completed Today:', ...formatBulletList(audit.completedToday, 5));
  }
  return { intent, answer: lines.join('\n') };
}
