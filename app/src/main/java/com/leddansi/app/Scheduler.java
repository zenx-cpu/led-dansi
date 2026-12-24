package com.leddansi.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.Map;

/** Zamanlayici, gunluk kapatma ve alarm. Isler SharedPreferences'ta saklanir. */
final class Scheduler {
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("jobs", Context.MODE_PRIVATE); }

    private static PendingIntent pending(Context c, String id) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction("job." + id).putExtra("id", id);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static boolean allowed(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
    }

    static boolean add(Context c, String json) {
        try {
            JSONObject job = new JSONObject(json);
            if (job.has("inMin")) job.put("at", System.currentTimeMillis() + job.getLong("inMin") * 60000L);
            prefs(c).edit().putString(job.getString("id"), job.toString()).apply();
            return arm(c, job);
        } catch (JSONException e) {
            return false;
        }
    }

    static void cancel(Context c, String id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(pending(c, id));
        prefs(c).edit().remove(id).apply();
    }

    static JSONObject load(Context c, String id) {
        try {
            String s = prefs(c).getString(id, null);
            return s == null ? null : new JSONObject(s);
        } catch (JSONException e) {
            return null;
        }
    }

    static boolean arm(Context c, JSONObject job) throws JSONException {
        if (!allowed(c)) return false;
        long at = job.has("at") ? job.getLong("at") : next(job.getString("time"), job.getJSONArray("days"));
        if (at <= 0) return false;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent show = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pending(c, job.getString("id")));
        return true;
    }

    /** days: 1=Pazartesi ... 7=Pazar */
    private static long next(String time, JSONArray days) throws JSONException {
        String[] t = time.split(":");
        for (int add = 0; add <= 7; add++) {
            Calendar cal = Calendar.getInstance();
            cal.add(Calendar.DAY_OF_YEAR, add);
            cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(t[0]));
            cal.set(Calendar.MINUTE, Integer.parseInt(t[1]));
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            if (cal.getTimeInMillis() <= System.currentTimeMillis() + 1000) continue;
            int day = (cal.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1;
            for (int i = 0; i < days.length(); i++) if (days.getInt(i) == day) return cal.getTimeInMillis();
        }
        return -1;
    }

    static void rearmAll(Context c) {
        for (Map.Entry<String, ?> e : prefs(c).getAll().entrySet()) {
            JSONObject job = load(c, e.getKey());
            if (job == null) continue;
            try {
                if (job.has("at") && job.getLong("at") < System.currentTimeMillis()) cancel(c, e.getKey());
                else arm(c, job);
            } catch (JSONException ignored) { }
        }
    }
}
