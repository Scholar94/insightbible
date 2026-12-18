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
- Audio-focus behavior, Bluetooth/headset transport, notification-permission handling, and physical-device background tests remain to be completed.
- Continuous chapter-to-chapter playback still needs a queue-extension contract shared with the React layer; the current native queue completes the supplied selection and then stops.

## Build status

The Android debug APK has compiled successfully on the free GitHub Actions macOS runner. Compilation does not replace testing on physical Android devices.
