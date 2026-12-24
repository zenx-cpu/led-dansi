package com.leddansi.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import org.json.JSONArray;
import org.json.JSONException;

public class MainActivity extends Activity {
    private static final int PICK = 1, MIC = 2, NOTIFY = 3;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private String pendingAudio;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF05060C);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*");
                try { startActivityForResult(i, PICK); }
                catch (ActivityNotFoundException e) { fileCallback = null; return false; }
                return true;
            }
        });
        Events.listener = script -> runOnUiThread(() -> { if (web != null) web.evaluateJavascript(script, null); });
        setContentView(web);
        web.loadUrl("file:///android_asset/www/index.html");
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
        Scheduler.rearmAll(this);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK || fileCallback == null) return;
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        fileCallback.onReceiveValue(uri == null ? null : new Uri[]{uri});
        fileCallback = null;
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request != MIC) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED && pendingAudio != null)
            LedService.start(this, LedService.AUDIO, pendingAudio, 0);
        else Events.status("Ses tepkisi için mikrofon izni gerekli");
        pendingAudio = null;
    }

    @Override protected void onDestroy() {
        Events.listener = null;
        web.destroy();
        web = null;
        super.onDestroy();
    }

    /** JavaScript tarafindan window.Android olarak gorulur. */
    private class Bridge {
        @JavascriptInterface public boolean hasIr() { return IrSender.get(MainActivity.this).hasIr(); }

        @JavascriptInterface public void send(String json) {
            try {
                JSONArray a = new JSONArray(json);
                long[] codes = new long[a.length()];
                for (int i = 0; i < codes.length; i++) codes[i] = a.getLong(i);
                IrSender.get(MainActivity.this).sendAsync(codes);
            } catch (JSONException ignored) { }
        }

        @JavascriptInterface public void setGap(int ms) { IrSender.get(MainActivity.this).gap = Math.max(80, ms); }

        @JavascriptInterface public void haptic(int ms) {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null) v.vibrate(VibrationEffect.createOneShot(Math.max(5, ms), VibrationEffect.DEFAULT_AMPLITUDE));
        }

        @JavascriptInterface public void play(final String json) {
            runOnUiThread(() -> LedService.start(MainActivity.this, LedService.PLAY, json, 0));
        }

        @JavascriptInterface public void stop() {
            runOnUiThread(() -> { if (LedService.instance != null) LedService.instance.stopPlayback(); });
        }

        @JavascriptInterface public void startAudio(final String json) {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    LedService.start(MainActivity.this, LedService.AUDIO, json, 0);
                } else {
                    pendingAudio = json;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
                }
            });
        }

        @JavascriptInterface public void sensitivity(final int s) {
            runOnUiThread(() -> { if (LedService.instance != null) LedService.instance.setSensitivity(s); });
        }

        @JavascriptInterface public boolean schedule(String json) {
            if (!Scheduler.allowed(MainActivity.this)) {
                if (Build.VERSION.SDK_INT >= 31)
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                return false;
            }
            return Scheduler.add(MainActivity.this, json);
        }

        @JavascriptInterface public void cancel(String id) { Scheduler.cancel(MainActivity.this, id); }

        @JavascriptInterface public void keepScreenOn(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }
}
