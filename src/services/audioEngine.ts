import type { AudioRepeatMode } from '../types';
import { nativeAudioBridge, type NativeBibleAudioEvent } from './nativeAudioBridge';

export interface AudioQueueItem {
  bookId: string;
  chapter: number;
  verse: number;
  text: string;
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
  private pauseMs = 1000;
  private state: 'idle' | 'playing' | 'paused' = 'idle';
  private callbacks: AudioEngineCallbacks = {};
  private sleepTimerId: number | null = null;
  private nextDelayTimerId: number | null = null;
  private sleepEndsAt: number | null = null;
  private sessionToken = 0;
  private mediaSessionConfigured = false;
  private usingNativeEngine = false;

  public isSupported(): boolean {
    return nativeAudioBridge.isAvailable() || (typeof window !== 'undefined' && 'speechSynthesis' in window);
  }

  private handleNativeEvent(event: NativeBibleAudioEvent) {
    if (event.type === 'verseStart' && event.item) {
      this.currentIndex = event.index ?? this.currentIndex;
      this.callbacks.onVerseStart?.(event.item, event.index ?? this.currentIndex, event.total ?? this.queue.length);
      this.updateMediaSessionMetadata(event.item);
      return;
    }
    if (event.type === 'state' && event.state) {
      this.state = event.state;
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.(event.state);
      return;
    }
    if (event.type === 'queueFinished') {
      this.state = 'idle';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('idle');
      this.callbacks.onQueueFinished?.();
      return;
    }
    if (event.type === 'error') {
      this.state = 'idle';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('idle');
      this.callbacks.onError?.(event.message || 'Native Audio Bible playback failed.');
    }
  }

  public getVoices(): SpeechSynthesisVoice[] {
    // Native hosts use OS voices through AVSpeechSynthesizer / Android TextToSpeech.
    // Never touch the browser SpeechSynthesis API in a native-only webview.
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices();
  }

  public async getVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
    if (nativeAudioBridge.isAvailable()) {
      return nativeAudioBridge.getVoices();
    }
    return this.getVoices();
  }

  public setCallbacks(cb: AudioEngineCallbacks) {
    this.callbacks = cb;
    this.configureMediaSession();
    void nativeAudioBridge.subscribe((event) => this.handleNativeEvent(event));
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
  }) {
    if (opts.repeatMode !== undefined) this.repeatMode = opts.repeatMode;
    if (opts.rate !== undefined) this.rate = opts.rate;
    if (opts.voiceUri !== undefined) this.voiceUri = opts.voiceUri;
    if (opts.pauseMs !== undefined) this.pauseMs = opts.pauseMs;
    if (nativeAudioBridge.isAvailable()) {
      void nativeAudioBridge.configure({
        repeatMode: this.repeatMode,
        rate: this.rate,
        voiceUri: this.voiceUri,
        pauseMs: this.pauseMs,
      });
    }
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
    if (nativeAudioBridge.isAvailable()) {
      // The native plugin owns this timer so it continues while the app is suspended, including when the timer is set before playback starts.
      this.sleepEndsAt = minutes && minutes > 0 ? Date.now() + minutes * 60 * 1000 : null;
      void nativeAudioBridge.setSleepTimer(minutes).catch((error) => {
        this.callbacks.onError?.(error instanceof Error ? error.message : 'Could not set the native sleep timer.');
      });
      return;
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
    if (items.length === 0) return;
    if (nativeAudioBridge.isAvailable()) {
      this.usingNativeEngine = true;
      if (repeatMode !== undefined) this.repeatMode = repeatMode;
      this.queue = items;
      this.currentIndex = Math.max(0, Math.min(startIndex, items.length - 1));
      this.state = 'playing';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('playing');
      // Keep native configuration and queue startup ordered. Starting the queue
      // before configure resolves can apply stale rate/voice/repeat settings.
      void (async () => {
        try {
          // Ensure native verse/state events are subscribed before playback can
          // begin; otherwise the first verse event can be lost on fast taps.
          await nativeAudioBridge.subscribe((event) => this.handleNativeEvent(event));
          await nativeAudioBridge.configure({
            repeatMode: this.repeatMode,
            rate: this.rate,
            voiceUri: this.voiceUri,
            pauseMs: this.pauseMs,
          });
          await nativeAudioBridge.playQueue(items, this.currentIndex, this.repeatMode);
        } catch (error) {
          this.state = 'idle';
          this.syncMediaSessionState();
          this.callbacks.onStateChange?.('idle');
          this.callbacks.onError?.(error instanceof Error ? error.message : 'Native Audio Bible could not start.');
        }
      })();
      return;
    }
    this.usingNativeEngine = false;
    if (!this.isSupported()) {
      this.callbacks.onError?.('Browser text-to-speech (Web Speech API) is not supported on this device.');
      return;
    }
    if (repeatMode !== undefined) this.repeatMode = repeatMode;
    this.cancelNativeSpeech();
    this.queue = items;
    this.currentIndex = Math.max(0, Math.min(startIndex, items.length - 1));
    this.state = 'playing';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('playing');
    this.speakCurrent();
  }

  public pause() {
    if (this.usingNativeEngine && nativeAudioBridge.isAvailable()) {
      if (this.state !== 'playing') return;
      void nativeAudioBridge.pause();
      this.state = 'paused';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('paused');
      return;
    }
    if (!this.isSupported() || this.state !== 'playing') return;
    this.clearTimers();
    window.speechSynthesis.pause();
    this.state = 'paused';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('paused');
  }

  public resume() {
    if (this.usingNativeEngine && nativeAudioBridge.isAvailable()) {
      if (this.state !== 'paused') return;
      void nativeAudioBridge.resume();
      this.state = 'playing';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('playing');
      return;
    }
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
    this.sessionToken++;
    this.clearTimers();
    this.sleepEndsAt = null;
    if (nativeAudioBridge.isAvailable()) {
      // A sleep timer may have been set before the first play action, so clear
      // the native timer even when the native speech engine has not started.
      void nativeAudioBridge.setSleepTimer(null);
      if (this.usingNativeEngine) void nativeAudioBridge.stop();
      this.state = 'idle';
      this.syncMediaSessionState();
      this.callbacks.onStateChange?.('idle');
      return;
    }
    this.cancelNativeSpeech();
    this.state = 'idle';
    this.syncMediaSessionState();
    this.callbacks.onStateChange?.('idle');
  }

  public nextVerse() {
    if (this.queue.length === 0) return;
    if (this.usingNativeEngine && nativeAudioBridge.isAvailable()) {
      void nativeAudioBridge.nextVerse();
      return;
    }
    if (this.currentIndex < this.queue.length - 1) {
      this.currentIndex++;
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
    if (this.queue.length === 0) return;
    if (this.usingNativeEngine && nativeAudioBridge.isAvailable()) {
      void nativeAudioBridge.previousVerse();
      return;
    }
    if (this.currentIndex > 0) {
      this.currentIndex--;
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
    if (this.sleepTimerId !== null) {
      window.clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
  }

  private cancelNativeSpeech() {
    this.clearTimers();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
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
    if (this.voiceUri) {
      const voices = this.getVoices();
      const matched = voices.find((v) => v.voiceURI === this.voiceUri);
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
