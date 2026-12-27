package uz.medsoft.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.List;

/** Ekran qulflangan bo'lsa ham ustidan chiqadigan eslatma oynasi. */
public final class AlarmActivity extends Activity {
    private static AlarmActivity current;

    static void close() { if (current != null) current.finish(); }
    static void update() { if (current != null) current.draw(); }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        current = this;
        draw();
    }

    private void draw() {
        List<Dose> doses = AlarmService.ringing();
        if (doses.isEmpty()) { finish(); return; }
        Context text = Store.localized(this);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(32), dp(20), dp(24));
        page.setFitsSystemWindows(true);
        ImageView bell = new ImageView(this);
        bell.setImageResource(R.drawable.icon_alert);
        bell.setColorFilter(getColor(R.color.ink));
        bell.setBackgroundResource(R.drawable.tile);
        bell.setPadding(dp(18), dp(18), dp(18), dp(18));
        LinearLayout.LayoutParams tile = new LinearLayout.LayoutParams(dp(76), dp(76));
        tile.gravity = Gravity.CENTER_HORIZONTAL;
        page.addView(bell, tile);
        TextView title = line(text.getString(R.string.alarm_title), 26, true, Gravity.CENTER);
        title.setTextColor(Color.WHITE);
        title.setPadding(0, dp(14), 0, dp(18));
        page.addView(title);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        for (Dose d : doses) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.VERTICAL);
            row.setPadding(dp(20), dp(18), dp(20), dp(18));
            row.setBackgroundResource(R.drawable.card);
            row.addView(line(d.patient, 26, true, Gravity.START));
            row.addView(line(d.hour + "  " + d.what, 18, false, Gravity.START));
            if (!d.place.isEmpty()) { TextView place = line(d.place, 17, false, Gravity.START); place.setTextColor(getColor(R.color.muted)); row.addView(place); }
            if (!d.allergies.isEmpty()) {
                TextView allergy = line(text.getString(R.string.allergy, d.allergies), 18, true, Gravity.START);
                allergy.setTextColor(getColor(R.color.danger));
                allergy.setBackgroundResource(R.drawable.pill);
                allergy.setPadding(dp(10), dp(6), dp(10), dp(6));
                LinearLayout.LayoutParams wrap = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                wrap.topMargin = dp(8);
                row.addView(allergy, wrap);
            }
            Button done = new Button(this);
            done.setText(text.getString(R.string.alarm_done));
            done.setAllCaps(false);
            done.setTextSize(18);
            done.setTypeface(Typeface.DEFAULT_BOLD);
            done.setTextColor(getColor(R.color.primary));
            done.setBackgroundResource(R.drawable.button_light);
            done.setOnClickListener(v -> done(d));
            LinearLayout.LayoutParams wide = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
            wide.topMargin = dp(14);
            row.addView(done, wide);
            LinearLayout.LayoutParams card = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            card.bottomMargin = dp(12);
            list.addView(row, card);
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(list);
        page.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        Button heard = new Button(this);
        heard.setText(text.getString(R.string.alarm_heard));
        heard.setAllCaps(false);
        heard.setTextSize(20);
        heard.setTypeface(Typeface.DEFAULT_BOLD);
        heard.setTextColor(Color.WHITE);
        heard.setBackgroundResource(R.drawable.button);
        heard.setOnClickListener(v -> heard());
        page.addView(heard, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(64)));
        TextView again = line(text.getString(R.string.alarm_again), 14, false, Gravity.CENTER);
        again.setTextColor(0xFFA9ABBB);
        again.setPadding(0, dp(12), 0, 0);
        page.addView(again);
        setContentView(page);
    }

    /** Ukolni ilova belgilaydi. Telefon qulflangan bo'lsa, avval qulf ochiladi: begona odam belgilay olmaydi. */
    private void done(Dose d) {
        KeyguardManager lock = getSystemService(KeyguardManager.class);
        if (!lock.isKeyguardLocked()) { startActivity(MainActivity.done(this, d.id)); finish(); return; }
        AlarmService.silence();
        lock.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
            @Override public void onDismissSucceeded() { startActivity(MainActivity.done(AlarmActivity.this, d.id)); finish(); }
            @Override public void onDismissCancelled() { AlarmService.heard(); }
            @Override public void onDismissError() { AlarmService.heard(); }
        });
    }

    /** Ovoz to'xtaydi va ukolni belgilash uchun ilova ochiladi. */
    private void heard() {
        AlarmService.heard();
        startActivity(new Intent(this, MainActivity.class).putExtra(MainActivity.HOME, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        KeyguardManager lock = getSystemService(KeyguardManager.class);
        if (lock.isKeyguardLocked()) lock.requestDismissKeyguard(this, null);
        finish();
    }

    private TextView line(String text, int size, boolean bold, int gravity) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(getColor(R.color.ink));
        view.setGravity(gravity);
        if (bold) view.setTypeface(Typeface.DEFAULT_BOLD);
        return view;
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    @Override public void onBackPressed() { /* faqat "Eshitdim" bilan yopiladi */ }
    @Override protected void onDestroy() { if (current == this) current = null; super.onDestroy(); }
}
