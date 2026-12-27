package uz.medsoft.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/** Saytni ochadigan oyna. Server tanlanmagan bo'lsa yoki sinov rejimida ilova ichidagi nusxa ochiladi. */
public final class MainActivity extends Activity {
    static final String HOME = "home", DONE = "done";
    // Google shu manzilni ilova ichidagi fayllar uchun ajratgan, u internetga chiqmaydi.
    private static final String INSIDE = "appassets.androidplatform.net", LOCAL = "https://" + INSIDE + "/";
    private static final int OLDEST_WEBVIEW = 117;
    private static MainActivity front;
    private static final int PICK = 2;
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private Uri photo;

    private long marked; // eslatmada "Qildim" bosilgan ukol, sahifa uni bir marta oladi

    static boolean visible() { return front != null; }
    /** Ilovani ochib, shu ukolni belgilaydi. */
    static Intent done(Context c, long dose) { return new Intent(c, MainActivity.class).putExtra(HOME, true).putExtra(DONE, dose).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); }

    private void takeDone(Intent intent) {
        long dose = intent.getLongExtra(DONE, 0);
        if (dose == 0) return;
        intent.removeExtra(DONE);
        synchronized (this) { marked = dose; }
        AlarmService.heard();
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setFitsSystemWindows(true);
        web.setBackgroundColor(getColor(R.color.dark));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.addJavascriptInterface(new Bridge(), "MedApp");
        web.setWebChromeClient(new Chooser());
        web.setWebViewClient(new Pages());
        setContentView(web);
        checkWebView();
        if (state == null) { Files.clear(this); takeDone(getIntent()); }
        if (state == null || web.restoreState(state) == null) load();
    }

    private void load() {
        String server = Store.server(this);
        web.loadUrl(server.isEmpty() ? LOCAL + "index.html?connect=new" : server.equals(Store.DEMO) ? LOCAL + "index.html" : server);
    }

    private void checkWebView() {
        PackageInfo info = Build.VERSION.SDK_INT >= 26 ? WebView.getCurrentWebViewPackage() : null;
        if (info == null || info.versionName == null) return;
        String major = info.versionName.split("\\.")[0];
        if (!major.matches("\\d{1,6}") || Integer.parseInt(major) >= OLDEST_WEBVIEW) return;
        new AlertDialog.Builder(this).setMessage(Store.localized(this).getString(R.string.old_webview))
            .setPositiveButton(Store.localized(this).getString(R.string.open), (d, w) -> outside(Uri.parse("market://details?id=" + info.packageName))).show();
    }

    private void outside(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (ActivityNotFoundException none) { /* ochadigan ilova yo'q */ }
    }

    private final class Pages extends WebViewClient {
        /** Xotira yetmay brauzer qismi o'chib qolsa, ilova yopilmaydi: oyna o'sha joyidan qayta ochiladi. */
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == web) recreate();
            return true;
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (INSIDE.equals(uri.getHost()) || uri.toString().startsWith(Store.online(MainActivity.this) ? Store.server(MainActivity.this) : LOCAL)) return false;
            if (request.isForMainFrame()) outside(uri);
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!INSIDE.equals(uri.getHost())) return null;
            String path = uri.getPath() == null || uri.getPath().length() < 2 ? "index.html" : uri.getPath().substring(1);
            try { return new WebResourceResponse(mime(path), "utf-8", getAssets().open("www/" + path)); }
            catch (IOException missing) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0])); }
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && !INSIDE.equals(request.getUrl().getHost())) view.loadUrl(LOCAL + "index.html?connect=lost");
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (url.contains("connect=")) view.clearHistory();
        }
    }

    /** Fayl tanlash oynasi: telefondagi fayllar va kamera birga chiqadi. */
    private final class Chooser extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (picking != null) picking.onReceiveValue(null);
            picking = callback;
            photo = Files.create(MainActivity.this, "rasm-" + System.currentTimeMillis() + ".jpg");
            Intent files = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photo)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            camera.setClipData(ClipData.newRawUri("", photo));
            try { startActivityForResult(Intent.createChooser(files, null).putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] {camera}), PICK); }
            catch (ActivityNotFoundException none) { picking = null; return false; }
            return true;
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK || picking == null) return;
        List<Uri> chosen = new ArrayList<>();
        if (result == RESULT_OK) {
            ClipData many = data == null ? null : data.getClipData();
            for (int i = 0; many != null && i < many.getItemCount(); i++) chosen.add(many.getItemAt(i).getUri());
            if (chosen.isEmpty() && data != null && data.getData() != null) chosen.add(data.getData());
            if (chosen.isEmpty() && Files.size(this, photo) > 0) chosen.add(photo);
        }
        chosen.removeIf(uri -> uri == null || !"content".equals(uri.getScheme()));
        picking.onReceiveValue(chosen.isEmpty() ? null : chosen.toArray(new Uri[0]));
        picking = null;
    }

    static String mime(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "pdf": return "application/pdf";
            case "woff2": return "font/woff2";
            case "webmanifest": return "application/manifest+json";
            default: return "application/octet-stream";
        }
    }

    /** Sahifadagi window.MedApp (src/lib/native.js). Chaqiruvlar WebView oqimidan keladi. */
    private final class Bridge {
        @JavascriptInterface public String server() { return Store.online(MainActivity.this) ? Store.server(MainActivity.this) : ""; }

        @JavascriptInterface public void connect(String typed) {
            new Thread(() -> {
                String error, server = null;
                try { server = Address.clean(typed); error = Sync.check(server); } catch (Address.Bad bad) { error = bad.code; }
                String failed = error, address = server;
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    if (failed != null) { web.evaluateJavascript("window.medConnectFailed && window.medConnectFailed(" + JSONObject.quote(failed) + ")", null); return; }
                    if (!address.equals(Store.server(MainActivity.this))) forget();
                    Store.setServer(MainActivity.this, address);
                    load();
                });
            }).start();
        }

        @JavascriptInterface public void demo() { runOnUiThread(() -> { forget(); Store.setServer(MainActivity.this, Store.DEMO); load(); }); }
        @JavascriptInterface public void retry() { runOnUiThread(MainActivity.this::load); }
        @JavascriptInterface public void disconnect() { runOnUiThread(() -> { forget(); Store.setServer(MainActivity.this, ""); load(); }); }
        @JavascriptInterface public void signOut() { runOnUiThread(MainActivity.this::forget); }

        @JavascriptInterface public void sync(String json) {
            try {
                JSONObject data = new JSONObject(json);
                runOnUiThread(() -> { try { Sync.accept(getApplicationContext(), data, !visible()); Voice.fetchLater(getApplicationContext()); } catch (JSONException broken) { /* keyingi safar keladi */ } });
            } catch (JSONException broken) { /* keyingi safar keladi */ }
        }

        @JavascriptInterface public void setSound(String sound) { Store.setSound(MainActivity.this, sound); }
        @JavascriptInterface public void setVolume(String volume) { Store.setVolume(MainActivity.this, volume); }
        @JavascriptInterface public String takeDone() { synchronized (MainActivity.this) { long dose = marked; marked = 0; return String.valueOf(dose); } }
        @JavascriptInterface public void test(String name) { runOnUiThread(() -> AlarmService.test(getApplicationContext(), name)); }
        @JavascriptInterface public boolean alertsReady() { return getSystemService(NotificationManager.class).areNotificationsEnabled() && fullScreen(); }
        @JavascriptInterface public void allowAlerts() { runOnUiThread(MainActivity.this::askAlerts); }

        /** Birinchi kirishda ruxsatlar so'raladi. */
        @JavascriptInterface public void firstRun(String role) {
            runOnUiThread(() -> {
                if (!Store.asked(MainActivity.this, "alerts") && !getSystemService(NotificationManager.class).areNotificationsEnabled()) askAlerts();
                else if (role.equals("nurse") && !Store.asked(MainActivity.this, "battery")) askBattery();
            });
        }

        /** PDF, DICOM va boshqa hujjatlarni telefondagi mos dasturda ochadi. */
        @JavascriptInterface public void openFile(String name, String type, String base64) {
            Uri uri = Files.save(MainActivity.this, name, Base64.decode(base64, Base64.DEFAULT));
            if (uri == null) return;
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(() -> { try { startActivity(Intent.createChooser(view, name)); } catch (ActivityNotFoundException none) { /* tanlash oynasi o'zi aytadi */ } });
        }

        @JavascriptInterface public void print(String title) {
            runOnUiThread(() -> getSystemService(PrintManager.class).print(title, web.createPrintDocumentAdapter(title), new PrintAttributes.Builder().build()));
        }
    }

    private void forget() {
        Store.signOut(this);
        Files.clear(this);
        AlarmService.quit();
        Alarms.schedule(this);
    }

    private boolean fullScreen() { return Build.VERSION.SDK_INT < 34 || getSystemService(NotificationManager.class).canUseFullScreenIntent(); }

    private void askAlerts() {
        if (getSystemService(NotificationManager.class).areNotificationsEnabled()) {
            if (!fullScreen()) settings(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName())));
        } else if (Build.VERSION.SDK_INT >= 33 && (!Store.asked(this, "permission") || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
        } else settings(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        boolean allowed = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (allowed && Store.plan(this).optString("role").equals("nurse") && !Store.asked(this, "battery")) askBattery();
    }

    /** Batareya tejash rejimi jadvalni yangilashga xalaqit bermasligi uchun. */
    @SuppressLint("BatteryLife")
    private void askBattery() {
        if (!getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()))
            settings(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
    }

    private void settings(Intent intent) {
        try { startActivity(intent); } catch (ActivityNotFoundException missing) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        takeDone(intent);
        if (intent.getBooleanExtra(HOME, false)) web.evaluateJavascript("location.hash = '#/'; dispatchEvent(new Event('med-done'))", null);
    }

    @Override protected void onStart() { super.onStart(); front = this; }
    @Override protected void onStop() { if (front == this) front = null; CookieManager.getInstance().flush(); super.onStop(); }
    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else moveTaskToBack(true);
    }
}
