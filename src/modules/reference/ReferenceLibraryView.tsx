import React, { useMemo, useState } from 'react';
import { BookMarked, Compass, Layers, Search } from 'lucide-react';
import { CANONICAL_BOOKS, formatRef, parseRefString } from '../../data/canonicalBooks';
import { DICTIONARY_ENTRIES, TOPICAL_LIBRARY } from '../../data/referenceLibrary';

interface ReferenceLibraryViewProps {
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onOpenConcordance: (strong: string) => void;
}

export const ReferenceLibraryView: React.FC<ReferenceLibraryViewProps> = ({
  onNavigateRef,
  onOpenConcordance,
}) => {
  const [tab, setTab] = useState<'dictionary' | 'topics' | 'books'>('dictionary');
  const [query, setQuery] = useState('');
  const [dictCategory, setDictCategory] = useState<string>('ALL');
  const [selectedBookId, setSelectedBookId] = useState('GEN');

  const dictCategories = ['ALL', ...Array.from(new Set(DICTIONARY_ENTRIES.map((d) => d.category)))];

  const filteredDict = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DICTIONARY_ENTRIES.filter((d) => {
      if (dictCategory !== 'ALL' && d.category !== dictCategory) return false;
      if (q && !d.term.toLowerCase().includes(q) && !d.summary.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, dictCategory]);

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOPICAL_LIBRARY.filter(
      (t) =>
        !q ||
        t.topic.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q) ||
        t.studyOverview.toLowerCase().includes(q)
    );
  }, [query]);

  const activeBook = CANONICAL_BOOKS.find((b) => b.id === selectedBookId) || CANONICAL_BOOKS[0];

  const renderRefChip = (refStr: string) => {
    const p = parseRefString(refStr);
    if (!p) return null;
    return (
      <button
        key={refStr}
        type="button"
        onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
        className="rounded border px-2 py-1 text-xs underline decoration-dotted cursor-pointer hover:opacity-80"
        style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-royal)' }}
      >
        {formatRef(p.bookId, p.chapter, p.verse)}
      </button>
    );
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
              <BookMarked className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              Biblical Reference Library, Book Introductions &amp; Topical Studies
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Scholarly dictionary profiles · 35+ topical theological studies · Complete 66-book introductions
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1.5 text-xs">
            {[
              { id: 'dictionary', label: 'Dictionary & Encyclopaedia', icon: Compass },
              { id: 'topics', label: `Topical Library (${TOPICAL_LIBRARY.length})`, icon: Layers },
              { id: 'books', label: '66 Book Introductions', icon: BookMarked },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === t.id ? 'var(--accent-navy)' : 'var(--bg-subtle)',
                  color: tab === t.id ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                <t.icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {tab !== 'books' && (
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tab === 'dictionary' ? 'Search people, places, festivals, weights...' : 'Search topics (Faith, Grace, Resurrection...)'}
                className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
        {tab === 'dictionary' && (
          <>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {dictCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDictCategory(c)}
                  className="rounded-md border px-2.5 py-1 cursor-pointer"
                  style={{
                    borderColor: dictCategory === c ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: dictCategory === c ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDict.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border p-5 space-y-3"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div>
                    <div className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>
                      {item.category}
                    </div>
                    <h2 className="text-lg font-semibold mt-0.5">{item.term}</h2>
                    {item.meaningOfName && (
                      <p className="text-xs italic mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Name meaning: {item.meaningOfName}
                      </p>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed">{item.summary}</p>

                  {item.familyOrLocation && (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <strong>Background / Location:</strong> {item.familyOrLocation}
                    </p>
                  )}

                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <strong>Historical Context:</strong> {item.historicalContext}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <strong>Biblical Significance:</strong> {item.biblicalSignificance}
                  </p>

                  {item.lessons && item.lessons.length > 0 && (
                    <ul className="list-disc pl-4 text-xs space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {item.lessons.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                    {item.refs.map(renderRefChip)}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {item.citation}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === 'topics' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTopics.map((tp) => (
              <article
                key={tp.id}
                className="rounded-xl border p-5 space-y-3"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold">{tp.topic}</h2>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {tp.relatedTopics.slice(0, 2).join(' · ')}
                  </span>
                </div>
                <p className="text-sm">{tp.definition}</p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {tp.studyOverview}
                </p>

                {tp.originalTerms.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {tp.originalTerms.map((ot) => (
                      <button
                        key={ot.strong}
                        type="button"
                        onClick={() => onOpenConcordance(ot.strong)}
                        className="rounded-lg border px-2.5 py-1 text-xs cursor-pointer hover:opacity-80"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <span className="font-semibold">{ot.word}</span> ({ot.translit}) ·{' '}
                        <span className="font-mono-data" style={{ color: 'var(--accent-gold)' }}>{ot.strong}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  {tp.keyRefs.map(renderRefChip)}
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === 'books' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-1 max-h-[70vh] overflow-y-auto pr-2">
              {CANONICAL_BOOKS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBookId(b.id)}
                  className="w-full flex items-center justify-between rounded-lg border px-3 py-2 text-xs text-left cursor-pointer"
                  style={{
                    borderColor: selectedBookId === b.id ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: selectedBookId === b.id ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                  }}
                >
                  <span className="font-semibold">{b.num}. {b.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{b.category}</span>
                </button>
              ))}
            </div>

            <div className="lg:col-span-8 rounded-xl border p-6 space-y-5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
                <div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {activeBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {activeBook.category} · {activeBook.chapters} Chapters
                  </div>
                  <h2 className="text-2xl font-semibold mt-1">{activeBook.name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateRef(activeBook.id, 1, 1)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                >
                  Open {activeBook.name} 1
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Authorship &amp; Attribution</dt>
                  <dd className="mt-1">{activeBook.author}</dd>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>{activeBook.authorNotes}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Historical Setting &amp; Audience</dt>
                  <dd className="mt-1">{activeBook.dateContext}</dd>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Audience: {activeBook.audience}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Main Purpose</dt>
                  <dd className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{activeBook.purpose}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Major Themes</dt>
                  <dd className="mt-1 text-xs">{activeBook.themes.join(' · ')}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Literary Structure</dt>
                  <dd className="mt-1 text-xs space-y-1">{activeBook.structure.map((s) => <div key={s}>{s}</div>)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Key Characters &amp; Events</dt>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <strong>Characters:</strong> {activeBook.keyCharacters.join(', ')}
                  </dd>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <strong>Events:</strong> {activeBook.keyEvents.join(', ')}
                  </dd>
                </div>
              </dl>

              <div className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Important Scriptures</div>
                <div className="flex flex-wrap gap-2">{activeBook.keyVerses.map(renderRefChip)}</div>
                <p className="text-xs pt-2" style={{ color: 'var(--text-secondary)' }}>
                  <strong>Connections across Scripture:</strong> {activeBook.connections.join(' ')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
