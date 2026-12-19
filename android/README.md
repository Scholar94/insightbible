# Native Android app (BIBLE INSIGHT)

This folder contains a native Android app that packages the built BIBLE INSIGHT web application inside the APK and a native Android TextToSpeech foreground service.

## What it does

- Opens the locally bundled BIBLE INSIGHT web app; the website remains independently available.
- Exposes a small JavaScript bridge to the web audio engine.
- Uses Android's native TextToSpeech engine for verse queues when running inside this Android app.
- Runs speech in a media-playback foreground service with a persistent notification.
- Provides notification actions for previous, pause, next and stop.
- Retains the existing browser SpeechSynthesis implementation as the fallback for ordinary web/PWA use.

## Build a free debug APK

Requirements: Android Studio (free), JDK 17, Android SDK Platform 35, and Gradle 8.9 or newer.

1. Open the `android` folder in Android Studio.
2. Allow Gradle sync and install any requested Android SDK components.
3. Select the `app` run configuration and build a debug APK, or run `gradle -p android assembleDebug` from the repository root.
4. Find the APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

A GitHub Actions workflow also builds and uploads the debug APK as an artifact for pushes and pull requests touching the Android app or audio bridge.

## Important implementation notes

- The Android shell loads `https://scholar94.github.io/insightbible/`; it does not copy the website into the APK. An internet connection is required to load the site and its Bible datasets.
- The foreground service uses the device's installed Android TextToSpeech engine and language/voice data. Voice availability and pronunciation depend on the device.
- The native service is activated by the existing verse-queue audio controls through the injected `BibleInsightNativeAudio` JavaScript interface. Outside the Android shell, the website continues using Web Speech API.
- Android may stop services under extreme battery restrictions, force-stop, or device shutdown. The app requests a media-playback foreground service, which is the supported Android approach for ongoing audio.
- This first native release focuses on verse-queue audio and the Audio Bible repetition modes. The chapter MP3 player remains available through the website's existing background audio implementation.
- Test on physical Android devices before distributing. This initial foundation should be treated as a test build, not a production Play Store release.
