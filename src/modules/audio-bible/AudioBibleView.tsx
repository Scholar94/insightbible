import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Headphones,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef } from '../../data/canonicalBooks';
import { BackgroundChapterAudio } from '../../components/BackgroundChapterAudio';
import { getDB } from '../../database/db';
import { audioEngine, type AudioQueueItem } from '../../services/audioEngine';
import {
  DEFAULT_TRANSLATION_CATALOG,
  fetchTranslationRegistry,
  getChapterVerses,
  getSingleVerseText,
  TranslationAccessError,
} from '../../services/datasetService';
import type { AudioRepeatMode, TranslationMetadata, UserPreferences } from '../../types';

interface AudioBibleViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  audioStatus: {
    state: 'idle' | 'playing' | 'paused';
    currentItem: AudioQueueItem | null;
    index: number;
    total: number;
    repeatMode: AudioRepeatMode;
  };
  onPlayQueue: (items: AudioQueueItem[], repeatMode: AudioRepeatMode) => void;
}

export const AudioBibleView: React.FC<AudioBibleViewProps> = ({
  prefs,
  onUpdatePrefs,
  audioStatus,
  onPlayQueue,
}) => {
  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);
  const [audioVersionId, setAudioVersionId] = useState(prefs.primaryVersion);
  const [bookId, setBookId] = useState(prefs.activeBookId);
  const [chapter, setChapter] = useState(prefs.activeChapter);
  const [verseStart, setVerseStart] = useState(1);
  const [verseEnd, setVerseEnd] = useState(3);
  const [scope, setScope] = useState<'single' | 'range' | 'chapter' | 'highlights'>('range');
  const [repeatMode, setRepeatMode] = useState<AudioRepeatMode>('repeat_selection');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [sleepMins, setSleepMins] = useState<number>(0);
  const [chapterVerses, setChapterVerses] = useState<{ verse: number; text: string }[]>([]);
  const [highlightCount, setHighlightCount] = useState(0);
  const [audioLicenceNotice, setAudioLicenceNotice] = useState<string | null>(null);
  const [continuousPreparing, setContinuousPreparing] = useState(false);

  const bookMeta = BOOK_MAP.get(bookId) || CANONICAL_BOOKS[0];

  useEffect(() => {
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const loadVoices = () => {
      void audioEngine.getVoicesAsync().then((available) => {
        if (active) setVoices(available);
      }).catch(() => {
        if (active) setVoices([]);
      });
    };
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    setAudioLicenceNotice(null);
    getChapterVerses(audioVersionId, bookId, chapter)
      .then((vs) => {
        setChapterVerses(vs);
        if (vs.length > 0) {
          setVerseEnd((prev) => Math.min(prev, vs.length));
        }
      })
      .catch((err) => {
        setChapterVerses([]);
        if (err instanceof TranslationAccessError) {
          setAudioLicenceNotice(err.message);
        }
      });
    getDB()
      .then((db) => db.count('highlights'))
      .then(setHighlightCount)
      .catch(() => {});
  }, [bookId, chapter, audioVersionId]);

  const handleStartListening = async () => {
    audioEngine.configure({
      rate: prefs.audioRate,
      voiceUri: prefs.audioVoiceUri,
      pauseMs: prefs.audioPauseMs,
    });

    if (repeatMode === 'continuous' && scope !== 'chapter') {
      setAudioLicenceNotice('Continuous chapter playback requires the Entire Chapter scope. Select Entire Chapter and start playback again.');
      return;
    }

    if (scope === 'single') {
      const target = chapterVerses.find((v) => v.verse === verseStart);
      if (!target) return;
      onPlayQueue([{ bookId, chapter, verse: target.verse, text: target.text }], repeatMode === 'none' ? 'repeat_one' : repeatMode);
      return;
    }

    if (scope === 'range') {
      const lo = Math.min(verseStart, verseEnd);
      const hi = Math.max(verseStart, verseEnd);
      const items = chapterVerses
        .filter((v) => v.verse >= lo && v.verse <= hi)
        .map((v) => ({ bookId, chapter, verse: v.verse, text: v.text }));
      onPlayQueue(items, repeatMode);
      return;
    }

    if (scope === 'chapter') {
      const items = chapterVerses.map((v) => ({ bookId, chapter, verse: v.verse, text: v.text }));
      if (repeatMode === 'continuous') {
        // Prepare the remaining chapters of this book before handing the queue
        // to the native engine. The native queue then continues without needing
        // JavaScript to wake up between chapters while the phone is locked.
        setContinuousPreparing(true);
        setAudioLicenceNotice(null);
        try {
          const remainingChapters = Array.from(
            { length: Math.max(0, bookMeta.chapters - chapter) },
            (_, index) => chapter + index + 1
          );
          const loaded: Array<{ chapter: number; verses: { verse: number; text: string }[] } | undefined> =
            new Array(remainingChapters.length);
          let cursor = 0;
          const worker = async () => {
            while (cursor < remainingChapters.length) {
              const position = cursor++;
              const nextChapter = remainingChapters[position];
              const verses = await getChapterVerses(audioVersionId, bookId, nextChapter);
              loaded[position] = { chapter: nextChapter, verses };
            }
          };
          await Promise.all(
            Array.from({ length: Math.min(4, remainingChapters.length) }, () => worker())
          );
          for (const entry of loaded) {
            if (!entry) continue;
            items.push(...entry.verses.map((v) => ({
              bookId,
              chapter: entry.chapter,
              verse: v.verse,
              text: v.text,
            })));
          }
          if (items.length === 0) throw new Error('No readable verses were found in the selected chapters.');
          onPlayQueue(items, 'continuous');
        } catch (error) {
          setAudioLicenceNotice(
            error instanceof TranslationAccessError
              ? error.message
              : error instanceof Error
                ? error.message
                : 'Could not prepare the remaining chapters for continuous playback.'
          );
        } finally {
          setContinuousPreparing(false);
        }
        return;
      }
      onPlayQueue(items, repeatMode === 'repeat_one' ? 'repeat_chapter' : repeatMode);
      return;
    }

    if (scope === 'highlights') {
      const db = await getDB();
      const hls = await db.getAll('highlights');
      const items: AudioQueueItem[] = [];
      for (const h of hls) {
        const text = await getSingleVerseText(audioVersionId, h.bookId, h.chapter, h.verse).catch(() => '');
        if (text) items.push({ bookId: h.bookId, chapter: h.chapter, verse: h.verse, text });
      }
      if (items.length > 0) {
        onPlayQueue(items, 'repeat_highlights');
      }
    }
  };

  const applySleep = (mins: number) => {
    setSleepMins(mins);
    audioEngine.setSleepTimer(mins > 0 ? mins : null);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto w-full">
      <header className="border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <h1 className="text-2xl font-semibold flex items-center gap-2.5">
          <Headphones className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
          Audio Bible &amp; Precision Repetition Studio
        </h1>
      </header>

      <BackgroundChapterAudio bookId={bookId} chapter={chapter} />

      {!Capacitor.isNativePlatform() && (
        <div
          role="note"
          className="rounded-xl border p-3 text-xs"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
        >
          <strong>Browser edition:</strong> Verse-by-verse speech uses your browser's speech engine and may pause when Safari or the browser is minimized or your screen is locked. Native background playback requires the installed iOS or Android app. The chapter recording player above is a separate audio stream.
        </div>
      )}

      {audioLicenceNotice && (
        <div
          role="alert"
          className="rounded-xl border p-4 text-xs"
          style={{ borderColor: '#D97706', backgroundColor: 'var(--bg-subtle)', color: '#B45309' }}
        >
          <strong>Audio Bible notice ({audioVersionId}):</strong> {audioLicenceNotice}
        </div>
      )}

      {/* Live Playback Console */}
      <section
        className="rounded-xl border p-6 space-y-5"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {audioStatus.state === 'playing'
                ? 'Now Reading Aloud'
                : audioStatus.state === 'paused'
                ? 'Playback Paused'
                : 'Ready to Read Scripture'}
            </div>
            <div className="text-xl font-semibold mt-0.5">
              {audioStatus.currentItem
                ? formatRef(audioStatus.currentItem.bookId, audioStatus.currentItem.chapter, audioStatus.currentItem.verse)
                : `${bookMeta.name} ${chapter}`}
              <span className="ml-2 text-xs font-mono-data font-normal" style={{ color: 'var(--text-muted)' }}>
                ({audioVersionId})
              </span>
            </div>
            {audioStatus.currentItem && (
              <p className="mt-2 text-sm font-serif-editorial italic" style={{ color: 'var(--text-secondary)' }}>
                "{audioStatus.currentItem.text}"
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => audioEngine.prevVerse()}
              aria-label="Previous verse"
              className="p-2.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <SkipBack className="w-4 h-4" />
            </button>

            {audioStatus.state === 'playing' ? (
              <button
                type="button"
                onClick={() => audioEngine.pause()}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
            ) : audioStatus.state === 'paused' ? (
              <button
                type="button"
                onClick={() => audioEngine.resume()}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Play className="w-4 h-4" />
                <span>Resume</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartListening}
                disabled={continuousPreparing}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Play className="w-4 h-4" />
                <span>{continuousPreparing ? 'Preparing chapters…' : 'Play Selection'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => audioEngine.nextVerse()}
              aria-label="Next verse"
              className="p-2.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => audioEngine.stop()}
              aria-label="Stop audio"
              className="p-2.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Square className="w-4 h-4" />
            </button>
          </div>
        </div>

        {audioStatus.total > 0 && (
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
            Queue position: Verse {audioStatus.index + 1} of {audioStatus.total} · Repetition Mode: {audioStatus.repeatMode.replace('_', ' ')}
          </div>
        )}
      </section>

      {/* Passage Scope & Precision Repetition Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section
          className="rounded-xl border p-5 space-y-4"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          <h2 className="text-base font-semibold">1. Select Passage Scope</h2>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { id: 'single', label: 'Single Verse (e.g. John 3:16)' },
              { id: 'range', label: 'Verse Range (e.g. 3:16–18)' },
              { id: 'chapter', label: 'Entire Chapter' },
              { id: 'highlights', label: `Highlighted Verses (${highlightCount})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setScope(item.id as typeof scope);
                  if (item.id === 'single') setRepeatMode('repeat_one');
                  else if (item.id === 'range') setRepeatMode('repeat_selection');
                  else if (item.id === 'chapter') setRepeatMode('repeat_chapter');
                  else if (item.id === 'highlights') setRepeatMode('repeat_highlights');
                }}
                className="rounded-lg border px-3 py-2 text-left font-medium cursor-pointer"
                style={{
                  borderColor: scope === item.id ? 'var(--accent-gold)' : 'var(--border-hairline)',
                  backgroundColor: scope === item.id ? 'var(--bg-subtle)' : 'transparent',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="text-xs">
            <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Bible Translation</label>
            <select
              aria-label="Audio Bible Translation"
              value={audioVersionId}
              onChange={(e) => setAudioVersionId(e.target.value)}
              className="w-full rounded-lg border px-2.5 py-2 font-medium"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <optgroup label="Public Domain & CC0 (Offline Ready)">
                {catalog
                  .filter((v) => v.sourceType === 'public_domain_local')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.shortLabel} — {v.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Authorised Commercial Translations (Online Only)">
                {catalog
                  .filter((v) => v.sourceType !== 'public_domain_local')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.shortLabel} — {v.name} ({v.availability === 'authorized_online' ? 'Online' : 'Licence Required'})
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          {scope !== 'highlights' && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Book</label>
                <select
                  value={bookId}
                  onChange={(e) => {
                    setBookId(e.target.value);
                    setChapter(1);
                    setVerseStart(1);
                  }}
                  className="w-full rounded-lg border px-2.5 py-2"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  {CANONICAL_BOOKS.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Chapter</label>
                <select
                  value={chapter}
                  onChange={(e) => {
                    setChapter(Number(e.target.value));
                    setVerseStart(1);
                  }}
                  className="w-full rounded-lg border px-2.5 py-2 font-mono-data"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map((c) => (
                    <option key={c} value={c}>Chapter {c}</option>
                  ))}
                </select>
              </div>

              {(scope === 'single' || scope === 'range') && (
                <div>
                  <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>
                    {scope === 'single' ? 'Verse' : 'Start Verse'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={chapterVerses.length || 176}
                    value={verseStart}
                    onChange={(e) => setVerseStart(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border px-2.5 py-2 font-mono-data"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                </div>
              )}

              {scope === 'range' && (
                <div>
                  <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>End Verse</label>
                  <input
                    type="number"
                    min={verseStart}
                    max={chapterVerses.length || 176}
                    value={verseEnd}
                    onChange={(e) => setVerseEnd(Math.max(verseStart, Number(e.target.value) || verseStart))}
                    className="w-full rounded-lg border px-2.5 py-2 font-mono-data"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                </div>
              )}
            </div>
          )}
        </section>

        <section
          className="rounded-xl border p-5 space-y-4"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          <h2 className="text-base font-semibold">2. Precision Repetition &amp; Voice Controls</h2>

          <div className="space-y-2 text-xs">
            <label className="block" style={{ color: 'var(--text-muted)' }}>Repetition Mode</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'none', label: 'Read Once', icon: Play },
                { id: 'repeat_one', label: 'Repeat 1 Verse Only', icon: Repeat1 },
                { id: 'repeat_selection', label: 'Repeat Selected Group', icon: Repeat },
                { id: 'repeat_chapter', label: 'Repeat Chapter', icon: Repeat },
                { id: 'repeat_highlights', label: 'Repeat Highlights', icon: Repeat },
                { id: 'continuous', label: 'Continuous to Book End', icon: Volume2 },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const rm = m.id as AudioRepeatMode;
                    setRepeatMode(rm);
                    if (rm === 'continuous') setScope('chapter');
                    audioEngine.configure({ repeatMode: rm });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 font-medium cursor-pointer"
                  style={{
                    borderColor: repeatMode === m.id ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: repeatMode === m.id ? 'var(--bg-subtle)' : 'transparent',
                  }}
                >
                  <m.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{m.label}</span>
                </button>
              ))}
            </div>
            {repeatMode === 'continuous' && scope === 'chapter' && (
              <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                Loads the selected chapter and every remaining chapter in {bookMeta.name} into one queue, so playback can continue while the app is locked.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>
                Speed ({prefs.audioRate.toFixed(2)}x)
              </label>
              <input
                type="range"
                min={0.65}
                max={1.75}
                step={0.05}
                value={prefs.audioRate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  onUpdatePrefs({ audioRate: r });
                  audioEngine.configure({ rate: r });
                }}
                className="w-full"
              />
            </div>

            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>
                Pause Between Repeats
              </label>
              <select
                value={prefs.audioPauseMs}
                onChange={(e) => {
                  const ms = Number(e.target.value);
                  onUpdatePrefs({ audioPauseMs: ms });
                  audioEngine.configure({ pauseMs: ms });
                }}
                className="w-full rounded-lg border px-2.5 py-1.5 font-mono-data"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value={0}>0 seconds</option>
                <option value={1000}>1 second</option>
                <option value={2000}>2 seconds</option>
                <option value={3000}>3 seconds</option>
                <option value={5000}>5 seconds</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Device Voice</label>
              <select
                value={prefs.audioVoiceUri}
                onChange={(e) => {
                  onUpdatePrefs({ audioVoiceUri: e.target.value });
                  audioEngine.configure({ voiceUri: e.target.value });
                }}
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value="">System Default Voice</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}>
                <Moon className="w-3.5 h-3.5" /> Sleep Timer
              </label>
              <select
                value={sleepMins}
                onChange={(e) => applySleep(Number(e.target.value))}
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value={0}>Off</option>
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
