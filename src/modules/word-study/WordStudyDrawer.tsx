import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Languages, Search, X } from 'lucide-react';
import { BOOK_MAP, formatRef, parseRefString } from '../../data/canonicalBooks';
import { getSingleVerseText, getVerseCrossRefs, lookupLexicalWord } from '../../services/datasetService';
import { decodeMorphology } from '../../services/morphologyParser';
import type { CrossRefTarget, InterlinearWord, LexicalEntry, StrongsConcordanceEntry } from '../../types';

interface WordStudyDrawerProps {
  bookId: string;
  chapter: number;
  verse: number;
  clickedEnglishWord?: string;
  verseTokens: InterlinearWord[];
  initialTokenIndex?: number;
  onClose: () => void;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onOpenConcordance: (strongNumber: string) => void;
}

export const WordStudyDrawer: React.FC<WordStudyDrawerProps> = ({
  bookId,
  chapter,
  verse,
  clickedEnglishWord,
  verseTokens,
  initialTokenIndex = 0,
  onClose,
  onNavigateRef,
  onOpenConcordance,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(initialTokenIndex);
  const [entry, setEntry] = useState<LexicalEntry | null>(null);
  const [concordance, setConcordance] = useState<StrongsConcordanceEntry | null>(null);
  const [vulgateVerse, setVulgateVerse] = useState<string>('');
  const [xrefs, setXrefs] = useState<CrossRefTarget[]>([]);
  const [loading, setLoading] = useState(false);

  // If user clicked an English word in a plain Bible view, auto-select the best matching token
  useEffect(() => {
    if (clickedEnglishWord && verseTokens.length > 0) {
      const clean = clickedEnglishWord.toLowerCase().replace(/[^a-z']/g, '');
      const idx = verseTokens.findIndex(
        (tk) =>
          tk.en.toLowerCase().includes(clean) ||
          (clean.length > 3 && tk.en.toLowerCase().includes(clean.slice(0, -1)))
      );
      setSelectedIdx(idx >= 0 ? idx : 0);
    } else {
      setSelectedIdx(initialTokenIndex);
    }
  }, [clickedEnglishWord, verseTokens, initialTokenIndex]);

  const token = verseTokens[selectedIdx] || null;

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      setLoading(true);
      try {
        const [vulg, refs] = await Promise.all([
          getSingleVerseText('VUL', bookId, chapter, verse).catch(() => ''),
          getVerseCrossRefs(bookId, chapter, verse).catch(() => []),
        ]);
        if (!active) return;
        setVulgateVerse(vulg);
        setXrefs(refs.slice(0, 8));

        if (token?.s) {
          const lexRes = await lookupLexicalWord(token.s, token.es);
          if (!active) return;
          setEntry(lexRes.entry);
          setConcordance(lexRes.concordance);
        } else {
          setEntry(null);
          setConcordance(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetails();
    return () => {
      active = false;
    };
  }, [bookId, chapter, verse, token?.s, token?.es]);

  const morph = token ? decodeMorphology(token.m, token.lang) : null;
  const isOT = BOOK_MAP.get(bookId)?.testament === 'OT';

  // Compute exact 4-way first-occurrence distinction from verified index
  const cleanInflected = (token?.w || '').replace(/[/׃]/g, '').trim();
  const cleanEngGloss = (token?.en || '').replace(/[<>\[\]/]/g, '').trim().toLowerCase();
  const firstInflectedRef =
    (cleanInflected && concordance?.firstForms?.[cleanInflected]) ||
    (concordance ? Object.entries(concordance.firstForms)[0]?.[1] : undefined) ||
    `${bookId}.${chapter}.${verse}`;
  const firstEngRef =
    (cleanEngGloss && concordance?.firstEng?.[cleanEngGloss]) ||
    (clickedEnglishWord && concordance?.firstEng?.[clickedEnglishWord.toLowerCase()]) ||
    undefined;

  const renderRefButton = (refStr: string) => {
    const parsed = parseRefString(refStr);
    if (!parsed) return <span>{refStr}</span>;
    return (
      <button
        type="button"
        onClick={() => onNavigateRef(parsed.bookId, parsed.chapter, parsed.verse)}
        className="underline decoration-dotted underline-offset-2 font-medium hover:opacity-75 cursor-pointer"
        style={{ color: 'var(--accent-royal)' }}
      >
        {formatRef(parsed.bookId, parsed.chapter, parsed.verse)}
      </button>
    );
  };

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 w-full max-w-xl border-l shadow-2xl flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-primary)',
      }}
      aria-label="Original Language Word Study"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-4 border-b px-6 py-4"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="min-w-0">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Lexical &amp; Interlinear Investigation · {formatRef(bookId, chapter, verse)}
          </p>
          <h2 className="text-lg font-semibold truncate">
            {token ? `${token.w} (${token.tr})` : 'Verse Word Analysis'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close word study"
          className="p-2 rounded-lg border cursor-pointer hover:opacity-75"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* Token selector strip for the entire verse */}
        <div>
          <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
            Select any {isOT ? 'Hebrew / Aramaic' : 'Koine Greek'} word in {formatRef(bookId, chapter, verse)}:
          </p>
          {verseTokens.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Loading original-language tokens for this verse...
            </p>
          ) : (
            <div className={`flex flex-wrap gap-2 ${isOT ? 'flex-row-reverse justify-end' : ''}`}>
              {verseTokens.map((tk, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={`${tk.es}-${idx}`}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className="rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer"
                    style={{
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                      backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                    }}
                  >
                    <div className={`text-base font-semibold ${tk.lang !== 'grc' ? 'font-hebrew' : 'font-greek'}`}>
                      {tk.w}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {tk.en}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {token && (
          <>
            {/* A. English & Original Language Header */}
            <section className="border-t pt-5 space-y-4" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {token.lang === 'arc' ? 'Biblical Aramaic (Original Text)' : token.lang === 'hbo' ? 'Biblical Hebrew (Original Text)' : 'Koine Greek (Original Text)'}
                  </span>
                  <div className={`text-3xl font-bold mt-1 ${token.lang !== 'grc' ? 'font-hebrew' : 'font-greek'}`}>
                    {token.w}
                  </div>
                  <div className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Transliteration: <strong>{token.tr || entry?.translit || '—'}</strong> · Pronunciation guide:{' '}
                    <span className="font-mono-data text-xs">{token.tr || entry?.translit}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-data text-sm font-semibold" style={{ color: 'var(--accent-gold)' }}>
                    Strong’s {token.s || '—'} {token.es && token.es !== token.s ? `(${token.es})` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => token.s && onOpenConcordance(token.s)}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium underline cursor-pointer"
                    style={{ color: 'var(--accent-royal)' }}
                  >
                    <Search className="w-3 h-3" />
                    Open in Strong’s Concordance
                  </button>
                </div>
              </div>

              {/* A & B Key Details */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm border-y py-4" style={{ borderColor: 'var(--border-hairline)' }}>
                <div>
                  <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>Contextual English Gloss</dt>
                  <dd className="font-medium mt-0.5">{token.en}{clickedEnglishWord ? ` (clicked: "${clickedEnglishWord}")` : ''}</dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>Lexical Lemma / Root</dt>
                  <dd className={`font-medium mt-0.5 ${token.lang !== 'grc' ? 'font-hebrew' : 'font-greek'}`}>
                    {token.l || entry?.lemma || '—'} {entry?.gloss ? `— "${entry.gloss}"` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>Morphological Analysis</dt>
                  <dd className="font-medium mt-0.5">
                    {morph?.summary || token.m} <span className="font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>({token.m})</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>Grammatical Breakdown</dt>
                  <dd className="text-xs mt-0.5 space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {[
                      morph?.partOfSpeech && `Category: ${morph.partOfSpeech}`,
                      morph?.stem && `Stem: ${morph.stem}`,
                      morph?.tense && `Tense: ${morph.tense}`,
                      morph?.voice && `Voice: ${morph.voice}`,
                      morph?.mood && `Mood: ${morph.mood}`,
                      morph?.person && `Person: ${morph.person}`,
                      morph?.gender && `Gender: ${morph.gender}`,
                      morph?.number && `Number: ${morph.number}`,
                      morph?.caseLabel && `Case: ${morph.caseLabel}`,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Particle / Indeclinable form'}
                  </dd>
                </div>
              </dl>

              {token.ed && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Manuscript Editions: <span className="font-mono-data">{token.ed}</span>
                </p>
              )}

              {/* Lexical Definition & Contextual Senses */}
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                  Lexical Definition &amp; Contextual Senses (STEPBible / BDB / Abbott-Smith)
                </h3>
                {loading ? (
                  <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>Loading verified lexicon...</p>
                ) : entry ? (
                  <div className="mt-2 text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                    {entry.meaning}
                  </div>
                ) : (
                  <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Lexical entry not available in local store for {token.s}.
                  </p>
                )}
              </div>
            </section>

            {/* C. Biblical Occurrence & Strict 4-Way First-Occurrence Distinction */}
            {concordance && (
              <section className="border-t pt-5 space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="text-sm font-semibold">Biblical Occurrence &amp; First-Occurrence Analysis</h3>
                <div className="grid grid-cols-3 gap-3 text-center border rounded-lg p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
                  <div>
                    <div className="font-mono-data text-lg font-bold">{concordance.total}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Total Occurrences</div>
                  </div>
                  <div>
                    <div className="font-mono-data text-lg font-bold">{concordance.ot}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Old Testament</div>
                  </div>
                  <div>
                    <div className="font-mono-data text-lg font-bold">{concordance.nt}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>New Testament</div>
                  </div>
                </div>

                <dl className="space-y-2 text-xs border rounded-lg p-3.5" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex justify-between gap-4">
                    <dt style={{ color: 'var(--text-muted)' }}>1. First occurrence (English gloss "{cleanEngGloss || '—'}"):</dt>
                    <dd>{firstEngRef ? renderRefButton(firstEngRef) : 'Varies by English translation'}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt style={{ color: 'var(--text-muted)' }}>2. First occurrence (Inflected form {cleanInflected}):</dt>
                    <dd>{renderRefButton(firstInflectedRef)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt style={{ color: 'var(--text-muted)' }}>3. First occurrence (Original lemma {token.l}):</dt>
                    <dd>{renderRefButton(concordance.firstLemmaRef)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt style={{ color: 'var(--text-muted)' }}>4. First occurrence (Lexical root / Strong’s {concordance.strong}):</dt>
                    <dd>{renderRefButton(concordance.firstRootRef)}</dd>
                  </div>
                </dl>

                <div>
                  <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                    Books where {concordance.strong} appears ({Object.keys(concordance.books).length} books):
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                    {Object.entries(concordance.books)
                      .slice(0, 12)
                      .map(([bkId, cnt]) => (
                        <span key={bkId}>
                          {BOOK_MAP.get(bkId)?.shortName || bkId}: {cnt}
                        </span>
                      ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>Sample Verses:</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {concordance.refs.slice(0, 10).map((r) => (
                      <span key={r}>{renderRefButton(r)}</span>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* D. Historical Latin Vulgate Comparison (Explicitly distinguished from original languages) */}
            <section className="border-t pt-5 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Languages className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                Historical Latin Translation Comparison (Clementine Vulgate)
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Note: Latin is a historical translation (4th–16th century) of the original {isOT ? 'Hebrew/Aramaic' : 'Koine Greek'} text, not an original biblical language.
              </p>
              <blockquote
                className="rounded-lg border p-3 text-sm italic font-serif-editorial"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
              >
                {vulgateVerse || 'Loading Latin Vulgate verse...'}
              </blockquote>
            </section>

            {/* Verse Cross-References */}
            {xrefs.length > 0 && (
              <section className="border-t pt-5 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="text-sm font-semibold">Verse Cross-References</h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {xrefs.map((xr, idx) => (
                    <button
                      key={`${xr.bookId}-${xr.chapter}-${xr.verseStart}-${idx}`}
                      type="button"
                      onClick={() => onNavigateRef(xr.bookId, xr.chapter, xr.verseStart)}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 hover:opacity-80 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <span>{formatRef(xr.bookId, xr.chapter, xr.verseStart, xr.verseEnd)}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
