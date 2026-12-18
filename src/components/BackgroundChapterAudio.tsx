import React, { useEffect, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Square } from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS } from '../data/canonicalBooks';
import { backgroundChapterAudio, type BackgroundAudioSnapshot } from '../services/backgroundChapterAudio';

interface BackgroundChapterAudioProps {
  bookId: string;
  chapter: number;
}

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

export const BackgroundChapterAudio: React.FC<BackgroundChapterAudioProps> = ({ bookId, chapter }) => {
  const [snapshot, setSnapshot] = useState<BackgroundAudioSnapshot>(backgroundChapterAudio.getSnapshot());
  const [rate, setRate] = useState(1);
  const activeBook = snapshot.bookId ? BOOK_MAP.get(snapshot.bookId) : null;
  const selectedBook = BOOK_MAP.get(bookId);

  useEffect(() => backgroundChapterAudio.subscribe(setSnapshot), []);

  const moveChapter = (direction: -1 | 1) => {
    const currentId = snapshot.bookId || bookId;
    const currentChapter = snapshot.chapter || chapter;
    const index = CANONICAL_BOOKS.findIndex((book) => book.id === currentId);
    const currentBook = CANONICAL_BOOKS[index];
    if (!currentBook) return;
    if (direction < 0 && currentChapter > 1) {
      void backgroundChapterAudio.play(currentId, currentChapter - 1);
      return;
    }
    if (direction > 0 && currentChapter < currentBook.chapters) {
      void backgroundChapterAudio.play(currentId, currentChapter + 1);
      return;
    }
    const nextBook = CANONICAL_BOOKS[index + direction];
    if (nextBook) {
      void backgroundChapterAudio.play(nextBook.id, direction > 0 ? 1 : nextBook.chapters);
    }
  };

  const isActive = snapshot.state === 'playing' || snapshot.state === 'paused' || snapshot.state === 'loading';
  const progress = snapshot.duration > 0 ? (snapshot.currentTime / snapshot.duration) * 100 : 0;

  return (
    <section className="rounded-xl border p-5 space-y-4" style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-surface)' }}>
      <div>
        <h2 className="text-base font-semibold">Background Audio Player</h2>
        <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          Stream a complete narrated chapter using the public-domain World English Bible Updated recording.
          This separate audio track uses an HTML5 media player, which is better suited to background playback on supported phones.
        </p>
      </div>

      <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
        <div className="text-sm font-semibold">
          {activeBook && snapshot.chapter ? `${activeBook.name} ${snapshot.chapter}` : `${selectedBook?.name || bookId} ${chapter}`}
        </div>
        <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
          World English Bible Updated · Narration by Basil Sands · Public domain
        </div>
        <div className="flex items-center gap-3 mt-3">
          <span className="text-[11px] font-mono-data">{formatTime(snapshot.currentTime)}</span>
          <input
            aria-label="Audio progress"
            type="range"
            min={0}
            max={snapshot.duration || 0}
            step={1}
            value={Math.min(snapshot.currentTime, snapshot.duration || 0)}
            onChange={(event) => backgroundChapterAudio.seekTo(Number(event.target.value))}
            disabled={!snapshot.duration}
            className="flex-1 accent-current"
          />
          <span className="text-[11px] font-mono-data">{formatTime(snapshot.duration)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => moveChapter(-1)} aria-label="Previous audio chapter" className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
          <SkipBack className="w-4 h-4" />
        </button>
        {snapshot.state === 'playing' || snapshot.state === 'loading' ? (
          <button type="button" onClick={() => backgroundChapterAudio.pause()} className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold" style={{ backgroundColor: 'var(--accent-navy)', color: '#fff' }}>
            <Pause className="w-4 h-4" /> Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={() => isActive ? void backgroundChapterAudio.resume() : void backgroundChapterAudio.play(bookId, chapter)}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#fff' }}
          >
            <Play className="w-4 h-4" /> {snapshot.state === 'paused' ? 'Resume' : 'Play chapter'}
          </button>
        )}
        <button type="button" onClick={() => moveChapter(1)} aria-label="Next audio chapter" className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
          <SkipForward className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => backgroundChapterAudio.stop()} aria-label="Stop background audio" className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
          <Square className="w-4 h-4" />
        </button>
        <label className="ml-auto flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          Speed
          <select
            value={rate}
            onChange={(event) => {
              const value = Number(event.target.value);
              setRate(value);
              backgroundChapterAudio.setRate(value);
            }}
            className="rounded-lg border px-2 py-2"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          >
            {[0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map((value) => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
      </div>

      {snapshot.state === 'loading' && <p role="status" className="text-xs" style={{ color: 'var(--text-muted)' }}>Loading chapter audio…</p>}
      {snapshot.error && <p role="alert" className="text-xs" style={{ color: '#B45309' }}>{snapshot.error}</p>}
      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
        Requires an internet connection. Audio is streamed from eBible.org and is not currently stored for offline use.
        Your existing verse-by-verse speech, repetition, voice and sleep-timer tools remain available below.
      </p>
    </section>
  );
};
