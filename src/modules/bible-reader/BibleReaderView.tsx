import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns,
  Highlighter,
  Image as ImageIcon,
  Info,
  KeyRound,
  Languages,
  Maximize2,
  Minimize2,
  NotebookPen,
  Play,
  Repeat,
  Repeat1,
  Share2,
  Sparkles,
} from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef, parseRefString } from '../../data/canonicalBooks';
import { getDB } from '../../database/db';
import {
  DEFAULT_TRANSLATION_CATALOG,
  fetchTranslationRegistry,
  getChapterPayload,
  getVerseCrossRefs,
  loadBookInterlinear,
  TranslationAccessError,
} from '../../services/datasetService';
import type {
  AudioRepeatMode,
  CrossRefTarget,
  HighlightColor,
  HighlightRecord,
  InterlinearWord,
  TranslationMetadata,
  UserPreferences,
} from '../../types';
import { WordStudyDrawer } from '../word-study/WordStudyDrawer';

export const HIGHLIGHT_COLORS: {
  id: HighlightColor;
  label: string;
  meaning: string;
  bg: string;
  border: string;
}[] = [
  { id: 'yellow', label: 'Yellow', meaning: 'Important revelations', bg: 'rgba(250, 204, 21, 0.25)', border: '#CA8A04' },
  { id: 'green', label: 'Green', meaning: 'Promises of God', bg: 'rgba(74, 222, 128, 0.22)', border: '#16A34A' },
  { id: 'blue', label: 'Blue', meaning: 'Instructions & commandments', bg: 'rgba(96, 165, 250, 0.22)', border: '#2563EB' },
  { id: 'pink', label: 'Pink', meaning: 'Love, mercy & compassion', bg: 'rgba(244, 114, 182, 0.22)', border: '#DB2777' },
  { id: 'orange', label: 'Orange', meaning: 'Warnings', bg: 'rgba(251, 146, 60, 0.24)', border: '#EA580C' },
  { id: 'purple', label: 'Purple', meaning: 'Prophecies', bg: 'rgba(192, 132, 252, 0.22)', border: '#9333EA' },
  { id: 'red', label: 'Red', meaning: 'Personal emphasis', bg: 'rgba(248, 113, 113, 0.24)', border: '#DC2626' },
];

export const AVAILABLE_VERSIONS = DEFAULT_TRANSLATION_CATALOG.map((t) => ({
  id: t.id,
  name: t.name,
  lang: t.language,
  offlinePermitted: t.offlinePermitted,
  publisher: t.publisher,
  copyrightAttribution: t.copyrightAttribution,
}));

interface BibleReaderViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onPlayAudio: (
    verses: { bookId: string; chapter: number; verse: number; text: string }[],
    repeatMode: AudioRepeatMode
  ) => void;
  onOpenConcordance: (strong: string) => void;
  onSendToNotebook: (refStr: string, verseText: string) => void;
  onSendToShare: (refStr: string, verseText: string, versionId: string) => void;
  onOpenParallel: () => void;
  onOpenCrossRefs: (bookId: string, chapter: number, verse: number) => void;
  onOpenAdmin?: () => void;
  activeAudioVerse?: { bookId: string; chapter: number; verse: number } | null;
}

export const BibleReaderView: React.FC<BibleReaderViewProps> = ({
  prefs,
  onUpdatePrefs,
  onNavigateRef,
  onPlayAudio,
  onOpenConcordance,
  onSendToNotebook,
  onSendToShare,
  onOpenParallel,
  onOpenCrossRefs,
  onOpenAdmin,
  activeAudioVerse,
}) => {
  const { activeBookId: bookId, activeChapter: chapter, activeVerse: targetVerse, primaryVersion: versionId } = prefs;
  const bookMeta = BOOK_MAP.get(bookId) || CANONICAL_BOOKS[0];

  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);
  const [verses, setVerses] = useState<{ verse: number; text: string }[]>([]);
  const [chapterAttribution, setChapterAttribution] = useState('');
  const [chapterQuotationNotice, setChapterQuotationNotice] = useState('');
  const [interlinearCh, setInterlinearCh] = useState<Record<string, InterlinearWord[]>>({});
  const [highlights, setHighlights] = useState<Record<number, HighlightRecord>>({});
  const [bookmarkedVerses, setBookmarkedVerses] = useState<Set<number>>(new Set());
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [licenceError, setLicenceError] = useState<TranslationAccessError | null>(null);
  const [quickRefInput, setQuickRefInput] = useState('');

  const [showBookModal, setShowBookModal] = useState(false);
  const [showBookIntro, setShowBookIntro] = useState(false);
  const [annotationDraft, setAnnotationDraft] = useState('');
  const [annotationTopic, setAnnotationTopic] = useState('');
  const [showAnnotationBox, setShowAnnotationBox] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Word study drawer state
  const [wordStudy, setWordStudy] = useState<{
    verse: number;
    englishWord?: string;
    tokenIdx?: number;
  } | null>(null);

  // Inline verse cross-refs preview
  const [verseXrefs, setVerseXrefs] = useState<Record<number, CrossRefTarget[]>>({});
  const [expandedXrefVerse, setExpandedXrefVerse] = useState<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  useEffect(() => {
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
  }, []);

  const activeCatalogEntry = useMemo(
    () => catalog.find((c) => c.id === versionId) || DEFAULT_TRANSLATION_CATALOG.find((c) => c.id === versionId),
    [catalog, versionId]
  );

  useEffect(() => {
    let active = true;
    async function loadChapterData() {
      setLoading(true);
      setError(null);
      setLicenceError(null);
      setSelectedVerses([]);
      setExpandedXrefVerse(null);
      try {
        const [chapterPayload, interlinearBook] = await Promise.all([
          getChapterPayload(versionId, bookId, chapter),
          loadBookInterlinear(bookId).catch(() => ({} as Record<string, Record<string, InterlinearWord[]>>)),
        ]);
        if (!active) return;
        setVerses(chapterPayload.verses);
        setChapterAttribution(chapterPayload.copyrightAttribution);
        setChapterQuotationNotice(chapterPayload.quotationNotice);
        setInterlinearCh(interlinearBook[String(chapter)] || {});

        // Load highlights & bookmarks for this chapter
        const db = await getDB();
        const allHighlights = await db.getAllFromIndex('highlights', 'by-book', bookId);
        const hMap: Record<number, HighlightRecord> = {};
        for (const h of allHighlights) {
          if (h.chapter === chapter) hMap[h.verse] = h;
        }
        setHighlights(hMap);

        const allBookmarks = await db.getAll('bookmarks');
        const bSet = new Set<number>();
        for (const bm of allBookmarks) {
          if (bm.bookId === bookId && bm.chapter === chapter) bSet.add(bm.verse);
        }
        setBookmarkedVerses(bSet);

        // Log reading history
        await db.put('readingHistory', {
          id: `${bookId}.${chapter}.${Date.now()}`,
          bookId,
          chapter,
          versionId,
          timestamp: new Date().toISOString(),
        });
      } catch (e) {
        if (!active) return;
        if (e instanceof TranslationAccessError) {
          setVerses([]);
          setLicenceError(e);
        } else {
          setError((e as Error).message || 'Failed to load chapter offline or online.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadChapterData();
    return () => {
      active = false;
    };
  }, [bookId, chapter, versionId]);

  // Scroll to targetVerse if navigated directly
  useEffect(() => {
    if (!loading && targetVerse > 1) {
      const el = document.getElementById(`verse-${bookId}-${chapter}-${targetVerse}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, bookId, chapter, targetVerse]);

  const toggleVerseSelection = (vsNum: number) => {
    setSelectedVerses((prev) =>
      prev.includes(vsNum) ? prev.filter((v) => v !== vsNum) : [...prev, vsNum].sort((a, b) => a - b)
    );
  };

  const applyHighlight = async (color: HighlightColor) => {
    if (selectedVerses.length === 0) return;
    const db = await getDB();
    const now = new Date().toISOString();
    const nextMap = { ...highlights };
    for (const vs of selectedVerses) {
      const existing = nextMap[vs];
      const rec: HighlightRecord = {
        id: `${bookId}.${chapter}.${vs}`,
        bookId,
        chapter,
        verse: vs,
        color,
        annotation: existing?.annotation || annotationDraft || undefined,
        topic: existing?.topic || annotationTopic || undefined,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      await db.put('highlights', rec);
      nextMap[vs] = rec;
    }
    setHighlights(nextMap);
    showToast(`Highlighted ${selectedVerses.length} verse(s)`);
  };

  const removeHighlight = async () => {
    if (selectedVerses.length === 0) return;
    const db = await getDB();
    const nextMap = { ...highlights };
    for (const vs of selectedVerses) {
      await db.delete('highlights', `${bookId}.${chapter}.${vs}`);
      delete nextMap[vs];
    }
    setHighlights(nextMap);
    showToast('Highlight removed');
  };

  const saveAnnotation = async () => {
    if (selectedVerses.length === 0) return;
    const db = await getDB();
    const now = new Date().toISOString();
    const nextMap = { ...highlights };
    for (const vs of selectedVerses) {
      const existing = nextMap[vs];
      const rec: HighlightRecord = {
        id: `${bookId}.${chapter}.${vs}`,
        bookId,
        chapter,
        verse: vs,
        color: existing?.color || 'yellow',
        annotation: annotationDraft.trim(),
        topic: annotationTopic.trim() || undefined,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      await db.put('highlights', rec);
      nextMap[vs] = rec;
    }
    setHighlights(nextMap);
    setShowAnnotationBox(false);
    setAnnotationDraft('');
    showToast('Annotation saved offline');
  };

  const toggleBookmarkSelected = async () => {
    if (selectedVerses.length === 0) return;
    const db = await getDB();
    const nextSet = new Set(bookmarkedVerses);
    for (const vs of selectedVerses) {
      const id = `bm_${bookId}_${chapter}_${vs}`;
      if (nextSet.has(vs)) {
        await db.delete('bookmarks', id);
        nextSet.delete(vs);
      } else {
        await db.put('bookmarks', {
          id,
          bookId,
          chapter,
          verse: vs,
          label: formatRef(bookId, chapter, vs),
          folder: 'General',
          createdAt: new Date().toISOString(),
        });
        nextSet.add(vs);
      }
    }
    setBookmarkedVerses(nextSet);
    showToast('Bookmarks updated');
  };

  const handleExpandXrefs = async (vsNum: number) => {
    if (expandedXrefVerse === vsNum) {
      setExpandedXrefVerse(null);
      return;
    }
    if (!verseXrefs[vsNum]) {
      const list = await getVerseCrossRefs(bookId, chapter, vsNum);
      setVerseXrefs((prev) => ({ ...prev, [vsNum]: list }));
    }
    setExpandedXrefVerse(vsNum);
  };

  const handlePrevChapter = () => {
    if (chapter > 1) {
      onNavigateRef(bookId, chapter - 1, 1);
    } else if (bookMeta.num > 1) {
      const prevBk = CANONICAL_BOOKS[bookMeta.num - 2];
      onNavigateRef(prevBk.id, prevBk.chapters, 1);
    }
  };

  const handleNextChapter = () => {
    if (chapter < bookMeta.chapters) {
      onNavigateRef(bookId, chapter + 1, 1);
    } else if (bookMeta.num < 66) {
      const nextBk = CANONICAL_BOOKS[bookMeta.num];
      onNavigateRef(nextBk.id, 1, 1);
    }
  };

  const selectedQueueItems = useMemo(() => {
    const targetNums = selectedVerses.length > 0 ? selectedVerses : verses.map((v) => v.verse);
    return targetNums
      .map((n) => {
        const found = verses.find((v) => v.verse === n);
        return found ? { bookId, chapter, verse: n, text: found.text } : null;
      })
      .filter(Boolean) as { bookId: string; chapter: number; verse: number; text: string }[];
  }, [selectedVerses, verses, bookId, chapter]);

  const selectedRefText = useMemo(() => {
    if (selectedVerses.length === 0) return '';
    const minV = selectedVerses[0];
    const maxV = selectedVerses[selectedVerses.length - 1];
    const refStr = formatRef(bookId, chapter, minV, maxV);
    const body = selectedVerses
      .map((n) => {
        const found = verses.find((v) => v.verse === n);
        return found ? `[${n}] ${found.text}` : '';
      })
      .filter(Boolean)
      .join(' ');
    return { refStr, body };
  }, [selectedVerses, verses, bookId, chapter]);

  return (
    <div className="relative flex flex-col h-full">
      {/* Reader Control Bar */}
      <div
        className="no-print sticky top-0 z-20 border-b px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handlePrevChapter}
            disabled={bookMeta.num === 1 && chapter === 1}
            aria-label="Previous chapter"
            className="p-2 rounded-lg border disabled:opacity-40 cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowBookModal(true)}
            className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
            <span>
              {bookMeta.name} {chapter}
            </span>
          </button>

          <button
            type="button"
            onClick={handleNextChapter}
            disabled={bookMeta.num === 66 && chapter === bookMeta.chapters}
            aria-label="Next chapter"
            className="p-2 rounded-lg border disabled:opacity-40 cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <select
            aria-label="Bible Translation"
            value={versionId}
            onChange={(e) => {
              onUpdatePrefs({ primaryVersion: e.target.value });
              showToast(`Active default translation set to ${e.target.value}`);
            }}
            className="rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer max-w-[230px] sm:max-w-xs"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <optgroup label="Public Domain & CC0 (Offline Ready)">
              {catalog
                .filter((v) => v.sourceType === 'public_domain_local')
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.shortLabel} — {v.name} (Offline Free)
                  </option>
                ))}
            </optgroup>
            <optgroup label="Authorised Commercial Translations (Online Only)">
              {catalog
                .filter((v) => v.sourceType !== 'public_domain_local')
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.shortLabel} — {v.name} (
                    {v.availability === 'authorized_online' ? 'Authorised Online' : 'Licence Required'})
                  </option>
                ))}
            </optgroup>
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseRefString(quickRefInput.trim());
              if (parsed) {
                onNavigateRef(parsed.bookId, parsed.chapter, parsed.verse);
                setQuickRefInput('');
              } else if (quickRefInput.trim()) {
                showToast('Enter a valid reference like John 3:16 or Psalm 23:1');
              }
            }}
            className="hidden xl:flex items-center"
          >
            <input
              type="text"
              value={quickRefInput}
              onChange={(e) => setQuickRefInput(e.target.value)}
              placeholder="Go to ref (e.g. John 3:16)"
              aria-label="Search book, chapter and verse"
              className="w-40 rounded-lg border px-2.5 py-1.5 text-xs"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </form>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showInterlinearInline: !prefs.showInterlinearInline })}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderColor: prefs.showInterlinearInline ? 'var(--accent-gold)' : 'var(--border-hairline)',
              backgroundColor: prefs.showInterlinearInline ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>Interlinear</span>
          </button>

          <button
            type="button"
            onClick={onOpenParallel}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Compare</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBookIntro((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80"
            style={{
              borderColor: showBookIntro ? 'var(--accent-gold)' : 'var(--border-hairline)',
              backgroundColor: showBookIntro ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            <Info className="w-3.5 h-3.5" />
            <span>Book Study</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onPlayAudio(
                verses.map((v) => ({ bookId, chapter, verse: v.verse, text: v.text })),
                'none'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            <Play className="w-3.5 h-3.5" />
            <span>Listen</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdatePrefs({ focusMode: !prefs.focusMode })}
            aria-label={prefs.focusMode ? 'Exit focus mode' : 'Enter focus mode'}
            className="p-2 rounded-lg border cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {prefs.focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Reading Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 py-8">
        <div className="mx-auto max-w-3xl">
          {/* Editorial Chapter Header */}
          <header className="mb-8 border-b pb-6" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              <span>
                {bookMeta.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {bookMeta.category} ·{' '}
                {activeCatalogEntry?.name || versionId}
              </span>
              {activeCatalogEntry && (
                <span
                  className="font-mono-data rounded border px-2 py-0.5 text-[11px]"
                  style={{
                    borderColor:
                      activeCatalogEntry.availability === 'licence_required'
                        ? '#D97706'
                        : activeCatalogEntry.offlinePermitted
                        ? '#16A34A'
                        : 'var(--accent-gold)',
                    color:
                      activeCatalogEntry.availability === 'licence_required'
                        ? '#B45309'
                        : activeCatalogEntry.offlinePermitted
                        ? '#15803D'
                        : 'var(--accent-royal)',
                  }}
                >
                  {activeCatalogEntry.availability === 'free_offline'
                    ? 'Offline Ready · Public Domain'
                    : activeCatalogEntry.availability === 'authorized_online'
                    ? 'Authorised Online · No Offline Cache'
                    : 'Licence Required'}
                </span>
              )}
            </div>
            <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">
              {bookMeta.name} — Chapter {chapter}
            </h1>
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              Tap any word to open {bookMeta.testament === 'OT' ? 'Hebrew / Aramaic' : 'Koine Greek'} word analysis &amp; Latin comparison · Tap a verse number to select, highlight, bookmark, or repeat audio
            </p>
          </header>

          {/* Collapsible Book Introduction & Chapter Study */}
          {showBookIntro && (
            <section
              className="mb-8 rounded-xl border p-6 space-y-4"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">Book Introduction: {bookMeta.name}</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    {bookMeta.dateContext} · {bookMeta.chapters} Chapters
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBookIntro(false)}
                  className="text-xs underline cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Hide
                </button>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Authorship &amp; Scholarly Context</dt>
                  <dd className="mt-1">{bookMeta.author}</dd>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>{bookMeta.authorNotes}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Purpose &amp; Audience</dt>
                  <dd className="mt-1">{bookMeta.purpose}</dd>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Audience: {bookMeta.audience}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Literary Structure</dt>
                  <dd className="mt-1 text-xs space-y-1">{bookMeta.structure.map((s) => <div key={s}>{s}</div>)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Themes &amp; Key Figures</dt>
                  <dd className="mt-1 text-xs">{bookMeta.themes.join(' · ')}</dd>
                  <dd className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Key people: {bookMeta.keyCharacters.join(', ')}</dd>
                </div>
              </dl>
              <div className="border-t pt-3 text-xs space-y-2" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}>
                <div>
                  <strong>Canonical Connections:</strong> {bookMeta.connections.join(' ')}
                </div>
                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong style={{ color: 'var(--text-primary)' }}>
                      Chapter {chapter} Study Overview ({verses.length} verses · {bookMeta.testament === 'OT' ? 'Hebrew / Aramaic' : 'Koine Greek'} source)
                    </strong>
                    <button
                      type="button"
                      onClick={() => onOpenCrossRefs(bookId, chapter, 1)}
                      className="underline cursor-pointer"
                      style={{ color: 'var(--accent-royal)' }}
                    >
                      Explore Chapter Cross-References
                    </button>
                  </div>
                  {(() => {
                    const counts = new Map<string, { strong: string; lemma: string; gloss: string; count: number }>();
                    for (const arr of Object.values(interlinearCh)) {
                      for (const tk of arr) {
                        if (!tk.s) continue;
                        const existing = counts.get(tk.s);
                        if (existing) existing.count++;
                        else counts.set(tk.s, { strong: tk.s, lemma: tk.l || tk.w, gloss: tk.en, count: 1 });
                      }
                    }
                    const topTerms = Array.from(counts.values())
                      .filter((t) => t.gloss.length > 2)
                      .sort((a, b) => b.count - a.count)
                      .slice(0, 6);
                    if (topTerms.length === 0) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span style={{ color: 'var(--text-muted)' }}>Frequent original terms in Ch. {chapter}:</span>
                        {topTerms.map((t) => (
                          <button
                            key={t.strong}
                            type="button"
                            onClick={() => onOpenConcordance(t.strong)}
                            className="rounded border px-2 py-0.5 text-[11px] cursor-pointer hover:opacity-80"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                          >
                            {t.lemma} ({t.strong} · {t.count}×)
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </section>
          )}

          {loading ? (
            <div className="space-y-4 py-8">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-6 rounded animate-pulse" style={{ backgroundColor: 'var(--bg-subtle)' }} />
              ))}
            </div>
          ) : licenceError ? (
            <div
              className="rounded-xl border p-6 space-y-4"
              style={{ borderColor: '#D97706', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" style={{ color: '#D97706' }} />
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider" style={{ color: '#B45309' }}>
                    Licence Required · Awaiting Authorised Access
                  </div>
                  <h2 className="text-lg font-semibold">
                    {activeCatalogEntry?.name || licenceError.versionId}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <strong>Publisher / Rights Holder:</strong> {licenceError.publisher} · {licenceError.licenseType}
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {licenceError.message}
              </p>

              {licenceError.licenceInstructions && (
                <div
                  className="rounded-lg border p-3.5 text-xs leading-relaxed"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <strong>Authorisation Setup:</strong> {licenceError.licenceInstructions} To respect publisher copyright, no text is scraped or cached offline without authorisation.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Read immediately in free offline translations:
                </span>
                {[
                  { id: 'BSB', label: 'BSB (Contemporary)' },
                  { id: 'AKJV', label: 'AKJV (Modernized KJV)' },
                  { id: 'WEB', label: 'WEB (Modern English)' },
                  { id: 'KJV', label: 'KJV' },
                ].map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ primaryVersion: alt.id })}
                    className="rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-85"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    Switch to {alt.label}
                  </button>
                ))}
                {onOpenAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ml-auto"
                    style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Configure Licence in Admin
                  </button>
                )}
              </div>
            </div>
          ) : error ? (
            <div className="rounded-xl border p-6 text-sm" style={{ borderColor: '#DC2626', color: '#DC2626' }}>
              {error}
            </div>
          ) : (
            <div
              className="space-y-4"
              style={{
                fontFamily: prefs.fontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)',
                fontSize: `${prefs.fontSize}px`,
                lineHeight: prefs.lineHeight,
                direction: prefs.rtlSupport ? 'rtl' : 'ltr',
              }}
            >
              {verses.map(({ verse, text }) => {
                const hl = highlights[verse];
                const hlColorObj = hl ? HIGHLIGHT_COLORS.find((c) => c.id === hl.color) : null;
                const isSelected = selectedVerses.includes(verse);
                const isPlaying =
                  activeAudioVerse?.bookId === bookId &&
                  activeAudioVerse?.chapter === chapter &&
                  activeAudioVerse?.verse === verse;
                const tokens = interlinearCh[String(verse)] || [];
                const words = text.split(/(\s+)/);

                return (
                  <div
                    key={verse}
                    id={`verse-${bookId}-${chapter}-${verse}`}
                    className="group rounded-lg px-3 py-2 transition-colors"
                    style={{
                      backgroundColor: isPlaying
                        ? 'rgba(201, 162, 77, 0.22)'
                        : hlColorObj
                        ? hlColorObj.bg
                        : isSelected
                        ? 'var(--bg-subtle)'
                        : 'transparent',
                      outline: isSelected ? '1px solid var(--accent-gold)' : 'none',
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleVerseSelection(verse)}
                        title={`Select ${formatRef(bookId, chapter, verse)}`}
                        className="font-mono-data text-xs font-bold mt-1.5 px-1.5 py-0.5 rounded shrink-0 cursor-pointer transition-colors"
                        style={{
                          color: isSelected || bookmarkedVerses.has(verse) ? '#FFFFFF' : 'var(--accent-gold)',
                          backgroundColor: isSelected
                            ? 'var(--accent-navy)'
                            : bookmarkedVerses.has(verse)
                            ? 'var(--accent-gold)'
                            : 'transparent',
                        }}
                      >
                        {verse}
                      </button>

                      <div className="flex-1 min-w-0">
                        <p className="m-0">
                          {words.map((segment, idx) => {
                            if (/^\s+$/.test(segment)) return <span key={idx}>{segment}</span>;
                            return (
                              <span
                                key={idx}
                                onClick={() => setWordStudy({ verse, englishWord: segment })}
                                className="cursor-pointer rounded hover:underline decoration-dotted underline-offset-4"
                                title="Inspect Hebrew/Greek original word & Strong's"
                              >
                                {segment}
                              </span>
                            );
                          })}
                        </p>

                        {/* Inline Interlinear Grid when toggled */}
                        {prefs.showInterlinearInline && tokens.length > 0 && (
                          <div
                            className={`mt-3 pt-2.5 border-t flex flex-wrap gap-2.5 ${
                              bookMeta.testament === 'OT' ? 'flex-row-reverse justify-end' : ''
                            }`}
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            {tokens.map((tk, tIdx) => (
                              <button
                                key={`${tk.es}-${tIdx}`}
                                type="button"
                                onClick={() => setWordStudy({ verse, tokenIdx: tIdx })}
                                className="rounded border px-2 py-1 text-left hover:opacity-80 cursor-pointer"
                                style={{
                                  borderColor: 'var(--border-hairline)',
                                  backgroundColor: 'var(--bg-surface)',
                                }}
                              >
                                <div className={`text-sm font-semibold ${tk.lang !== 'grc' ? 'font-hebrew' : 'font-greek'}`}>
                                  {tk.w}
                                </div>
                                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                  {tk.tr}
                                </div>
                                <div className="text-[11px] font-medium">{tk.en}</div>
                                <div className="font-mono-data text-[10px]" style={{ color: 'var(--accent-gold)' }}>
                                  {tk.s}
                                </div>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Annotation note if attached */}
                        {hl?.annotation && (
                          <div
                            className="mt-2 rounded border px-3 py-1.5 text-xs"
                            style={{ borderColor: hlColorObj?.border || 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                          >
                            <strong>Note{hl.topic ? ` (${hl.topic})` : ''}:</strong> {hl.annotation}
                          </div>
                        )}

                        {/* Quick hover verse utilities */}
                        <div className="no-print mt-1.5 flex items-center gap-3 text-[11px] opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity" style={{ color: 'var(--text-muted)' }}>
                          <button
                            type="button"
                            onClick={() => setWordStudy({ verse, tokenIdx: 0 })}
                            className="hover:underline cursor-pointer"
                          >
                            Original Text
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => handleExpandXrefs(verse)}
                            className="hover:underline cursor-pointer"
                          >
                            Cross-References
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenCrossRefs(bookId, chapter, verse)}
                            className="hover:underline cursor-pointer"
                          >
                            Relationship Graph
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onPlayAudio([{ bookId, chapter, verse, text }], 'repeat_one')}
                            className="hover:underline cursor-pointer"
                          >
                            Repeat Verse Audio
                          </button>
                        </div>

                        {/* Inline Expanded Cross-References */}
                        {expandedXrefVerse === verse && (
                          <div
                            className="mt-2 rounded-lg border p-3 text-xs space-y-1.5"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                          >
                            <div className="font-semibold">
                              Cross-References for {formatRef(bookId, chapter, verse)} ({(verseXrefs[verse] || []).length})
                            </div>
                            {(verseXrefs[verse] || []).length === 0 ? (
                              <p style={{ color: 'var(--text-muted)' }}>No indexed cross-references for this verse.</p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {(verseXrefs[verse] || []).slice(0, 14).map((xr, xi) => (
                                  <button
                                    key={xi}
                                    type="button"
                                    onClick={() => onNavigateRef(xr.bookId, xr.chapter, xr.verseStart)}
                                    className="underline decoration-dotted cursor-pointer"
                                    style={{ color: 'var(--accent-royal)' }}
                                  >
                                    {formatRef(xr.bookId, xr.chapter, xr.verseStart, xr.verseEnd)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Mandatory Translation Copyright & Attribution Notice */}
          {!loading && !licenceError && !error && chapterAttribution && (
            <footer
              className="mt-8 rounded-lg border px-4 py-3 text-[11px] leading-relaxed space-y-1"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
            >
              <div>
                <strong>Copyright &amp; Attribution:</strong> {chapterAttribution}
              </div>
              {chapterQuotationNotice && (
                <div>
                  <strong>Usage Policy:</strong> {chapterQuotationNotice} Original-language Hebrew/Greek interlinear tools remain separate (STEPBible CC BY 4.0).
                </div>
              )}
            </footer>
          )}

          {/* Bottom Chapter Navigation */}
          <div className="no-print mt-12 border-t pt-6 flex items-center justify-between" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              onClick={handlePrevChapter}
              disabled={bookMeta.num === 1 && chapter === 1}
              className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous Chapter</span>
            </button>
            <button
              type="button"
              onClick={handleNextChapter}
              disabled={bookMeta.num === 66 && chapter === bookMeta.chapters}
              className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span>Next Chapter</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Floating Multi-Verse Selection Study Bar */}
      {selectedVerses.length > 0 && (
        <div
          className="no-print sticky bottom-16 md:bottom-4 mx-auto z-30 w-[94%] max-w-3xl rounded-xl border p-3.5 shadow-xl space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-gold)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Selected: {typeof selectedRefText === 'object' ? selectedRefText.refStr : ''} ({selectedVerses.length} verse{selectedVerses.length > 1 ? 's' : ''})
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => applyHighlight(c.id)}
                  title={`${c.label}: ${c.meaning}`}
                  aria-label={`Highlight ${c.label} (${c.meaning})`}
                  className="w-6 h-6 rounded-full border cursor-pointer transition-transform hover:scale-110"
                  style={{ backgroundColor: c.border, borderColor: '#FFFFFF' }}
                />
              ))}
              <button
                type="button"
                onClick={removeHighlight}
                className="text-xs underline ml-1 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                onPlayAudio(
                  selectedQueueItems,
                  selectedVerses.length === 1 ? 'repeat_one' : 'repeat_selection'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              {selectedVerses.length === 1 ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
              <span>{selectedVerses.length === 1 ? 'Repeat 1 Verse' : 'Repeat Selected'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onPlayAudio(
                  verses.map((v) => ({ bookId, chapter, verse: v.verse, text: v.text })),
                  'repeat_chapter'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Repeat Chapter</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAnnotationBox((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span>Annotate</span>
            </button>

            <button
              type="button"
              onClick={toggleBookmarkSelected}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Bookmark</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (typeof selectedRefText === 'object') {
                  onSendToNotebook(selectedRefText.refStr, selectedRefText.body);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <NotebookPen className="w-3.5 h-3.5" />
              <span>Add to Note</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (typeof selectedRefText === 'object') {
                  onSendToShare(selectedRefText.refStr, selectedRefText.body, versionId);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Verse Card</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (typeof selectedRefText === 'object') {
                  navigator.clipboard?.writeText(`${selectedRefText.refStr} (${versionId}): ${selectedRefText.body}`);
                  showToast('Scripture copied');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedVerses([])}
              className="ml-auto text-xs underline cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              Done
            </button>
          </div>

          {showAnnotationBox && (
            <div className="pt-2 border-t flex flex-col sm:flex-row gap-2" style={{ borderColor: 'var(--border-hairline)' }}>
              <input
                type="text"
                value={annotationTopic}
                onChange={(e) => setAnnotationTopic(e.target.value)}
                placeholder="Topic (optional, e.g. Grace)"
                className="sm:w-44 rounded-lg border px-3 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
              <input
                type="text"
                value={annotationDraft}
                onChange={(e) => setAnnotationDraft(e.target.value)}
                placeholder="Write verse study annotation..."
                className="flex-1 rounded-lg border px-3 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
              <button
                type="button"
                onClick={saveAnnotation}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                Save Note
              </button>
            </div>
          )}
        </div>
      )}

      {/* Book & Chapter Picker Modal */}
      {showBookModal && (
        <BookChapterPickerModal
          currentBookId={bookId}
          currentChapter={chapter}
          onSelect={(bId, ch) => {
            onNavigateRef(bId, ch, 1);
            setShowBookModal(false);
          }}
          onClose={() => setShowBookModal(false)}
        />
      )}

      {/* Word Study Drawer */}
      {wordStudy && (
        <WordStudyDrawer
          bookId={bookId}
          chapter={chapter}
          verse={wordStudy.verse}
          clickedEnglishWord={wordStudy.englishWord}
          verseTokens={interlinearCh[String(wordStudy.verse)] || []}
          initialTokenIndex={wordStudy.tokenIdx}
          onClose={() => setWordStudy(null)}
          onNavigateRef={(b, c, v) => {
            setWordStudy(null);
            onNavigateRef(b, c, v);
          }}
          onOpenConcordance={(s) => {
            setWordStudy(null);
            onOpenConcordance(s);
          }}
        />
      )}

      {toastMsg && (
        <div
          role="status"
          className="no-print fixed top-16 right-6 z-50 rounded-lg border px-4 py-2 text-xs font-medium shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-gold)',
            color: 'var(--text-primary)',
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
            {toastMsg}
          </span>
        </div>
      )}
    </div>
  );
};

const BookChapterPickerModal: React.FC<{
  currentBookId: string;
  currentChapter: number;
  onSelect: (bookId: string, chapter: number) => void;
  onClose: () => void;
}> = ({ currentBookId, currentChapter, onSelect, onClose }) => {
  const [selectedBook, setSelectedBook] = useState(BOOK_MAP.get(currentBookId) || CANONICAL_BOOKS[0]);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [filterText, setFilterText] = useState('');

  const filteredBooks = CANONICAL_BOOKS.filter((b) => {
    if (testamentFilter !== 'ALL' && b.testament !== testamentFilter) return false;
    if (filterText.trim() && !b.name.toLowerCase().includes(filterText.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true">
      <div
        className="w-full max-w-4xl max-h-[85vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4" style={{ borderColor: 'var(--border-hairline)' }}>
          <h2 className="text-lg font-semibold">Select Book &amp; Chapter (66 Canonical Books)</h2>
          <div className="flex items-center gap-2">
            {(['ALL', 'OT', 'NT'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTestamentFilter(t)}
                className="rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: testamentFilter === t ? 'var(--accent-navy)' : 'var(--bg-subtle)',
                  color: testamentFilter === t ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                {t === 'ALL' ? 'All (66)' : t === 'OT' ? 'Old Testament (39)' : 'New Testament (27)'}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              className="ml-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Close
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 overflow-hidden">
          {/* Books list */}
          <div className="border-r overflow-y-auto p-4 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter book name..."
              className="w-full rounded-lg border px-3 py-2 text-xs mb-2"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
            <div className="grid grid-cols-2 gap-1.5">
              {filteredBooks.map((bk) => {
                const active = bk.id === selectedBook.id;
                return (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => setSelectedBook(bk)}
                    className="rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                      backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                    }}
                  >
                    <div className="font-semibold truncate">{bk.name}</div>
                    <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                      {bk.chapters} ch
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapter grid */}
          <div className="overflow-y-auto p-5">
            <div className="mb-4">
              <h3 className="text-lg font-semibold">{selectedBook.name}</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {selectedBook.category} · Select Chapter (1–{selectedBook.chapters})
              </p>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
              {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1).map((chNum) => {
                const isCurr = selectedBook.id === currentBookId && chNum === currentChapter;
                return (
                  <button
                    key={chNum}
                    type="button"
                    onClick={() => onSelect(selectedBook.id, chNum)}
                    className="font-mono-data rounded-lg border py-2.5 text-sm font-medium cursor-pointer hover:opacity-80"
                    style={{
                      borderColor: isCurr ? 'var(--accent-gold)' : 'var(--border-hairline)',
                      backgroundColor: isCurr ? 'var(--accent-navy)' : 'var(--bg-subtle)',
                      color: isCurr ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {chNum}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
