package uz.medsoft.app;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/** Smenadagi hamshira ilovani yopib qo'ysa ham serverdagi o'zgarishni darhol biladi: masalan, ko'chadan odam ukolga kelganda. */
public final class ShiftService extends Service {
    private static final int ID = 3;
    private static ShiftService current;
    private volatile boolean running;
    private Thread loop;
    private PowerManager.WakeLock wake;

    private static boolean wanted(Context c) { return Store.online(c) && Store.signedIn(c) && Store.plan(c).optBoolean("rings"); }

    /** Smena boshlansa yoqadi, tugasa yoki ilovadan chiqilsa o'chiradi. */
    static void update(Context c) {
        if (wanted(c) == (current != null)) return;
        Intent service = new Intent(c, ShiftService.class);
        if (current != null) { c.stopService(service); return; }
        try { c.startForegroundService(service); } catch (IllegalStateException notNow) { Log.w("MedSoft", "Smena aloqasi keyinroq yoqiladi"); } // fonda ruxsat bo'lmasa, Alarms.REFRESH qayta urinadi
    }

    @Override public void onCreate() {
        super.onCreate();
        current = this;
        wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "medsoft:shift");
        wake.setReferenceCounted(false);
        foreground();
    }

    private void foreground() {
        Context text = Store.localized(this);
        Notification note = new Notification.Builder(this, Notices.SHIFT).setSmallIcon(R.drawable.icon_alert).setColor(getColor(R.color.primary))
            .setContentTitle(text.getString(R.string.shift_title)).setContentText(text.getString(R.string.shift_body)).setContentIntent(Alarms.open(this)).setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(ID, note);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        foreground();
        if (!wanted(this)) { stopSelf(); return START_NOT_STICKY; }
        if (loop == null) {
            running = true;
            loop = new Thread(this::listen, "shift");
            loop.start();
        }
        return START_STICKY;
    }

    private void listen() {
        Context c = getApplicationContext();
        long since = 0, pause = 5_000;
        while (running && wanted(c)) {
            try {
                Sync.Reply reply = Sync.waitForChange(c, since);
                if (!running) return;
                if (reply.status != 200 && reply.status != 401) throw new IOException("javob " + reply.status);
                long version = reply.status == 401 ? -1 : new JSONObject(reply.body).getJSONObject("data").getLong("version");
                pause = 5_000;
                if (version == since) continue;
                since = version;
                wake.acquire(20_000);
                try { Sync.pull(c, 8000); } finally { wake.release(); }
            } catch (IOException | JSONException lost) {
                SystemClock.sleep(pause);
                pause = Math.min(pause * 2, 60_000);
            }
        }
        new Handler(Looper.getMainLooper()).post(() -> { if (current == this) stopSelf(); });
    }

    @Override public void onDestroy() {
        running = false;
        if (current == this) current = null;
        if (wake.isHeld()) wake.release();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
