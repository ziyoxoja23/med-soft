package uz.medsoft.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Jiringlab turgan eslatma. Ilova yopiq bo'lsa ham ishlaydi. */
public final class AlarmService extends Service {
    static final long AGAIN = 5 * 60_000L;     // "Eshitdim" dan keyin ukol belgilanmasa
    static final long LIMIT = 2 * 60_000L;     // hech kim javob bermasa, shuncha jiringlaydi
    static final long REST = 60_000L;          // va shuncha tinib, yana boshlaydi
    private static final String HEARD = "heard", TEST = "test";
    private static final int ID = 1;
    private static AlarmService current;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private List<Dose> doses = new ArrayList<>();
    private Ringer ringer;
    private boolean checking;
    private PowerManager.WakeLock wake;

    static boolean active() { return current != null; }
    static List<Dose> ringing() { return current == null ? Collections.emptyList() : current.doses; }

    static void ring(Context c) { c.startForegroundService(new Intent(c, AlarmService.class)); }
    static void test(Context c, String name) { c.startForegroundService(new Intent(c, AlarmService.class).setAction(TEST).putExtra("name", name)); }
    static void heard() { if (current != null) current.hush(AGAIN); }
    /** Ovoz to'xtaydi, oyna qoladi: hamshira ekran qulfini ochyapti. */
    static void silence() { if (current != null && current.ringer != null) current.ringer.stop(); }
    static void quit() { if (current != null) current.finish(); }
    /** Ukol belgilansa yoki bekor bo'lsa, jiringlash o'sha zahoti to'xtaydi. */
    static void planChanged() { new Handler(Looper.getMainLooper()).post(() -> { if (current != null && current.ringer != null && !current.doses.isEmpty()) current.refresh(); }); }

    @Override public void onCreate() {
        super.onCreate();
        current = this;
        wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "medsoft:alarm");
        wake.acquire(LIMIT + 30_000);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        Context text = Store.localized(this);
        foreground(note(text.getString(TEST.equals(action) ? R.string.alarm_test : R.string.alarm_checking), "", false));
        if (HEARD.equals(action)) hush(AGAIN);
        else if (TEST.equals(action)) {
            if (doses.isEmpty() && !checking) {
                if (ringer != null) ringer.stop();
                ringer = new Ringer(this, Collections.singletonList(String.valueOf(intent.getStringExtra("name"))), Voice.self(this), true, this::finish);
                ringer.start();
            } else if (!doses.isEmpty()) showNote();
        } else if (!checking) {
            checking = true;
            // Boshqa hamshira ukolni belgilagan bo'lishi mumkin, shuning uchun avval serverdan so'raladi.
            new Thread(() -> { Sync.pull(getApplicationContext(), 2500); handler.post(() -> { checking = false; if (current == this) refresh(); }); }).start();
        }
        return START_NOT_STICKY;
    }

    private void refresh() {
        List<Dose> due = Dose.due(Store.doses(this), Store.heard(this), System.currentTimeMillis());
        if (due.isEmpty()) { finish(); return; }
        boolean fresh = doses.isEmpty();
        doses = due;
        if (fresh) {
            if (ringer != null) ringer.stop();
            ringer = new Ringer(this, Dose.names(due), Voice.of(this, due), false, this::finish);
            ringer.start();
            handler.postDelayed(() -> hush(REST), LIMIT);
            if (MainActivity.visible()) startActivity(screen());
        } else ringer.setNames(Dose.names(due), Voice.of(this, due));
        showNote();
        AlarmActivity.update();
    }

    private void showNote() {
        List<String> lines = new ArrayList<>();
        for (Dose d : doses) lines.add(d.hour + " " + d.patient + ", " + d.what + (d.place.isEmpty() ? "" : " (" + d.place + ")"));
        getSystemService(NotificationManager.class).notify(ID, note(Store.localized(this).getString(R.string.alarm_title), String.join("\n", lines), true));
    }

    private Intent screen() { return new Intent(this, AlarmActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); }

    private Notification note(String title, String body, boolean alarm) {
        Notification.Builder note = new Notification.Builder(this, Notices.ALARM).setSmallIcon(R.drawable.icon_alert).setColor(getColor(R.color.danger))
            .setContentTitle(title).setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
            .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true);
        if (alarm) {
            PendingIntent screen = PendingIntent.getActivity(this, 1, screen(), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            PendingIntent heard = PendingIntent.getService(this, 2, new Intent(this, AlarmService.class).setAction(HEARD), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (doses.size() == 1) note.addAction(new Notification.Action.Builder(null, Store.localized(this).getString(R.string.alarm_done), PendingIntent.getActivity(this, 3, MainActivity.done(this, doses.get(0).id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
            note.setFullScreenIntent(screen, true).setContentIntent(screen)
                .addAction(new Notification.Action.Builder(null, Store.localized(this).getString(R.string.alarm_heard), heard).build());
        }
        return note.build();
    }

    private void foreground(Notification note) {
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(ID, note);
    }

    private void hush(long pause) {
        Store.hear(this, doses, System.currentTimeMillis() + pause);
        finish();
    }

    private void finish() {
        if (current != this) return;
        current = null;
        handler.removeCallbacksAndMessages(null);
        if (ringer != null) ringer.stop();
        if (wake.isHeld()) wake.release();
        AlarmActivity.close();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        Alarms.schedule(this);
    }

    @Override public void onDestroy() { finish(); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
