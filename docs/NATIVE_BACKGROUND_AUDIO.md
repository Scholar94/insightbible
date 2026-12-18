# Native background Audio Bible implementation

## Goal

Keep the existing Audio Bible experience and its controls while allowing verse-by-verse speech to continue when the app is minimized or the iPhone screen is locked.

This is a native-app capability. The GitHub Pages/PWA build remains the browser edition and cannot be made equivalent to a native iOS background-audio session by adding Media Session metadata alone.

## Current playback engines

- **Verse / selection / highlights:** `src/services/audioEngine.ts` uses the browser Web Speech API (`speechSynthesis`). iOS Safari may suspend this when the page is backgrounded or the screen locks.
- **Whole-chapter recording:** `src/services/backgroundChapterAudio.ts` uses an HTML audio element and public-domain chapter MP3s. This is the better browser path for background playback, subject to iOS browser behavior and device testing. It is a complete chapter recording, not a verse-addressable TTS queue.

Do not silently replace the verse engine with the chapter recording: that would remove translation selection, verse-range precision, highlights, repeat modes, and per-verse navigation.

## Implementation progress (18 December 2026)

- Added a typed optional native playback bridge contract at `src/services/nativeAudioBridge.ts`.
- Updated `src/services/audioEngine.ts` to route queue playback and transport actions to a registered native `BibleAudio` plugin when the app is running in a native Capacitor host; the browser Web Speech fallback remains in place.
- Hardened native playback startup so plugin configuration completes before the verse queue starts; guarded browser-only speech APIs in native webviews; delegated native sleep timers exclusively to the native plugin so a suspended JavaScript timer cannot stop or duplicate playback.
- Added an initial iOS `AVSpeechSynthesizer` plugin source at `native/ios/BibleAudioPlugin.swift` and iOS integration/release notes at `native/ios/README.md`.
- Added Capacitor 8.7.1 runtime, iOS/Android platform packages, CLI, `capacitor.config.ts`, and native platform helper scripts. The Bun lockfile was generated and committed by a successful GitHub Actions bootstrap run.
- Updated the bridge to use Capacitor's supported `registerPlugin('BibleAudio')` API rather than the legacy `window.Capacitor.Plugins` lookup.
- Generated and committed Capacitor iOS and Android projects using a free GitHub macOS runner.
- Wired `BibleAudioPlugin.swift` into the iOS App target, registered it through a custom `CAPBridgeViewController`, and enabled the iOS `UIBackgroundModes = audio` setting.
- GitHub Actions successfully built the web assets, Android debug APK, and iOS Simulator app after native plugin registration. This confirms the iOS Swift plugin compiles against Capacitor 8.7.1; it does not prove real-device lock-screen playback.
- Added an Android Capacitor `BibleAudio` plugin backed by the device's built-in `TextToSpeech` engine, registered it in `MainActivity`, and added a foreground media-playback notification service with previous/play-pause/next/stop actions.
- Android now requests audio focus before starting/resuming, pauses for transient or permanent focus loss, resumes after transient focus gain, and pauses when the system reports that headphones/audio output have disconnected. Pending verse-transition callbacks are cancelled on pause, skip, stop, and teardown to avoid duplicate speech after resume. Android pause currently restarts the active verse because `TextToSpeech` does not provide a portable pause cursor. Physical-device tests of focus, headset, notification, and lock-screen behavior remain outstanding.
- Added native voice discovery to both iOS and Android plugins and connected the existing Device Voice selector to the installed operating-system voice list. Android now filters out network-dependent voices, retains the chosen offline voice across TextToSpeech initialization, and falls back to the system voice if it is no longer available.
- Fixed sleep-timer ownership so native timers are used even when the timer is selected before playback begins; stopping playback now clears both native and browser timer state. The iOS plugin also clears stale timers on manual stop, queue completion, and lock-screen stop.
- Implemented continuous playback preparation for the selected book: the React layer loads the current chapter and every remaining chapter in that book, with bounded parallel requests, then passes one ordered verse queue to the native engine. This allows native playback to continue across chapter boundaries without relying on JavaScript to fetch the next chapter after the phone is locked. It stops at the end of the selected book.
- The current GitHub Pages/PWA deployment remains browser-based; native changes are isolated on the draft PR branch and have not been merged into `main`.

## Target architecture

Keep the current React UI and introduce a native playback adapter behind the existing `audioEngine` interface.

### iOS implementation

Use a Capacitor native plugin backed by Apple's local `AVSpeechSynthesizer` (no paid API and no network TTS service).

The iOS plugin must:

1. Receive the ordered queue of `{ bookId, chapter, verse, text }` items and playback settings from the web layer.
2. Speak one verse at a time and emit verse-start, state, completion, and error events back to React.
3. Implement play, pause, resume, stop, next, previous, and rate changes.
4. Preserve the current repeat rules: none, repeat one, repeat selection, repeat chapter, repeat highlights, and continuous.
5. Keep the configured pause between repeats and the sleep timer. The sleep timer must use a native background-safe timer while native playback is active.
6. Configure `AVAudioSession` with category `.playback` and activate the session before speaking.
7. Enable the Xcode target capability **Background Modes → Audio, AirPlay, and Picture in Picture**.
8. Publish lock-screen metadata and transport commands where supported. Update metadata as the current verse changes.
9. Handle interruptions (phone calls, Siri, route changes, headphones unplugged) without corrupting the queue.

Use the device's installed speech voices. Do not claim that every browser voice is available natively; voice lists and identifiers differ by platform. Expose installed OS voices to the Device Voice selector, map the selected native voice identifier, and provide a system-default fallback if it is unavailable.

### Android implementation

Use a native Capacitor plugin backed by Android `TextToSpeech`, with a foreground media-playback service/notification, audio focus handling, and media-session transport controls. The same queue and repeat behavior must be preserved.

### Web / PWA implementation

Keep the existing Web Speech engine and Media Session support as a best-effort browser implementation. Keep the existing whole-chapter HTML audio player. Show a clear note on iOS web/PWA that verse-level speech may pause when Safari is backgrounded; do not promise native background behavior in the browser edition.

## Required parity tests

Test each item on a physical iPhone and Android device, not only a desktop browser:

- Single verse, selected verse range, entire chapter, and saved highlights.
- All repeat modes, including repeat-one and repeat-highlights.
- Voice choice, speech rate, and pause-between-repeats.
- Sleep timer while the app is foregrounded, minimized, and screen-locked.
- Previous/next verse from the app, lock screen, headset, and notification controls.
- Pause/resume after screen lock, incoming call, Siri interruption, audio-route change, and app foregrounding.
- Switching Bible translation and changing passages.
- No duplicate speech after resuming; no lost or skipped queue items.

## Build and release requirements

- Capacitor runtime dependencies, generated iOS/Android projects, plugin registration, and cloud native build workflows are now present on the development branch. Remaining work is behavior parity, robust native lifecycle handling, and real-device verification.
- GitHub Pages continues to host only the web/PWA build. It cannot deliver native background execution by itself.
- iOS compilation and physical-device verification require macOS and Xcode. Windows can be used for React/TypeScript work and Android development, but it cannot compile an iOS app.
- Local Xcode testing does not require a paid Apple Developer Program membership. App Store distribution does.
- Use only free local OS speech engines. Do not add paid TTS APIs, subscriptions, credit-card-gated services, or server-side speech generation.

## Release gate

Do not label verse-level background playback as complete until the native plugin is implemented, both native targets build, and the locked-screen parity tests above pass on real devices. Until then, the current web behavior must be described accurately as best-effort.
