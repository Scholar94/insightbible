import { CANONICAL_BOOKS, BOOK_MAP, parseRefString } from '../data/canonicalBooks';
import { getDB, decodeCrossRefTuple, type CrossRefRawTuple } from '../database/db';
import type {
  BibleVersionData,
  CrossRefTarget,
  DatasetManifestEntry,
  InterlinearWord,
  LexicalEntry,
  StrongsConcordanceEntry,
  TranslationMetadata,
} from '../types';

export interface BibleSearchResult {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  versionId: string;
}

export interface ChapterVersesPayload {
  verses: { verse: number; text: string }[];
  copyrightAttribution: string;
  quotationNotice: string;
  offlinePermitted: boolean;
}

export const LICENSED_ONLINE_VERSION_IDS = new Set(['NLT', 'NKJV', 'MSG', 'TPT']);

export function isOfflinePermittedVersion(versionId: string): boolean {
  return !LICENSED_ONLINE_VERSION_IDS.has(versionId);
}

export const DEFAULT_TRANSLATION_CATALOG: TranslationMetadata[] = [
  {
    id: 'KJV',
    name: 'King James Version (KJV)',
    shortLabel: 'KJV',
    language: 'English',
    publisher: 'Public Domain (1769)',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'King James Version (KJV) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'BSB',
    name: 'Berean Standard Bible (BSB)',
    shortLabel: 'BSB',
    language: 'English (Contemporary)',
    publisher: 'Bible Hub / Berean Bible',
    licenseType: 'CC0 1.0 Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'The Holy Bible, Berean Standard Bible (BSB), CC0 1.0 Public Domain.',
    quotationNotice: 'Dedicated to the public domain (CC0 1.0). Unrestricted offline study and sharing.',
  },
  {
    id: 'WEB',
    name: 'World English Bible (WEB)',
    shortLabel: 'WEB',
    language: 'English',
    publisher: 'eBible.org / Public Domain',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'World English Bible (WEB) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'AKJV',
    name: 'American King James Version (AKJV)',
    shortLabel: 'AKJV',
    language: 'English (Modernized KJV)',
    publisher: 'Public Domain',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'American King James Version (AKJV) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'ASV',
    name: 'American Standard Version (ASV)',
    shortLabel: 'ASV',
    language: 'English',
    publisher: 'Public Domain (1901)',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'American Standard Version (1901) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'YLT',
    name: "Young's Literal Translation (YLT)",
    shortLabel: 'YLT',
    language: 'English',
    publisher: 'Public Domain (1898)',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: "Young's Literal Translation (1898) — Public Domain.",
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'Darby',
    name: 'Darby Bible (Darby)',
    shortLabel: 'Darby',
    language: 'English',
    publisher: 'Public Domain (1890)',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'Darby Bible Translation (1890) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'VUL',
    name: 'Latin Vulgate (Clementine)',
    shortLabel: 'VUL',
    language: 'Latin (Historical Translation)',
    publisher: 'Public Domain Historical Translation',
    licenseType: 'Public Domain',
    availability: 'free_offline',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    credentialsConfigured: true,
    copyrightAttribution: 'Clementine Latin Vulgate — Public Domain Historical Translation.',
    quotationNotice: 'Historical Latin translation in the public domain.',
  },
  {
    id: 'NLT',
    name: 'New Living Translation (NLT)',
    shortLabel: 'NLT',
    language: 'English',
    publisher: 'Tyndale House Publishers',
    licenseType: 'Publisher Copyrighted (API.Bible / Tyndale Licence Required)',
    availability: 'licence_required',
    sourceType: 'api_bible',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    credentialsConfigured: false,
    copyrightAttribution:
      'Scripture quotations marked (NLT) are taken from the Holy Bible, New Living Translation, copyright ©1996, 2004, 2015 by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Carol Stream, Illinois 60188. All rights reserved.',
    quotationNotice: 'Online-only access when authorised. Persistent offline download disabled by publisher licence.',
    licenceInstructions:
      'Configure API_BIBLE_KEY and an authorised API_BIBLE_NLT_ID (https://api.bible/) in server environment secrets.',
  },
  {
    id: 'NKJV',
    name: 'New King James Version (NKJV)',
    shortLabel: 'NKJV',
    language: 'English',
    publisher: 'Thomas Nelson / HarperCollins Christian Publishing',
    licenseType: 'Publisher Copyrighted (API.Bible / HarperCollins Licence Required)',
    availability: 'licence_required',
    sourceType: 'api_bible',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    credentialsConfigured: false,
    copyrightAttribution:
      'Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.',
    quotationNotice: 'Online-only access when authorised. Persistent offline download disabled by publisher licence.',
    licenceInstructions:
      'Configure API_BIBLE_KEY and an authorised API_BIBLE_NKJV_ID (https://api.bible/) in server environment secrets.',
  },
  {
    id: 'MSG',
    name: 'The Message (MSG)',
    shortLabel: 'MSG',
    language: 'English',
    publisher: 'NavPress / Tyndale House',
    licenseType: 'Publisher Copyrighted (API.Bible / NavPress Licence Required)',
    availability: 'licence_required',
    sourceType: 'api_bible',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    credentialsConfigured: false,
    copyrightAttribution:
      'Scripture quotations marked MSG are taken from THE MESSAGE, copyright © 1993, 2002, 2018 by Eugene H. Peterson. Used by permission of NavPress, represented by Tyndale House Publishers. All rights reserved.',
    quotationNotice: 'Online-only access when authorised. Persistent offline download disabled by publisher licence.',
    licenceInstructions:
      'Configure API_BIBLE_KEY and an authorised API_BIBLE_MSG_ID (https://api.bible/) in server environment secrets.',
  },
  {
    id: 'TPT',
    name: 'The Passion Translation (TPT)',
    shortLabel: 'TPT',
    language: 'English',
    publisher: 'BroadStreet Publishing / Passion & Fire Ministries',
    licenseType: 'Publisher Copyrighted (Direct Publisher Authorisation Required)',
    availability: 'licence_required',
    sourceType: 'publisher_direct',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    credentialsConfigured: false,
    copyrightAttribution:
      'Scripture quotations marked TPT are from The Passion Translation®. Copyright © 2017, 2018, 2020 by Passion & Fire Ministries, Inc. Used by permission. All rights reserved.',
    quotationNotice:
      'Not distributed via API.Bible Starter. Requires direct BroadStreet Publishing API authorisation; offline download disabled.',
    licenceInstructions:
      'Obtain written API authorisation from BroadStreet Publishing / Passion & Fire Ministries, then set TPT_AUTHORIZED_ENDPOINT and TPT_API_KEY in server environment secrets.',
  },
];

export class TranslationAccessError extends Error {
  code: 'LICENCE_REQUIRED' | 'TRANSLATION_DISABLED' | 'OFFLINE_RESTRICTED' | 'UPSTREAM_ERROR';
  versionId: string;
  publisher: string;
  licenseType: string;
  licenceInstructions?: string;
  offlinePermitted = false;

  constructor(opts: {
    message: string;
    code: 'LICENCE_REQUIRED' | 'TRANSLATION_DISABLED' | 'OFFLINE_RESTRICTED' | 'UPSTREAM_ERROR';
    versionId: string;
    publisher?: string;
    licenseType?: string;
    licenceInstructions?: string;
  }) {
    super(opts.message);
    this.name = 'TranslationAccessError';
    this.code = opts.code;
    this.versionId = opts.versionId;
    this.publisher = opts.publisher || 'Publisher';
    this.licenseType = opts.licenseType || 'Licence Required';
    this.licenceInstructions = opts.licenceInstructions;
  }
}

const memoryBibleCache = new Map<string, BibleVersionData>();
// Ephemeral RAM-only deduplication for authorised online API responses (never persisted to IndexedDB/localStorage)
const sessionOnlineChapterMap = new Map<string, { payload: ChapterVersesPayload; expiresAt: number }>();
const memoryInterlinearCache = new Map<string, Record<string, Record<string, InterlinearWord[]>>>();
const memoryXrefCache = new Map<string, Record<string, Record<string, CrossRefRawTuple[]>>>();
let hebrewLexiconCache: Record<string, LexicalEntry> | null = null;
let greekLexiconCache: Record<string, LexicalEntry> | null = null;
let concordanceIndexCache: Record<string, StrongsConcordanceEntry> | null = null;
let manifestCache: { datasets: DatasetManifestEntry[]; totalCrossReferences: number } | null = null;
let registryCache: { translations: TranslationMetadata[]; fetchedAt: number } | null = null;

export async function fetchTranslationRegistry(force = false): Promise<TranslationMetadata[]> {
  if (!force && registryCache && Date.now() - registryCache.fetchedAt < 30_000) {
    return registryCache.translations;
  }
  try {
    const res = await fetch('/api/translations', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { translations?: TranslationMetadata[] };
      if (Array.isArray(json.translations) && json.translations.length > 0) {
        registryCache = { translations: json.translations, fetchedAt: Date.now() };
        return json.translations;
      }
    }
  } catch {
    // Offline fallback uses safe default catalog (commercial versions stay marked licence_required / online-only)
  }
  return DEFAULT_TRANSLATION_CATALOG;
}

export async function getDatasetsManifest(): Promise<{ datasets: DatasetManifestEntry[]; totalCrossReferences: number }> {
  if (manifestCache) return manifestCache;
  const db = await getDB();
  const cached = await db.get('kv', 'datasets_manifest');
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}datasets/manifest.json');
    if (res.ok) {
      const json = await res.json();
      manifestCache = json;
      await db.put('kv', { key: 'datasets_manifest', value: json });
      return json;
    }
  } catch {
    // Offline fallback
  }
  if (cached?.value) {
    manifestCache = cached.value as { datasets: DatasetManifestEntry[]; totalCrossReferences: number };
    return manifestCache;
  }
  return { datasets: [], totalCrossReferences: 0 };
}

export async function loadBibleVersion(versionId: string): Promise<BibleVersionData> {
  if (LICENSED_ONLINE_VERSION_IDS.has(versionId)) {
    const meta = DEFAULT_TRANSLATION_CATALOG.find((t) => t.id === versionId);
    throw new TranslationAccessError({
      message: `${meta?.name || versionId} cannot be downloaded or cached into offline IndexedDB storage without explicit publisher licensing.`,
      code: 'OFFLINE_RESTRICTED',
      versionId,
      publisher: meta?.publisher,
      licenseType: meta?.licenseType,
      licenceInstructions: meta?.licenceInstructions,
    });
  }

  if (memoryBibleCache.has(versionId)) {
    return memoryBibleCache.get(versionId)!;
  }
  const db = await getDB();
  const fromDb = await db.get('bibles', versionId);
  if (fromDb) {
    memoryBibleCache.set(versionId, fromDb);
    return fromDb;
  }

  const res = await fetch(`${import.meta.env.BASE_URL}datasets/bibles/${versionId}.json`);
  if (!res.ok) {
    throw new Error(`Unable to load Bible translation ${versionId} (status ${res.status})`);
  }
  const text = await res.text();
  const parsed = JSON.parse(text) as BibleVersionData;
  await db.put('bibles', {
    ...parsed,
    cachedAt: new Date().toISOString(),
    bytes: text.length,
  });
  memoryBibleCache.set(versionId, parsed);
  return parsed;
}

export async function removeBibleFromOfflineCache(versionId: string): Promise<void> {
  memoryBibleCache.delete(versionId);
  const db = await getDB();
  await db.delete('bibles', versionId);
}

export async function getChapterPayload(
  versionId: string,
  bookId: string,
  chapter: number
): Promise<ChapterVersesPayload> {
  if (!LICENSED_ONLINE_VERSION_IDS.has(versionId)) {
    const bible = await loadBibleVersion(versionId);
    const chMap = bible.books?.[bookId]?.[String(chapter)] || {};
    const verses = Object.keys(chMap)
      .map((v) => ({ verse: Number(v), text: chMap[v] }))
      .sort((a, b) => a.verse - b.verse);
    const meta = DEFAULT_TRANSLATION_CATALOG.find((t) => t.id === versionId);
    return {
      verses,
      copyrightAttribution: bible.attribution || meta?.copyrightAttribution || `${versionId} — Public Domain.`,
      quotationNotice: meta?.quotationNotice || 'Public Domain / Open Licensed.',
      offlinePermitted: true,
    };
  }

  const ramKey = `${versionId}:${bookId}:${chapter}`;
  const cachedRam = sessionOnlineChapterMap.get(ramKey);
  if (cachedRam && cachedRam.expiresAt > Date.now()) {
    return cachedRam.payload;
  }

  const fallbackMeta = DEFAULT_TRANSLATION_CATALOG.find((t) => t.id === versionId);
  let res: Response;
  try {
    res = await fetch(`/api/translations/${encodeURIComponent(versionId)}/chapters/${encodeURIComponent(bookId)}/${chapter}`, {
      cache: 'no-store',
    });
  } catch {
    throw new TranslationAccessError({
      message: `${fallbackMeta?.name || versionId} requires an active internet connection and authorised licence (offline storage disabled by copyright).`,
      code: 'LICENCE_REQUIRED',
      versionId,
      publisher: fallbackMeta?.publisher,
      licenseType: fallbackMeta?.licenseType,
      licenceInstructions: fallbackMeta?.licenceInstructions,
    });
  }

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as {
      code?: 'LICENCE_REQUIRED' | 'TRANSLATION_DISABLED' | 'UPSTREAM_ERROR';
      error?: string;
      publisher?: string;
      licenseType?: string;
      licenceInstructions?: string;
    };
    throw new TranslationAccessError({
      message:
        errJson.error ||
        `Licence Required: ${fallbackMeta?.name || versionId} requires authorised publisher access.`,
      code: errJson.code || (res.status === 403 ? 'LICENCE_REQUIRED' : 'UPSTREAM_ERROR'),
      versionId,
      publisher: errJson.publisher || fallbackMeta?.publisher,
      licenseType: errJson.licenseType || fallbackMeta?.licenseType,
      licenceInstructions: errJson.licenceInstructions || fallbackMeta?.licenceInstructions,
    });
  }

  const data = (await res.json()) as {
    verses?: { verse: number; text: string }[];
    copyrightAttribution?: string;
    quotationNotice?: string;
  };
  const payload: ChapterVersesPayload = {
    verses: Array.isArray(data.verses) ? data.verses : [],
    copyrightAttribution: data.copyrightAttribution || fallbackMeta?.copyrightAttribution || '',
    quotationNotice: data.quotationNotice || fallbackMeta?.quotationNotice || '',
    offlinePermitted: false,
  };
  // Strictly volatile RAM TTL (120 seconds) to prevent redundant requests on tab switch; never persisted to IndexedDB
  sessionOnlineChapterMap.set(ramKey, { payload, expiresAt: Date.now() + 120_000 });
  return payload;
}

export async function getChapterVerses(
  versionId: string,
  bookId: string,
  chapter: number
): Promise<{ verse: number; text: string }[]> {
  const payload = await getChapterPayload(versionId, bookId, chapter);
  return payload.verses;
}

export async function getSingleVerseText(
  versionId: string,
  bookId: string,
  chapter: number,
  verse: number
): Promise<string> {
  if (!LICENSED_ONLINE_VERSION_IDS.has(versionId)) {
    const bible = await loadBibleVersion(versionId);
    return bible.books?.[bookId]?.[String(chapter)]?.[String(verse)] || '';
  }
  const payload = await getChapterPayload(versionId, bookId, chapter);
  return payload.verses.find((v) => v.verse === verse)?.text || '';
}

export async function loadBookInterlinear(
  bookId: string
): Promise<Record<string, Record<string, InterlinearWord[]>>> {
  if (memoryInterlinearCache.has(bookId)) {
    return memoryInterlinearCache.get(bookId)!;
  }
  const db = await getDB();
  const fromDb = await db.get('interlinear', bookId);
  if (fromDb) {
    memoryInterlinearCache.set(bookId, fromDb.chapters);
    return fromDb.chapters;
  }

  const bk = BOOK_MAP.get(bookId);
  if (!bk) return {};
  const filename = `${String(bk.num).padStart(2, '0')}_${bk.id}.json`;
  const res = await fetch(`${import.meta.env.BASE_URL}datasets/interlinear/${filename}`);
  if (!res.ok) return {};
  const data = (await res.json()) as { bookId: string; chapters: Record<string, Record<string, InterlinearWord[]>> };
  await db.put('interlinear', {
    bookId: bk.id,
    chapters: data.chapters,
    cachedAt: new Date().toISOString(),
  });
  memoryInterlinearCache.set(bookId, data.chapters);
  return data.chapters;
}

export async function loadBookCrossRefs(
  bookId: string
): Promise<Record<string, Record<string, CrossRefRawTuple[]>>> {
  if (memoryXrefCache.has(bookId)) {
    return memoryXrefCache.get(bookId)!;
  }
  const db = await getDB();
  const fromDb = await db.get('xrefs', bookId);
  if (fromDb) {
    memoryXrefCache.set(bookId, fromDb.refs);
    return fromDb.refs;
  }
  const bk = BOOK_MAP.get(bookId);
  if (!bk) return {};
  const filename = `${String(bk.num).padStart(2, '0')}_${bk.id}.json`;
  const res = await fetch(`${import.meta.env.BASE_URL}datasets/xrefs/${filename}`);
  if (!res.ok) return {};
  const data = (await res.json()) as { bookId: string; refs: Record<string, Record<string, CrossRefRawTuple[]>> };
  await db.put('xrefs', {
    bookId: bk.id,
    refs: data.refs,
    cachedAt: new Date().toISOString(),
  });
  memoryXrefCache.set(bookId, data.refs);
  return data.refs;
}

export async function getVerseCrossRefs(
  bookId: string,
  chapter: number,
  verse: number
): Promise<CrossRefTarget[]> {
  const bookRefs = await loadBookCrossRefs(bookId);
  const rawList = bookRefs?.[String(chapter)]?.[String(verse)] || [];
  return rawList.map(decodeCrossRefTuple);
}

export async function loadLexicon(lang: 'hebrew' | 'greek'): Promise<Record<string, LexicalEntry>> {
  if (lang === 'hebrew' && hebrewLexiconCache) return hebrewLexiconCache;
  if (lang === 'greek' && greekLexiconCache) return greekLexiconCache;

  const key = lang === 'hebrew' ? 'strongs_hebrew' : 'strongs_greek';
  const db = await getDB();
  const fromDb = await db.get('lexicons', key);
  if (fromDb) {
    const data = fromDb.data as Record<string, LexicalEntry>;
    if (lang === 'hebrew') hebrewLexiconCache = data;
    else greekLexiconCache = data;
    return data;
  }

  const res = await fetch(`${import.meta.env.BASE_URL}datasets/lexicons/${key}.json`);
  if (!res.ok) return {};
  const text = await res.text();
  const parsed = JSON.parse(text) as Record<string, LexicalEntry>;
  await db.put('lexicons', {
    id: key,
    data: parsed,
    cachedAt: new Date().toISOString(),
    bytes: text.length,
  });
  if (lang === 'hebrew') hebrewLexiconCache = parsed;
  else greekLexiconCache = parsed;
  return parsed;
}

export async function loadStrongsConcordanceIndex(): Promise<Record<string, StrongsConcordanceEntry>> {
  if (concordanceIndexCache) return concordanceIndexCache;
  const db = await getDB();
  const fromDb = await db.get('lexicons', 'strongs_concordance_index');
  if (fromDb) {
    concordanceIndexCache = fromDb.data as Record<string, StrongsConcordanceEntry>;
    return concordanceIndexCache;
  }
  const res = await fetch(`${import.meta.env.BASE_URL}datasets/lexicons/strongs_concordance_index.json');
  if (!res.ok) return {};
  const text = await res.text();
  const parsed = JSON.parse(text) as Record<string, StrongsConcordanceEntry>;
  await db.put('lexicons', {
    id: 'strongs_concordance_index',
    data: parsed,
    cachedAt: new Date().toISOString(),
    bytes: text.length,
  });
  concordanceIndexCache = parsed;
  return parsed;
}

export async function lookupLexicalWord(
  strongCode: string,
  extStrong?: string
): Promise<{
  entry: LexicalEntry | null;
  concordance: StrongsConcordanceEntry | null;
}> {
  const cleanCanon = (strongCode || '').replace(/^([HG])0*/, '$1').replace(/[A-Za-z]+$/, '');
  const isHeb = cleanCanon.startsWith('H');
  const [lex, conc] = await Promise.all([
    loadLexicon(isHeb ? 'hebrew' : 'greek'),
    loadStrongsConcordanceIndex(),
  ]);
  const entry = (extStrong && lex[extStrong]) || lex[cleanCanon] || null;
  const concordance = conc[cleanCanon] || null;
  return { entry, concordance };
}

export interface SearchOptions {
  query: string;
  versionId: string;
  testament?: 'ALL' | 'OT' | 'NT';
  bookId?: string;
  exactWord?: boolean;
  limit?: number;
}

/**
 * Supports exact phrase "...", AND, OR, NOT, partial word, and Scripture ref detection
 */
export async function searchBibleText(opts: SearchOptions): Promise<{
  jumpTarget: { bookId: string; chapter: number; verse: number } | null;
  results: BibleSearchResult[];
  totalMatches: number;
  copyrightAttribution?: string;
}> {
  const q = opts.query.trim();
  if (!q) return { jumpTarget: null, results: [], totalMatches: 0 };

  const jumpTarget = parseRefString(q);

  if (LICENSED_ONLINE_VERSION_IDS.has(opts.versionId)) {
    const fallbackMeta = DEFAULT_TRANSLATION_CATALOG.find((t) => t.id === opts.versionId);
    let res: Response;
    try {
      res = await fetch(
        `/api/translations/${encodeURIComponent(opts.versionId)}/search?q=${encodeURIComponent(q)}&limit=${opts.limit ?? 50}`,
        { cache: 'no-store' }
      );
    } catch {
      throw new TranslationAccessError({
        message: `${fallbackMeta?.name || opts.versionId} search requires an internet connection and authorised licence.`,
        code: 'LICENCE_REQUIRED',
        versionId: opts.versionId,
        publisher: fallbackMeta?.publisher,
        licenseType: fallbackMeta?.licenseType,
        licenceInstructions: fallbackMeta?.licenceInstructions,
      });
    }
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as {
        code?: 'LICENCE_REQUIRED' | 'TRANSLATION_DISABLED' | 'UPSTREAM_ERROR';
        error?: string;
        publisher?: string;
        licenseType?: string;
        licenceInstructions?: string;
      };
      throw new TranslationAccessError({
        message: errJson.error || `Licence Required for ${opts.versionId} online search.`,
        code: errJson.code || 'LICENCE_REQUIRED',
        versionId: opts.versionId,
        publisher: errJson.publisher || fallbackMeta?.publisher,
        licenseType: errJson.licenseType || fallbackMeta?.licenseType,
        licenceInstructions: errJson.licenceInstructions || fallbackMeta?.licenceInstructions,
      });
    }
    const payload = (await res.json()) as {
      results?: { bookId: string; chapter: number; verse: number; text: string }[];
      copyrightAttribution?: string;
    };
    const filtered = (payload.results || [])
      .filter((item) => {
        const bk = BOOK_MAP.get(item.bookId);
        if (!bk) return false;
        if (opts.testament === 'OT' && bk.testament !== 'OT') return false;
        if (opts.testament === 'NT' && bk.testament !== 'NT') return false;
        if (opts.bookId && opts.bookId !== 'ALL' && bk.id !== opts.bookId) return false;
        return true;
      })
      .map((item) => ({
        bookId: item.bookId,
        bookName: BOOK_MAP.get(item.bookId)?.name || item.bookId,
        chapter: item.chapter,
        verse: item.verse,
        text: item.text,
        versionId: opts.versionId,
      }));
    return {
      jumpTarget,
      results: filtered,
      totalMatches: filtered.length,
      copyrightAttribution: payload.copyrightAttribution,
    };
  }

  const bible = await loadBibleVersion(opts.versionId);

  // Parse Boolean expression: support quoted phrases, AND, OR, NOT
  const orBranches = q.split(/\s+OR\s+/i).map((b) => b.trim()).filter(Boolean);

  const compileBranch = (branch: string) => {
    const tokens: { term: string; negate: boolean; exactPhrase: boolean }[] = [];
    const parts = branch.match(/"[^"]+"|\S+/g) || [];
    let nextNegate = false;
    for (const part of parts) {
      if (/^AND$/i.test(part)) continue;
      if (/^NOT$/i.test(part)) {
        nextNegate = true;
        continue;
      }
      const isQuoted = part.startsWith('"') && part.endsWith('"');
      let term = isQuoted ? part.slice(1, -1) : part;
      let negate = nextNegate;
      nextNegate = false;
      if (term.startsWith('-') && term.length > 1) {
        negate = true;
        term = term.slice(1);
      }
      if (term) tokens.push({ term: term.toLowerCase(), negate, exactPhrase: isQuoted || !!opts.exactWord });
    }
    return tokens;
  };

  const branches = orBranches.map(compileBranch);

  const matchesVerse = (textLower: string): boolean => {
    return branches.some((tokens) => {
      if (tokens.length === 0) return false;
      return tokens.every((tk) => {
        let hit = false;
        if (tk.exactPhrase) {
          const escaped = tk.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          hit = new RegExp(`\\b${escaped}\\b`, 'i').test(textLower);
        } else {
          hit = textLower.includes(tk.term);
        }
        return tk.negate ? !hit : hit;
      });
    });
  };

  const results: BibleSearchResult[] = [];
  let totalMatches = 0;
  const limit = opts.limit ?? 150;

  for (const bk of CANONICAL_BOOKS) {
    if (opts.testament === 'OT' && bk.testament !== 'OT') continue;
    if (opts.testament === 'NT' && bk.testament !== 'NT') continue;
    if (opts.bookId && opts.bookId !== 'ALL' && bk.id !== opts.bookId) continue;

    const bookChapters = bible.books[bk.id];
    if (!bookChapters) continue;
    for (let ch = 1; ch <= bk.chapters; ch++) {
      const versesMap = bookChapters[String(ch)];
      if (!versesMap) continue;
      const vNums = Object.keys(versesMap).map(Number).sort((a, b) => a - b);
      for (const vs of vNums) {
        const text = versesMap[String(vs)];
        if (matchesVerse(text.toLowerCase())) {
          totalMatches++;
          if (results.length < limit) {
            results.push({
              bookId: bk.id,
              bookName: bk.name,
              chapter: ch,
              verse: vs,
              text,
              versionId: opts.versionId,
            });
          }
        }
      }
    }
  }

  return { jumpTarget, results, totalMatches };
}

export async function downloadAllCoreOfflinePackages(
  onProgress?: (label: string, completed: number, total: number) => void
): Promise<void> {
  // Strictly downloads only Public Domain / CC0 offline-permitted packages (never copyrighted NLT/NKJV/MSG/TPT)
  const tasks: { label: string; run: () => Promise<unknown> }[] = [
    { label: 'KJV (King James Version)', run: () => loadBibleVersion('KJV') },
    { label: 'BSB (Berean Standard Bible)', run: () => loadBibleVersion('BSB') },
    { label: 'WEB (World English Bible)', run: () => loadBibleVersion('WEB') },
    { label: 'AKJV (American King James Version)', run: () => loadBibleVersion('AKJV') },
    { label: 'ASV (American Standard Version)', run: () => loadBibleVersion('ASV') },
    { label: "YLT (Young's Literal Translation)", run: () => loadBibleVersion('YLT') },
    { label: 'Darby Bible Translation', run: () => loadBibleVersion('Darby') },
    { label: 'Latin Vulgate (Clementine)', run: () => loadBibleVersion('VUL') },
    { label: "Strong's Hebrew Lexicon (TBESH)", run: () => loadLexicon('hebrew') },
    { label: "Strong's Greek Lexicon (TBESG)", run: () => loadLexicon('greek') },
    { label: "Strong's Canonical Concordance Index", run: () => loadStrongsConcordanceIndex() },
  ];
  for (let i = 0; i < tasks.length; i++) {
    onProgress?.(tasks[i].label, i, tasks.length);
    await tasks[i].run();
  }
  onProgress?.('Core offline packages ready', tasks.length, tasks.length);
}

export async function downloadAllInterlinearAndXrefs(
  onProgress?: (label: string, completed: number, total: number) => void
): Promise<void> {
  const total = CANONICAL_BOOKS.length;
  for (let i = 0; i < total; i++) {
    const bk = CANONICAL_BOOKS[i];
    onProgress?.(`${bk.name} Interlinear & Cross-References`, i, total);
    await Promise.all([loadBookInterlinear(bk.id), loadBookCrossRefs(bk.id)]);
  }
  onProgress?.('All 66 books cached offline', total, total);
}
