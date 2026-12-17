import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bookmark, History, Search, ArrowRight } from 'lucide-react';
import { CANONICAL_BOOKS, formatRef, parseRefString } from '../../data/canonicalBooks';
import { getDB } from '../../database/db';
import {
  DEFAULT_TRANSLATION_CATALOG,
  fetchTranslationRegistry,
  searchBibleText,
  TranslationAccessError,
  type BibleSearchResult,
} from '../../services/datasetService';
import type { HighlightRecord, NoteRecord, SavedSearchRecord, TranslationMetadata } from '../../types';

interface AdvancedSearchViewProps {
  primaryVersion: string;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onOpenConcordance: (query: string) => void;
}

export const AdvancedSearchView: React.FC<AdvancedSearchViewProps> = ({
  primaryVersion,
  onNavigateRef,
  onOpenConcordance,
}) => {
  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);
  const [query, setQuery] = useState('');
  const [versionId, setVersionId] = useState(primaryVersion);
  const [testament, setTestament] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [bookId, setBookId] = useState('ALL');
  const [exactWord, setExactWord] = useState(false);

  const [results, setResults] = useState<BibleSearchResult[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [jumpTarget, setJumpTarget] = useState<{ bookId: string; chapter: number; verse: number } | null>(null);
  const [searchAttribution, setSearchAttribution] = useState('');
  const [searchLicenceError, setSearchLicenceError] = useState<TranslationAccessError | null>(null);
  const [noteMatches, setNoteMatches] = useState<NoteRecord[]>([]);
  const [highlightMatches, setHighlightMatches] = useState<HighlightRecord[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearchRecord[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
    getDB()
      .then((db) => db.getAll('savedSearches'))
      .then((rows) => setSavedSearches(rows.reverse()))
      .catch(() => {});
  }, []);

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    setSearching(true);
    setSearchLicenceError(null);
    setSearchAttribution('');
    try {
      const db = await getDB();
      // Always search local notes/highlights & parse reference jump even if commercial translation search awaits licence
      setJumpTarget(parseRefString(q));
      const qLow = q.toLowerCase();
      const [allNotes, allHighlights] = await Promise.all([db.getAll('notes'), db.getAll('highlights')]);
      setNoteMatches(
        allNotes.filter(
          (n) => n.title.toLowerCase().includes(qLow) || n.contentText.toLowerCase().includes(qLow)
        )
      );
      setHighlightMatches(
        allHighlights.filter(
          (h) =>
            (h.annotation && h.annotation.toLowerCase().includes(qLow)) ||
            (h.topic && h.topic.toLowerCase().includes(qLow))
        )
      );

      const bibleRes = await searchBibleText({ query: q, versionId, testament, bookId, exactWord, limit: 150 });
      setResults(bibleRes.results);
      setTotalMatches(bibleRes.totalMatches);
      setJumpTarget(bibleRes.jumpTarget);
      setSearchAttribution(bibleRes.copyrightAttribution || '');
    } catch (err) {
      setResults([]);
      setTotalMatches(0);
      if (err instanceof TranslationAccessError) {
        setSearchLicenceError(err);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSaveSearch = async () => {
    if (!query.trim()) return;
    const rec: SavedSearchRecord = {
      id: `ss_${Date.now()}`,
      query: query.trim(),
      versionId,
      testament,
      createdAt: new Date().toISOString(),
    };
    const db = await getDB();
    await db.put('savedSearches', rec);
    setSavedSearches((prev) => [rec, ...prev]);
  };

  const isStrongsQuery = /^[HG]\d+$/i.test(query.trim());

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Search className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Intelligent Offline Bible &amp; Study Search
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Supports exact phrase ("in the beginning"), Boolean operators (faith AND works, grace OR mercy, love NOT fear), Scripture jumps (John 3:16), and personal notes
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search e.g. "shepherd", grace AND peace, John 3:16, or G26...'
            className="flex-1 min-w-[240px] rounded-lg border px-3.5 py-2 text-sm"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          />
          <button
            type="submit"
            disabled={searching}
            className="rounded-lg px-5 py-2 text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
          <button
            type="button"
            onClick={handleSaveSearch}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Save
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <select
            aria-label="Version"
            value={versionId}
            onChange={(e) => setVersionId(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {catalog.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {v.name} {v.availability === 'licence_required' ? '(Licence Required)' : ''}
              </option>
            ))}
          </select>

          <select
            aria-label="Testament"
            value={testament}
            onChange={(e) => setTestament(e.target.value as 'ALL' | 'OT' | 'NT')}
            className="rounded-lg border px-2.5 py-1.5"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <option value="ALL">All Testaments</option>
            <option value="OT">Old Testament</option>
            <option value="NT">New Testament</option>
          </select>

          <select
            aria-label="Book"
            value={bookId}
            onChange={(e) => setBookId(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <option value="ALL">All 66 Books</option>
            {CANONICAL_BOOKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={exactWord}
              onChange={(e) => setExactWord(e.target.checked)}
            />
            <span>Exact whole word</span>
          </label>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto w-full">
        {searchLicenceError && (
          <div
            className="rounded-xl border p-4 space-y-2 text-xs"
            style={{ borderColor: '#D97706', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="flex items-center gap-2 font-semibold text-sm" style={{ color: '#B45309' }}>
              <AlertTriangle className="w-4 h-4" />
              Licence Required for {searchLicenceError.versionId} Search ({searchLicenceError.publisher})
            </div>
            <p style={{ color: 'var(--text-primary)' }}>{searchLicenceError.message}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {['BSB', 'KJV', 'WEB'].map((alt) => (
                <button
                  key={alt}
                  type="button"
                  onClick={() => setVersionId(alt)}
                  className="rounded border px-2.5 py-1 font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  Search in {alt} instead
                </button>
              ))}
            </div>
          </div>
        )}

        {jumpTarget && (
          <div className="rounded-xl border p-4 flex items-center justify-between gap-4" style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-subtle)' }}>
            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Direct Scripture Reference Detected</div>
              <div className="text-base font-semibold">{formatRef(jumpTarget.bookId, jumpTarget.chapter, jumpTarget.verse)}</div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateRef(jumpTarget.bookId, jumpTarget.chapter, jumpTarget.verse)}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              Open Passage <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isStrongsQuery && (
          <div className="rounded-xl border p-4 flex items-center justify-between gap-4" style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-subtle)' }}>
            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Strong’s Number Detected</div>
              <div className="text-base font-semibold">Open {query.trim().toUpperCase()} in Strong’s Concordance</div>
            </div>
            <button
              type="button"
              onClick={() => onOpenConcordance(query.trim().toUpperCase())}
              className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              Open Concordance
            </button>
          </div>
        )}

        {/* Saved Searches */}
        {savedSearches.length > 0 && results.length === 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <History className="w-3.5 h-3.5" /> Saved Searches
            </h2>
            <div className="flex flex-wrap gap-2">
              {savedSearches.slice(0, 10).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setQuery(s.query);
                    setVersionId(s.versionId);
                    setTestament(s.testament);
                    runSearch(s.query);
                  }}
                  className="rounded-lg border px-3 py-1.5 text-xs cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  {s.query} · {s.versionId}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Personal Notes & Highlights matches */}
        {(noteMatches.length > 0 || highlightMatches.length > 0) && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">
              Matches in Personal Study ({noteMatches.length} notes · {highlightMatches.length} annotated highlights)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {noteMatches.map((n) => (
                <div key={n.id} className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                  <div className="font-semibold">{n.title}</div>
                  <p className="mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{n.contentText}</p>
                </div>
              ))}
              {highlightMatches.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onNavigateRef(h.bookId, h.chapter, h.verse)}
                  className="text-left rounded-lg border p-3 text-xs cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="font-semibold">{formatRef(h.bookId, h.chapter, h.verse)}</div>
                  <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{h.annotation}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Scripture Results */}
        {totalMatches > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">
              Scripture Results ({totalMatches} matches in {versionId}{totalMatches > 150 ? ', showing top 150' : ''})
            </h2>
            <div className="space-y-2.5">
              {results.map((r) => (
                <button
                  key={`${r.bookId}.${r.chapter}.${r.verse}`}
                  type="button"
                  onClick={() => onNavigateRef(r.bookId, r.chapter, r.verse)}
                  className="w-full text-left rounded-lg border p-4 hover:opacity-85 transition-opacity cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="font-mono-data text-xs font-bold" style={{ color: 'var(--accent-royal)' }}>
                    {r.bookName} {r.chapter}:{r.verse} ({r.versionId})
                  </div>
                  <p className="mt-1 text-sm font-serif-editorial">{r.text}</p>
                </button>
              ))}
            </div>
            {searchAttribution && (
              <div className="text-[11px] pt-2" style={{ color: 'var(--text-muted)' }}>
                {searchAttribution}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
