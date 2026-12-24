package com.leddansi.app;

/** Servisten arayuze mesaj. */
final class Events {
    interface Listener { void js(String script); }
    static volatile Listener listener;
    static void emit(String script) { Listener l = listener; if (l != null) l.js(script); }
    static void status(String text) { emit("onNativeStatus(" + org.json.JSONObject.quote(text) + ")"); }
}
