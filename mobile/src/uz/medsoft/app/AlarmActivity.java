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
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.List;

/** Ekran qulflangan bo'lsa ham ustidan chiqadigan qizil oyna. */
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
        page.setPadding(dp(24), dp(32), dp(24), dp(24));
        page.setFitsSystemWindows(true);
        page.addView(line(text.getString(R.string.alarm_title), 30, true, Gravity.CENTER));
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        for (Dose d : doses) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.VERTICAL);
            row.setPadding(0, dp(18), 0, dp(18));
            row.addView(line(d.patient, 28, true, Gravity.START));
            row.addView(line(d.hour + "  " + d.what, 19, false, Gravity.START));
            if (!d.place.isEmpty()) row.addView(line(d.place, 19, false, Gravity.START));
            if (!d.allergies.isEmpty()) {
                TextView allergy = line(text.getString(R.string.allergy, d.allergies), 18, true, Gravity.START);
                allergy.setTextColor(getColor(R.color.danger));
                allergy.setBackgroundColor(Color.WHITE);
                allergy.setPadding(dp(10), dp(6), dp(10), dp(6));
                LinearLayout.LayoutParams wrap = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                wrap.topMargin = dp(8);
                row.addView(allergy, wrap);
            }
            list.addView(row);
            View rule = new View(this);
            rule.setBackgroundColor(0x55FFFFFF);
            list.addView(rule, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(list);
        page.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        Button heard = new Button(this);
        heard.setText(text.getString(R.string.alarm_heard));
        heard.setAllCaps(false);
        heard.setTextSize(22);
        heard.setTypeface(Typeface.DEFAULT_BOLD);
        heard.setTextColor(getColor(R.color.danger));
        heard.setBackgroundResource(R.drawable.button);
        heard.setOnClickListener(v -> heard());
        page.addView(heard, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(72)));
        TextView again = line(text.getString(R.string.alarm_again), 14, false, Gravity.CENTER);
        again.setPadding(0, dp(12), 0, 0);
        page.addView(again);
        setContentView(page);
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
        view.setTextColor(Color.WHITE);
        view.setGravity(gravity);
        if (bold) view.setTypeface(Typeface.DEFAULT_BOLD);
        return view;
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    @Override public void onBackPressed() { /* faqat "Eshitdim" bilan yopiladi */ }
    @Override protected void onDestroy() { if (current == this) current = null; super.onDestroy(); }
}
