import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Columns, Copy, Diff, KeyRound } from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef } from '../../data/canonicalBooks';
import {
  DEFAULT_TRANSLATION_CATALOG,
  fetchTranslationRegistry,
  getChapterPayload,
  TranslationAccessError,
} from '../../services/datasetService';
import type { TranslationMetadata, UserPreferences } from '../../types';

interface ParallelBibleViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onOpenAdmin?: () => void;
}

interface ColumnResult {
  verses: Record<number, string>;
  attribution: string;
  licenceError: TranslationAccessError | null;
}

export const ParallelBibleView: React.FC<ParallelBibleViewProps> = ({
  prefs,
  onUpdatePrefs,
  onNavigateRef,
  onOpenAdmin,
}) => {
  const { activeBookId: bookId, activeChapter: chapter } = prefs;
  const bookMeta = BOOK_MAP.get(bookId) || CANONICAL_BOOKS[0];

  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);
  const [selectedVersions, setSelectedVersions] = useState<string[]>(
    prefs.parallelVersions.length >= 2 ? prefs.parallelVersions : ['KJV', 'BSB', 'WEB']
  );
  const [highlightDiffs, setHighlightDiffs] = useState(true);
  const [columnsData, setColumnsData] = useState<Record<string, ColumnResult>>({});
  const [loading, setLoading] = useState(true);
  const [copyToast, setCopyToast] = useState<string | null>(null);

  useEffect(() => {
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      const map: Record<string, ColumnResult> = {};
      await Promise.all(
        selectedVersions.map(async (vId) => {
          try {
            const payload = await getChapterPayload(vId, bookId, chapter);
            const vMap: Record<number, string> = {};
            for (const v of payload.verses) vMap[v.verse] = v.text;
            map[vId] = {
              verses: vMap,
              attribution: payload.copyrightAttribution,
              licenceError: null,
            };
          } catch (err) {
            const meta = catalog.find((c) => c.id === vId);
            map[vId] = {
              verses: {},
              attribution: meta?.copyrightAttribution || '',
              licenceError:
                err instanceof TranslationAccessError
                  ? err
                  : new TranslationAccessError({
                      message: err instanceof Error ? err.message : 'Unable to load translation.',
                      code: 'LICENCE_REQUIRED',
                      versionId: vId,
                      publisher: meta?.publisher,
                      licenseType: meta?.licenseType,
                    }),
            };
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
  }, [selectedVersions, bookId, chapter, catalog]);

  const verseNumbers = useMemo(() => {
    const numSet = new Set<number>();
    for (const vId of selectedVersions) {
      const col = columnsData[vId]?.verses;
      if (col) {
        for (const k of Object.keys(col)) {
          numSet.add(Number(k));
        }
      }
    }
    return Array.from(numSet).sort((a, b) => a - b);
  }, [columnsData, selectedVersions]);

  // Pick the first column that actually has loaded verse text to serve as the diff baseline
  const baselineVersionId = useMemo(() => {
    return selectedVersions.find((vId) => Object.keys(columnsData[vId]?.verses || {}).length > 0) || selectedVersions[0];
  }, [columnsData, selectedVersions]);

  const toggleVersion = (vId: string) => {
    let next: string[];
    if (selectedVersions.includes(vId)) {
      if (selectedVersions.length <= 2) return;
      next = selectedVersions.filter((x) => x !== vId);
    } else {
      if (selectedVersions.length >= 4) next = [...selectedVersions.slice(1), vId];
      else next = [...selectedVersions, vId];
    }
    setSelectedVersions(next);
    onUpdatePrefs({ parallelVersions: next });
  };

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

  const handleCopyVerseComparison = (vsNum: number) => {
    const refLabel = formatRef(bookId, chapter, vsNum);
    const lines = selectedVersions
      .map((vId) => {
        const col = columnsData[vId];
        if (col?.licenceError) return `${vId}: [Licence Required]`;
        const txt = col?.verses?.[vsNum];
        return txt ? `${vId}: ${txt}` : null;
      })
      .filter(Boolean);
    if (lines.length === 0) return;
    navigator.clipboard?.writeText(`${refLabel}\n${lines.join('\n')}`);
    setCopyToast(`Copied ${refLabel} across ${lines.length} translations`);
    setTimeout(() => setCopyToast(null), 2400);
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
            Compare 2 to 4 synchronized translations side by side (Public Domain &amp; Authorised Publisher Editions)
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
            aria-label="Previous Chapter"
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
            aria-label="Next Chapter"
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
        {catalog.map((v) => {
          const active = selectedVersions.includes(v.id);
          const needsLicence = v.availability === 'licence_required';
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => toggleVersion(v.id)}
              title={`${v.name} — ${needsLicence ? 'Licence Required' : v.offlinePermitted ? 'Free Offline' : 'Authorised Online'}`}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium cursor-pointer transition-colors"
              style={{
                borderColor: active ? 'var(--accent-navy)' : needsLicence ? '#D97706' : 'var(--border-hairline)',
                backgroundColor: active ? 'var(--accent-navy)' : 'var(--bg-surface)',
                color: active ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              <span>{v.id}</span>
              {needsLicence && (
                <span className="text-[9px] font-mono-data px-1 rounded" style={{ backgroundColor: 'rgba(217, 119, 6, 0.2)', color: active ? '#FDE68A' : '#B45309' }}>
                  Licence
                </span>
              )}
            </button>
          );
        })}
      </div>

      {copyToast && (
        <div
          role="status"
          className="mx-6 mt-3 rounded-lg border px-3 py-2 text-xs font-medium"
          style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-subtle)' }}
        >
          {copyToast}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading parallel translations...</p>
        ) : (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Column Headers & Per-Column Licence Status */}
            <div
              className="grid gap-4 pb-3 border-b text-xs sticky top-0 py-2"
              style={{
                gridTemplateColumns: `repeat(${selectedVersions.length}, minmax(0, 1fr))`,
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {selectedVersions.map((vId) => {
                const meta = catalog.find((v) => v.id === vId);
                const colErr = columnsData[vId]?.licenceError;
                return (
                  <div key={vId} className="space-y-1">
                    <div className="font-semibold">
                      {meta?.name || vId}
                      {vId === baselineVersionId && (
                        <span className="ml-2 font-normal" style={{ color: 'var(--text-muted)' }}>(Baseline)</span>
                      )}
                    </div>
                    {colErr && (
                      <div
                        className="rounded border p-2 text-[11px] font-normal space-y-1"
                        style={{ borderColor: '#D97706', backgroundColor: 'var(--bg-subtle)', color: '#B45309' }}
                      >
                        <div className="flex items-center gap-1 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Licence Required ({meta?.publisher})</span>
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>{colErr.message}</div>
                        {onOpenAdmin && (
                          <button
                            type="button"
                            onClick={onOpenAdmin}
                            className="inline-flex items-center gap-1 underline cursor-pointer"
                            style={{ color: 'var(--accent-royal)' }}
                          >
                            <KeyRound className="w-3 h-3" /> Connect Licence in Admin
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {verseNumbers.length === 0 ? (
              <div className="rounded-xl border p-6 text-sm text-center" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                No authorised translations with text loaded in the active columns. Select a Public Domain / CC0 version (such as KJV, BSB, or WEB) or configure publisher credentials in Administration.
              </div>
            ) : (
              verseNumbers.map((vsNum) => {
                const baselineText = columnsData[baselineVersionId]?.verses?.[vsNum] || '';
                return (
                  <div
                    key={vsNum}
                    className="group grid gap-4 border-b pb-4 relative"
                    style={{
                      gridTemplateColumns: `repeat(${selectedVersions.length}, minmax(0, 1fr))`,
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    {selectedVersions.map((vId) => {
                      const col = columnsData[vId];
                      if (col?.licenceError) {
                        return (
                          <div key={vId} className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
                            <span className="font-mono-data font-bold mr-2 not-italic" style={{ color: '#D97706' }}>
                              {vsNum}
                            </span>
                            Licence Required — awaiting authorised access
                          </div>
                        );
                      }
                      const txt = col?.verses?.[vsNum] || '—';
                      return (
                        <div key={vId} className="text-sm leading-relaxed font-serif-editorial">
                          <span className="font-mono-data text-xs font-bold mr-2" style={{ color: 'var(--accent-gold)' }}>
                            {vsNum}
                          </span>
                          {renderDiffWords(txt, baselineText, vId === baselineVersionId || vId === 'VUL')}
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => handleCopyVerseComparison(vsNum)}
                      title={`Copy ${formatRef(bookId, chapter, vsNum)} comparison`}
                      className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 focus:opacity-100 rounded border px-2 py-0.5 text-[10px] inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Copy className="w-3 h-3" /> Copy Row
                    </button>
                  </div>
                );
              })
            )}

            {/* Copyright Acknowledgements & Attribution Footer */}
            <footer
              className="rounded-xl border p-4 text-[11px] space-y-1.5"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
            >
              <div className="font-semibold uppercase tracking-wider">Copyright Acknowledgements &amp; Attribution</div>
              {selectedVersions.map((vId) => {
                const meta = catalog.find((c) => c.id === vId);
                const attr = columnsData[vId]?.attribution || meta?.copyrightAttribution;
                if (!attr) return null;
                return (
                  <div key={vId}>
                    <strong>{vId}:</strong> {attr}
                  </div>
                );
              })}
            </footer>
          </div>
        )}
      </div>
    </div>
  );
};
