package uz.medsoft.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

/** Telefon budilnigiga ikki narsa yoziladi: eng yaqin ukol va jadvalni serverdan yangilash. */
final class Alarms {
    static final String RING = "uz.medsoft.app.RING", REFRESH = "uz.medsoft.app.REFRESH";
    static final long EVERY = 10 * 60_000L;

    static void schedule(Context c) {
        AlarmManager manager = c.getSystemService(AlarmManager.class);
        PendingIntent ring = intent(c, RING), refresh = intent(c, REFRESH);
        long now = System.currentTimeMillis();
        long next = AlarmService.active() ? -1 : Dose.next(Store.doses(c), Store.heard(c), now);
        // setAlarmClock telefon uyqu rejimida bo'lsa ham aynan vaqtida ishlaydi.
        if (next < 0) manager.cancel(ring);
        else manager.setAlarmClock(new AlarmManager.AlarmClockInfo(Math.max(next, now + 500), open(c)), ring);
        if (Store.online(c) && Store.signedIn(c)) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, now + EVERY, refresh);
        else manager.cancel(refresh);
        ShiftService.update(c);
    }

    private static PendingIntent intent(Context c, String action) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, AlarmReceiver.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Alarms() {}
}
