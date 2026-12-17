import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Search } from 'lucide-react';
import { BOOK_MAP, formatRef, parseRefString } from '../../data/canonicalBooks';
import {
  getSingleVerseText,
  loadLexicon,
  loadStrongsConcordanceIndex,
} from '../../services/datasetService';
import { downloadTextFile } from '../../services/exportBackupService';
import type { LexicalEntry, StrongsConcordanceEntry } from '../../types';

interface ConcordanceViewProps {
  initialStrong?: string;
  primaryVersion: string;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const ConcordanceView: React.FC<ConcordanceViewProps> = ({
  initialStrong,
  primaryVersion,
  onNavigateRef,
}) => {
  const [query, setQuery] = useState(initialStrong || 'G3056');
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [bookFilter, setBookFilter] = useState<string>('ALL');
  const [hebrewLex, setHebrewLex] = useState<Record<string, LexicalEntry>>({});
  const [greekLex, setGreekLex] = useState<Record<string, LexicalEntry>>({});
  const [concIndex, setConcIndex] = useState<Record<string, StrongsConcordanceEntry>>({});
  const [activeStrong, setActiveStrong] = useState<string>(initialStrong || 'G3056');
  const [versePreviews, setVersePreviews] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialStrong) {
      setQuery(initialStrong);
      setActiveStrong(initialStrong);
    }
  }, [initialStrong]);

  useEffect(() => {
    let active = true;
    async function boot() {
      setLoading(true);
      const [h, g, c] = await Promise.all([
        loadLexicon('hebrew'),
        loadLexicon('greek'),
        loadStrongsConcordanceIndex(),
      ]);
      if (active) {
        setHebrewLex(h);
        setGreekLex(g);
        setConcIndex(c);
        setLoading(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, []);

  // Search matching Strong's entries by Strong's code, English gloss, lemma, script, or transliteration
  const matchingEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: { entry: LexicalEntry; conc?: StrongsConcordanceEntry }[] = [];
    const seen = new Set<string>();

    const checkDict = (dict: Record<string, LexicalEntry>, isHeb: boolean) => {
      if (testamentFilter === 'OT' && !isHeb) return;
      if (testamentFilter === 'NT' && isHeb) return;
      for (const item of Object.values(dict)) {
        if (seen.has(item.canonical)) continue;
        const matchStrong =
          item.canonical.toLowerCase() === q ||
          item.strong.toLowerCase() === q ||
          item.canonical.toLowerCase().startsWith(q);
        const matchText =
          item.gloss.toLowerCase().includes(q) ||
          item.translit.toLowerCase().includes(q) ||
          item.lemma.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q);
        if (matchStrong || matchText) {
          seen.add(item.canonical);
          results.push({ entry: item, conc: concIndex[item.canonical] });
          if (results.length >= 60) break;
        }
      }
    };

    checkDict(hebrewLex, true);
    checkDict(greekLex, false);

    // Prioritize exact Strong's number or high-frequency matches
    return results.sort((a, b) => {
      if (a.entry.canonical.toLowerCase() === q) return -1;
      if (b.entry.canonical.toLowerCase() === q) return 1;
      return (b.conc?.total || 0) - (a.conc?.total || 0);
    });
  }, [query, testamentFilter, hebrewLex, greekLex, concIndex]);

  const selectedLex = useMemo(() => {
    const norm = activeStrong.replace(/^([HG])0*/, '$1').replace(/[A-Za-z]+$/, '');
    return (norm.startsWith('H') ? hebrewLex[norm] : greekLex[norm]) || matchingEntries[0]?.entry || null;
  }, [activeStrong, hebrewLex, greekLex, matchingEntries]);

  const selectedConc = useMemo(() => {
    if (!selectedLex) return null;
    return concIndex[selectedLex.canonical] || null;
  }, [selectedLex, concIndex]);

  const filteredRefs = useMemo(() => {
    if (!selectedConc) return [];
    return selectedConc.refs.filter((r) => {
      const parsed = parseRefString(r);
      if (!parsed) return false;
      const bk = BOOK_MAP.get(parsed.bookId);
      if (testamentFilter !== 'ALL' && bk?.testament !== testamentFilter) return false;
      if (bookFilter !== 'ALL' && parsed.bookId !== bookFilter) return false;
      return true;
    });
  }, [selectedConc, testamentFilter, bookFilter]);

  useEffect(() => {
    let active = true;
    async function loadPreviews() {
      const slice = filteredRefs.slice(0, 35);
      const map: Record<string, string> = {};
      await Promise.all(
        slice.map(async (r) => {
          const p = parseRefString(r);
          if (!p) return;
          map[r] = await getSingleVerseText(primaryVersion, p.bookId, p.chapter, p.verse).catch(() => '');
        })
      );
      if (active) setVersePreviews(map);
    }
    loadPreviews();
    return () => {
      active = false;
    };
  }, [filteredRefs, primaryVersion]);

  const handleExportCsv = () => {
    if (!selectedLex || !selectedConc) return;
    const rows = [
      ['Strong', 'Lemma', 'Transliteration', 'Gloss', 'Reference', `Text (${primaryVersion})`].join(','),
      ...filteredRefs.map((r) => {
        const txt = (versePreviews[r] || '').replace(/"/g, '""');
        return `"${selectedLex.canonical}","${selectedLex.lemma}","${selectedLex.translit}","${selectedLex.gloss}","${r}","${txt}"`;
      }),
    ];
    downloadTextFile(`concordance_${selectedLex.canonical}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2">
              <BookOpen className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              Complete Strong’s Concordance (Hebrew, Aramaic &amp; Koine Greek)
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Search by Strong’s number (H430, G3056), English word, Hebrew/Greek script, transliteration, or lemma
            </p>
          </div>
          {selectedConc && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Occurrences CSV</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Strong's (e.g. G26, H2617), English (grace, covenant), Greek (λόγος), Hebrew (חסד)..."
              className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(['ALL', 'OT', 'NT'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTestamentFilter(t)}
                className="rounded-lg px-3 py-2 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: testamentFilter === t ? 'var(--accent-navy)' : 'var(--bg-subtle)',
                  color: testamentFilter === t ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                {t === 'ALL' ? 'All Testaments' : t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-sm" style={{ color: 'var(--text-muted)' }}>
          Loading Strong’s Hebrew &amp; Greek lexicons and canonical index...
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Matching Entries List */}
          <div className="lg:col-span-4 border-r overflow-y-auto p-4 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-xs font-medium pb-1" style={{ color: 'var(--text-muted)' }}>
              {matchingEntries.length} Lexical Entries Found
            </div>
            {matchingEntries.map(({ entry, conc }) => {
              const active = selectedLex?.canonical === entry.canonical;
              return (
                <button
                  key={entry.canonical}
                  type="button"
                  onClick={() => {
                    setActiveStrong(entry.canonical);
                    setBookFilter('ALL');
                  }}
                  className="w-full text-left rounded-lg border p-3 transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: active ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono-data text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                      {entry.canonical}
                    </span>
                    <span className="font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
                      {conc?.total ?? 0} occurrences
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className={`text-lg font-semibold ${entry.canonical.startsWith('H') ? 'font-hebrew' : 'font-greek'}`}>
                      {entry.lemma}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      ({entry.translit})
                    </span>
                  </div>
                  <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                    {entry.gloss}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detailed Concordance & Occurrences */}
          <div className="lg:col-span-8 overflow-y-auto p-6 space-y-6">
            {!selectedLex ? (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Select a lexical entry on the left to examine its full definition, first-occurrence breakdown, and verse occurrences.
              </p>
            ) : (
              <>
                <div className="border-b pb-5 space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <div>
                      <span className="font-mono-data text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                        Strong’s {selectedLex.canonical} · {selectedLex.canonical.startsWith('H') ? 'Hebrew / Aramaic' : 'Koine Greek'}
                      </span>
                      <h2 className="text-3xl font-semibold mt-1 flex items-baseline gap-3">
                        <span className={selectedLex.canonical.startsWith('H') ? 'font-hebrew' : 'font-greek'}>
                          {selectedLex.lemma}
                        </span>
                        <span className="text-lg font-normal" style={{ color: 'var(--text-secondary)' }}>
                          {selectedLex.translit}
                        </span>
                      </h2>
                    </div>
                    {selectedConc && (
                      <div className="text-right font-mono-data text-sm">
                        <div className="font-bold text-lg">{selectedConc.total} total uses</div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          OT: {selectedConc.ot} · NT: {selectedConc.nt}
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                    {selectedLex.meaning}
                  </p>
                </div>

                {selectedConc && (
                  <>
                    {/* 4-Way First Occurrence Box */}
                    <div className="rounded-xl border p-4 space-y-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
                      <h3 className="text-xs font-semibold">4-Way First Occurrence Distinction</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div>
                          <span style={{ color: 'var(--text-muted)' }}>First Lemma / Root Occurrence: </span>
                          <strong>{selectedConc.firstLemmaRef}</strong>
                        </div>
                        {Object.entries(selectedConc.firstForms)
                          .slice(0, 3)
                          .map(([form, ref]) => (
                            <div key={form}>
                              <span style={{ color: 'var(--text-muted)' }}>Inflected "{form}": </span>
                              <strong>{ref}</strong>
                            </div>
                          ))}
                      </div>
                    </div>

                    {/* Book Distribution Filter */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold">
                        Scripture Occurrences ({filteredRefs.length}
                        {selectedConc.total > selectedConc.refs.length ? ` shown of ${selectedConc.total}` : ''})
                      </h3>
                      <select
                        aria-label="Filter by Bible book"
                        value={bookFilter}
                        onChange={(e) => setBookFilter(e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                      >
                        <option value="ALL">All Books ({Object.keys(selectedConc.books).length})</option>
                        {Object.entries(selectedConc.books).map(([bId, count]) => (
                          <option key={bId} value={bId}>
                            {BOOK_MAP.get(bId)?.name || bId} ({count})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2.5">
                      {filteredRefs.slice(0, 60).map((r) => {
                        const parsed = parseRefString(r);
                        if (!parsed) return null;
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => onNavigateRef(parsed.bookId, parsed.chapter, parsed.verse)}
                            className="w-full text-left rounded-lg border p-3.5 hover:opacity-85 transition-opacity cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                          >
                            <div className="font-mono-data text-xs font-bold" style={{ color: 'var(--accent-royal)' }}>
                              {formatRef(parsed.bookId, parsed.chapter, parsed.verse)} ({primaryVersion})
                            </div>
                            <p className="mt-1 text-sm font-serif-editorial">
                              {versePreviews[r] || 'Click to open passage...'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
