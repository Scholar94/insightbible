import { CANONICAL_BOOKS, BOOK_MAP, parseRefString } from '../data/canonicalBooks';
import { getDB, decodeCrossRefTuple, type CrossRefRawTuple } from '../database/db';
import type {
  BibleVersionData,
  CrossRefTarget,
  DatasetManifestEntry,
  InterlinearWord,
  LexicalEntry,
  StrongsConcordanceEntry,
} from '../types';

export interface BibleSearchResult {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  versionId: string;
}

const memoryBibleCache = new Map<string, BibleVersionData>();
const memoryInterlinearCache = new Map<string, Record<string, Record<string, InterlinearWord[]>>>();
const memoryXrefCache = new Map<string, Record<string, Record<string, CrossRefRawTuple[]>>>();
let hebrewLexiconCache: Record<string, LexicalEntry> | null = null;
let greekLexiconCache: Record<string, LexicalEntry> | null = null;
let concordanceIndexCache: Record<string, StrongsConcordanceEntry> | null = null;
let manifestCache: { datasets: DatasetManifestEntry[]; totalCrossReferences: number } | null = null;

export async function getDatasetsManifest(): Promise<{ datasets: DatasetManifestEntry[]; totalCrossReferences: number }> {
  if (manifestCache) return manifestCache;
  const db = await getDB();
  const cached = await db.get('kv', 'datasets_manifest');
  try {
    const res = await fetch('/datasets/manifest.json');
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
  if (memoryBibleCache.has(versionId)) {
    return memoryBibleCache.get(versionId)!;
  }
  const db = await getDB();
  const fromDb = await db.get('bibles', versionId);
  if (fromDb) {
    memoryBibleCache.set(versionId, fromDb);
    return fromDb;
  }

  const res = await fetch(`/datasets/bibles/${versionId}.json`);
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

export async function getChapterVerses(
  versionId: string,
  bookId: string,
  chapter: number
): Promise<{ verse: number; text: string }[]> {
  const bible = await loadBibleVersion(versionId);
  const chMap = bible.books?.[bookId]?.[String(chapter)] || {};
  return Object.keys(chMap)
    .map((v) => ({ verse: Number(v), text: chMap[v] }))
    .sort((a, b) => a.verse - b.verse);
}

export async function getSingleVerseText(
  versionId: string,
  bookId: string,
  chapter: number,
  verse: number
): Promise<string> {
  const bible = await loadBibleVersion(versionId);
  return bible.books?.[bookId]?.[String(chapter)]?.[String(verse)] || '';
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
  const res = await fetch(`/datasets/interlinear/${filename}`);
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
  const res = await fetch(`/datasets/xrefs/${filename}`);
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

  const res = await fetch(`/datasets/lexicons/${key}.json`);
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
  const res = await fetch('/datasets/lexicons/strongs_concordance_index.json');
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
}> {
  const q = opts.query.trim();
  if (!q) return { jumpTarget: null, results: [], totalMatches: 0 };

  const jumpTarget = parseRefString(q);
  const bible = await loadBibleVersion(opts.versionId);

  // Parse Boolean expression: support quoted phrases, AND, OR, NOT
  const orBranches = q.split(/\s+OR\s+/i).map((b) => b.trim()).filter(Boolean);

  const compileBranch = (branch: string) => {
    const tokens: { term: string; negate: boolean; exactPhrase: boolean }[] = [];
    const regex = /(-?NOT\s+)?("([^"]+)"|(\S+))/gi;
    // Simpler tokenizer handling NOT prefix and "..."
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
    void regex;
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
  const tasks: { label: string; run: () => Promise<unknown> }[] = [
    { label: 'KJV (King James Version)', run: () => loadBibleVersion('KJV') },
    { label: 'WEB (World English Bible)', run: () => loadBibleVersion('WEB') },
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
