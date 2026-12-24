package com.leddansi.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Ekran kapaliyken de calisan on plan servisi: animasyon dongusu ve canli ses. */
public class LedService extends Service {
    static final String PLAY = "play", AUDIO = "audio", STOP = "stop";
    static volatile LedService instance;

    private HandlerThread thread;
    private Handler handler;
    private PowerManager.WakeLock wake;
    private AudioReactor reactor;
    private volatile int generation;

    static void start(Context c, String action, String json, int minutes) {
        Intent i = new Intent(c, LedService.class).setAction(action)
                .putExtra("json", json).putExtra("minutes", minutes);
        c.startForegroundService(i);
    }

    @Override public void onCreate() {
        super.onCreate();
        instance = this;
        thread = new HandlerThread("led");
        thread.start();
        handler = new Handler(thread.getLooper());
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "leddansi:led");
        wake.setReferenceCounted(false);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? STOP : intent.getAction();
        foreground(AUDIO.equals(action));
        halt();
        if (STOP.equals(action)) { Events.emit("onNativeStopped()"); stopSelf(); return START_NOT_STICKY; }
        try {
            JSONObject json = new JSONObject(intent.getStringExtra("json"));
            wake.acquire(12 * 60 * 60 * 1000L);
            if (AUDIO.equals(action)) {
                reactor = new AudioReactor(this, json);
                reactor.start();
            } else {
                play(json, intent.getIntExtra("minutes", 0));
            }
        } catch (JSONException e) {
            stopPlayback();
        }
        return START_NOT_STICKY;
    }

    private void foreground(boolean mic) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("led", "Işık oynatma", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, LedService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, "led")
                .setSmallIcon(R.drawable.ic_led)
                .setContentTitle("Led Dansı çalışıyor")
                .setContentText("Telefonun IR ucunu LED alıcısına doğru tut")
                .setContentIntent(open)
                .addAction(new Notification.Action.Builder(null, "Durdur", stop).build())
                .setOngoing(true)
                .build();
        int type = 0;
        if (Build.VERSION.SDK_INT >= 34) type = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
        if (mic && Build.VERSION.SDK_INT >= 30) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, type);
        else startForeground(1, n);
    }

    private static long[] codes(JSONArray a) throws JSONException {
        long[] out = new long[a == null ? 0 : a.length()];
        for (int i = 0; i < out.length; i++) out[i] = a.getLong(i);
        return out;
    }

    private void play(JSONObject p, int minutes) throws JSONException {
        final int gen = generation;
        final IrSender ir = IrSender.get(this);
        final long[] pre = codes(p.optJSONArray("pre")), post = codes(p.optJSONArray("post"));
        final JSONArray intro = p.optJSONArray("intro"), loop = p.optJSONArray("loop");
        final long end = minutes > 0 ? SystemClock.uptimeMillis() + minutes * 60000L : Long.MAX_VALUE;
        final int introCount = intro == null ? 0 : intro.length();
        final int loopCount = loop == null ? 0 : loop.length();

        handler.post(new Runnable() {
            int index = -1;
            @Override public void run() {
                if (gen != generation) return;
                if (index < 0) {
                    for (long c : pre) ir.send(c);
                    index = 0;
                }
                boolean finished = index >= introCount && loopCount == 0;
                if (finished || SystemClock.uptimeMillis() >= end) {
                    for (long c : post) ir.send(c);
                    handler.post(() -> { if (gen == generation) { stopPlayback(); Events.emit("onNativeStopped()"); } });
                    return;
                }
                long started = SystemClock.uptimeMillis();
                try {
                    JSONObject step = index < introCount ? intro.getJSONObject(index)
                            : loop.getJSONObject((index - introCount) % loopCount);
                    for (long c : codes(step.getJSONArray("k"))) {
                        if (gen != generation) return;
                        ir.send(c);
                    }
                    index++;
                    handler.postAtTime(this, started + step.getLong("d"));
                } catch (JSONException e) {
                    stopPlayback();
                }
            }
        });
    }

    private void halt() {
        generation++;
        if (handler != null) handler.removeCallbacksAndMessages(null);
        if (reactor != null) { reactor.shutdown(); reactor = null; }
        if (wake != null && wake.isHeld()) wake.release();
    }

    void stopPlayback() {
        halt();
        stopForeground(true);
        stopSelf();
    }

    void setSensitivity(int s) { if (reactor != null) reactor.setSensitivity(s); }

    @Override public void onDestroy() {
        halt();
        thread.quitSafely();
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
