package uz.medsoft.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/** Telefonda saqlanadigan holat: server manzili, bir kunlik ukol jadvali, eshitilgan eslatmalar. */
final class Store {
    static final String DEMO = "demo";
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("med-soft", Context.MODE_PRIVATE); }

    /** "" tanlanmagan, "demo" sinov rejimi, aks holda manzil. */
    static String server(Context c) { return prefs(c).getString("server", ""); }
    static void setServer(Context c, String server) { prefs(c).edit().putString("server", server).commit(); }
    static boolean online(Context c) { return server(c).startsWith("http"); }

    static JSONObject plan(Context c) { return json(c, "plan"); }
    static JSONObject heard(Context c) { return json(c, "heard"); }
    static List<Dose> doses(Context c) { return Dose.list(plan(c)); }
    static boolean signedIn(Context c) { return plan(c).has("role"); }

    /** Serverdan kelgan jadval ovoz turi va tilni o'zgartirmaydi, ularni faqat ilova oynasi beradi. */
    static synchronized void save(Context c, JSONObject next) {
        JSONObject old = plan(c);
        try {
            for (String key : new String[] {"sound", "volume", "lang"}) if (!next.has(key) && old.has(key)) next.put(key, old.get(key));
            next.remove("notices");
        } catch (JSONException impossible) { throw new IllegalStateException(impossible); }
        prefs(c).edit().putString("plan", next.toString()).commit();
    }

    static String sound(Context c) { return plan(c).optString("sound", "vibrate"); }
    /** low, mid yoki high. */
    static String volume(Context c) { return plan(c).optString("volume", "mid"); }
    static void setSound(Context c, String sound) { set(c, "sound", sound); }
    static void setVolume(Context c, String volume) { set(c, "volume", volume); }
    private static synchronized void set(Context c, String key, String value) {
        try { prefs(c).edit().putString("plan", plan(c).put(key, value).toString()).commit(); } catch (JSONException impossible) { throw new IllegalStateException(impossible); }
    }

    static synchronized void hear(Context c, List<Dose> doses, long until) {
        JSONObject heard = heard(c);
        long old = System.currentTimeMillis() - 2 * Dose.OLD;
        for (Iterator<String> it = heard.keys(); it.hasNext();) if (heard.optLong(it.next()) < old) it.remove();
        try { for (Dose d : doses) heard.put(String.valueOf(d.id), until); } catch (JSONException impossible) { throw new IllegalStateException(impossible); }
        prefs(c).edit().putString("heard", heard.toString()).commit();
    }

    static long lastNotice(Context c) { return prefs(c).getLong("notice", 0); }
    static void setLastNotice(Context c, long id) { prefs(c).edit().putLong("notice", id).commit(); }

    static boolean asked(Context c, String what) {
        boolean before = prefs(c).getBoolean("asked-" + what, false);
        if (!before) prefs(c).edit().putBoolean("asked-" + what, true).apply();
        return before;
    }

    static synchronized void signOut(Context c) { Voice.clear(c); prefs(c).edit().remove("plan").remove("heard").remove("notice").commit(); }

    /** Matnlar telefon tilida emas, ilovada tanlangan tilda chiqadi. */
    static Context localized(Context c) {
        Configuration config = new Configuration(c.getResources().getConfiguration());
        config.setLocale(new Locale(plan(c).optString("lang", "uz")));
        return c.createConfigurationContext(config);
    }

    private static JSONObject json(Context c, String key) {
        try { return new JSONObject(prefs(c).getString(key, "{}")); } catch (JSONException broken) { return new JSONObject(); }
    }

    private Store() {}
}
