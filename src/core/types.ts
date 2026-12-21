export type LocaleMode = 'id' | 'en';

export type ConnectorType = 'notion' | 'google-sheet' | 'ical' | 'json';

export interface NotionMapping {
  titleProp: string;
  dateProp: string;
  statusProp?: string;
  doneValues: string[];
  priorityProp?: string;
  notesProp?: string;
  submittedDateProp?: string;
}

export interface NotionConnectorConfig {
  id: string;
  type: 'notion';
  name: string;
  enabled: boolean;
  url: string;
  databaseId: string;
  token?: string;
  mapping: NotionMapping;
}

export interface GoogleSheetMapping {
  titleCol: number;
  dateCol: number;
  statusCol?: number;
  doneValues: string[];
  submittedDateCol?: number;
  notesCol?: number;
  urlCol?: number;
}

export interface GoogleSheetConnectorConfig {
  id: string;
  type: 'google-sheet';
  name: string;
  enabled: boolean;
  url: string;
  spreadsheetId: string;
  gid?: string;
  preferDMY: boolean;
  startDateFilter?: string;
  mapping: GoogleSheetMapping;
}

export interface IcalConnectorConfig {
  id: string;
  type: 'ical';
  name: string;
  enabled: boolean;
  url: string;
}

export interface JsonMapping {
  titleField: string;
  dateField: string;
  statusField?: string;
  doneValues: string[];
  notesField?: string;
  urlField?: string;
  submittedDateField?: string;
}

export interface JsonConnectorConfig {
  id: string;
  type: 'json';
  name: string;
  enabled: boolean;
  url: string;
  arrayPath?: string;
  headers?: Record<string, string>;
  mapping: JsonMapping;
}

export type ConnectorConfig =
  | NotionConnectorConfig
  | GoogleSheetConnectorConfig
  | IcalConnectorConfig
  | JsonConnectorConfig;

export interface NotifierConfig {
  whatsapp: {
    enabled: boolean;
    targetPhone: string;
    defaultCountryCode: string;
  };
  telegram: {
    enabled: boolean;
    botToken: string;
    chatId: string;
  };
  desktop: {
    enabled: boolean;
  };
}

export type AiProviderType = 'local' | 'openai' | 'anthropic' | 'gemini' | 'ollama';

export interface AiConfig {
  provider: AiProviderType;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface DaybreakConfig {
  version: number;
  language: LocaleMode;
  timezone: string;
  workdayRolloverHour: number;
  radarDaysAhead: number;
  urgentThresholdDays: number;
  scheduleTimes: string[];
  missedCatchupMinutes: number;
  notionToken: string;
  connectors: ConnectorConfig[];
  notifiers: NotifierConfig;
  ai: AiConfig;
}

export interface DaybreakState {
  lastSentBySlot: Record<string, string>;
  lastAuditAt?: string;
}

export interface NormalizedItem {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceType: ConnectorType;
  title: string;
  dueDate: string;
  submittedDate?: string;
  status: string;
  isDone: boolean;
  priority?: string;
  notes?: string;
  url?: string;
}

export interface BucketedItem extends NormalizedItem {
  prettyDate: string;
  diffWorkday: number;
  diffCalendar: number;
  badge: string;
  isUrgent: boolean;
  urgentReason?: string;
}

export interface SourceStatus {
  id: string;
  name: string;
  type: ConnectorType;
  ok: boolean;
  count: number;
  error?: string;
}

export interface AuditResult {
  generatedAt: string;
  timezone: string;
  calendarDate: string;
  workdayDate: string;
  prettyWorkdayDate: string;
  isLateNightSession: boolean;
  overdue: BucketedItem[];
  today: BucketedItem[];
  inProgress: BucketedItem[];
  completedToday: BucketedItem[];
  upcomingRadar: BucketedItem[];
  completedNear: BucketedItem[];
  urgentCount: number;
  sourceStatuses: SourceStatus[];
  summaryText: string;
}
