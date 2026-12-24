package com.leddansi.app;

import android.content.Context;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.audiofx.Visualizer;
import android.os.SystemClock;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.Locale;

/** Canli ses -> isik. Kaynak: Visualizer (telefonun cikisi) veya mikrofon. */
final class AudioReactor extends Thread {
    private static final int RATE = 44100, BLOCK = 1024;
    private static final String[] WARM = {"red", "purple", "pink", "orange"};
    private static final String[] COOL = {"blue", "cyan", "white", "violet"};
    private static final String[] ALL = {"red", "blue", "green", "purple", "cyan", "pink", "orange", "yellow"};

    private final Context context;
    private final IrSender ir;
    private final JSONObject codes;
    private final String style;
    private final int levels;
    private volatile boolean running = true;
    private volatile int sens;
    private boolean useMic;

    private int level, beats, colorIndex;
    private long busyUntil, lastBeat, lastLoud, lastReport;
    private String color = "";
    private final float[] avg = new float[3], peak = {0.05f, 0.05f, 0.05f};
    private float l1, l2, m;

    AudioReactor(Context c, JSONObject cfg) throws JSONException {
        context = c.getApplicationContext();
        ir = IrSender.get(c);
        codes = cfg.getJSONObject("codes");
        style = cfg.optString("style", "party");
        sens = cfg.optInt("sens", 60);
        levels = Math.max(2, cfg.optInt("levels", 5));
        useMic = "mic".equals(cfg.optString("source"));
        level = levels - 1;
    }

    void setSensitivity(int s) { sens = s; }

    void shutdown() { running = false; interrupt(); }

    @Override public void run() {
        try {
            send("ON");
            if (!useMic && !captureOutput()) {
                useMic = true;
                Events.status("Telefonun sesi alınamadı, mikrofona geçildi");
            }
            if (useMic && running) captureMic();
        } catch (RuntimeException e) {
            Events.status("Ses alınamadı: mikrofon iznini kontrol et");
        }
    }

    /** false donerse mikrofona gecilir. */
    private boolean captureOutput() {
        Visualizer v = null;
        try {
            v = new Visualizer(0);
            v.setEnabled(false);
            int size = Math.min(BLOCK, Visualizer.getCaptureSizeRange()[1]);
            v.setCaptureSize(size);
            v.setEnabled(true);
            byte[] wave = new byte[size];
            float[] x = new float[size];
            AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            long silentSince = 0;
            while (running) {
                if (v.getWaveForm(wave) != Visualizer.SUCCESS) return false;
                boolean silent = true;
                for (int i = 0; i < size; i++) {
                    x[i] = ((wave[i] & 0xFF) - 128) / 128f;
                    if (Math.abs(x[i]) > 0.02f) silent = false;
                }
                long now = SystemClock.elapsedRealtime();
                if (silent && am.isMusicActive()) {
                    if (silentSince == 0) silentSince = now;
                    if (now - silentSince > 3000) return false;
                } else silentSince = 0;
                process(x, size);
                SystemClock.sleep(25);
            }
            return true;
        } catch (RuntimeException e) {
            return false;
        } finally {
            if (v != null) v.release();
        }
    }

    private void captureMic() {
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord rec = new AudioRecord(MediaRecorder.AudioSource.MIC, RATE, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT, Math.max(min, BLOCK * 4));
        try {
            rec.startRecording();
            short[] s = new short[BLOCK];
            float[] x = new float[BLOCK];
            while (running) {
                int n = rec.read(s, 0, BLOCK);
                if (n <= 0) break;
                for (int i = 0; i < n; i++) x[i] = s[i] / 32768f;
                process(x, n);
            }
        } finally {
            rec.release();
        }
    }

    private void process(float[] x, int n) {
        double a1 = 1 - Math.exp(-2 * Math.PI * 160 / RATE), a2 = 1 - Math.exp(-2 * Math.PI * 2500 / RATE);
        double el = 0, em = 0, eh = 0;
        for (int i = 0; i < n; i++) {
            l1 += (float) (a1 * (x[i] - l1));
            l2 += (float) (a1 * (l1 - l2));
            m += (float) (a2 * (x[i] - m));
            float h = x[i] - m, md = m - l2;
            el += l2 * l2; em += md * md; eh += h * h;
        }
        float[] e = {(float) Math.sqrt(el / n), (float) Math.sqrt(em / n), (float) Math.sqrt(eh / n)};
        float[] norm = new float[3];
        float gate = (1.05f - sens / 100f) * 0.03f;
        float factor = 1.9f - sens / 100f;
        boolean[] hit = new boolean[3];
        for (int b = 0; b < 3; b++) {
            peak[b] = Math.max(peak[b] * 0.995f, Math.max(e[b], 0.02f));
            norm[b] = e[b] / peak[b];
            hit[b] = e[b] > gate && e[b] > avg[b] * factor;
            avg[b] = avg[b] * 0.9f + e[b] * 0.1f;
        }
        long now = SystemClock.elapsedRealtime();
        float loud = Math.max(norm[0], Math.max(norm[1], norm[2]));
        if (e[0] + e[1] + e[2] > gate) lastLoud = now;

        boolean beat = hit[0] && now - lastBeat > 220;
        if (beat) { lastBeat = now; beats++; }
        String next = null;
        int target = level;
        if (now >= busyUntil) {
            String active = style;
            if ("party".equals(style)) active = new String[]{"party", "bass", "spectrum"}[(beats / 32) % 3];
            if (now - lastLoud > 1500) target = 0;
            else if ("bass".equals(active)) {
                if (beat) { next = ALL[colorIndex++ % ALL.length]; target = levels - 1; }
            } else if ("pulse".equals(active)) {
                if (beat) { target = levels - 1; if (beats % 16 == 0 || color.isEmpty()) next = ALL[colorIndex++ % ALL.length]; }
                else if (now - lastBeat > 120) target = Math.max(0, level - 1);
            } else if ("spectrum".equals(active)) {
                int d = norm[0] >= norm[1] && norm[0] >= norm[2] ? 0 : norm[1] >= norm[2] ? 1 : 2;
                if (now - busyUntil > 90 && e[d] > gate) next = new String[]{"red", "green", "blue"}[d];
                target = Math.round((0.3f + 0.7f * loud) * (levels - 1));
            } else {
                if (beat) { next = WARM[colorIndex++ % WARM.length]; target = levels - 1; }
                else if (hit[2] && now - lastBeat > 150) { next = COOL[colorIndex++ % COOL.length]; }
                else target = Math.round((0.3f + 0.7f * loud) * (levels - 1));
            }
            int sent = 0;
            if (next != null && !next.equals(color)) { color = next; send(next); sent++; }
            if (target > level) { send("BUP"); level++; sent++; }
            else if (target < level) { send("BDN"); level--; sent++; }
            if (sent > 0) busyUntil = now + (long) ir.gap * sent;
        }
        if (now - lastReport > 60) {
            lastReport = now;
            Events.emit(String.format(Locale.US, "onNativeLevel(%.2f,%.2f,%.2f,'%s',%.2f)",
                    norm[0], norm[1], norm[2], color, level / (float) (levels - 1)));
        }
    }

    private void send(String key) {
        long c = codes.optLong(key, -1);
        if (c >= 0) ir.sendAsync(new long[]{c});
    }
}
