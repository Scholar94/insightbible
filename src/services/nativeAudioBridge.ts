import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AudioRepeatMode } from '../types';
import type { AudioQueueItem } from './audioEngine';

export interface NativeBibleAudioEvent {
  type: 'verseStart' | 'state' | 'queueFinished' | 'error';
  item?: AudioQueueItem;
  index?: number;
  total?: number;
  state?: 'idle' | 'playing' | 'paused';
  message?: string;
}

export interface NativeBibleAudioPlugin {
  getVoices(): Promise<{ voices: Array<{ voiceURI: string; name: string; lang: string; localService: boolean; default: boolean }> }>;
  configure(options: { repeatMode: AudioRepeatMode; rate: number; voiceUri: string; pauseMs: number }): Promise<void>;
  playQueue(options: { items: AudioQueueItem[]; startIndex: number; repeatMode: AudioRepeatMode }): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<void>;
  nextVerse(): Promise<void>;
  previousVerse(): Promise<void>;
  setSleepTimer(options: { minutes: number | null }): Promise<void>;
  addListener(
    eventName: 'playbackEvent',
    listener: (event: NativeBibleAudioEvent) => void
  ): Promise<{ remove: () => Promise<void> }> | { remove: () => Promise<void> };
}

const BibleAudio = registerPlugin<NativeBibleAudioPlugin>('BibleAudio');

/**
 * Native adapter backed by Capacitor's plugin registry. In the browser/PWA
 * edition Capacitor reports a non-native platform, so the app keeps using the
 * existing Web Speech implementation.
 */
class NativeAudioBridge {
  private plugin: NativeBibleAudioPlugin | null = null;
  private listenerReady = false;
  private listenerPromise: Promise<void> | null = null;
  private eventHandler: ((event: NativeBibleAudioEvent) => void) | null = null;

  getPlugin(): NativeBibleAudioPlugin | null {
    if (!Capacitor.isNativePlatform()) return null;
    return BibleAudio;
  }

  isAvailable(): boolean {
    return this.getPlugin() !== null;
  }

  async subscribe(handler: (event: NativeBibleAudioEvent) => void): Promise<void> {
    const plugin = this.getPlugin();
    if (!plugin) return;
    this.plugin = plugin;
    this.eventHandler = handler;
    if (this.listenerReady) return;
    if (this.listenerPromise) {
      await this.listenerPromise;
      return;
    }
    this.listenerPromise = Promise.resolve(
      plugin.addListener('playbackEvent', (event) => this.eventHandler?.(event))
    ).then(() => {
      this.listenerReady = true;
    });
    try {
      await this.listenerPromise;
    } finally {
      this.listenerPromise = null;
    }
  }

  async getVoices(): Promise<SpeechSynthesisVoice[]> {
    const plugin = this.getPlugin();
    if (!plugin) return [];
    const response = await plugin.getVoices();
    return response.voices.map((voice) => ({
      voiceURI: voice.voiceURI,
      name: voice.name,
      lang: voice.lang,
      localService: voice.localService,
      default: voice.default,
    } as SpeechSynthesisVoice));
  }

  async configure(options: {
    repeatMode: AudioRepeatMode;
    rate: number;
    voiceUri: string;
    pauseMs: number;
  }) {
    const plugin = this.getPlugin();
    if (plugin) await plugin.configure(options);
  }

  async playQueue(items: AudioQueueItem[], startIndex: number, repeatMode: AudioRepeatMode) {
    const plugin = this.getPlugin();
    if (plugin) await plugin.playQueue({ items, startIndex, repeatMode });
  }

  async pause() { await this.getPlugin()?.pause(); }
  async resume() { await this.getPlugin()?.resume(); }
  async stop() { await this.getPlugin()?.stop(); }
  async nextVerse() { await this.getPlugin()?.nextVerse(); }
  async previousVerse() { await this.getPlugin()?.previousVerse(); }
  async setSleepTimer(minutes: number | null) {
    await this.getPlugin()?.setSleepTimer({ minutes });
  }
}

export const nativeAudioBridge = new NativeAudioBridge();
