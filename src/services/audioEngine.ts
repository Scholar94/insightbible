import type { AudioRepeatMode } from '../types';

interface NativeAudioSnapshot { state: 'idle' | 'playing' | 'paused' | 'error'; index: number; total: number; bookId: string; chapter: number; verse: number; }
interface NativeAudioBridge {
 playQueue(json: string, start: number, repeat: string, rate: number, pause: number, voiceUri: string): void;
 setVoice(voiceUri: string, voiceName: string): void;
 getVoices(): string;
 pause(): void; resume(): void; stop(): void; next(): void; previous(): void; getSnapshot(): string;
}
declare global { interface Window { BibleInsightNativeAudio?: NativeAudioBridge; } }

export interface AudioQueueItem {
  bookId: string;
  chapter: number;
  verse: number;
  text: string;
  speaker?: string;
  voiceUri?: string;
  voiceName?: string;
  repeatCount?: number;
}

export interface AudioEngineCallbacks {
  onVerseStart?: (item: AudioQueueItem, index: number, total: number) => void;
  onStateChange?: (state: 'idle' | 'playing' | 'paused') => void;
  onQueueFinished?: () => void;
  onError?: (msg: string) => void;
}

class BibleAudioEngine {
  private queue: AudioQueueItem[] = [];
  private currentIndex = 0;
  private repeatMode: AudioRepeatMode = 'none';
  private rate = 1.0;
  private voiceUri = '';
  private speakerVoices: Record<string, string> = {};
  private pauseMs = 1000;
  private state: 'idle' | 'playing' | 'paused' = 'idle';
  private callbacks: AudioEngineCallbacks = {};
  private sleepTimerId: number | null = null;
  private nextDelayTimerId: number | null = null;
  private sleepEndsAt: number | null = null;
  private sessionToken = 0;
  private mediaSessionConfigured = false;
  private nativePollTimer: number | null = null;
  private lastNativeIndex = -1;
  private currentItemRepeat = 1;
  private nativeBridge(): NativeAudioBridge | undefined {
    return typeof window !== 'undefined' ? window.BibleInsightNativeAudio : undefined;
  }
  private syncNativeSnapshot() {
    const bridge = this.nativeBridge();
    if (!bridge) return;
    try {
      const snap = JSON.parse(bridge.getSnapshot()) as NativeAudioSnapshot;
      if (snap.index !== this.lastNativeIndex && snap.total > 0 && this.queue[snap.index]) {
        this.currentIndex = snap.index; this.lastNativeIndex = snap.index;
        this.callbacks.onVerseStart?.(this.queue[snap.index], snap.index, snap.total);
      }
      if (snap.state === 'playing' || snap.state === 'paused' || snap.state === 'idle') {
        const changed = this.state !== snap.state; this.state = snap.state; this.syncMediaSessionState();
        if (changed) this.callbacks.onStateChange?.(snap.state);
        if (changed && snap.state === 'idle' && snap.total > 0) this.callbacks.onQueueFinished?.();
      }
    } catch { /* Native bridge can be unavailable during WebView startup. */ }
  }
  private startNativePolling() {
    if (this.nativePollTimer !== null) window.clearInterval(this.nativePollTimer);
    this.syncNativeSnapshot(); this.nativePollTimer = window.setInterval(() => this.syncNativeSnapshot(), 500);
  }
  private stopNativePolling() {
    if (this.nativePollTimer !== null) window.clearInterval(this.nativePollTimer);
    this.nativePollTimer = null;
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public getVoices(): SpeechSynthesisVoice[] {
    const native = this.nativeBridge();
    if (native) {
      try {
        const installed = JSON.parse(native.getVoices()) as Array<{ name: string; lang: string; voiceURI?: string; default?: boolean }>;
        if (installed.length) return installed.map((voice) => ({
          name: voice.name,
          lang: voice.lang,
          voiceURI: voice.voiceURI || voice.name,
          default: Boolean(voice.default),
          localService: true,
        } as SpeechSynthesisVoice));
      } catch { /* Native voice catalogue may still be initializing. */ }
    }
    if (!this.isSupported()) return [];
    return window.speechSynthesis.getVoices();
  }

  public setCallbacks(cb: AudioEngineCallbacks) {
    this.callbacks = cb;
    this.configureMediaSession();
  }

  /**
   * Exposes playback state and transport controls to supported operating-system
   * media surfaces (lock screen, notification shade, headset and media keys).
   * The Web Speech API itself is controlled by the browser, so background
   * continuation still depends on the browser and operating system.
   */
  private configureMediaSession() {
    if (this.mediaSessionConfigured || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const session = navigator.mediaSession;
    const safelySetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler
    ) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Some browsers implement only a subset of Media Session actions.
      }
    };

    safelySetHandler('play', () => {
      if (this.state === 'paused') this.resume();
      else if (this.state === 'idle' && this.queue.length > 0) {
        this.playQueue(this.queue, this.currentIndex, this.repeatMode);
      }
    });
    safelySetHandler('pause', () => this.pause());
    safelySetHandler('previoustrack', () => this.prevVerse());
    safelySetHandler('nexttrack', () => this.nextVerse());
    safelySetHandler('stop', () => this.stop());
    this.mediaSessionConfigured = true;
    this.syncMediaSessionState();
  }

  private syncMediaSessionState() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState =
        this.state === 'playing' ? 'playing' : this.state === 'paused' ? 'paused' : 'none';
    } catch {
      // Ignore unsupported or restricted media-session state updates.
    }
  }

  private updateMediaSessionMetadata(item: AudioQueueItem) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    const artwork = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')?.href;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${item.bookId} ${item.chapter}:${item.verse}`,
        artist: 'BIBLE INSIGHT',
        album: 'Audio Bible',
        ...(artwork ? { artwork: [{ src: artwork, sizes: '180x180', type: 'image/png' }] } : {}),
      });
    } catch {
      // Metadata is an enhancement; playback must work without it.
    }
  }

  public configure(opts: {
    repeatMode?: AudioRepeatMode;
    rate?: number;
    voiceUri?: string;
    pauseMs?: number;
    speakerVoices?: Record<string, string>;
  }) {
    if (opts.repeatMode !== undefined) this.repeatMode = opts.repeatMode;
    if (opts.rate !== undefined) this.rate = opts.rate;
    if (opts.voiceUri !== undefined) this.voiceUri = opts.voiceUri;
    if (opts.pauseMs !== undefined) this.pauseMs = opts.pauseMs;
    if (opts.speakerVoices !== undefined) this.speakerVoices = opts.speakerVoices;
  }

  public getState() {
    return {
      state: this.state,
      currentIndex: this.currentIndex,
      currentItem: this.queue[this.currentIndex] || null,
      queueLength: this.queue.length,
      repeatMode: this.repeatMode,
      sleepEndsAt: this.sleepEndsAt,
    };
  }

  public setSleepTimer(minutes: number | null) {
    if (this.sleepTimerId !== null) {
      window.clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    if (!minutes || minutes <= 0) {
      this.sleepEndsAt = null;
      return;
    }
    this.sleepEndsAt = Date.now() + minutes * 60 * 1000;
    this.sleepTimerId = window.setTimeout(() => {
      this.stop();
      this.sleepEndsAt = null;
    }, minutes * 60 * 1000);
  }

  public playQueue(items: AudioQueueItem[], startIndex = 0, repeatMode?: AudioRepeatMode) {
    if (!this.isSupported() && !this.nativeBridge()) {
      this.callbacks.onError?.('Browser text-to-speech (Web Speech API) is not supported on this device.');
      return;
    }
    if (items.length === 0) return;
    if (repeatMode !== undefined) this.repeatMode = repeatMode;
    const native = this.nativeBridge();
    if (native) {
      this.stopNativePolling(); this.queue = items.map(item => { const uri = item.voiceUri || (item.speaker ? this.speakerVoices[item.speaker] : '') || this.voiceUri; return { ...item, voiceUri: uri, voiceName: item.voiceName || this.getVoices().find(v => v.voiceURI === uri)?.name || '' }; });
      this.currentIndex = Math.max(0, Math.min(startIndex, items.length - 1)); this.lastNativeIndex = -1;
      this.state = 'playing'; native.playQueue(JSON.stringify(this.queue), this.currentIndex, this.repeatMode, this.rate, this.pauseMs, this.voiceUri);
      this.callbacks.onStateChange?.('playing'); this.startNativePolling(); return;
    }
    this.cancelNativeSpeech();
    this.queue = items.map(item => ({ ...item, voiceUri: item.voiceUri || (item.speaker ? this.speakerVoices[item.speaker] : '') || this.voiceUri }));
    this.currentIndex = Math.max(0, Math.min(startIndex, items.length - 1));
    this.state = 'playing';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('playing');
    this.speakCurrent();
  }

  /** Change the voice for the verse currently being read. The active verse restarts
   * with the newly selected voice; the rest of the queue keeps its own assignments. */
  public setCurrentVoice(voiceUri: string, voiceName = '') {
    const item = this.queue[this.currentIndex];
    if (!item) return;
    item.voiceUri = voiceUri;
    item.voiceName = voiceName;
    const native = this.nativeBridge();
    if (native) {
      native.setVoice(voiceUri, voiceName);
      return;
    }
    if (this.state === 'playing') {
      this.sessionToken++;
      this.cancelNativeSpeech();
      this.speakCurrent();
    }
  }

  public pause() {
    const native = this.nativeBridge();
    if (native) { if (this.state === 'playing') native.pause(); this.syncNativeSnapshot(); return; }
    if (!this.isSupported() || this.state !== 'playing') return;
    this.clearTimers();
    window.speechSynthesis.pause();
    this.state = 'paused';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('paused');
  }

  public resume() {
    const native = this.nativeBridge();
    if (native) { if (this.state === 'paused') native.resume(); this.syncNativeSnapshot(); return; }
    if (!this.isSupported() || this.state !== 'paused') return;
    this.state = 'playing';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('playing');
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    } else {
      this.speakCurrent();
    }
  }

  public stop() {
    const native = this.nativeBridge();
    if (native) { native.stop(); this.stopNativePolling(); this.state = 'idle'; this.syncMediaSessionState(); this.callbacks.onStateChange?.('idle'); return; }
    this.sessionToken++;
    this.clearTimers();
    this.cancelNativeSpeech();
    this.state = 'idle';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('idle');
  }

  public nextVerse() {
    const native = this.nativeBridge();
    if (native) { if (this.queue.length > 0) native.next(); return; }
    if (this.queue.length === 0) return;
    if (this.currentIndex < this.queue.length - 1) {
      this.currentIndex++;
      this.currentItemRepeat = 1;
    } else if (this.repeatMode === 'repeat_chapter' || this.repeatMode === 'repeat_selection' || this.repeatMode === 'repeat_highlights') {
      this.currentIndex = 0;
    } else {
      this.stop();
      this.callbacks.onQueueFinished?.();
      return;
    }
    if (this.state === 'playing') {
      this.cancelNativeSpeech();
      this.speakCurrent();
    } else {
      this.callbacks.onVerseStart?.(this.queue[this.currentIndex], this.currentIndex, this.queue.length);
      this.updateMediaSessionMetadata(this.queue[this.currentIndex]);
    }
  }

  public prevVerse() {
    const native = this.nativeBridge();
    if (native) { if (this.queue.length > 0) native.previous(); return; }
    if (this.queue.length === 0) return;
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.currentItemRepeat = 1;
    } else {
      this.currentIndex = 0;
    }
    if (this.state === 'playing') {
      this.cancelNativeSpeech();
      this.speakCurrent();
    } else {
      this.callbacks.onVerseStart?.(this.queue[this.currentIndex], this.currentIndex, this.queue.length);
      this.updateMediaSessionMetadata(this.queue[this.currentIndex]);
    }
  }

  private clearTimers() {
    if (this.nextDelayTimerId !== null) {
      window.clearTimeout(this.nextDelayTimerId);
      this.nextDelayTimerId = null;
    }
  }

  private cancelNativeSpeech() {
    this.clearTimers();
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
  }

  private speakCurrent() {
    const item = this.queue[this.currentIndex];
    if (!item || this.state !== 'playing') return;

    const token = ++this.sessionToken;
    this.callbacks.onVerseStart?.(item, this.currentIndex, this.queue.length);
    this.updateMediaSessionMetadata(item);
    this.syncMediaSessionState();

    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.rate = this.rate;
    const selectedVoiceUri = item.voiceUri || this.voiceUri;
    if (selectedVoiceUri) {
      const voices = this.getVoices();
      const matched = voices.find((v) => v.voiceURI === selectedVoiceUri);
      if (matched) utterance.voice = matched;
    }

    utterance.onend = () => {
      if (token !== this.sessionToken || this.state !== 'playing') return;
      this.handleUtteranceComplete();
    };

    utterance.onerror = (ev) => {
      if (token !== this.sessionToken) return;
      if (ev.error === 'interrupted' || ev.error === 'canceled') return;
      this.state = 'idle';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('idle');
      this.callbacks.onError?.(`Audio playback paused (${ev.error}).`);
    };

    window.speechSynthesis.speak(utterance);
  }

  private handleUtteranceComplete() {
    if (this.state !== 'playing') return;

    const item = this.queue[this.currentIndex];
    const requiredRepeats = Math.max(1, Math.min(100, Number(item?.repeatCount) || 1));
    if (this.currentItemRepeat < requiredRepeats) {
      this.currentItemRepeat++;
      const token = this.sessionToken;
      this.nextDelayTimerId = window.setTimeout(() => { if (token === this.sessionToken && this.state === 'playing') this.speakCurrent(); }, this.pauseMs);
      return;
    }
    this.currentItemRepeat = 1;

    // Precision Repetition Rules:
    if (this.repeatMode === 'repeat_one') {
      // Strictly repeats ONLY the single active verse with configurable pause
      const token = this.sessionToken;
      this.nextDelayTimerId = window.setTimeout(() => {
        if (token === this.sessionToken && this.state === 'playing') {
          this.speakCurrent();
        }
      }, this.pauseMs);
      return;
    }

    const isLast = this.currentIndex >= this.queue.length - 1;
    if (!isLast) {
      this.currentIndex++;
      this.currentItemRepeat = 1;
      const token = this.sessionToken;
      this.nextDelayTimerId = window.setTimeout(() => {
        if (token === this.sessionToken && this.state === 'playing') {
          this.speakCurrent();
        }
      }, 220);
      return;
    }

    // Reached end of queue
    if (
      this.repeatMode === 'repeat_selection' ||
      this.repeatMode === 'repeat_highlights' ||
      this.repeatMode === 'repeat_chapter'
    ) {
      this.currentIndex = 0;
      this.currentItemRepeat = 1;
      const token = this.sessionToken;
      this.nextDelayTimerId = window.setTimeout(() => {
        if (token === this.sessionToken && this.state === 'playing') {
          this.speakCurrent();
        }
      }, this.pauseMs);
      return;
    }

    if (this.repeatMode === 'continuous') {
      this.callbacks.onQueueFinished?.();
      return;
    }

    this.state = 'idle';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('idle');
    this.callbacks.onQueueFinished?.();
  }
}

export const audioEngine = new BibleAudioEngine();
