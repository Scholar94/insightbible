import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, GitBranch, Network } from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef } from '../../data/canonicalBooks';
import { getSingleVerseText, getVerseCrossRefs } from '../../services/datasetService';
import type { CrossRefRelationship, CrossRefTarget } from '../../types';

interface CrossReferencesViewProps {
  bookId: string;
  chapter: number;
  verse: number;
  primaryVersion: string;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

const REL_LABELS: Record<CrossRefRelationship, { label: string; color: string; desc: string }> = {
  nt_quoting_ot: { label: 'NT Link to OT', color: '#9A7020', desc: 'New Testament passage referencing/quoting Old Testament' },
  ot_to_nt: { label: 'OT Link to NT', color: '#1E4080', desc: 'Old Testament passage echoed or fulfilled in New Testament' },
  parallel: { label: 'Parallel Passage', color: '#15803D', desc: 'Synoptic or historical parallel account' },
  contextual: { label: 'Same-Book Context', color: '#6D28D9', desc: 'Related passage within the same biblical book' },
  related: { label: 'Thematic Reference', color: '#475569', desc: 'Shared theme, motif, or vocabulary' },
};

export const CrossReferencesView: React.FC<CrossReferencesViewProps> = ({
  bookId,
  chapter,
  verse,
  primaryVersion,
  onNavigateRef,
}) => {
  const [curBook, setCurBook] = useState(bookId);
  const [curChap, setCurChap] = useState(chapter);
  const [curVerse, setCurVerse] = useState(verse);
  const [relFilter, setRelFilter] = useState<CrossRefRelationship | 'ALL'>('ALL');
  const [centerText, setCenterText] = useState('');
  const [refs, setRefs] = useState<CrossRefTarget[]>([]);
  const [targetTexts, setTargetTexts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setCurBook(bookId);
    setCurChap(chapter);
    setCurVerse(verse);
  }, [bookId, chapter, verse]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [txt, xr] = await Promise.all([
          getSingleVerseText(primaryVersion, curBook, curChap, curVerse),
          getVerseCrossRefs(curBook, curChap, curVerse),
        ]);
        if (!active) return;
        setCenterText(txt);
        setRefs(xr);

        const textsMap: Record<string, string> = {};
        await Promise.all(
          xr.slice(0, 24).map(async (item) => {
            const k = `${item.bookId}.${item.chapter}.${item.verseStart}`;
            textsMap[k] = await getSingleVerseText(primaryVersion, item.bookId, item.chapter, item.verseStart).catch(() => '');
          })
        );
        if (active) setTargetTexts(textsMap);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [curBook, curChap, curVerse, primaryVersion]);

  const filteredRefs = useMemo(
    () => (relFilter === 'ALL' ? refs : refs.filter((r) => r.relationship === relFilter)),
    [refs, relFilter]
  );

  const graphNodes = useMemo(() => {
    const visible = filteredRefs.slice(0, 12);
    const cx = 340;
    const cy = 210;
    const rx = 240;
    const ry = 155;
    return visible.map((item, idx) => {
      const angle = (idx / Math.max(1, visible.length)) * Math.PI * 2 - Math.PI / 2;
      return {
        item,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  }, [filteredRefs]);

  const curBookMeta = BOOK_MAP.get(curBook) || CANONICAL_BOOKS[0];

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Network className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Scripture Cross-Reference &amp; Relationship Explorer
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            432,949 verified Treasury of Scripture Knowledge / OpenBible links · Click any node to re-center graph
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Book"
            value={curBook}
            onChange={(e) => {
              setCurBook(e.target.value);
              setCurChap(1);
              setCurVerse(1);
            }}
            className="rounded-lg border px-2.5 py-1.5"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {CANONICAL_BOOKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={curBookMeta.chapters}
            value={curChap}
            onChange={(e) => setCurChap(Math.max(1, Number(e.target.value) || 1))}
            aria-label="Chapter"
            className="w-16 rounded-lg border px-2 py-1.5 font-mono-data"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          />
          <input
            type="number"
            min={1}
            max={176}
            value={curVerse}
            onChange={(e) => setCurVerse(Math.max(1, Number(e.target.value) || 1))}
            aria-label="Verse"
            className="w-16 rounded-lg border px-2 py-1.5 font-mono-data"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          />
          <button
            type="button"
            onClick={() => onNavigateRef(curBook, curChap, curVerse)}
            className="rounded-lg px-3 py-1.5 font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            Open in Reader
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className="border-b px-6 py-2.5 flex flex-wrap items-center gap-2 text-xs"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setRelFilter('ALL')}
          className="rounded-md px-2.5 py-1 font-medium cursor-pointer"
          style={{
            backgroundColor: relFilter === 'ALL' ? 'var(--accent-navy)' : 'var(--bg-surface)',
            color: relFilter === 'ALL' ? '#FFFFFF' : 'var(--text-primary)',
          }}
        >
          All ({refs.length})
        </button>
        {(Object.keys(REL_LABELS) as CrossRefRelationship[]).map((rk) => {
          const count = refs.filter((r) => r.relationship === rk).length;
          return (
            <button
              key={rk}
              type="button"
              onClick={() => setRelFilter(rk)}
              className="rounded-md px-2.5 py-1 font-medium cursor-pointer"
              style={{
                backgroundColor: relFilter === rk ? REL_LABELS[rk].color : 'var(--bg-surface)',
                color: relFilter === rk ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              {REL_LABELS[rk].label} ({count})
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-6xl mx-auto w-full">
        {/* Anchor Verse */}
        <div className="rounded-xl border p-5" style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-surface)' }}>
          <div className="text-xs font-mono-data font-bold" style={{ color: 'var(--accent-gold)' }}>
            Anchor Passage · {formatRef(curBook, curChap, curVerse)} ({primaryVersion})
          </div>
          <p className="mt-1.5 text-base font-serif-editorial leading-relaxed">{centerText || 'Loading verse...'}</p>
        </div>

        {/* Interactive Visual Knowledge Graph */}
        <section className="rounded-xl border p-4" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <GitBranch className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
              Interactive Scripture Knowledge Graph (Top 12 Connections)
            </h2>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Source: Treasury of Scripture Knowledge / OpenBible (classified by canonical relation)
            </span>
          </div>
          {loading ? (
            <div className="h-[360px] flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Building relationship graph...
            </div>
          ) : graphNodes.length === 0 ? (
            <div className="h-[200px] flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No cross-references match the selected filter for this verse.
            </div>
          ) : (
            <svg viewBox="0 0 680 420" className="w-full max-h-[420px]">
              {graphNodes.map((n, i) => {
                const color = REL_LABELS[n.item.relationship].color;
                return (
                  <g key={i}>
                    <line
                      x1={340}
                      y1={210}
                      x2={n.x}
                      y2={n.y}
                      stroke={color}
                      strokeOpacity={0.55}
                      strokeWidth={1.8}
                      strokeDasharray={n.item.relationship === 'related' ? '4 4' : undefined}
                    />
                  </g>
                );
              })}

              {/* Center node */}
              <g>
                <rect x={275} y={188} width={130} height={44} rx={8} fill="#162B56" stroke="#C9A24D" strokeWidth={2} />
                <text x={340} y={214} textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="600">
                  {formatRef(curBook, curChap, curVerse)}
                </text>
              </g>

              {/* Target nodes */}
              {graphNodes.map((n, i) => {
                const label = formatRef(n.item.bookId, n.item.chapter, n.item.verseStart, n.item.verseEnd);
                const color = REL_LABELS[n.item.relationship].color;
                return (
                  <g
                    key={i}
                    className="cursor-pointer"
                    onClick={() => {
                      setCurBook(n.item.bookId);
                      setCurChap(n.item.chapter);
                      setCurVerse(n.item.verseStart);
                    }}
                  >
                    <rect
                      x={n.x - 58}
                      y={n.y - 16}
                      width={116}
                      height={32}
                      rx={6}
                      fill="var(--bg-canvas)"
                      stroke={color}
                      strokeWidth={1.5}
                    />
                    <text x={n.x} y={n.y + 4} textAnchor="middle" fill="var(--text-primary)" fontSize="10.5" fontWeight="600">
                      {label.length > 17 ? label.slice(0, 16) + '…' : label}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </section>

        {/* Detailed Reference Cards */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Connected Passages ({filteredRefs.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredRefs.slice(0, 30).map((xr, idx) => {
              const meta = REL_LABELS[xr.relationship];
              const refStr = formatRef(xr.bookId, xr.chapter, xr.verseStart, xr.verseEnd);
              const text = targetTexts[`${xr.bookId}.${xr.chapter}.${xr.verseStart}`];
              return (
                <div
                  key={`${refStr}-${idx}`}
                  className="rounded-lg border p-4 flex flex-col justify-between gap-2"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-bold" style={{ color: 'var(--accent-royal)' }}>
                        {refStr}
                      </span>
                      <span className="text-[11px] font-medium" style={{ color: meta.color }}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-serif-editorial">
                      {text || 'Open passage to read full context.'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setCurBook(xr.bookId);
                        setCurChap(xr.chapter);
                        setCurVerse(xr.verseStart);
                      }}
                      className="underline cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Center Graph Here
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateRef(xr.bookId, xr.chapter, xr.verseStart)}
                      className="inline-flex items-center gap-1 font-medium cursor-pointer"
                      style={{ color: 'var(--accent-royal)' }}
                    >
                      Read <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
