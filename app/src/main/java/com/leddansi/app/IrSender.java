package com.leddansi.app;

import android.content.Context;
import android.hardware.ConsumerIrManager;
import android.os.SystemClock;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** NEC 32 bit, 38 kHz. Tum gonderimler tek kilitten gecer ve aralarinda en az 'gap' ms birakilir. */
final class IrSender {
    private static IrSender instance;
    static synchronized IrSender get(Context c) {
        if (instance == null) instance = new IrSender(c.getApplicationContext());
        return instance;
    }
    private final ConsumerIrManager ir;
    private final ExecutorService queue = Executors.newSingleThreadExecutor();
    private long last;
    volatile int gap = 110;

    private IrSender(Context c) { ir = (ConsumerIrManager) c.getSystemService(Context.CONSUMER_IR_SERVICE); }

    boolean hasIr() { return ir != null && ir.hasIrEmitter(); }

    /** code: en anlamli bit once (orn. 0x00F720DF) */
    static int[] pattern(long code) {
        int[] p = new int[2 + 64 + 1];
        p[0] = 9000; p[1] = 4500;
        for (int i = 0; i < 32; i++) {
            p[2 + i * 2] = 562;
            p[3 + i * 2] = ((code >>> (31 - i)) & 1L) == 1L ? 1687 : 562;
        }
        p[66] = 562;
        return p;
    }

    synchronized void send(long code) {
        if (!hasIr()) return;
        long wait = last + gap - SystemClock.elapsedRealtime();
        if (wait > 0) SystemClock.sleep(wait);
        last = SystemClock.elapsedRealtime();
        try { ir.transmit(38000, pattern(code)); } catch (RuntimeException ignored) { }
    }

    void sendAsync(final long[] codes) {
        queue.execute(() -> { for (long c : codes) send(c); });
    }
}
