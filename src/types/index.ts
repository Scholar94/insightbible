export type Testament = 'OT' | 'NT';

export type ReadingTheme = 'ivory' | 'sepia' | 'neutral' | 'dark' | 'contrast';

export type AppSection =
  | 'dashboard'
  | 'reader'
  | 'parallel'
  | 'languages'
  | 'concordance'
  | 'crossrefs'
  | 'search'
  | 'audio'
  | 'library'
  | 'notebooks'
  | 'plans'
  | 'reference'
  | 'maps'
  | 'timelines'
  | 'sermons'
  | 'memorise'
  | 'devotional'
  | 'sharing'
  | 'settings'
  | 'admin';

export interface BibleBookMeta {
  id: string; // e.g., 'GEN', 'JHN'
  num: number; // 1..66
  name: string; // 'Genesis', '1 Samuel', 'Revelation'
  shortName: string;
  testament: Testament;
  chapters: number;
  category: string;
  author: string;
  authorNotes: string;
  dateContext: string;
  audience: string;
  purpose: string;
  themes: string[];
  structure: string[];
  keyEvents: string[];
  keyCharacters: string[];
  keyVerses: string[];
  connections: string[];
}

export interface BibleVersionData {
  id: string;
  title: string;
  language: string;
  license: string;
  attribution: string;
  books: Record<string, Record<string, Record<string, string>>>;
}

export interface InterlinearWord {
  w: string; // Original inflected script
  tr: string; // Transliteration
  en: string; // Contextual English gloss
  s: string; // Canonical Strong's (e.g., H7225, G3056)
  es: string; // Extended Strong's (e.g., H7225G)
  l: string; // Lemma
  m: string; // Morphology code
  ed?: string; // Manuscript editions (NT)
  lang: 'hbo' | 'arc' | 'grc';
}

export interface LexicalEntry {
  strong: string;
  canonical: string;
  dStrong: string;
  uStrong: string;
  lemma: string;
  translit: string;
  morph: string;
  gloss: string;
  meaning: string;
}

export interface StrongsConcordanceEntry {
  strong: string;
  ext: string;
  lemma: string;
  total: number;
  ot: number;
  nt: number;
  books: Record<string, number>;
  firstLemmaRef: string;
  firstRootRef: string;
  firstForms: Record<string, string>;
  firstEng: Record<string, string>;
  refs: string[]; // BOOK.CH.VS
}

export type CrossRefRelationship = 'ot_to_nt' | 'nt_quoting_ot' | 'parallel' | 'contextual' | 'related';

export interface CrossRefTarget {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  relationship: CrossRefRelationship;
}

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'orange' | 'purple' | 'red';

export interface HighlightRecord {
  id: string; // `${bookId}.${chapter}.${verse}` or word-level id
  bookId: string;
  chapter: number;
  verse: number;
  selectedText?: string;
  color: HighlightColor;
  topic?: string;
  annotation?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookmarkRecord {
  id: string;
  bookId: string;
  chapter: number;
  verse: number;
  label: string;
  folder: string;
  createdAt: string;
}

export interface NotebookRecord {
  id: string;
  title: string;
  category: string;
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  notebookId: string;
  title: string;
  contentHtml: string;
  contentText: string;
  scriptureRefs: string[];
  crossRefs: string[];
  tags: string[];
  isFamilyShared?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScriptureCollection {
  id: string;
  title: string;
  description: string;
  verses: string[]; // e.g. 'JHN.3.16'
  isFamilyShared?: boolean;
  createdAt: string;
}

export interface ReadingPlanDay {
  day: number;
  readings: string[]; // e.g. ['GEN.1', 'GEN.2', 'GEN.3']
  label: string;
}

export interface ReadingPlan {
  id: string;
  title: string;
  description: string;
  durationDays: number;
  category: string;
  isCustom?: boolean;
  isFamily?: boolean;
  days: ReadingPlanDay[];
}

export interface ReadingPlanProgress {
  planId: string;
  status: 'active' | 'paused' | 'completed';
  startedAt: string;
  completedDays: number[];
  streakDays: number;
  lastCompletedDate?: string;
  reminderTime?: string;
}

export interface ReadingHistoryItem {
  id: string;
  bookId: string;
  chapter: number;
  versionId: string;
  timestamp: string;
}

export type AudioRepeatMode =
  | 'none'
  | 'repeat_one'
  | 'repeat_selection'
  | 'repeat_highlights'
  | 'repeat_chapter'
  | 'continuous';

export interface SermonRecord {
  id: string;
  title: string;
  category: string;
  templateName: string;
  primaryScripture: string;
  supportingRefs: string[];
  introduction: string;
  points: { heading: string; subpoints: string; illustration: string; application: string }[];
  conclusion: string;
  observations: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryVerseRecord {
  id: string;
  ref: string; // e.g. 'JHN.3.16'
  collection: string;
  masteryLevel: number; // 0..5
  reviewCount: number;
  nextReviewDate: string;
  lastReviewedAt?: string;
}

export interface PrayerRequestRecord {
  id: string;
  title: string;
  category: string;
  details: string;
  scriptureRef?: string;
  status: 'praying' | 'answered';
  reflection?: string;
  reminderDate?: string;
  createdAt: string;
  answeredAt?: string;
}

export interface SavedSearchRecord {
  id: string;
  query: string;
  versionId: string;
  testament: 'ALL' | 'OT' | 'NT';
  createdAt: string;
}

export interface UserPreferences {
  theme: ReadingTheme;
  fontSize: number; // 14..26
  lineHeight: number; // 1.4..2.2
  fontFamily: 'serif' | 'sans';
  focusMode: boolean;
  fullScreen: boolean;
  reducedMotion: boolean;
  rtlSupport: boolean;
  primaryVersion: string;
  parallelVersions: string[];
  showInterlinearInline: boolean;
  activeBookId: string;
  activeChapter: number;
  activeVerse: number;
  audioRate: number;
  audioVoiceUri: string;
  audioPauseMs: number;
  accountMode: 'guest' | 'local-profile';
  profileName?: string;
  profileEmail?: string;
  dailyReminderEnabled?: boolean;
  prayerReminderEnabled?: boolean;
}

export interface DatasetManifestEntry {
  id: string;
  category: 'bible' | 'lexicon' | 'concordance';
  title: string;
  path: string;
  bytes: number;
  sha256: string;
  language?: string;
  license: string;
  source: string;
  attribution: string;
  verseCount?: number;
  entryCount?: number;
  uniqueStrongs?: number;
}

export type TranslationAvailability = 'free_offline' | 'authorized_online' | 'licence_required';
export type TranslationSourceType = 'public_domain_local' | 'api_bible' | 'publisher_direct';

export interface TranslationMetadata {
  id: string;
  name: string;
  shortLabel: string;
  language: string;
  publisher: string;
  licenseType: string;
  availability: TranslationAvailability;
  sourceType: TranslationSourceType;
  offlinePermitted: boolean;
  cachePermitted: boolean;
  enabled: boolean;
  credentialsConfigured: boolean;
  apiBibleId?: string;
  copyrightAttribution: string;
  quotationNotice: string;
  licenceInstructions?: string;
}

export interface TranslationMetrics {
  requests: number;
  errors: number;
  lastStatus: string;
  lastLatencyMs: number | null;
  lastCheckedAt: string | null;
  lastError: string | null;
}

