package uz.medsoft.app;

import android.app.Application;

public final class App extends Application {
    @Override public void onCreate() {
        super.onCreate();
        Notices.channels(this);
    }
}
