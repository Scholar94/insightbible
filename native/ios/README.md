# iOS native Audio Bible module

This folder contains the iOS native speech engine for BIBLE INSIGHT.

## What the native implementation provides

`BibleAudioPlugin.swift` uses Apple's on-device `AVSpeechSynthesizer`, exposes installed iOS voices to the Audio Bible voice selector, configures `AVAudioSession` for spoken playback, exposes verse-queue transport methods, emits verse/state events, and registers lock-screen transport commands.

It does not call a paid TTS API and does not send verse text to a server.

## Integration status

The plugin is now wired into the generated Capacitor iOS project:

- The cloud build workflow copies this source into `ios/App/App/BibleAudioPlugin.swift`.
- `ios/App/App/BibleInsightViewController.swift` registers the plugin with Capacitor's bridge.
- `ios/App/App/Base.lproj/Main.storyboard` uses the custom bridge view controller.
- `ios/App/App/Info.plist` enables the `audio` background mode.
- The iOS Simulator build has passed on GitHub's macOS runner against Capacitor 8.7.1.

This confirms compilation and project wiring. It does **not** confirm real iPhone lock-screen playback, interruptions, or headset controls. No signed iPhone installation package has been produced.

## Cloud build

The free GitHub Actions workflow `.github/workflows/native-scaffold.yml` builds the iOS Simulator app and Android debug APK whenever native platform sources or configuration change. The simulator build does not require the user to own a Mac, but installing and verifying on a physical iPhone still requires an Apple-signed build and device access.

## JavaScript contract

The plugin methods expected by the web adapter are:

- `getVoices()` returns installed iOS voices for the Device Voice selector.
- `configure({ repeatMode, rate, voiceUri, pauseMs })`
- `playQueue({ items, startIndex, repeatMode })`
- `pause()`, `resume()`, `stop()`
- `nextVerse()`, `previousVerse()`
- `setSleepTimer({ minutes })`
- `playbackEvent` listener with `verseStart`, `state`, `queueFinished`, and `error` event types.

## Remaining release checks

- Verify selected iOS voice identifiers and fallback behavior on a physical iPhone.
- Verify continuous playback through all remaining chapters of the selected book while locked; the React layer now prepares the complete multi-chapter queue before native playback starts.
- Verify repeat modes and sleep timer behavior while locked.
- Verify incoming-call/Siri interruption recovery and headphone unplug pause behavior.
- Test play, pause, resume, next, and previous from the iPhone lock screen and headset.
- Run the full test matrix on a physical iPhone, including an iPhone 11 Pro Max. A simulator test is not sufficient.
