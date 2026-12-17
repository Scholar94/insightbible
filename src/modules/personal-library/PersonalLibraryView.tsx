import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, FolderHeart, Highlighter, History, Library, Plus, Printer, Trash2 } from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { getDB } from '../../database/db';
import { getSingleVerseText } from '../../services/datasetService';
import { downloadTextFile, printDocumentView } from '../../services/exportBackupService';
import type { BookmarkRecord, HighlightColor, HighlightRecord, ReadingHistoryItem, ScriptureCollection } from '../../types';
import { HIGHLIGHT_COLORS } from '../bible-reader/BibleReaderView';

interface PersonalLibraryViewProps {
  primaryVersion: string;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const PersonalLibraryView: React.FC<PersonalLibraryViewProps> = ({
  primaryVersion,
  onNavigateRef,
}) => {
  const [tab, setTab] = useState<'highlights' | 'bookmarks' | 'collections' | 'family' | 'history'>('highlights');
  const [highlights, setHighlights] = useState<HighlightRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [collections, setCollections] = useState<ScriptureCollection[]>([]);
  const [history, setHistory] = useState<ReadingHistoryItem[]>([]);
  const [libraryOverview, setLibraryOverview] = useState<{
    sharedNotes: { id: string; title: string; contentText: string }[];
    familyPlans: { id: string; title: string; durationDays: number }[];
    counts: { notes: number; sermons: number; prayers: number; memoryVerses: number; savedSearches: number };
  }>({
    sharedNotes: [],
    familyPlans: [],
    counts: { notes: 0, sermons: 0, prayers: 0, memoryVerses: 0, savedSearches: 0 },
  });
  const [colorFilter, setColorFilter] = useState<HighlightColor | 'ALL'>('ALL');
  const [searchText, setSearchText] = useState('');
  const [verseTexts, setVerseTexts] = useState<Record<string, string>>({});

  // New collection form
  const [newColTitle, setNewColTitle] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColFamily, setNewColFamily] = useState(false);
  const [addVerseRef, setAddVerseRef] = useState('Romans 8:28');

  const refresh = async () => {
    const db = await getDB();
    const [hl, bm, col, hist, notes, sermons, prayers, mem, searches, plans] = await Promise.all([
      db.getAll('highlights'),
      db.getAll('bookmarks'),
      db.getAll('collections'),
      db.getAll('readingHistory'),
      db.getAll('notes'),
      db.getAll('sermons'),
      db.getAll('prayers'),
      db.getAll('memoryVerses'),
      db.getAll('savedSearches'),
      db.getAll('readingPlans'),
    ]);
    setHighlights(hl.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    setBookmarks(bm.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setCollections(col);
    setHistory(hist.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 60));
    setLibraryOverview({
      sharedNotes: notes.filter((n) => n.isFamilyShared).map((n) => ({ id: n.id, title: n.title, contentText: n.contentText })),
      familyPlans: plans.filter((p) => p.isFamily).map((p) => ({ id: p.id, title: p.title, durationDays: p.durationDays })),
      counts: {
        notes: notes.length,
        sermons: sermons.length,
        prayers: prayers.length,
        memoryVerses: mem.length,
        savedSearches: searches.length,
      },
    });

    const tMap: Record<string, string> = {};
    for (const h of hl.slice(0, 40)) {
      tMap[h.id] = await getSingleVerseText(primaryVersion, h.bookId, h.chapter, h.verse).catch(() => '');
    }
    setVerseTexts(tMap);
  };

  useEffect(() => {
    refresh();
  }, [primaryVersion]);

  const filteredHighlights = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return highlights.filter((h) => {
      if (colorFilter !== 'ALL' && h.color !== colorFilter) return false;
      if (q) {
        const refStr = formatRef(h.bookId, h.chapter, h.verse).toLowerCase();
        const txt = (verseTexts[h.id] || '').toLowerCase();
        const ann = (h.annotation || '').toLowerCase();
        if (!refStr.includes(q) && !txt.includes(q) && !ann.includes(q)) return false;
      }
      return true;
    });
  }, [highlights, colorFilter, searchText, verseTexts]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    const db = await getDB();
    const col: ScriptureCollection = {
      id: `col_${Date.now()}`,
      title: newColTitle.trim(),
      description: newColDesc.trim(),
      verses: [],
      isFamilyShared: newColFamily,
      createdAt: new Date().toISOString(),
    };
    await db.put('collections', col);
    setCollections((prev) => [col, ...prev]);
    setNewColTitle('');
    setNewColDesc('');
    setNewColFamily(false);
  };

  const handleAddVerseToCollection = async (col: ScriptureCollection) => {
    const parsed = parseRefString(addVerseRef);
    if (!parsed) return;
    const key = `${parsed.bookId}.${parsed.chapter}.${parsed.verse}`;
    if (col.verses.includes(key)) return;
    const updated = { ...col, verses: [...col.verses, key] };
    const db = await getDB();
    await db.put('collections', updated);
    setCollections((prev) => prev.map((c) => (c.id === col.id ? updated : c)));
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-6xl mx-auto w-full">
      <header className="border-b pb-5 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Library className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            Personal Scripture Library
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Highlights (persisted across translations) · Bookmarks · Family &amp; Personal Collections · Reading History
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() =>
              printDocumentView(
                'Highlighted Scriptures',
                filteredHighlights
                  .map(
                    (h) =>
                      `<p><strong>${formatRef(h.bookId, h.chapter, h.verse)} (${primaryVersion}):</strong> ${
                        verseTexts[h.id] || ''
                      }${h.annotation ? `<br/><em>Note: ${h.annotation}</em>` : ''}</p>`
                  )
                  .join('')
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Printer className="w-3.5 h-3.5" />
            Print Highlights
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'bible_insight_highlights.txt',
                filteredHighlights
                  .map(
                    (h) =>
                      `${formatRef(h.bookId, h.chapter, h.verse)} [${h.color}]\n${verseTexts[h.id] || ''}${
                        h.annotation ? `\nNote: ${h.annotation}` : ''
                      }\n`
                  )
                  .join('\n')
              )
            }
            className="rounded-lg border px-3 py-1.5 font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Export TXT
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { id: 'highlights', label: `Highlights (${highlights.length})`, icon: Highlighter },
          { id: 'bookmarks', label: `Bookmarks (${bookmarks.length})`, icon: Bookmark },
          { id: 'collections', label: `Collections (${collections.length})`, icon: FolderHeart },
          { id: 'family', label: 'Family & All Records', icon: Library },
          { id: 'history', label: `Reading History (${history.length})`, icon: History },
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

      {tab === 'highlights' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search highlights or annotations..."
              className="rounded-lg border px-3 py-1.5 w-64"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
            />
            <button
              type="button"
              onClick={() => setColorFilter('ALL')}
              className="rounded-md px-2.5 py-1.5 border cursor-pointer"
              style={{
                borderColor: colorFilter === 'ALL' ? 'var(--accent-navy)' : 'var(--border-hairline)',
                backgroundColor: colorFilter === 'ALL' ? 'var(--bg-subtle)' : 'transparent',
              }}
            >
              All Colors
            </button>
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColorFilter(c.id)}
                className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 cursor-pointer"
                style={{
                  borderColor: colorFilter === c.id ? c.border : 'var(--border-hairline)',
                  backgroundColor: colorFilter === c.id ? c.bg : 'transparent',
                }}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.border }} />
                <span>{c.meaning}</span>
              </button>
            ))}
          </div>

          {filteredHighlights.length === 0 ? (
            <p className="text-sm py-8" style={{ color: 'var(--text-muted)' }}>
              No highlighted verses yet. Tap any verse number in the Bible Reader to highlight with semantic colors.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredHighlights.map((h) => {
                const cObj = HIGHLIGHT_COLORS.find((c) => c.id === h.color);
                return (
                  <div
                    key={h.id}
                    className="rounded-xl border p-4 space-y-2"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: cObj?.bg || 'var(--bg-surface)' }}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onNavigateRef(h.bookId, h.chapter, h.verse)}
                        className="font-mono-data text-xs font-bold underline cursor-pointer"
                        style={{ color: 'var(--accent-royal)' }}
                      >
                        {formatRef(h.bookId, h.chapter, h.verse)} · {cObj?.meaning}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const db = await getDB();
                          await db.delete('highlights', h.id);
                          refresh();
                        }}
                        aria-label="Remove highlight"
                        className="opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-serif-editorial">{verseTexts[h.id] || 'Open in reader'}</p>
                    {h.annotation && (
                      <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                        Note: {h.annotation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'bookmarks' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {bookmarks.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No bookmarks saved yet.</p>
          ) : (
            bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="rounded-xl border p-4 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
              >
                <button
                  type="button"
                  onClick={() => onNavigateRef(bm.bookId, bm.chapter, bm.verse)}
                  className="text-left cursor-pointer"
                >
                  <div className="font-semibold text-sm">{bm.label}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{bm.folder}</div>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const db = await getDB();
                    await db.delete('bookmarks', bm.id);
                    refresh();
                  }}
                  aria-label="Delete bookmark"
                  className="opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'collections' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCollection} className="rounded-xl border p-4 flex flex-wrap gap-3 items-end" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Collection Title</label>
              <input
                type="text"
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="e.g. Family Evening Psalms"
                className="rounded-lg border px-3 py-1.5 text-xs w-56"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Description</label>
              <input
                type="text"
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
                placeholder="Purpose or study theme..."
                className="w-full rounded-lg border px-3 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs pb-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={newColFamily}
                onChange={(e) => setNewColFamily(e.target.checked)}
              />
              <span>Family Shared</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              <Plus className="w-3.5 h-3.5" /> Create Collection
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {collections.map((col) => (
              <div key={col.id} className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-base">{col.title}</h3>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {col.description || 'Personal Scripture collection'} · {col.isFamilyShared ? 'Family Shared' : 'Private'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const db = await getDB();
                      await db.delete('collections', col.id);
                      refresh();
                    }}
                    className="opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {col.verses.map((vr) => {
                    const p = parseRefString(vr);
                    if (!p) return null;
                    return (
                      <button
                        key={vr}
                        type="button"
                        onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
                        className="rounded border px-2 py-1 underline cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-royal)' }}
                      >
                        {formatRef(p.bookId, p.chapter, p.verse)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
                  <input
                    type="text"
                    value={addVerseRef}
                    onChange={(e) => setAddVerseRef(e.target.value)}
                    placeholder="Add ref (e.g. Ps 23:1)"
                    className="flex-1 rounded border px-2 py-1"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddVerseToCollection(col)}
                    className="rounded border px-3 py-1 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    Add Verse
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'family' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              { label: 'Study Notes', count: libraryOverview.counts.notes },
              { label: 'Sermons', count: libraryOverview.counts.sermons },
              { label: 'Prayer Entries', count: libraryOverview.counts.prayers },
              { label: 'Memory Verses', count: libraryOverview.counts.memoryVerses },
              { label: 'Saved Searches', count: libraryOverview.counts.savedSearches },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border p-3.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                <div style={{ color: 'var(--text-muted)' }}>{item.label}</div>
                <div className="text-lg font-semibold font-mono-data mt-0.5">{item.count}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-xl border p-5 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
              <h3 className="text-base font-semibold">Family-Shared Study Notes</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Notes remain private by default unless explicitly marked for Family Study in the Notebooks module.
              </p>
              {libraryOverview.sharedNotes.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No notes shared for family study yet.</p>
              ) : (
                <div className="space-y-2">
                  {libraryOverview.sharedNotes.map((n) => (
                    <div key={n.id} className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                      <div className="font-semibold">{n.title}</div>
                      <div className="mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{n.contentText}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border p-5 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
              <h3 className="text-base font-semibold">Family Reading Plans &amp; Collections</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Shared schedules and verse collections created for household or small-group study.
              </p>
              <div className="space-y-2 text-xs">
                {libraryOverview.familyPlans.map((p) => (
                  <div key={p.id} className="rounded-lg border p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                    <div className="font-semibold">{p.title}</div>
                    <div style={{ color: 'var(--text-muted)' }}>Reading Plan · {p.durationDays} days</div>
                  </div>
                ))}
                {collections.filter((c) => c.isFamilyShared).map((c) => (
                  <div key={c.id} className="rounded-lg border p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                    <div className="font-semibold">{c.title}</div>
                    <div style={{ color: 'var(--text-muted)' }}>Collection · {c.verses.length} verse(s)</div>
                  </div>
                ))}
                {libraryOverview.familyPlans.length === 0 && collections.filter((c) => c.isFamilyShared).length === 0 && (
                  <p style={{ color: 'var(--text-muted)' }}>No family plans or collections created yet.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2">
          {history.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => onNavigateRef(h.bookId, h.chapter, 1)}
              className="w-full flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs hover:opacity-80 cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
            >
              <span className="font-semibold">
                {formatRef(h.bookId, h.chapter)} · {h.versionId}
              </span>
              <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {new Date(h.timestamp).toLocaleString()}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
