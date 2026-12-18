import AVFoundation
import Capacitor
import MediaPlayer
import UIKit

@objc(BibleAudioPlugin)
public class BibleAudioPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "BibleAudioPlugin"
    public let jsName = "BibleAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getVoices", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "playQueue", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "nextVerse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "previousVerse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setSleepTimer", returnType: CAPPluginReturnPromise)
    ]

    private struct Verse {
        let bookId: String
        let chapter: Int
        let verse: Int
        let text: String
    }

    private let synthesizer = AVSpeechSynthesizer()
    private var queue: [Verse] = []
    private var index = 0
    private var repeatMode = "none"
    private var rateMultiplier: Float = 1.0
    private var voiceIdentifier = ""
    private var pauseMilliseconds = 1000
    private var state = "idle"
    private var repeatWorkItem: DispatchWorkItem?
    private var sleepTimer: DispatchSourceTimer?
    private var remoteCommandsConfigured = false

    public override func load() {
        super.load()
        synthesizer.delegate = self
        configureAudioSession()
        configureRemoteCommands()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAudioInterruption(_:)),
            name: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance()
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAudioRouteChange(_:)),
            name: AVAudioSession.routeChangeNotification,
            object: AVAudioSession.sharedInstance()
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        sleepTimer?.cancel()
        repeatWorkItem?.cancel()
    }

    @objc private func configureAudioSession() {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .spokenAudio, options: [.allowBluetooth, .allowAirPlay])
            try session.setActive(true)
        } catch {
            emit(type: "error", message: "Unable to activate background audio: \(error.localizedDescription)")
        }
    }

    @objc func getVoices(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let voices = AVSpeechSynthesisVoice.speechVoices().map { voice in
                return [
                    "voiceURI": voice.identifier,
                    "name": voice.name,
                    "lang": voice.language,
                    "localService": true,
                    "default": false
                ] as [String: Any]
            }
            call.resolve(["voices": voices])
        }
    }

    @objc func configure(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.repeatMode = call.getString("repeatMode") ?? self.repeatMode
            self.rateMultiplier = Float(call.getDouble("rate") ?? Double(self.rateMultiplier))
            self.voiceIdentifier = call.getString("voiceUri") ?? self.voiceIdentifier
            self.pauseMilliseconds = max(0, call.getInt("pauseMs") ?? self.pauseMilliseconds)
            call.resolve()
        }
    }

    @objc func playQueue(_ call: CAPPluginCall) {
        guard let rawItems = call.getArray("items", [String: Any].self) else {
            call.reject("Audio queue is missing or invalid.")
            return
        }
        let parsed = rawItems.compactMap { item -> Verse? in
            guard let bookId = item["bookId"] as? String,
                  let chapter = item["chapter"] as? Int,
                  let verse = item["verse"] as? Int,
                  let text = item["text"] as? String,
                  !text.isEmpty else { return nil }
            return Verse(bookId: bookId, chapter: chapter, verse: verse, text: text)
        }
        guard !parsed.isEmpty else {
            call.reject("There are no readable verses in this selection.")
            return
        }
        DispatchQueue.main.async {
            self.stopSpeech(clearQueue: true)
            self.queue = parsed
            self.index = min(max(0, call.getInt("startIndex") ?? 0), parsed.count - 1)
            self.repeatMode = call.getString("repeatMode") ?? self.repeatMode
            self.configureAudioSession()
            self.speakCurrent()
            call.resolve()
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.repeatWorkItem?.cancel()
            if self.synthesizer.isSpeaking { self.synthesizer.pauseSpeaking(at: .immediate) }
            self.setState("paused")
            call.resolve()
        }
    }

    @objc func resume(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.configureAudioSession()
            if self.synthesizer.isPaused {
                self.synthesizer.continueSpeaking()
            } else if !self.queue.isEmpty {
                self.speakCurrent()
            }
            self.setState("playing")
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stopSpeech(clearQueue: false)
            self.clearSleepTimer()
            self.setState("idle")
            call.resolve()
        }
    }

    @objc func nextVerse(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.advance(by: 1)
            call.resolve()
        }
    }

    @objc func previousVerse(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.advance(by: -1)
            call.resolve()
        }
    }

    @objc func setSleepTimer(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.clearSleepTimer()
            let minutes = call.getInt("minutes") ?? 0
            if minutes > 0 {
                let timer = DispatchSource.makeTimerSource(queue: .main)
                timer.schedule(deadline: .now() + .seconds(minutes * 60))
                timer.setEventHandler { [weak self] in
                    guard let self else { return }
                    self.stopSpeech(clearQueue: false)
                    self.setState("idle")
                    self.clearSleepTimer()
                }
                self.sleepTimer = timer
                timer.resume()
            }
            call.resolve()
        }
    }

    private func clearSleepTimer() {
        sleepTimer?.cancel()
        sleepTimer = nil
    }

    private func stopSpeech(clearQueue: Bool) {
        repeatWorkItem?.cancel()
        repeatWorkItem = nil
        if synthesizer.isSpeaking || synthesizer.isPaused {
            synthesizer.stopSpeaking(at: .immediate)
        }
        if clearQueue {
            queue.removeAll()
            index = 0
        }
    }

    private func advance(by step: Int) {
        guard !queue.isEmpty else { return }
        let next = index + step
        if next >= queue.count {
            if ["repeat_chapter", "repeat_selection", "repeat_highlights"].contains(repeatMode) {
                index = 0
            } else {
                stopSpeech(clearQueue: false)
                clearSleepTimer()
                setState("idle")
                emit(type: "queueFinished")
                return
            }
        } else {
            index = max(0, next)
        }
        if state == "playing" { speakCurrent() }
        else { publishCurrentVerse() }
    }

    private func speakCurrent() {
        guard queue.indices.contains(index) else { return }
        repeatWorkItem?.cancel()
        if synthesizer.isSpeaking || synthesizer.isPaused {
            synthesizer.stopSpeaking(at: .immediate)
        }
        configureAudioSession()
        publishCurrentVerse()
        let verse = queue[index]
        let utterance = AVSpeechUtterance(string: verse.text)
        let scaledRate = AVSpeechUtteranceDefaultSpeechRate * rateMultiplier
        utterance.rate = min(AVSpeechUtteranceMaximumSpeechRate, max(AVSpeechUtteranceMinimumSpeechRate, scaledRate))
        if !voiceIdentifier.isEmpty, let voice = AVSpeechSynthesisVoice(identifier: voiceIdentifier) {
            utterance.voice = voice
        }
        // Leave utterance.voice unset when the selected voice is unavailable or
        // System Default is chosen; AVSpeechSynthesizer then uses the OS default.
        synthesizer.speak(utterance)
        setState("playing")
    }

    private func publishCurrentVerse() {
        guard queue.indices.contains(index) else { return }
        let item = queue[index]
        emit(
            type: "verseStart",
            extra: [
                "item": ["bookId": item.bookId, "chapter": item.chapter, "verse": item.verse, "text": item.text],
                "index": index,
                "total": queue.count
            ]
        )
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: "\(item.bookId) \(item.chapter):\(item.verse)",
            MPMediaItemPropertyArtist: "BIBLE INSIGHT",
            MPMediaItemPropertyAlbumTitle: "Audio Bible"
        ]
        info[MPNowPlayingInfoPropertyPlaybackRate] = state == "playing" ? 1.0 : 0.0
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func setState(_ newState: String) {
        state = newState
        emit(type: "state", extra: ["state": newState])
        var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
        info[MPNowPlayingInfoPropertyPlaybackRate] = newState == "playing" ? 1.0 : 0.0
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func emit(type: String, message: String? = nil, extra: [String: Any] = [:]) {
        var payload: [String: Any] = ["type": type]
        if let message { payload["message"] = message }
        extra.forEach { payload[$0.key] = $0.value }
        notifyListeners("playbackEvent", data: payload)
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        guard state == "playing", !queue.isEmpty else { return }
        if repeatMode == "repeat_one" {
            scheduleRepeat(after: pauseMilliseconds)
            return
        }
        if index < queue.count - 1 {
            index += 1
            scheduleRepeat(after: 180)
            return
        }
        if ["repeat_selection", "repeat_highlights", "repeat_chapter"].contains(repeatMode) {
            index = 0
            scheduleRepeat(after: pauseMilliseconds)
            return
        }
        setState("idle")
        clearSleepTimer()
        emit(type: "queueFinished")
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didPause utterance: AVSpeechUtterance) {
        setState("paused")
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didContinue utterance: AVSpeechUtterance) {
        setState("playing")
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {}

    private func scheduleRepeat(after milliseconds: Int) {
        let work = DispatchWorkItem { [weak self] in
            guard let self, self.state == "playing" else { return }
            self.speakCurrent()
        }
        repeatWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(milliseconds), execute: work)
    }

    private func configureRemoteCommands() {
        guard !remoteCommandsConfigured else { return }
        remoteCommandsConfigured = true
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.addTarget { [weak self] _ in
            guard let self else { return .commandFailed }
            if self.synthesizer.isPaused { self.synthesizer.continueSpeaking() }
            else if !self.queue.isEmpty { self.speakCurrent() }
            self.setState("playing")
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            guard let self else { return .commandFailed }
            self.synthesizer.pauseSpeaking(at: .immediate)
            self.setState("paused")
            return .success
        }
        center.stopCommand.addTarget { [weak self] _ in
            guard let self else { return .commandFailed }
            self.stopSpeech(clearQueue: false)
            self.clearSleepTimer()
            self.setState("idle")
            return .success
        }
        center.nextTrackCommand.addTarget { [weak self] _ in
            guard let self else { return .commandFailed }
            self.advance(by: 1)
            return .success
        }
        center.previousTrackCommand.addTarget { [weak self] _ in
            guard let self else { return .commandFailed }
            self.advance(by: -1)
            return .success
        }
    }

    @objc private func handleAudioInterruption(_ notification: Notification) {
        guard let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        if type == .began {
            if synthesizer.isSpeaking { synthesizer.pauseSpeaking(at: .immediate) }
            setState("paused")
        } else if type == .ended {
            let optionsRaw = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            let options = AVAudioSession.InterruptionOptions(rawValue: optionsRaw)
            if options.contains(.shouldResume), synthesizer.isPaused {
                configureAudioSession()
                synthesizer.continueSpeaking()
                setState("playing")
            }
        }
    }

    @objc private func handleAudioRouteChange(_ notification: Notification) {
        guard let raw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable else { return }
        if synthesizer.isSpeaking { synthesizer.pauseSpeaking(at: .immediate) }
        setState("paused")
    }
}
