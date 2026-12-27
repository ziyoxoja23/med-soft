package uz.medsoft.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.io.File;
import java.io.IOException;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Titraydi (tanlansa, yumshoq signal ham chaladi) va bemorlar ismini o'qiydi. To'xtatilguncha takrorlanadi. Faqat asosiy oqimdan ishlatiladi. */
final class Ringer {
    private static final AudioAttributes AS_ALARM = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    private static final int RATE = 22050, RING_MS = 2600;
    private static short[] tone;

    private final Context context;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final AudioManager audio;
    private final Vibrator vibrator;
    private final boolean once;
    private final Runnable finished;
    private List<String> names;
    private List<File> clips; // ElevenLabs ovozlari, hammasi tayyor bo'lmasa bo'sh
    private MediaPlayer player;
    private TextToSpeech tts;
    private String voice; // null: ovoz hali tayyor emas yoki yo'q
    private AudioTrack track;
    private Ringtone spare;
    private int volumeBefore = -1, turn;
    private boolean stopped;

    Ringer(Context context, List<String> names, List<File> clips, boolean once, Runnable finished) {
        this.context = context; this.names = names; this.clips = clips; this.once = once; this.finished = finished;
        audio = context.getSystemService(AudioManager.class);
        vibrator = context.getSystemService(Vibrator.class);
    }

    void setNames(List<String> names, List<File> clips) { this.names = names; this.clips = clips; }

    void start() {
        loud();
        // Ovoz tayyor bo'lguncha jiringlash boshlanib turadi.
        if (speaks()) tts = new TextToSpeech(context, status -> handler.post(() -> { if (status == TextToSpeech.SUCCESS && !stopped) pickVoice(); }));
        cycle();
    }

    private String sound() { return Store.sound(context); }
    private boolean chimes() { return sound().equals("both") || sound().equals("ring"); }
    private boolean speaks() { return !sound().equals("ring") && !sound().equals("quiet"); }

    /** "O'rtacha" tanlansa, telefondagi budilnik balandligi o'zgarmaydi, faqat juda past bo'lsa yarmigacha ko'tariladi. Jiringlash tugagach avvalgi balandlik qaytadi. */
    private void loud() {
        try {
            int now = audio.getStreamVolume(AudioManager.STREAM_ALARM), max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM);
            String level = Store.volume(context);
            int want = level.equals("high") ? max : level.equals("low") ? Math.max(1, max / 4) : Math.max(now, max / 2);
            if (sound().equals("quiet") || now == want) return;
            audio.setStreamVolume(AudioManager.STREAM_ALARM, want, 0);
            volumeBefore = now;
        } catch (SecurityException silentMode) { volumeBefore = -1; }
    }

    private void pickVoice() {
        for (String code : Speech.order(Store.plan(context).optString("lang", "uz"))) {
            if (tts.setLanguage(new Locale(code)) >= TextToSpeech.LANG_AVAILABLE) { voice = code; break; }
        }
        if (voice == null) voice = "";
        tts.setAudioAttributes(AS_ALARM);
        tts.setSpeechRate(0.9f);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { spoken(id); }
            @Override public void onError(String id) { spoken(id); }
        });
    }

    private void cycle() {
        if (stopped) return;
        // "Faqat ism" tanlangan, lekin ovoz yo'q bo'lsa, eslatma yo'qolmasligi uchun yumshoq signal chalinadi.
        boolean mute = sound().equals("voice") && voice == null && clips.isEmpty(), ring = !sound().equals("voice") || mute;
        if (chimes() || mute) play();
        if (ring) vibrate();
        handler.postDelayed(() -> {
            if (stopped) return;
            int mine = ++turn;
            if (spare != null) spare.stop();
            if (speaks() && !clips.isEmpty()) { playClip(clips, 0, mine); return; }
            if (!speaks() || voice == null) { next(mine); return; }
            int result = tts.speak(Speech.text(names, voice, Store.plan(context).optString("lang", "uz")), TextToSpeech.QUEUE_FLUSH, null, String.valueOf(mine));
            if (result == TextToSpeech.ERROR) next(mine);
            else handler.postDelayed(() -> next(mine), 5000 + names.size() * 2500L); // ovoz javob bermasa ham davom etadi
        }, ring ? RING_MS : 0);
    }

    /** Ibora va ismlarni ketma-ket chaladi. Fayl buzuq bo'lsa, telefonning o'z ovoziga qaytadi. */
    private void playClip(List<File> list, int index, int from) {
        if (stopped || from != turn) return;
        if (player != null) { player.release(); player = null; }
        if (index >= list.size()) { next(from); return; }
        MediaPlayer next = new MediaPlayer();
        try {
            next.setAudioAttributes(AS_ALARM);
            next.setDataSource(list.get(index).getPath());
            next.setOnCompletionListener(p -> handler.post(() -> playClip(list, index + 1, from)));
            next.setOnErrorListener((p, what, extra) -> { handler.post(() -> { clips = Collections.emptyList(); next(from); }); return true; });
            next.prepare();
            next.start();
            player = next;
        } catch (IOException | IllegalStateException broken) {
            next.release();
            clips = Collections.emptyList();
            next(from);
        }
    }

    private void spoken(String id) { handler.post(() -> next(Integer.parseInt(id))); }

    private void next(int from) {
        if (stopped || from != turn) return;
        turn++;
        if (once) { stop(); finished.run(); } else handler.postDelayed(this::cycle, 1500);
    }

    private void play() {
        if (track != null) track.release();
        track = null;
        short[] pcm = tone();
        AudioTrack next = null;
        try {
            next = new AudioTrack.Builder().setAudioAttributes(AS_ALARM).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(pcm.length * 2)
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).build();
            next.write(pcm, 0, pcm.length);
            next.play();
            track = next;
        } catch (IllegalStateException | UnsupportedOperationException noTrack) {
            // Telefon tovush ochib bermasa, uning o'z budilnik ohangi chalinadi.
            if (next != null) next.release();
            if (spare == null) spare = RingtoneManager.getRingtone(context, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM));
            if (spare != null) { spare.setAudioAttributes(AS_ALARM); spare.play(); }
        }
    }

    private void vibrate() {
        if (vibrator != null && vibrator.hasVibrator()) vibrator.vibrate(VibrationEffect.createWaveform(new long[] {0, 600, 250, 600, 250, 600}, -1), AS_ALARM);
    }

    /** Uch notali yumshoq qo'ng'iroq, ikki marta. */
    static synchronized short[] tone() {
        if (tone != null) return tone;
        double[] mix = new double[RATE * 5 / 2];
        double[] notes = {659.3, 784, 987.8};
        for (int n = 0; n < 6; n++) {
            int start = (int) (((n % 3) * 0.22 + (n > 2 ? 1.2 : 0)) * RATE);
            for (int i = start; i < mix.length; i++) {
                double t = (double) (i - start) / RATE;
                mix[i] += Math.sin(2 * Math.PI * notes[n % 3] * t) * Math.min(1, t / 0.03) * Math.exp(-6 * t);
            }
        }
        short[] pcm = new short[mix.length];
        for (int i = 0; i < pcm.length; i++) pcm[i] = (short) (mix[i] * 9000);
        return tone = pcm;
    }

    void stop() {
        if (stopped) return;
        stopped = true;
        handler.removeCallbacksAndMessages(null);
        if (track != null) track.release();
        if (spare != null) spare.stop();
        if (player != null) player.release();
        if (tts != null) tts.shutdown();
        if (vibrator != null) vibrator.cancel();
        try { if (volumeBefore >= 0) audio.setStreamVolume(AudioManager.STREAM_ALARM, volumeBefore, 0); } catch (SecurityException silentMode) { /* o'zgartirib bo'lmaydi */ }
    }
}
