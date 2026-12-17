import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns, Diff } from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS } from '../../data/canonicalBooks';
import { getChapterVerses } from '../../services/datasetService';
import type { UserPreferences } from '../../types';
import { AVAILABLE_VERSIONS } from '../bible-reader/BibleReaderView';

interface ParallelBibleViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const ParallelBibleView: React.FC<ParallelBibleViewProps> = ({
  prefs,
  onUpdatePrefs,
  onNavigateRef,
}) => {
  const { activeBookId: bookId, activeChapter: chapter } = prefs;
  const bookMeta = BOOK_MAP.get(bookId) || CANONICAL_BOOKS[0];

  const [selectedVersions, setSelectedVersions] = useState<string[]>(
    prefs.parallelVersions.length >= 2 ? prefs.parallelVersions : ['KJV', 'WEB', 'ASV']
  );
  const [highlightDiffs, setHighlightDiffs] = useState(true);
  const [columnsData, setColumnsData] = useState<Record<string, Record<number, string>>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      const map: Record<string, Record<number, string>> = {};
      await Promise.all(
        selectedVersions.map(async (vId) => {
          try {
            const verses = await getChapterVerses(vId, bookId, chapter);
            map[vId] = {};
            for (const v of verses) map[vId][v.verse] = v.text;
          } catch {
            map[vId] = {};
          }
        })
      );
      if (active) {
        setColumnsData(map);
        setLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, [selectedVersions, bookId, chapter]);

  const verseNumbers = useMemo(() => {
    const base = columnsData[selectedVersions[0]] || {};
    return Object.keys(base)
      .map(Number)
      .sort((a, b) => a - b);
  }, [columnsData, selectedVersions]);

  const toggleVersion = (vId: string) => {
    let next: string[];
    if (selectedVersions.includes(vId)) {
      if (selectedVersions.length <= 2) return; // Keep at least 2 for comparison
      next = selectedVersions.filter((x) => x !== vId);
    } else {
      if (selectedVersions.length >= 4) next = [...selectedVersions.slice(1), vId];
      else next = [...selectedVersions, vId];
    }
    setSelectedVersions(next);
    onUpdatePrefs({ parallelVersions: next });
  };

  // Word difference detector comparing a secondary translation's verse against the primary column
  const renderDiffWords = (text: string, baselineText: string, isBaseline: boolean) => {
    if (!highlightDiffs || isBaseline || !baselineText) return text;
    const baseWords = new Set(
      baselineText
        .toLowerCase()
        .replace(/[^\w\s']/g, '')
        .split(/\s+/)
        .filter(Boolean)
    );
    return text.split(/(\s+)/).map((tok, i) => {
      if (/^\s+$/.test(tok)) return <span key={i}>{tok}</span>;
      const norm = tok.toLowerCase().replace(/[^\w']/g, '');
      const differs = norm.length > 2 && !baseWords.has(norm);
      return (
        <span
          key={i}
          className={differs ? 'rounded px-0.5' : undefined}
          style={differs ? { backgroundColor: 'rgba(201, 162, 77, 0.25)' } : undefined}
        >
          {tok}
        </span>
      );
    });
  };

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Columns className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Parallel Translation Comparison — {bookMeta.name} {chapter}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Compare 2 to 4 synchronized translations side by side (including historical Latin Vulgate)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Book"
            value={bookId}
            onChange={(e) => onNavigateRef(e.target.value, 1, 1)}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {CANONICAL_BOOKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => chapter > 1 && onNavigateRef(bookId, chapter - 1, 1)}
            disabled={chapter <= 1}
            className="p-1.5 rounded-lg border disabled:opacity-40 cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            aria-label="Select Chapter"
            value={chapter}
            onChange={(e) => onNavigateRef(bookId, Number(e.target.value), 1)}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-mono-data"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map((ch) => (
              <option key={ch} value={ch}>
                Ch {ch}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => chapter < bookMeta.chapters && onNavigateRef(bookId, chapter + 1, 1)}
            disabled={chapter >= bookMeta.chapters}
            className="p-1.5 rounded-lg border disabled:opacity-40 cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setHighlightDiffs((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: highlightDiffs ? 'var(--accent-gold)' : 'var(--border-hairline)',
              backgroundColor: highlightDiffs ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            <Diff className="w-3.5 h-3.5" />
            <span>Highlight Differences</span>
          </button>
        </div>
      </div>

      {/* Translation Selector Strip */}
      <div
        className="border-b px-6 py-2.5 flex flex-wrap items-center gap-2 text-xs"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
      >
        <span style={{ color: 'var(--text-muted)' }}>Active Columns ({selectedVersions.length}/4):</span>
        {AVAILABLE_VERSIONS.map((v) => {
          const active = selectedVersions.includes(v.id);
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => toggleVersion(v.id)}
              className="rounded-md border px-2.5 py-1 font-medium cursor-pointer transition-colors"
              style={{
                borderColor: active ? 'var(--accent-navy)' : 'var(--border-hairline)',
                backgroundColor: active ? 'var(--accent-navy)' : 'var(--bg-surface)',
                color: active ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              {v.id}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading parallel translations...</p>
        ) : (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Column Headers */}
            <div
              className="grid gap-4 pb-2 border-b text-xs font-semibold sticky top-0 py-2"
              style={{
                gridTemplateColumns: `repeat(${selectedVersions.length}, minmax(0, 1fr))`,
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {selectedVersions.map((vId, idx) => (
                <div key={vId}>
                  {AVAILABLE_VERSIONS.find((v) => v.id === vId)?.name || vId}
                  {idx === 0 && <span className="ml-2 font-normal" style={{ color: 'var(--text-muted)' }}>(Baseline)</span>}
                </div>
              ))}
            </div>

            {verseNumbers.map((vsNum) => {
              const baselineText = columnsData[selectedVersions[0]]?.[vsNum] || '';
              return (
                <div
                  key={vsNum}
                  className="grid gap-4 border-b pb-4"
                  style={{
                    gridTemplateColumns: `repeat(${selectedVersions.length}, minmax(0, 1fr))`,
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {selectedVersions.map((vId, colIdx) => {
                    const txt = columnsData[vId]?.[vsNum] || '—';
                    return (
                      <div key={vId} className="text-sm leading-relaxed font-serif-editorial">
                        <span className="font-mono-data text-xs font-bold mr-2" style={{ color: 'var(--accent-gold)' }}>
                          {vsNum}
                        </span>
                        {renderDiffWords(txt, baselineText, colIdx === 0 || vId === 'VUL')}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
