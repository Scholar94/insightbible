import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  BibleVersionData,
  BookmarkRecord,
  CrossRefTarget,
  HighlightRecord,
  InterlinearWord,
  LexicalEntry,
  MemoryVerseRecord,
  NotebookRecord,
  NoteRecord,
  PrayerRequestRecord,
  ReadingHistoryItem,
  ReadingPlan,
  ReadingPlanProgress,
  SavedSearchRecord,
  ScriptureCollection,
  SermonRecord,
  StrongsConcordanceEntry,
  UserPreferences,
} from '../types';

export const DB_NAME = 'bible_insight_offline_db';
export const DB_VERSION = 1;

export interface BibleInsightSchema extends DBSchema {
  bibles: {
    key: string;
    value: BibleVersionData & { cachedAt: string; sha256?: string; bytes?: number };
  };
  lexicons: {
    key: string; // 'strongs_hebrew' | 'strongs_greek' | 'strongs_concordance_index'
    value: {
      id: string;
      data: Record<string, LexicalEntry> | Record<string, StrongsConcordanceEntry>;
      cachedAt: string;
      bytes: number;
    };
  };
  interlinear: {
    key: string; // bookId e.g., 'GEN'
    value: {
      bookId: string;
      chapters: Record<string, Record<string, InterlinearWord[]>>;
      cachedAt: string;
    };
  };
  xrefs: {
    key: string; // bookId
    value: {
      bookId: string;
      refs: Record<string, Record<string, [string, number, number, number, string][]>>;
      cachedAt: string;
    };
  };
  highlights: {
    key: string;
    value: HighlightRecord;
    indexes: { 'by-book': string; 'by-color': string };
  };
  bookmarks: {
    key: string;
    value: BookmarkRecord;
  };
  notebooks: {
    key: string;
    value: NotebookRecord;
  };
  notes: {
    key: string;
    value: NoteRecord;
    indexes: { 'by-notebook': string };
  };
  collections: {
    key: string;
    value: ScriptureCollection;
  };
  readingPlans: {
    key: string;
    value: ReadingPlan;
  };
  readingProgress: {
    key: string;
    value: ReadingPlanProgress;
  };
  readingHistory: {
    key: string;
    value: ReadingHistoryItem;
  };
  sermons: {
    key: string;
    value: SermonRecord;
  };
  prayers: {
    key: string;
    value: PrayerRequestRecord;
  };
  memoryVerses: {
    key: string;
    value: MemoryVerseRecord;
  };
  savedSearches: {
    key: string;
    value: SavedSearchRecord;
  };
  kv: {
    key: string;
    value: { key: string; value: unknown };
  };
}

let dbPromise: Promise<IDBPDatabase<BibleInsightSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<BibleInsightSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<BibleInsightSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('bibles')) db.createObjectStore('bibles', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('lexicons')) db.createObjectStore('lexicons', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('interlinear')) db.createObjectStore('interlinear', { keyPath: 'bookId' });
        if (!db.objectStoreNames.contains('xrefs')) db.createObjectStore('xrefs', { keyPath: 'bookId' });

        if (!db.objectStoreNames.contains('highlights')) {
          const hs = db.createObjectStore('highlights', { keyPath: 'id' });
          hs.createIndex('by-book', 'bookId');
          hs.createIndex('by-color', 'color');
        }
        if (!db.objectStoreNames.contains('bookmarks')) db.createObjectStore('bookmarks', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('notebooks')) db.createObjectStore('notebooks', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('notes')) {
          const ns = db.createObjectStore('notes', { keyPath: 'id' });
          ns.createIndex('by-notebook', 'notebookId');
        }
        if (!db.objectStoreNames.contains('collections')) db.createObjectStore('collections', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('readingPlans')) db.createObjectStore('readingPlans', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('readingProgress')) db.createObjectStore('readingProgress', { keyPath: 'planId' });
        if (!db.objectStoreNames.contains('readingHistory')) db.createObjectStore('readingHistory', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('sermons')) db.createObjectStore('sermons', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('prayers')) db.createObjectStore('prayers', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('memoryVerses')) db.createObjectStore('memoryVerses', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('savedSearches')) db.createObjectStore('savedSearches', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      },
    });
  }
  return dbPromise;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'ivory',
  fontSize: 18,
  lineHeight: 1.75,
  fontFamily: 'serif',
  focusMode: false,
  fullScreen: false,
  reducedMotion: false,
  rtlSupport: false,
  primaryVersion: 'KJV',
  parallelVersions: ['KJV', 'WEB'],
  showInterlinearInline: false,
  activeBookId: 'JHN',
  activeChapter: 1,
  activeVerse: 1,
  audioRate: 1.0,
  audioVoiceUri: '',
  audioPauseMs: 1200,
  accountMode: 'guest',
};

export async function loadPreferences(): Promise<UserPreferences> {
  const db = await getDB();
  const row = await db.get('kv', 'preferences');
  if (!row || !row.value) return DEFAULT_PREFERENCES;
  return { ...DEFAULT_PREFERENCES, ...(row.value as Partial<UserPreferences>) };
}

export async function savePreferences(prefs: UserPreferences): Promise<void> {
  const db = await getDB();
  await db.put('kv', { key: 'preferences', value: prefs });
}

export const DEFAULT_NOTEBOOK_CATEGORIES = [
  'Personal Bible Study',
  'Prayer and Fasting',
  'Sermon Preparation',
  'Teachings of Jesus',
  'Holy Spirit',
  'Grace and Mercy',
  'Biblical Prophecies',
  'Biblical Characters',
  'Theological Research',
  'Personal Reflections',
];

export async function ensureDefaultNotebooks(): Promise<NotebookRecord[]> {
  const db = await getDB();
  const existing = await db.getAll('notebooks');
  if (existing.length > 0) return existing;
  const now = new Date().toISOString();
  const defaults: NotebookRecord[] = DEFAULT_NOTEBOOK_CATEGORIES.map((cat, idx) => ({
    id: `nb_default_${idx + 1}`,
    title: cat,
    category: cat,
    createdAt: now,
  }));
  const tx = db.transaction('notebooks', 'readwrite');
  for (const nb of defaults) await tx.store.put(nb);
  await tx.done;
  return defaults;
}

export async function getStorageSummary(): Promise<{
  cachedBibles: { id: string; title: string; bytes: number }[];
  cachedLexicons: { id: string; bytes: number }[];
  interlinearBooksCount: number;
  xrefBooksCount: number;
  personalCounts: {
    highlights: number;
    bookmarks: number;
    notes: number;
    sermons: number;
    prayers: number;
    memoryVerses: number;
  };
  estimatedQuota?: { usage: number; quota: number };
}> {
  const db = await getDB();
  const bibles = await db.getAll('bibles');
  const lexicons = await db.getAll('lexicons');
  const interlinearKeys = await db.getAllKeys('interlinear');
  const xrefKeys = await db.getAllKeys('xrefs');
  const [highlights, bookmarks, notes, sermons, prayers, memoryVerses] = await Promise.all([
    db.count('highlights'),
    db.count('bookmarks'),
    db.count('notes'),
    db.count('sermons'),
    db.count('prayers'),
    db.count('memoryVerses'),
  ]);

  let estimatedQuota: { usage: number; quota: number } | undefined;
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (est.usage !== undefined && est.quota !== undefined) {
        estimatedQuota = { usage: est.usage, quota: est.quota };
      }
    } catch {
      // Ignore storage estimate failure on restricted browsers
    }
  }

  return {
    cachedBibles: bibles.map((b) => ({
      id: b.id,
      title: b.title,
      bytes: b.bytes || JSON.stringify(b.books).length,
    })),
    cachedLexicons: lexicons.map((l) => ({ id: l.id, bytes: l.bytes })),
    interlinearBooksCount: interlinearKeys.length,
    xrefBooksCount: xrefKeys.length,
    personalCounts: { highlights, bookmarks, notes, sermons, prayers, memoryVerses },
    estimatedQuota,
  };
}

export type CrossRefRawTuple = [string, number, number, number, string];

export function decodeCrossRefTuple(t: CrossRefRawTuple): CrossRefTarget {
  return {
    bookId: t[0],
    chapter: t[1],
    verseStart: t[2],
    verseEnd: t[3],
    relationship: (t[4] as CrossRefTarget['relationship']) || 'related',
  };
}
