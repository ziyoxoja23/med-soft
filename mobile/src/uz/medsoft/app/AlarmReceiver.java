package uz.medsoft.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        Context c = context.getApplicationContext();
        if (Alarms.RING.equals(intent.getAction())) { AlarmService.ring(c); return; }
        PendingResult result = goAsync();
        new Thread(() -> {
            try { Sync.pull(c, 4000); } finally { Alarms.schedule(c); result.finish(); }
        }).start();
    }
}
