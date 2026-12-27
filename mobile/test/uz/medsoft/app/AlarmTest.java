package uz.medsoft.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.widget.Button;
import android.widget.TextView;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSystemClock;
import org.robolectric.shadows.ShadowTextToSpeech;

/** Robolectric 4.16 bilan ishlaydi. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public final class AlarmTest {
    private Application app;
    private AudioManager audio;
    private ServiceController<AlarmService> service;
    private HttpServer server;

    @Before public void setUp() {
        app = RuntimeEnvironment.getApplication();
        audio = app.getSystemService(AudioManager.class);
        audio.setStreamVolume(AudioManager.STREAM_ALARM, 2, 0);
        Store.setServer(app, Store.DEMO);
    }

    @After public void tearDown() { AlarmService.quit(); if (server != null) server.stop(0); }

    private static long now() { return System.currentTimeMillis(); }

    private static JSONObject dose(long id, long at, String patient) throws Exception {
        return new JSONObject().put("id", id).put("at", at).put("hour", "10:00").put("patient", patient).put("what", "Ketorolak, 30 mg").put("place", "1-palata, 2-joy").put("allergies", "Penitsillin");
    }

    private static JSONObject plan(JSONObject... doses) throws Exception {
        return new JSONObject().put("role", "nurse").put("rings", true).put("doses", new JSONArray(Arrays.asList(doses))).put("sound", "vibrate").put("lang", "uz").put("notices", new JSONArray());
    }

    private long nextRing() {
        AlarmManager.AlarmClockInfo next = app.getSystemService(AlarmManager.class).getNextAlarmClock();
        return next == null ? -1 : next.getTriggerTime();
    }

    private void idle(Duration time) { shadowOf(Looper.getMainLooper()).idleFor(time); }

    /** Budilnik ishlaganda telefon qiladigan ish: qabul qiluvchi, keyin xizmat. */
    private void fire() throws Exception {
        new AlarmReceiver().onReceive(app, new Intent(Alarms.RING));
        Intent started = shadowOf(app).getNextStartedService();
        assertEquals(AlarmService.class.getName(), started.getComponent().getClassName());
        service = Robolectric.buildService(AlarmService.class, started).create().startCommand(0, 1);
        for (int i = 0; i < 100 && AlarmService.active() && AlarmService.ringing().isEmpty(); i++) { Thread.sleep(20); shadowOf(Looper.getMainLooper()).idle(); }
    }

    private Notification note() { return shadowOf(service.get()).getLastForegroundNotification(); }

    @Test public void ilova_yopiq_turganda_vaqtida_budilnik_qoyiladi() throws Exception {
        long at = now() + 600_000;
        Sync.accept(app, plan(dose(2, at + 60_000, "Kechroq"), dose(1, at, "Anvar Qodirov")), false);
        assertEquals(at, nextRing());
        // Telefon o'chib yonganda ham saqlangan jadvaldan tiklanadi.
        app.getSystemService(AlarmManager.class).cancelAll();
        assertEquals(-1, nextRing());
        new BootReceiver().onReceive(app, new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(at, nextRing());
        Store.signOut(app); Alarms.schedule(app);
        assertEquals(-1, nextRing());
    }

    @Test public void jiringlaydi_ismni_oqiydi_va_toxtaydi() throws Exception {
        Sync.accept(app, plan(dose(1, now() - 1000, "Anvar Qodirov"), dose(2, now() - 1000, "Zulfiya G'aniyeva")), false);
        fire();
        assertEquals(2, AlarmService.ringing().size());
        assertEquals("past ovoz yarmigacha ko'tariladi", audio.getStreamMaxVolume(AudioManager.STREAM_ALARM) / 2, audio.getStreamVolume(AudioManager.STREAM_ALARM));
        assertTrue("titraydi", shadowOf(app.getSystemService(android.os.Vibrator.class)).isVibrating());
        Notification shown = shadowOf(app.getSystemService(NotificationManager.class)).getNotification(1);
        assertNotNull("qulflangan ekran ustidan chiqadi", shown.fullScreenIntent);
        assertTrue(shown.extras.getCharSequence(Notification.EXTRA_TEXT).toString().contains("Anvar Qodirov"));
        TextToSpeech tts = ShadowTextToSpeech.getLastTextToSpeechInstance();
        shadowOf(tts).getOnInitListener().onInit(TextToSpeech.SUCCESS);
        idle(Duration.ofSeconds(4));
        String said = shadowOf(tts).getLastSpokenText();
        assertTrue(said, said.contains("Qodirov") || said.contains("Kodirov") || said.contains("Кодиров"));
        int before = shadowOf(tts).getSpokenTextList().size();
        idle(Duration.ofSeconds(40));
        assertTrue("takrorlanadi", shadowOf(tts).getSpokenTextList().size() > before);
        AlarmService.heard();
        assertFalse(AlarmService.active());
        assertEquals("ovoz balandligi joyiga qaytadi", 2, audio.getStreamVolume(AudioManager.STREAM_ALARM));
        assertEquals("belgilanmasa 5 daqiqadan keyin", 300_000, nextRing() - now(), 3000);
    }

    @Test public void faqat_vibratsiya() throws Exception {
        Sync.accept(app, plan(dose(1, now() - 1000, "A B")).put("sound", "quiet"), false);
        fire();
        assertEquals("ovoz balandligiga tegilmaydi", 2, audio.getStreamVolume(AudioManager.STREAM_ALARM));
        assertTrue(shadowOf(app.getSystemService(android.os.Vibrator.class)).isVibrating());
        idle(Duration.ofSeconds(10));
        assertTrue(AlarmService.active());
        AlarmService.heard();
        assertFalse(AlarmService.active());
    }

    @Test public void belgilangan_ukol_jiringlashni_toxtatadi() throws Exception {
        Sync.accept(app, plan(dose(1, now() - 1000, "A B")), false);
        fire();
        assertTrue(AlarmService.active());
        Sync.accept(app, plan(), false);
        shadowOf(Looper.getMainLooper()).idle();
        assertFalse(AlarmService.active());
        assertEquals(-1, nextRing());
    }

    @Test public void javob_bolmasa_tinib_yana_boshlaydi() throws Exception {
        Sync.accept(app, plan(dose(1, now() - 1000, "A B")), false);
        fire();
        idle(Duration.ofMillis(AlarmService.LIMIT + 1000));
        assertFalse(AlarmService.active());
        assertTrue(nextRing() > 0);
    }

    @Test public void smenada_bolmasa_jiringlamaydi() throws Exception {
        Sync.accept(app, plan(dose(1, now() + 1000, "A B")).put("rings", false), false);
        assertEquals(-1, nextRing());
        // Juda eski ukol ham jiringlamaydi.
        Sync.accept(app, plan(dose(1, now() - 13 * 3600_000L, "A B")), false);
        assertEquals(-1, nextRing());
    }

    @Test public void qizil_oyna() throws Exception {
        Sync.accept(app, plan(dose(1, now() - 1000, "Anvar Qodirov")), false);
        fire();
        AlarmActivity screen = Robolectric.buildActivity(AlarmActivity.class).setup().get();
        List<String> texts = new ArrayList<>();
        Button heard = collect(screen.getWindow().getDecorView(), texts);
        String all = String.join("|", texts);
        assertTrue(all, all.contains("Anvar Qodirov") && all.contains("1-palata, 2-joy") && all.contains("Allergiya: Penitsillin"));
        assertEquals("Eshitdim, boraman", heard.getText().toString());
        assertTrue(all, all.contains("Qildim"));
        heard.performClick();
        assertFalse(AlarmService.active());
        assertTrue(screen.isFinishing());
        assertEquals(MainActivity.class.getName(), shadowOf(app).getNextStartedActivity().getComponent().getClassName());
    }

    /** Eslatmadagi "Qildim": jiringlash to'xtaydi, ilova shu ukol bilan ochiladi. */
    @Test public void bir_bosishda_belgilaydi() throws Exception {
        Sync.accept(app, plan(dose(7, now() - 1000, "Anvar Qodirov")), false);
        fire();
        AlarmActivity screen = Robolectric.buildActivity(AlarmActivity.class).setup().get();
        first(screen.getWindow().getDecorView()).performClick();
        assertTrue(screen.isFinishing());
        android.content.Intent opened = shadowOf(app).getNextStartedActivity();
        assertEquals(7, opened.getLongExtra(MainActivity.DONE, 0));
        Robolectric.buildActivity(MainActivity.class, opened).create();
        assertFalse(AlarmService.active());
        assertEquals(0, opened.getLongExtra(MainActivity.DONE, 0));
        assertTrue(nextRing() > now());
    }

    @Test public void balandlik_saqlanadi() throws Exception {
        Store.setVolume(app, "low");
        Sync.accept(app, plan(dose(1, now() + 60_000, "A B")), false);
        assertEquals("low", Store.volume(app));
    }

    private static Button first(View view) {
        if (view instanceof Button) return (Button) view;
        if (view instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) view).getChildCount(); i++) { Button b = first(((ViewGroup) view).getChildAt(i)); if (b != null) return b; }
        return null;
    }

    private static Button collect(View view, List<String> texts) {
        Button found = null;
        if (view instanceof TextView) texts.add(((TextView) view).getText().toString());
        if (view instanceof Button) found = (Button) view;
        if (view instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) view).getChildCount(); i++) { Button b = collect(((ViewGroup) view).getChildAt(i), texts); if (b != null) found = b; }
        return found;
    }

    private final List<String> cookies = Collections.synchronizedList(new ArrayList<>());
    private void serve(int status, String body) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", x -> {
            cookies.add(x.getRequestURI() + " " + x.getRequestHeaders().getFirst("Cookie"));
            byte[] out = body.getBytes(StandardCharsets.UTF_8);
            x.sendResponseHeaders(status, out.length); x.getResponseBody().write(out); x.close();
        });
        server.start();
        String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/";
        Store.setServer(app, url);
        CookieManager.getInstance().setCookie(url, "med_session=abc");
    }

    @Test public void yopiq_turganda_serverdan_yangilaydi() throws Exception {
        long at = now() + 900_000;
        JSONObject fresh = plan(dose(5, at, "Yangi Bemor"));
        fresh.remove("sound"); fresh.remove("lang");
        fresh.put("notices", new JSONArray().put(new JSONObject().put("id", 9).put("title", "Tahlil tayyor").put("body", "x")));
        serve(200, new JSONObject().put("data", fresh).toString());
        Sync.accept(app, plan().put("sound", "voice"), false);
        assertEquals("ukol yo'q", -1, nextRing());
        Sync.pull(app, 3000);
        assertEquals("/api/app.sync med_session=abc", cookies.get(0));
        assertEquals(at, nextRing());
        assertEquals("tanlangan ovoz saqlanadi", "voice", Store.sound(app));
        assertEquals(1, shadowOf(app.getSystemService(NotificationManager.class)).size());
        Sync.pull(app, 3000);
        assertEquals("bitta xabar ikki marta chiqmaydi", 1, shadowOf(app.getSystemService(NotificationManager.class)).size());
        // Aloqa uzilsa, oxirgi jadval qoladi.
        server.stop(0);
        Sync.pull(app, 500);
        assertEquals(at, nextRing());
    }

    @Test public void elevenlabs_ovozini_oldindan_oladi() throws Exception {
        serve(200, "ID3" + "x".repeat(600));
        JSONObject one = dose(1, now() - 1000, "Anvar Qodirov").put("patientId", 7);
        Sync.accept(app, plan(one), false);
        assertTrue("ovoz hali yo'q", Voice.of(app, Store.doses(app)).isEmpty());
        Voice.fetch(app, "med_session=abc");
        assertEquals(3, cookies.size());
        assertTrue(cookies.stream().allMatch(x -> x.equals("/api/voice.clip med_session=abc")));
        assertEquals("ibora va ism", 2, Voice.of(app, Store.doses(app)).size());
        Voice.fetch(app, "med_session=abc");
        assertEquals("ikkinchi marta so'ralmaydi", 3, cookies.size());
        // Ism tuzatilsa, eski ovoz ishlatilmaydi.
        Sync.accept(app, plan(dose(1, now() - 1000, "Anvar Qodirova").put("patientId", 7)), false);
        assertTrue(Voice.of(app, Store.doses(app)).isEmpty());
        Store.signOut(app);
        assertTrue(Voice.self(app).isEmpty());
    }

    @Test public void seans_tugasa_ogohlantiradi() throws Exception {
        serve(401, "{}");
        Sync.accept(app, plan(dose(1, now() + 60_000, "A B")), false);
        Sync.pull(app, 3000);
        assertFalse(Store.signedIn(app));
        assertNotNull(shadowOf(app.getSystemService(NotificationManager.class)).getNotification("app", 2));
    }

    @Test public void server_manzili() throws Exception {
        assertEquals("https://klinika.uz/", Address.clean(" klinika.uz "));
        assertEquals("http://192.168.1.10:3000/", Address.clean("192.168.1.10:3000"));
        assertEquals("https://klinika.uz/med/", Address.clean("https://Klinika.uz/med"));
        for (String bad : new String[] {"", "a b", "javascript:alert(1)", "ftp://x.uz", "http://a@b.uz"}) try { fail(Address.clean(bad)); } catch (Address.Bad ok) { assertEquals("address", ok.code); }
        for (String bad : new String[] {"http://klinika.uz", "http://8.8.8.8", "http://172.32.0.1"}) try { fail(Address.clean(bad)); } catch (Address.Bad ok) { assertEquals("insecure", ok.code); }
        assertNotNull(Sync.check("http://127.0.0.1:1/"));
    }

    @Test public void ism_talaffuzi_va_fayl_nomi() {
        List<String> name = Collections.singletonList("Shahnoza G'ofurova");
        assertEquals("Ukol vakti keldi. Bemor: Şahnoza Ğofurova", Speech.text(name, "tr", "uz"));
        assertTrue(Speech.text(name, "ru", "uz").endsWith("Шахноза Гофурова"));
        assertEquals("a_b.pdf", Files.clean("a/b.pdf"));
        assertFalse(Files.clean("../../x").contains("/") || Files.clean("..").equals(".."));
        assertEquals("fayl qaytib o'qiladi", 3, Files.size(app, Files.save(app, "../rentgen 1.pdf", new byte[3])));
        assertTrue(Ringer.tone().length > 50_000);
    }

    @Test public void asosiy_oyna_ochiladi() {
        Store.setServer(app, "");
        MainActivity main = Robolectric.buildActivity(MainActivity.class).setup().get();
        assertTrue(MainActivity.visible());
        assertTrue(shadowOf((android.webkit.WebView) ((ViewGroup) main.findViewById(android.R.id.content)).getChildAt(0)).getLastLoadedUrl().endsWith("index.html?connect=new"));
    }

    @Test public void smenada_yopiq_ilovaga_yangi_ukol_darhol_keladi() throws Exception {
        CountDownLatch came = new CountDownLatch(1);
        AtomicBoolean walkIn = new AtomicBoolean();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.setExecutor(Executors.newCachedThreadPool());
        server.createContext("/", x -> {
            String asked = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            String body;
            try {
                if (x.getRequestURI().getPath().endsWith("live.wait")) {
                    if (asked.contains(":1}")) came.await();
                    else if (asked.contains(":2}")) Thread.sleep(60_000);
                    body = "{\"data\":{\"version\":" + (asked.contains(":0}") ? 1 : 2) + "}}";
                } else body = new JSONObject().put("data", walkIn.get() ? plan(dose(7, now() + 300_000, "Ko'cha Odami")) : plan()).toString();
            } catch (Exception e) { return; }
            byte[] out = body.getBytes(StandardCharsets.UTF_8);
            x.sendResponseHeaders(200, out.length); x.getResponseBody().write(out); x.close();
        });
        server.start();
        Store.setServer(app, "http://127.0.0.1:" + server.getAddress().getPort() + "/");
        Sync.accept(app, plan(), false);
        Intent started = shadowOf(app).getNextStartedService();
        assertEquals(ShiftService.class.getName(), started.getComponent().getClassName());
        ServiceController<ShiftService> shift = Robolectric.buildService(ShiftService.class, started).create().startCommand(0, 1);
        assertEquals("Smenadasiz", shadowOf(shift.get()).getLastForegroundNotification().extras.getString(Notification.EXTRA_TITLE));
        Thread.sleep(500);
        assertEquals(-1, nextRing());
        walkIn.set(true);
        came.countDown();
        for (int i = 0; i < 100 && nextRing() < 0; i++) Thread.sleep(30);
        assertTrue("budilnik qo'yildi", nextRing() > 0);
        // Smena tugasa yoki chiqib ketilsa, aloqa ham yopiladi.
        Store.signOut(app); Alarms.schedule(app);
        assertEquals(ShiftService.class.getName(), shadowOf(app).getNextStoppedService().getComponent().getClassName());
        shift.destroy();
    }
}
