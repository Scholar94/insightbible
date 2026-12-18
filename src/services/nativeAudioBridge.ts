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

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {
        BibleAudio?: NativeBibleAudioPlugin;
      };
    };
  }
}

/**
 * Optional native adapter. The browser build has no dependency on Capacitor:
 * it uses this adapter only when a native host has registered BibleAudio.
 */
class NativeAudioBridge {
  private plugin: NativeBibleAudioPlugin | null = null;
  private listenerReady = false;
  private eventHandler: ((event: NativeBibleAudioEvent) => void) | null = null;

  getPlugin(): NativeBibleAudioPlugin | null {
    if (typeof window === 'undefined') return null;
    const capacitor = window.Capacitor;
    if (!capacitor?.isNativePlatform?.()) return null;
    return capacitor.Plugins?.BibleAudio || null;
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
    await plugin.addListener('playbackEvent', (event) => this.eventHandler?.(event));
    this.listenerReady = true;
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
