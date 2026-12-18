package org.scholar94.bibleinsight;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "BibleAudio")
public class BibleAudioPlugin extends Plugin implements TextToSpeech.OnInitListener {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final List<JSONObject> queue = new ArrayList<>();
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean ttsInitializationFailed = false;
    private boolean pendingStart = false;
    private int currentIndex = 0;
    private int generation = 0;
    private String activeUtteranceId = "";
    private String repeatMode = "none";
    private String state = "idle";
    private float speechRate = 1.0f;
    private int pauseMs = 1000;
    private String voiceName = "";
    private Runnable sleepTimer;
    private Runnable nextVerseTask;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private boolean resumeAfterFocusGain = false;
    private final AudioManager.OnAudioFocusChangeListener audioFocusListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
            if (resumeAfterFocusGain) {
                resumeAfterFocusGain = false;
                resumePlayback();
            }
            return;
        }
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
            || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            resumeAfterFocusGain = "playing".equals(state);
            pauseForAudioInterruption();
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
            resumeAfterFocusGain = false;
            pauseForAudioInterruption();
        }
    };

    private final BroadcastReceiver controlReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                resumeAfterFocusGain = false;
                pausePlayback();
                return;
            }
            String command = intent.getStringExtra("command");
            if (command == null) return;
            switch (command) {
                case BibleAudioPlaybackService.ACTION_PLAY: resumePlayback(); break;
                case BibleAudioPlaybackService.ACTION_PAUSE: pausePlayback(); break;
                case BibleAudioPlaybackService.ACTION_NEXT: moveBy(1); break;
                case BibleAudioPlaybackService.ACTION_PREVIOUS: moveBy(-1); break;
                case BibleAudioPlaybackService.ACTION_STOP: stopPlayback(); break;
            }
        }
    };

    @Override
    public void load() {
        super.load();
        tts = new TextToSpeech(getContext(), this);
        audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        IntentFilter filter = new IntentFilter(BibleAudioPlaybackService.ACTION_CONTROL);
        filter.addAction(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        ContextCompat.registerReceiver(getContext(), controlReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    public void handleOnDestroy() {
        try { getContext().unregisterReceiver(controlReceiver); } catch (Exception ignored) {}
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (sleepTimer != null) handler.removeCallbacks(sleepTimer);
        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
        sleepTimer = null;
        nextVerseTask = null;
        abandonAudioFocus();
        handler.removeCallbacksAndMessages(null);
        stopForegroundPlayback();
        super.handleOnDestroy();
    }

    @Override
    public void onInit(int status) {
        if (status != TextToSpeech.SUCCESS) {
            ttsInitializationFailed = true;
            emit("error", "Android text-to-speech could not be initialized.");
            return;
        }
        ttsReady = true;
        tts.setLanguage(Locale.getDefault());
        tts.setAudioAttributes(new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build());
        tts.setSpeechRate(speechRate);
        applyPreferredVoice();
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String utteranceId) {}
            @Override public void onDone(String utteranceId) {
                handler.post(() -> {
                    if (utteranceId.equals(activeUtteranceId) && "playing".equals(state)) {
                        onUtteranceFinished();
                    }
                });
            }
            @Override public void onError(String utteranceId) {
                handler.post(() -> {
                    if (utteranceId.equals(activeUtteranceId)) {
                        abandonAudioFocus();
                        if (sleepTimer != null) handler.removeCallbacks(sleepTimer);
                        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
                        sleepTimer = null;
                        nextVerseTask = null;
                        setState("idle");
                        emit("error", "Android speech playback failed.");
                        stopForegroundPlayback();
                    }
                });
            }
        });
        if (pendingStart) {
            pendingStart = false;
            speakCurrent();
        }
    }

    @PluginMethod
    public void getVoices(PluginCall call) {
        getVoicesWhenReady(call, 0);
    }

    private void getVoicesWhenReady(PluginCall call, int attempt) {
        if (ttsInitializationFailed) {
            call.reject("The device text-to-speech engine failed to initialize.");
            return;
        }
        if (!ttsReady || tts == null) {
            if (attempt >= 20) {
                call.reject("The device speech engine did not become ready. Please try again.");
                return;
            }
            handler.postDelayed(() -> getVoicesWhenReady(call, attempt + 1), 200);
            return;
        }
        JSArray voices = new JSArray();
        try {
            Voice defaultVoice = tts.getDefaultVoice();
            for (Voice voice : tts.getVoices()) {
                // Offer only locally available voices so this feature does not
                // unexpectedly depend on network speech services or data charges.
                if (voice.isNetworkConnectionRequired()) continue;
                JSObject item = new JSObject();
                item.put("voiceURI", voice.getName());
                item.put("name", voice.getName());
                item.put("lang", voice.getLocale().toLanguageTag());
                item.put("localService", true);
                item.put("default", defaultVoice != null && defaultVoice.getName().equals(voice.getName()));
                voices.put(item);
            }
        } catch (Exception error) {
            call.reject("Could not read the installed offline Android speech voices.");
            return;
        }
        JSObject result = new JSObject();
        result.put("voices", voices);
        call.resolve(result);
    }

    @PluginMethod
    public void configure(PluginCall call) {
        repeatMode = call.getString("repeatMode", repeatMode);
        speechRate = (float) Math.max(0.5, Math.min(2.0, call.getDouble("rate", (double) speechRate)));
        pauseMs = Math.max(0, call.getInt("pauseMs", pauseMs));
        voiceName = call.getString("voiceUri", voiceName);
        if (ttsReady) {
            tts.setSpeechRate(speechRate);
            applyPreferredVoice();
        }
        call.resolve();
    }

    private void applyPreferredVoice() {
        if (!ttsReady || tts == null) return;
        try {
            if (voiceName == null || voiceName.isEmpty()) {
                Voice defaultVoice = tts.getDefaultVoice();
                if (defaultVoice != null) tts.setVoice(defaultVoice);
                return;
            }
            for (Voice voice : tts.getVoices()) {
                if (voiceName.equals(voice.getName()) && !voice.isNetworkConnectionRequired()) {
                    tts.setVoice(voice);
                    return;
                }
            }
            // The chosen voice may have been removed since preferences were
            // saved. Revert to the OS default rather than retaining stale state.
            Voice defaultVoice = tts.getDefaultVoice();
            if (defaultVoice != null) tts.setVoice(defaultVoice);
        } catch (Exception ignored) {
            // Keep the operating system's current default voice if the selected
            // voice is no longer installed or cannot be activated.
        }
    }

    @PluginMethod
    public void playQueue(PluginCall call) {
        if (ttsInitializationFailed) {
            call.reject("The device text-to-speech engine failed to initialize.");
            return;
        }
        JSArray items = call.getArray("items");
        if (items == null || items.length() == 0) {
            call.reject("Audio queue is empty.");
            return;
        }
        queue.clear();
        try {
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                if (item != null && item.has("text") && !item.optString("text").isEmpty()) {
                    queue.add(item);
                }
            }
        } catch (JSONException error) {
            call.reject("Audio queue contains invalid verse data.");
            return;
        }
        if (queue.isEmpty()) {
            call.reject("There are no readable verses in this selection.");
            return;
        }
        currentIndex = Math.max(0, Math.min(call.getInt("startIndex", 0), queue.size() - 1));
        repeatMode = call.getString("repeatMode", repeatMode);
        if (!requestAudioFocus()) {
            call.reject("Audio playback is currently unavailable because another app owns audio focus.");
            return;
        }
        pendingStart = !ttsReady;
        setState("playing");
        startForegroundPlayback();
        if (ttsReady) speakCurrent();
        call.resolve();
    }

    @PluginMethod public void pause(PluginCall call) { pausePlayback(); call.resolve(); }
    @PluginMethod public void resume(PluginCall call) { resumePlayback(); call.resolve(); }
    @PluginMethod public void stop(PluginCall call) { stopPlayback(); call.resolve(); }
    @PluginMethod public void nextVerse(PluginCall call) { moveBy(1); call.resolve(); }
    @PluginMethod public void previousVerse(PluginCall call) { moveBy(-1); call.resolve(); }

    @PluginMethod
    public void setSleepTimer(PluginCall call) {
        if (sleepTimer != null) handler.removeCallbacks(sleepTimer);
        Integer minutes = call.getInt("minutes");
        if (minutes != null && minutes > 0) {
            sleepTimer = this::stopPlayback;
            handler.postDelayed(sleepTimer, minutes * 60_000L);
        } else {
            sleepTimer = null;
        }
        call.resolve();
    }

    private void speakCurrent() {
        if (!ttsReady || currentIndex < 0 || currentIndex >= queue.size()) return;
        JSONObject item = queue.get(currentIndex);
        String text = item.optString("text", "");
        if (text.isEmpty()) { onUtteranceFinished(); return; }
        generation++;
        activeUtteranceId = "bible-verse-" + generation;
        JSObject payload = new JSObject();
        payload.put("type", "verseStart");
        payload.put("item", item);
        payload.put("index", currentIndex);
        payload.put("total", queue.size());
        notifyListeners("playbackEvent", payload);
        updateForegroundNotification(item.optString("bookId", "Bible") + " " +
            item.optInt("chapter", 1) + ":" + item.optInt("verse", 1));
        tts.setSpeechRate(speechRate);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, activeUtteranceId);
        setState("playing");
    }

    private void onUtteranceFinished() {
        if ("repeat_one".equals(repeatMode)) {
            scheduleNext(pauseMs);
            return;
        }
        if (currentIndex < queue.size() - 1) {
            currentIndex++;
            scheduleNext(180);
            return;
        }
        if ("repeat_selection".equals(repeatMode) || "repeat_highlights".equals(repeatMode)
            || "repeat_chapter".equals(repeatMode)) {
            currentIndex = 0;
            scheduleNext(pauseMs);
            return;
        }
        setState("idle");
        if (sleepTimer != null) handler.removeCallbacks(sleepTimer);
        sleepTimer = null;
        abandonAudioFocus();
        emit("queueFinished", null);
        stopForegroundPlayback();
    }

    private void scheduleNext(int delayMs) {
        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
        nextVerseTask = () -> {
            nextVerseTask = null;
            if ("playing".equals(state)) speakCurrent();
        };
        handler.postDelayed(nextVerseTask, Math.max(0, delayMs));
    }

    private void pausePlayback() {
        if (!"playing".equals(state)) return;
        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
        nextVerseTask = null;
        if (tts != null) tts.stop();
        pendingStart = false;
        resumeAfterFocusGain = false;
        abandonAudioFocus();
        setState("paused");
        updateForegroundNotification("Playback paused");
    }

    private void pauseForAudioInterruption() {
        if (!"playing".equals(state)) return;
        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
        nextVerseTask = null;
        if (tts != null) tts.stop();
        pendingStart = false;
        setState("paused");
        updateForegroundNotification("Playback paused");
    }

    private void resumePlayback() {
        if (!"paused".equals(state)) return;
        if (!requestAudioFocus()) return;
        if (!ttsReady) { pendingStart = true; return; }
        speakCurrent(); // Android TextToSpeech has no portable pause cursor; resume restarts the active verse.
    }

    private void stopPlayback() {
        generation++;
        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
        nextVerseTask = null;
        if (tts != null) tts.stop();
        pendingStart = false;
        if (sleepTimer != null) handler.removeCallbacks(sleepTimer);
        sleepTimer = null;
        resumeAfterFocusGain = false;
        abandonAudioFocus();
        setState("idle");
        stopForegroundPlayback();
    }

    private void moveBy(int delta) {
        if (queue.isEmpty()) return;
        if (nextVerseTask != null) handler.removeCallbacks(nextVerseTask);
        nextVerseTask = null;
        int next = currentIndex + delta;
        if (next >= queue.size()) {
            if ("repeat_chapter".equals(repeatMode) || "repeat_selection".equals(repeatMode)
                || "repeat_highlights".equals(repeatMode)) next = 0;
            else { stopPlayback(); emit("queueFinished", null); return; }
        }
        currentIndex = Math.max(0, next);
        if ("playing".equals(state)) speakCurrent();
        else publishCurrentVerse();
    }

    private void publishCurrentVerse() {
        if (currentIndex < 0 || currentIndex >= queue.size()) return;
        JSObject payload = new JSObject();
        payload.put("type", "verseStart");
        payload.put("item", queue.get(currentIndex));
        payload.put("index", currentIndex);
        payload.put("total", queue.size());
        notifyListeners("playbackEvent", payload);
    }

    private void setState(String value) {
        state = value;
        JSObject payload = new JSObject();
        payload.put("type", "state");
        payload.put("state", value);
        notifyListeners("playbackEvent", payload);
    }

    private void emit(String type, String message) {
        JSObject payload = new JSObject();
        payload.put("type", type);
        if (message != null) payload.put("message", message);
        notifyListeners("playbackEvent", payload);
    }

    private boolean requestAudioFocus() {
        if (audioManager == null) {
            audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        }
        if (audioManager == null) return false;
        int result;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (audioFocusRequest == null) {
                AudioAttributes attributes = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(attributes)
                    .setOnAudioFocusChangeListener(audioFocusListener, handler)
                    .setWillPauseWhenDucked(true)
                    .build();
            }
            result = audioManager.requestAudioFocus(audioFocusRequest);
        } else {
            result = audioManager.requestAudioFocus(
                audioFocusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN
            );
        }
        return result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void abandonAudioFocus() {
        if (audioManager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
            audioManager.abandonAudioFocusRequest(audioFocusRequest);
        } else {
            audioManager.abandonAudioFocus(audioFocusListener);
        }
    }

    private void startForegroundPlayback() {
        Intent intent = new Intent(getContext(), BibleAudioPlaybackService.class)
            .setAction(BibleAudioPlaybackService.ACTION_START);
        ContextCompat.startForegroundService(getContext(), intent);
    }

    private void updateForegroundNotification(String title) {
        // The playback service is already foregrounded. Update its notification
        // directly so verse changes remain safe when the activity is backgrounded.
        BibleAudioPlaybackService.updateNotification(getContext(), title, state);
    }

    private void stopForegroundPlayback() {
        getContext().stopService(new Intent(getContext(), BibleAudioPlaybackService.class));
    }
}
