# iOS native Audio Bible module

This folder contains the first native speech-engine implementation for BIBLE INSIGHT.

## What this source provides

`BibleAudioPlugin.swift` uses Apple's on-device `AVSpeechSynthesizer`, configures `AVAudioSession` for spoken playback, exposes queue transport methods, emits verse/state events, and registers lock-screen transport commands.

It does not call a paid TTS API and does not send verse text to a server.

## Integration status

The Swift plugin source is **not yet wired into a generated Capacitor iOS application**. Do not treat this source file alone as a working iPhone app or claim that background playback is already enabled. The repository is currently a Vite PWA and has no checked-in Xcode project.

## Required native project setup

1. Add Capacitor to the web project and generate the iOS platform project on a Mac using Xcode.
2. Register `BibleAudioPlugin` as a Capacitor plugin in the iOS target and expose its JavaScript proxy as `BibleAudio`.
3. Add this Swift file to the iOS app target and ensure the Capacitor bridge can discover the plugin.
4. In Xcode, open **Signing & Capabilities → Background Modes** and enable **Audio, AirPlay, and Picture in Picture**.
5. Confirm the app's audio session remains active while speaking and that the lock-screen metadata and remote commands work.
6. Build and test on a physical iPhone, including a locked-screen test. A simulator test is not sufficient.

## JavaScript contract

The plugin methods expected by the web adapter are:

- `configure({ repeatMode, rate, voiceUri, pauseMs })`
- `playQueue({ items, startIndex, repeatMode })`
- `pause()`, `resume()`, `stop()`
- `nextVerse()`, `previousVerse()`
- `setSleepTimer({ minutes })`
- `playbackEvent` listener with `verseStart`, `state`, `queueFinished`, and `error` event types.

## Known implementation checks before release

- Confirm voice identifiers from the browser map correctly to installed iOS speech voices; otherwise use the documented English fallback.
- Verify repeat modes and sleep timer behavior while locked.
- Verify incoming-call/Siri interruption recovery and headphone unplug pause behavior.
- Review and test the `continuous` mode contract against the app's intended next-chapter behavior.
- Validate all Capacitor API signatures against the exact Capacitor version selected for the native project.
