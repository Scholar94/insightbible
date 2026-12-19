import { BOOK_MAP } from '../data/canonicalBooks';

export type BackgroundAudioState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface BackgroundAudioSnapshot {
  state: BackgroundAudioState;
  bookId: string | null;
  chapter: number | null;
  error: string | null;
  currentTime: number;
  duration: number;
}

const NEW_TESTAMENT_FILENAMES: Record<string, string> = {
  MAT: 'Matt', MRK: 'Mark', LUK: 'Luke', JHN: 'John', ACT: 'Acts',
  ROM: 'Romans', '1CO': '1_Cor', '2CO': '2_Cor', GAL: 'Gal', EPH: 'Eph',
  PHP: 'PHN', COL: 'COL', '1TH': '1TH', '2TH': '2TH', '1TI': '1TI',
  '2TI': '2TI', TIT: 'TIT', PHM: 'PHM', HEB: 'HEB', JAS: 'JAS',
  '1PE': '1PE', '2PE': '2PE', '1JN': '1JN', '2JN': '2JN', '3JN': '3JN',
  JUD: 'JUD', REV: 'REV',
};

export function getPublicDomainWebAudioUrl(bookId: string, chapter: number): string | null {
  const book = BOOK_MAP.get(bookId);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  const chapterPart = String(chapter).padStart(2, '0');
  if (book.testament === 'OT') {
    const bookNumber = String(book.num + 1).padStart(2, '0');
    return `https://ebible.org/engwebu/mp3/${bookNumber}_${bookId}_${chapterPart}.mp3`;
  }
  const filename = NEW_TESTAMENT_FILENAMES[bookId];
  if (!filename) return null;
  const bookNumber = String(book.num + 30).padStart(3, '0');
  return `https://ebible.org/engwebu/mp3/WEB-${bookNumber}-${filename}_${chapterPart}.mp3`;
}

class BackgroundChapterAudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private playbackRate = 1;
  private snapshot: BackgroundAudioSnapshot = {
    state: 'idle', bookId: null, chapter: null, error: null, currentTime: 0, duration: 0,
  };
  private listeners = new Set<(snapshot: BackgroundAudioSnapshot) => void>();

  private getAudio() {
    if (typeof Audio === 'undefined') return null;
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
      this.audio.setAttribute('playsinline', '');
      this.audio.playbackRate = this.playbackRate;
      this.audio.addEventListener('play', () => this.update({ state: 'playing', error: null }));
      this.audio.addEventListener('pause', () => {
        if (this.audio && !this.audio.ended && this.snapshot.state !== 'idle') this.update({ state: 'paused' });
      });
      this.audio.addEventListener('waiting', () => this.update({ state: 'loading' }));
      this.audio.addEventListener('timeupdate', () => this.update({ currentTime: this.audio?.currentTime || 0 }));
      this.audio.addEventListener('loadedmetadata', () => this.update({ duration: this.audio?.duration || 0 }));
      this.audio.addEventListener('ended', () => this.update({ state: 'idle', currentTime: 0 }));
      this.audio.addEventListener('error', () => this.update({
        state: 'error',
        error: 'This chapter audio could not be loaded. Check your internet connection and try again.',
      }));
    }
    return this.audio;
  }

  private update(patch: Partial<BackgroundAudioSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.getSnapshot());
    this.syncMediaSession();
    this.syncMediaPosition();
  }

  getSnapshot(): BackgroundAudioSnapshot {
    return { ...this.snapshot };
  }

  subscribe(listener: (snapshot: BackgroundAudioSnapshot) => void) {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  async play(bookId: string, chapter: number) {
    const audio = this.getAudio();
    const url = getPublicDomainWebAudioUrl(bookId, chapter);
    if (!audio || !url) {
      this.update({ state: 'error', error: 'Audio is not available for this Bible chapter.' });
      return;
    }
    this.update({ state: 'loading', bookId, chapter, error: null, currentTime: 0, duration: 0 });
    audio.pause();
    audio.src = url;
    audio.playbackRate = this.playbackRate;
    audio.load();
    this.setMediaMetadata(bookId, chapter);
    try {
      await audio.play();
      this.update({ state: 'playing' });
    } catch {
      this.update({
        state: 'error',
        error: 'Playback was blocked or the audio could not be reached. Press Play again after checking your connection.',
      });
    }
  }

  pause() {
    this.audio?.pause();
  }

  async resume() {
    if (!this.audio || !this.audio.src) return;
    try {
      await this.audio.play();
    } catch {
      this.update({ state: 'error', error: 'Press Play to resume audio.' });
    }
  }

  stop() {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.update({ state: 'idle', bookId: null, chapter: null, error: null, currentTime: 0, duration: 0 });
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
        navigator.mediaSession.metadata = null;
      } catch { /* Media Session is optional. */ }
    }
  }

  seekTo(seconds: number) {
    if (this.audio && Number.isFinite(seconds)) {
      this.audio.currentTime = Math.max(0, Math.min(seconds, this.audio.duration || seconds));
    }
  }

  setRate(rate: number) {
    if (!Number.isFinite(rate) || rate <= 0) return;
    this.playbackRate = rate;
    if (this.audio) this.audio.playbackRate = rate;
  }

  private setMediaMetadata(bookId: string, chapter: number) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const book = BOOK_MAP.get(bookId);
    try {
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `${book?.name || bookId} ${chapter}`,
          artist: 'BIBLE INSIGHT · World English Bible Updated',
          album: 'Public-domain Audio Bible',
        });
      }
      const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
        try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Action not supported by this browser. */ }
      };
      setHandler('play', () => { void this.resume(); });
      setHandler('pause', () => this.pause());
      setHandler('stop', () => this.stop());
      setHandler('seekbackward', (details) => {
        if (this.audio) this.audio.currentTime = Math.max(0, this.audio.currentTime - (details.seekOffset || 10));
      });
      setHandler('seekforward', (details) => {
        if (this.audio) this.audio.currentTime = Math.min(this.audio.duration || Infinity, this.audio.currentTime + (details.seekOffset || 10));
      });
      setHandler('seekto', (details) => {
        if (this.audio && typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) this.audio.currentTime = Math.max(0, details.seekTime);
      });
      navigator.mediaSession.playbackState = 'playing';
    } catch { /* Some browsers expose only part of Media Session. */ }
  }

  private syncMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState =
        this.snapshot.state === 'playing' ? 'playing' :
        this.snapshot.state === 'paused' || this.snapshot.state === 'loading' ? 'paused' : 'none';
    } catch { /* Media Session is optional. */ }
  }
  private syncMediaPosition() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !this.audio) return;
    const { duration, currentTime, playbackRate } = this.audio;
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime)) return;
    try {
      navigator.mediaSession.setPositionState?.({ duration, playbackRate, position: Math.min(currentTime, duration) });
    } catch { /* Position state is optional and unsupported in some browsers. */ }
  }
}

export const backgroundChapterAudio = new BackgroundChapterAudioPlayer();
