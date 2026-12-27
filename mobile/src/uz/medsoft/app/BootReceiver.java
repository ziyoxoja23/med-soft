package uz.medsoft.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Telefon o'chib yonsa, budilniklar yo'qoladi, shuning uchun qaytadan yoziladi. */
public final class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) { Alarms.schedule(context.getApplicationContext()); }
}
