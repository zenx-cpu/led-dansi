package com.leddansi.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONException;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent intent) {
        String id = intent.getStringExtra("id");
        JSONObject job = id == null ? null : Scheduler.load(c, id);
        if (job == null) return;
        try {
            LedService.start(c, LedService.PLAY, job.getJSONObject("prog").toString(), job.optInt("forMin", 0));
            if (job.has("at")) Scheduler.cancel(c, id);
            else Scheduler.arm(c, job);
        } catch (JSONException ignored) { }
    }
}
