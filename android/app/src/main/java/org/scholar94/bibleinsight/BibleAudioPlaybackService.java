package org.scholar94.bibleinsight;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.Context;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class BibleAudioPlaybackService extends Service {
    public static final String ACTION_CONTROL = "org.scholar94.bibleinsight.AUDIO_CONTROL";
    public static final String ACTION_START = "org.scholar94.bibleinsight.AUDIO_START";
    public static final String ACTION_UPDATE = "org.scholar94.bibleinsight.AUDIO_UPDATE";
    public static final String ACTION_FINISH = "org.scholar94.bibleinsight.AUDIO_FINISH";
    public static final String ACTION_PLAY = "play";
    public static final String ACTION_PAUSE = "pause";
    public static final String ACTION_NEXT = "next";
    public static final String ACTION_PREVIOUS = "previous";
    public static final String ACTION_STOP = "stop";

    private static final String CHANNEL_ID = "bible_audio_playback";
    private static final int NOTIFICATION_ID = 7412;
    private String title = "BIBLE INSIGHT Audio Bible";
    private String state = "playing";

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_START : intent.getAction();
        if (ACTION_FINISH.equals(action)) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_UPDATE.equals(action)) {
            title = intent.getStringExtra("title") == null ? title : intent.getStringExtra("title");
            state = intent.getStringExtra("state") == null ? state : intent.getStringExtra("state");
            updateNotification(this, title, state);
            return START_NOT_STICKY;
        }
        if (ACTION_PLAY.equals(action) || ACTION_PAUSE.equals(action) || ACTION_NEXT.equals(action)
            || ACTION_PREVIOUS.equals(action) || ACTION_STOP.equals(action)) {
            Intent control = new Intent(ACTION_CONTROL).setPackage(getPackageName());
            control.putExtra("command", action);
            sendBroadcast(control);
            if (ACTION_STOP.equals(action)) {
                stopForeground(STOP_FOREGROUND_REMOVE);
                stopSelf();
            }
            return START_STICKY;
        }
        startForegroundCompat(buildNotification());
        return START_STICKY;
    }

    private void startForegroundCompat(Notification notification) {
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private Notification buildNotification() {
        return buildNotification(this, title, state);
    }

    public static void updateNotification(Context context, String title, String state) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification(context, title, state));
    }

    private static Notification buildNotification(Context context, String title, String state) {
        boolean playing = "playing".equals(state);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("BIBLE INSIGHT")
            .setContentText(title)
            .setOnlyAlertOnce(true)
            .setOngoing(playing)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(action(context, android.R.drawable.ic_media_previous, "Previous", ACTION_PREVIOUS))
            .addAction(action(context, playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Pause" : "Play", playing ? ACTION_PAUSE : ACTION_PLAY))
            .addAction(action(context, android.R.drawable.ic_media_next, "Next", ACTION_NEXT))
            .addAction(action(context, android.R.drawable.ic_menu_close_clear_cancel, "Stop", ACTION_STOP));
        return builder.build();
    }

    private static NotificationCompat.Action action(Context context, int icon, String label, String action) {
        Intent intent = new Intent(context, BibleAudioPlaybackService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pending = PendingIntent.getService(context, action.hashCode(), intent, flags);
        return new NotificationCompat.Action.Builder(icon, label, pending).build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID, "Audio Bible playback", NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Controls for BIBLE INSIGHT background Bible reading.");
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
