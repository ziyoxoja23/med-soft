package uz.medsoft.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;

/** Oddiy xabarlar: tahlil tayyor bo'ldi, ukol qilinmadi va boshqalar. */
final class Notices {
    static final String ALARM = "alarm", NOTICE = "notice", SHIFT = "shift";
    private static final int SIGNED_OUT = 2;

    static void channels(Context c) {
        Context text = Store.localized(c);
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        NotificationChannel alarm = new NotificationChannel(ALARM, text.getString(R.string.channel_alarm), NotificationManager.IMPORTANCE_HIGH);
        alarm.setSound(null, null); // jiringlashni Ringer bajaradi
        alarm.enableVibration(false);
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(alarm);
        manager.createNotificationChannel(new NotificationChannel(SHIFT, text.getString(R.string.channel_shift), NotificationManager.IMPORTANCE_LOW));
        manager.createNotificationChannel(new NotificationChannel(NOTICE, text.getString(R.string.channel_notice), NotificationManager.IMPORTANCE_HIGH));
    }

    static void show(Context c, JSONArray rows, boolean background) {
        long last = Store.lastNotice(c), top = last;
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject n = rows.optJSONObject(i);
            long id = n == null ? 0 : n.optLong("id");
            if (id <= last) continue;
            top = Math.max(top, id);
            if (background) post(c, "notice", (int) id, n.optString("title"), n.optString("body"));
        }
        if (top > last) Store.setLastNotice(c, top);
    }

    static void signedOut(Context c) {
        Context text = Store.localized(c);
        post(c, "app", SIGNED_OUT, text.getString(R.string.signed_out_title), text.getString(R.string.signed_out_body));
    }

    private static void post(Context c, String tag, int id, String title, String body) {
        c.getSystemService(NotificationManager.class).notify(tag, id, new Notification.Builder(c, NOTICE)
            .setSmallIcon(R.drawable.icon_alert).setColor(c.getColor(R.color.primary))
            .setContentTitle(title).setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
            .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(Alarms.open(c)).setAutoCancel(true).build());
    }

    private Notices() {}
}
