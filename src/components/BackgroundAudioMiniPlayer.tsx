import React, { useEffect, useState } from 'react';
import { Headphones, Pause, Play, Square } from 'lucide-react';
import { BOOK_MAP } from '../data/canonicalBooks';
import { backgroundChapterAudio, type BackgroundAudioSnapshot } from '../services/backgroundChapterAudio';

interface BackgroundAudioMiniPlayerProps {
  hidden?: boolean;
}

/**
 * App-level controls for the chapter audio element. The audio service is a
 * module singleton, so playback itself survives route changes; this bar keeps
 * transport controls available when the Audio Bible screen is no longer open.
 */
export const BackgroundAudioMiniPlayer: React.FC<BackgroundAudioMiniPlayerProps> = ({ hidden = false }) => {
  const [snapshot, setSnapshot] = useState<BackgroundAudioSnapshot>(backgroundChapterAudio.getSnapshot());

  useEffect(() => backgroundChapterAudio.subscribe(setSnapshot), []);

  if (hidden || snapshot.state === 'idle' || snapshot.state === 'error' || !snapshot.bookId || !snapshot.chapter) {
    return null;
  }

  const book = BOOK_MAP.get(snapshot.bookId);
  const title = `${book?.name || snapshot.bookId} ${snapshot.chapter}`;

  return (
    <div
      role="region"
      aria-label="Background audio controls"
      className="no-print fixed bottom-16 lg:bottom-24 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-3 rounded-xl border px-3 py-2.5 shadow-lg"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent-gold)' }}
    >
      <Headphones className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold">{title}</div>
        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {snapshot.state === 'loading' ? 'Loading audio…' : snapshot.state === 'playing' ? 'Playing in background' : 'Paused'}
        </div>
      </div>
      {snapshot.state === 'playing' || snapshot.state === 'loading' ? (
        <button type="button" onClick={() => backgroundChapterAudio.pause()} aria-label="Pause background audio" className="rounded-lg border p-2" style={{ borderColor: 'var(--border-hairline)' }}>
          <Pause className="h-4 w-4" />
        </button>
      ) : (
        <button type="button" onClick={() => void backgroundChapterAudio.resume()} aria-label="Resume background audio" className="rounded-lg border p-2" style={{ borderColor: 'var(--border-hairline)' }}>
          <Play className="h-4 w-4" />
        </button>
      )}
      <button type="button" onClick={() => backgroundChapterAudio.stop()} aria-label="Stop background audio" className="rounded-lg border p-2" style={{ borderColor: 'var(--border-hairline)' }}>
        <Square className="h-4 w-4" />
      </button>
    </div>
  );
};
