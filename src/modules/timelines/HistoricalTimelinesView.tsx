import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { TIMELINE_EVENTS } from '../../data/referenceLibrary';

interface HistoricalTimelinesViewProps {
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const HistoricalTimelinesView: React.FC<HistoricalTimelinesViewProps> = ({ onNavigateRef }) => {
  const [selectedId, setSelectedId] = useState(TIMELINE_EVENTS[0].id);
  const selected = TIMELINE_EVENTS.find((e) => e.id === selectedId) || TIMELINE_EVENTS[0];

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-hairline)' }}>
        <h1 className="text-2xl font-semibold flex items-center gap-2.5">
          <Clock className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
          Biblical Historical Timelines &amp; Chronologies
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          From Creation &amp; Patriarchs through Exile, Jesus’ Ministry, and the Apostolic Church · Approximate dates &amp; disputed chronologies explicitly noted
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2.5">
          {TIMELINE_EVENTS.map((ev, idx) => {
            const active = ev.id === selected.id;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedId(ev.id)}
                className="w-full text-left rounded-xl border p-4 transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                  backgroundColor: active ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>{String(idx + 1).padStart(2, '0')}. {ev.era}</span>
                  <span className="font-mono-data">{ev.dateLabel.split('(')[0].trim()}</span>
                </div>
                <div className="text-base font-semibold mt-1">{ev.title}</div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          <article className="rounded-xl border p-6 space-y-5 sticky top-4" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
            <div>
              <div className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>
                {selected.era} · {selected.location}
              </div>
              <h2 className="text-2xl font-semibold mt-1">{selected.title}</h2>
              <div className="mt-1 font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
                Date Horizon: {selected.dateLabel}
              </div>
            </div>

            <p className="text-sm leading-relaxed">{selected.summary}</p>

            <div className="rounded-lg border p-4 text-xs space-y-1" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
              <div className="font-semibold">Chronological &amp; Historical Assessment</div>
              <p style={{ color: 'var(--text-secondary)' }}>{selected.chronologyNote}</p>
            </div>

            <div className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Primary Scripture Passages</div>
              <div className="flex flex-wrap gap-2">
                {selected.refs.map((r) => {
                  const p = parseRefString(r);
                  if (!p) return null;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
                      className="rounded border px-3 py-1.5 text-xs underline cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-royal)' }}
                    >
                      {formatRef(p.bookId, p.chapter, p.verse)}
                    </button>
                  );
                })}
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
