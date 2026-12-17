import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Languages } from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef } from '../../data/canonicalBooks';
import { getChapterVerses, loadBookInterlinear } from '../../services/datasetService';
import { decodeMorphology } from '../../services/morphologyParser';
import type { InterlinearWord, UserPreferences } from '../../types';
import { WordStudyDrawer } from '../word-study/WordStudyDrawer';

interface LanguagesResearchViewProps {
  prefs: UserPreferences;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onOpenConcordance: (strong: string) => void;
}

export const LanguagesResearchView: React.FC<LanguagesResearchViewProps> = ({
  prefs,
  onNavigateRef,
  onOpenConcordance,
}) => {
  const { activeBookId: bookId, activeChapter: chapter } = prefs;
  const bookMeta = BOOK_MAP.get(bookId) || CANONICAL_BOOKS[0];

  const [interlinearCh, setInterlinearCh] = useState<Record<string, InterlinearWord[]>>({});
  const [englishVerses, setEnglishVerses] = useState<Record<number, string>>({});
  const [vulgateVerses, setVulgateVerses] = useState<Record<number, string>>({});
  const [showLatin, setShowLatin] = useState(true);
  const [posFilter, setPosFilter] = useState<'ALL' | 'Verb' | 'Noun' | 'Aramaic'>('ALL');
  const [loading, setLoading] = useState(true);
  const [selectedWord, setSelectedWord] = useState<{ verse: number; idx: number } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [ilBook, eng, vul] = await Promise.all([
          loadBookInterlinear(bookId),
          getChapterVerses(prefs.primaryVersion, bookId, chapter),
          getChapterVerses('VUL', bookId, chapter).catch(() => []),
        ]);
        if (!active) return;
        setInterlinearCh(ilBook[String(chapter)] || {});
        const eMap: Record<number, string> = {};
        for (const v of eng) eMap[v.verse] = v.text;
        setEnglishVerses(eMap);
        const vMap: Record<number, string> = {};
        for (const v of vul) vMap[v.verse] = v.text;
        setVulgateVerses(vMap);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [bookId, chapter, prefs.primaryVersion]);

  const verseNums = Object.keys(interlinearCh)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Languages className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Original Languages &amp; Interlinear Laboratory
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {bookMeta.testament === 'OT'
              ? 'Biblical Hebrew & Aramaic (Westminster Leningrad Codex / STEPBible TAHOT)'
              : 'Koine Greek (NA28 / Tyndale / Byz / TR — STEPBible TAGNT)'}{' '}
            · Tap any word for full parsing &amp; 4-way first-occurrence analysis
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
                {b.name} ({b.testament === 'OT' ? 'Hebrew/Aramaic' : 'Greek'})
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
            {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map((c) => (
              <option key={c} value={c}>
                Ch {c}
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
            onClick={() => setShowLatin((v) => !v)}
            className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: showLatin ? 'var(--accent-gold)' : 'var(--border-hairline)',
              backgroundColor: showLatin ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            Latin Vulgate: {showLatin ? 'Shown' : 'Hidden'}
          </button>
        </div>
      </div>

      {/* Grammar Filter Bar */}
      <div
        className="border-b px-6 py-2.5 flex flex-wrap items-center gap-2 text-xs"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
      >
        <span style={{ color: 'var(--text-muted)' }}>Highlight Grammatical Forms:</span>
        {(['ALL', 'Verb', 'Noun', 'Aramaic'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setPosFilter(f)}
            className="rounded-md px-2.5 py-1 font-medium cursor-pointer"
            style={{
              backgroundColor: posFilter === f ? 'var(--accent-navy)' : 'var(--bg-surface)',
              color: posFilter === f ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            {f === 'ALL' ? 'All Words' : f === 'Aramaic' ? 'Biblical Aramaic Only' : `${f}s`}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {loading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading interlinear morphological corpus for {bookMeta.name} {chapter}...
          </p>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6">
            {verseNums.map((vsNum) => {
              const tokens = interlinearCh[String(vsNum)] || [];
              const isOT = bookMeta.testament === 'OT';
              return (
                <article
                  key={vsNum}
                  className="rounded-xl border p-5 space-y-4"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
                    <span className="font-mono-data text-sm font-bold" style={{ color: 'var(--accent-gold)' }}>
                      {formatRef(bookId, chapter, vsNum)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {tokens.length} original-language words
                    </span>
                  </div>

                  {/* English Reference Line */}
                  {englishVerses[vsNum] && (
                    <p className="text-sm font-serif-editorial leading-relaxed">
                      <strong>{prefs.primaryVersion}:</strong> {englishVerses[vsNum]}
                    </p>
                  )}

                  {/* Latin Vulgate Comparison Line */}
                  {showLatin && vulgateVerses[vsNum] && (
                    <p className="text-xs italic font-serif-editorial" style={{ color: 'var(--text-secondary)' }}>
                      <strong>Latin Vulgate (Historical Translation):</strong> {vulgateVerses[vsNum]}
                    </p>
                  )}

                  {/* Interlinear Word Cards */}
                  <div className={`flex flex-wrap gap-2.5 ${isOT ? 'flex-row-reverse justify-end' : ''}`}>
                    {tokens.map((tk, idx) => {
                      const morph = decodeMorphology(tk.m, tk.lang);
                      const highlighted =
                        posFilter === 'ALL'
                          ? false
                          : posFilter === 'Aramaic'
                          ? tk.lang === 'arc'
                          : morph.partOfSpeech === posFilter;
                      return (
                        <button
                          key={`${tk.es}-${idx}`}
                          type="button"
                          onClick={() => setSelectedWord({ verse: vsNum, idx })}
                          className="rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer hover:opacity-85"
                          style={{
                            borderColor: highlighted ? 'var(--accent-gold)' : 'var(--border-hairline)',
                            backgroundColor: highlighted ? 'rgba(201, 162, 77, 0.14)' : 'var(--bg-canvas)',
                          }}
                        >
                          <div className={`text-lg font-semibold ${tk.lang !== 'grc' ? 'font-hebrew' : 'font-greek'}`}>
                            {tk.w}
                          </div>
                          <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                            {tk.tr}
                          </div>
                          <div className="text-xs mt-0.5 font-medium">{tk.en}</div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                            <span style={{ color: 'var(--accent-gold)' }}>{tk.s}</span>
                            <span>·</span>
                            <span>{tk.m}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {selectedWord && (
        <WordStudyDrawer
          bookId={bookId}
          chapter={chapter}
          verse={selectedWord.verse}
          verseTokens={interlinearCh[String(selectedWord.verse)] || []}
          initialTokenIndex={selectedWord.idx}
          onClose={() => setSelectedWord(null)}
          onNavigateRef={(b, c, v) => {
            setSelectedWord(null);
            onNavigateRef(b, c, v);
          }}
          onOpenConcordance={(s) => {
            setSelectedWord(null);
            onOpenConcordance(s);
          }}
        />
      )}
    </div>
  );
};
