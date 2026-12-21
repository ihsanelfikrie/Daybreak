import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsv, parseGoogleSheetUrl } from '../connectors/google-sheet.js';
import { parseIcalText } from '../connectors/ical.js';
import { extractNotionId } from '../connectors/notion.js';
import { bucketItems } from '../core/bucketing.js';
import { createDefaultConfig } from '../core/config.js';
import { diffDays, getWorkdayContext, parseFlexibleDate } from '../core/dates.js';
import type { NormalizedItem } from '../core/types.js';

test('Night-Owl workday rollover behaves accurately around 06:00 WITA', () => {
  // 2026-12-21 02:30 WITA (+08:00) == 2026-12-20 18:30 UTC
  const lateNight = new Date('2026-12-20T18:30:00Z');
  const ctxNight = getWorkdayContext(lateNight, 'Asia/Makassar', 6);
  assert.equal(ctxNight.calendarDate, '2026-12-21');
  assert.equal(ctxNight.workdayDate, '2026-12-20');
  assert.equal(ctxNight.isLateNightSession, true);

  // 2026-12-21 06:05 WITA (+08:00) == 2026-12-20 22:05 UTC
  const morning = new Date('2026-12-20T22:05:00Z');
  const ctxMorning = getWorkdayContext(morning, 'Asia/Makassar', 6);
  assert.equal(ctxMorning.calendarDate, '2026-12-21');
  assert.equal(ctxMorning.workdayDate, '2026-12-21');
  assert.equal(ctxMorning.isLateNightSession, false);
});

test('parseFlexibleDate parses ISO, DMY, MDY, and text dates', () => {
  assert.equal(parseFlexibleDate('2026-12-25', true), '2026-12-25');
  assert.equal(parseFlexibleDate('25/12/2026', true), '2026-12-25');
  assert.equal(parseFlexibleDate('05/03/2026', true), '2026-03-05');
  assert.equal(parseFlexibleDate('05/03/2026', false), '2026-05-03');
  assert.equal(parseFlexibleDate('25 Des 2026', true), '2026-12-25');
  assert.equal(parseFlexibleDate('Dec 25, 2026', true), '2026-12-25');
  assert.equal(diffDays('2026-12-25', '2026-12-21'), 4);
});

test('bucketItems separates overdue, today, radar, and detects fast-track', () => {
  const cfg = createDefaultConfig();
  cfg.timezone = 'Asia/Makassar';
  cfg.workdayRolloverHour = 6;
  cfg.radarDaysAhead = 4;
  cfg.urgentThresholdDays = 3;

  // 2026-12-21 10:00 WITA
  const now = new Date('2026-12-21T02:00:00Z');

  const items: NormalizedItem[] = [
    {
      id: '1',
      sourceId: 'n1',
      sourceName: 'Notion',
      sourceType: 'notion',
      title: 'Overdue Task',
      dueDate: '2026-12-19',
      status: 'In Progress',
      isDone: false
    },
    {
      id: '2',
      sourceId: 'n1',
      sourceName: 'Notion',
      sourceType: 'notion',
      title: 'Today Task',
      dueDate: '2026-12-21',
      status: 'Todo',
      isDone: false
    },
    {
      id: '3',
      sourceId: 's1',
      sourceName: 'Sheet',
      sourceType: 'google-sheet',
      title: 'Fast Track Order',
      dueDate: '2026-12-24',
      submittedDate: '2026-12-22',
      status: 'Open',
      isDone: false
    },
    {
      id: '4',
      sourceId: 's1',
      sourceName: 'Sheet',
      sourceType: 'google-sheet',
      title: 'Already Done',
      dueDate: '2026-12-18',
      status: 'Done',
      isDone: true
    }
  ];

  const res = bucketItems(items, [], cfg, now);
  assert.equal(res.overdue.length, 1);
  assert.equal(res.overdue[0].badge, 'H+2');
  assert.equal(res.today.length, 1);
  assert.equal(res.upcomingRadar.length, 1);
  assert.equal(res.upcomingRadar[0].badge, 'H-3');
  assert.equal(res.upcomingRadar[0].isUrgent, true);
  assert.ok(res.upcomingRadar[0].urgentReason?.includes('Fast Track'));
});

test('extractNotionId picks database ID and ignores ?v= view ID', () => {
  const url = 'https://www.notion.so/demo/Tracker-11112222333344445555666677778888?v=99999999999999999999999999999999';
  assert.equal(extractNotionId(url), '11112222-3333-4444-5555-666677778888');

  const raw = 'aaaabbbb-cccc-dddd-eeee-ffff00001111';
  assert.equal(extractNotionId(raw), 'aaaabbbb-cccc-dddd-eeee-ffff00001111');
});

test('parseGoogleSheetUrl and parseCsv handle gid and quoted fields', () => {
  const parsed = parseGoogleSheetUrl('https://docs.google.com/spreadsheets/d/19upoMjPGbE1hsZS_AnFO/edit#gid=1711866114');
  assert.deepEqual(parsed, { spreadsheetId: '19upoMjPGbE1hsZS_AnFO', gid: '1711866114' });

  const csv = '\uFEFFName,Date,Notes\r\n"Aina, S.Kom",25/12/2026,"Line 1\nLine ""2"""\r\n';
  const rows = parseCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][0], 'Aina, S.Kom');
  assert.equal(rows[1][2], 'Line 1\nLine "2"');
});

test('parseIcalText parses folded lines and UTC events', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'X-WR-CALNAME:Campus Schedule',
    'BEGIN:VEVENT',
    'UID:evt-1',
    'SUMMARY:Design Work',
    ' shop',
    'DTSTART:20261221T200000Z',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  // 2026-12-21T20:00:00Z is 2026-12-22 04:00 in Asia/Makassar (+08:00)
  const parsed = parseIcalText(ics, 'Asia/Makassar');
  assert.equal(parsed.calendarName, 'Campus Schedule');
  assert.equal(parsed.events.length, 1);
  assert.equal(parsed.events[0].title, 'Design Workshop');
  assert.equal(parsed.events[0].date, '2026-12-22');
});
