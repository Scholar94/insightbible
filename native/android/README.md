# Android native Audio Bible module

The Android Capacitor implementation is located in:

- `android/app/src/main/java/org/scholar94/bibleinsight/BibleAudioPlugin.java`
- `android/app/src/main/java/org/scholar94/bibleinsight/BibleAudioPlaybackService.java`

## Current implementation

- Uses Android's built-in `TextToSpeech` engine; no paid API or network TTS.
- Registers the `BibleAudio` Capacitor plugin from `MainActivity`.
- Runs a foreground media-playback service while a verse queue is active.
- Provides notification actions for previous, play/pause, next, and stop.
- Implements verse queues, rate, repeat-one, repeat-selection, repeat-chapter, repeat-highlights, and a native sleep timer that remains active while the app is backgrounded.
- Emits the same `playbackEvent` event contract used by the React audio engine.

## Known limitations before release

- Android TextToSpeech does not expose a portable pause cursor through this implementation. Resume restarts the active verse from its beginning.
- The Audio Bible voice selector now lists installed Android TTS voices and applies the selected local voice when available; unavailable voice IDs fall back to the system default.
- Requests Android audio focus before playback, pauses for transient/permanent focus loss, resumes after transient focus gain, and pauses when the system reports that wired/Bluetooth audio output has disconnected. Physical-device checks for these paths and notification-permission handling remain outstanding.
- Continuous playback is now prepared by the React layer as one ordered queue containing the selected chapter and every remaining chapter in that book. The native service can continue through the prepared queue without needing JavaScript to fetch the next chapter while the phone is locked.

## Build status

The Android debug APK has compiled successfully on the free GitHub Actions macOS runner. Compilation does not replace testing on physical Android devices.
