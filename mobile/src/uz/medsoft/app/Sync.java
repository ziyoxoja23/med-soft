package uz.medsoft.app;

import android.content.Context;
import android.util.Log;
import android.webkit.CookieManager;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** Ilova oynasi yopiq bo'lganda jadvalni serverdan oladi. */
final class Sync {
    /** Asosiy oqimdan chaqirilmaydi. Aloqa bo'lmasa, telefondagi oxirgi jadval kuchda qoladi. */
    static void pull(Context c, int timeout) {
        if (!Store.online(c) || !Store.signedIn(c)) return;
        String server = Store.server(c), cookie = CookieManager.getInstance().getCookie(server);
        try {
            Reply reply = post(server + "api/app.sync", cookie == null ? "" : cookie, timeout, "{}");
            if (!server.equals(Store.server(c)) || !Store.signedIn(c)) return; // shu orada chiqib ketgan
            if (reply.status == 401) {
                Store.signOut(c);
                Notices.signedOut(c);
            } else if (reply.status == 200) { accept(c, new JSONObject(reply.body).getJSONObject("data"), true); Voice.fetch(c, cookie); }
        } catch (IOException | JSONException e) { Log.w("MedSoft", "Jadval yangilanmadi: " + e.getClass().getSimpleName()); }
    }

    /** Yangi jadvalni saqlaydi. background: ilova oynasi ko'rinmayapti, xabarlarni telefon ko'rsatadi. */
    static void accept(Context c, JSONObject data, boolean background) throws JSONException {
        Notices.show(c, data.optJSONArray("notices"), background);
        Store.save(c, data);
        AlarmService.planChanged();
        Alarms.schedule(c);
    }

    /** Shu manzilda Med Soft bormi: xato kodi, hammasi joyida bo'lsa null. */
    static String check(String server) {
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(server + "api/health").openConnection();
            http.setConnectTimeout(8000); http.setReadTimeout(8000);
            return http.getResponseCode() == 200 && new JSONObject(read(http.getInputStream())).optBoolean("ok") ? null : "other";
        } catch (JSONException e) { return "other"; } catch (IOException e) { return "offline"; } finally { if (http != null) http.disconnect(); }
    }

    static final class Reply {
        final int status; final String body;
        Reply(int status, String body) { this.status = status; this.body = body; }
    }

    /** Serverda biror narsa o'zgarguncha (eng ko'pi 50 soniya) javob kutadi. */
    static Reply waitForChange(Context c, long since) throws IOException {
        String server = Store.server(c), cookie = CookieManager.getInstance().getCookie(server);
        return post(server + "api/live.wait", cookie == null ? "" : cookie, 70_000, "{\"since\":" + since + "}");
    }

    private static Reply post(String url, String cookie, int timeout, String body) throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(url).openConnection();
        try {
            http.setConnectTimeout(Math.min(timeout, 10_000)); http.setReadTimeout(timeout);
            http.setInstanceFollowRedirects(false);
            http.setRequestMethod("POST"); http.setDoOutput(true);
            http.setRequestProperty("Content-Type", "application/json");
            http.setRequestProperty("Cookie", cookie);
            http.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
            int status = http.getResponseCode();
            return new Reply(status, status == 200 ? read(http.getInputStream()) : "");
        } finally { http.disconnect(); }
    }

    static String read(InputStream in) throws IOException { return new String(bytes(in), StandardCharsets.UTF_8); }

    static byte[] bytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] part = new byte[8192];
        for (int n; (n = in.read(part)) > 0;) {
            out.write(part, 0, n);
            if (out.size() > 4_000_000) throw new IOException("javob juda katta");
        }
        return out.toByteArray();
    }

    private Sync() {}
}
