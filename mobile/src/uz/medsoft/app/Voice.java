package uz.medsoft.app;

import android.content.Context;
import android.util.Log;
import android.webkit.CookieManager;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Klinika serveri tayyorlagan ElevenLabs ovozlari. Oldindan olinadi, shuning uchun internet uzilsa ham ism o'qiladi. */
final class Voice {
    private static final int KEEP = 300;
    private static File folder(Context c) { return new File(c.getFilesDir(), "voice"); }
    private static File hello(Context c) { return new File(folder(c), "salom-" + Store.plan(c).optString("lang", "uz") + ".mp3"); }
    /** Ism o'zgarsa fayl nomi ham o'zgaradi. */
    private static File name(Context c, Dose d) { return new File(folder(c), "p" + d.patientId + "-" + Integer.toHexString(d.patient.hashCode()) + ".mp3"); }
    private static File mine(Context c) { return new File(folder(c), "men.mp3"); }

    static List<File> of(Context c, List<Dose> doses) {
        List<File> files = new ArrayList<>();
        files.add(hello(c));
        for (Dose d : doses) if (!files.contains(name(c, d))) files.add(name(c, d));
        return ready(files);
    }

    static List<File> self(Context c) { return ready(Arrays.asList(hello(c), mine(c))); }

    /** Bittasi bo'lmasa ham bo'sh: yarmi bir ovozda, yarmi boshqasida o'qilmaydi. */
    private static List<File> ready(List<File> files) {
        for (File f : files) if (!f.exists()) return Collections.emptyList();
        return files;
    }

    static void fetchLater(Context c) {
        if (!Store.online(c)) { new Thread(() -> samples(c)).start(); return; }
        String cookie = CookieManager.getInstance().getCookie(Store.server(c));
        new Thread(() -> fetch(c, cookie == null ? "" : cookie)).start();
    }

    /** Sinov rejimi: sinov bemorlarining tayyor ovozlari ilovaning ichida turadi. */
    static synchronized void samples(Context c) {
        if (!Store.plan(c).optBoolean("rings")) return;
        sample(c, "salom-" + Store.plan(c).optString("lang", "uz"), hello(c));
        for (Dose d : Store.doses(c)) sample(c, d.patient.toLowerCase(Locale.ROOT).replace(' ', '-'), name(c, d));
    }

    private static void sample(Context c, String name, File file) {
        if (file.exists()) return;
        file.getParentFile().mkdirs();
        File draft = new File(file.getPath() + ".tmp");
        try (InputStream in = c.getAssets().open("www/voice/" + name + ".mp3")) {
            try (FileOutputStream out = new FileOutputStream(draft)) { out.write(Sync.bytes(in)); }
            draft.renameTo(file);
        } catch (IOException none) { draft.delete(); }
    }

    /** Asosiy oqimdan chaqirilmaydi. Yetishmayotgan ovozlarni oladi. */
    static synchronized void fetch(Context c, String cookie) {
        if (!Store.online(c) || !Store.plan(c).optBoolean("rings")) return;
        String server = Store.server(c), lang = Store.plan(c).optString("lang", "uz");
        if (!get(server, cookie, "{\"hello\":\"" + lang + "\"}", hello(c)) || !get(server, cookie, "{\"self\":true}", mine(c))) return;
        for (Dose d : Store.doses(c)) if (d.patientId > 0 && !get(server, cookie, "{\"patientId\":" + d.patientId + "}", name(c, d))) return;
        File[] all = folder(c).listFiles();
        if (all == null || all.length <= KEEP) return;
        Arrays.sort(all, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (int i = 0; i < all.length - KEEP; i++) all[i].delete();
    }

    /** false: server ovoz bermayapti, qolganini so'rash foydasiz. */
    private static boolean get(String server, String cookie, String body, File file) {
        if (file.exists()) return true;
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(server + "api/voice.clip").openConnection();
            http.setConnectTimeout(4000); http.setReadTimeout(20000);
            http.setInstanceFollowRedirects(false);
            http.setRequestMethod("POST"); http.setDoOutput(true);
            http.setRequestProperty("Content-Type", "application/json");
            http.setRequestProperty("Cookie", cookie);
            http.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
            if (http.getResponseCode() != 200) return false;
            byte[] sound = Sync.bytes(http.getInputStream());
            if (sound.length < 500) return false;
            file.getParentFile().mkdirs();
            File draft = new File(file.getPath() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(draft)) { out.write(sound); }
            return draft.renameTo(file);
        } catch (IOException e) { Log.w("MedSoft", "Ovoz olinmadi: " + e.getClass().getSimpleName()); return false; } finally { if (http != null) http.disconnect(); }
    }

    static void clear(Context c) {
        File[] all = folder(c).listFiles();
        if (all != null) for (File f : all) f.delete();
    }

    private Voice() {}
}
