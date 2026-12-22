package __PKG__;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.PowerManager;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    private static final String CHANNEL = "orders";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Orders and offers", NotificationManager.IMPORTANCE_HIGH);
        getSystemService(NotificationManager.class).createNotificationChannel(ch);
        WebView web = getBridge().getWebView();
        web.addJavascriptInterface(new Shell(), "NajamNative");
        // Downloads (the new APK, customer files) go to the phone's browser, which can save them.
        web.setDownloadListener((url, ua, cd, mime, len) -> {
            if (!url.startsWith("https://")) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception e) {
                Toast.makeText(this, "No browser found to download the file", Toast.LENGTH_LONG).show();
            }
        });
    }

    private class Shell {

        @JavascriptInterface
        public int version() {
            return __VERSION__;
        }

        /** True in the Play Store build, which may not update itself with an APK. */
        @JavascriptInterface
        public boolean store() {
            return OrderWatch.STORE;
        }

        @JavascriptInterface
        public String device() {
            String maker = Build.MANUFACTURER, model = Build.MODEL;
            String name = model.toLowerCase().startsWith(maker.toLowerCase()) ? model : maker + " " + model;
            return name.substring(0, 1).toUpperCase() + name.substring(1);
        }

        @JavascriptInterface
        public boolean bioReady() {
            if (Build.VERSION.SDK_INT < 29) return false;
            BiometricManager bm = getSystemService(BiometricManager.class);
            if (bm == null || checkSelfPermission(Manifest.permission.USE_BIOMETRIC) != PackageManager.PERMISSION_GRANTED) return false;
            int state = Build.VERSION.SDK_INT >= 30 ? bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) : bm.canAuthenticate();
            return state == BiometricManager.BIOMETRIC_SUCCESS;
        }

        /** Shows the phone's fingerprint box and answers to window.__najamBio. */
        @JavascriptInterface
        public void askBio(String title) {
            runOnUiThread(() -> {
                if (!bioReady()) {
                    answer(false);
                    return;
                }
                new BiometricPrompt.Builder(MainActivity.this)
                    .setTitle(title)
                    .setNegativeButton("Use PIN", getMainExecutor(), (d, w) -> answer(false))
                    .build()
                    .authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                            answer(true);
                        }

                        @Override
                        public void onAuthenticationError(int code, CharSequence text) {
                            answer(false);
                        }
                    });
            });
        }

        private void answer(boolean ok) {
            getBridge().getWebView().evaluateJavascript("window.__najamBio && window.__najamBio(" + ok + ")", null);
        }

        @JavascriptInterface
        public void offers(String config) {
            OfferJob.setUp(MainActivity.this, config);
        }

        @JavascriptInterface
        public void watch(String config) {
            OrderWatch.prefs(MainActivity.this).edit().putString("config", config).apply();
            if (!canNotify()) askNotify();
            runOnUiThread(() -> OrderWatch.start(MainActivity.this));
        }

        @JavascriptInterface
        public void unwatch() {
            OrderWatch.prefs(MainActivity.this).edit().clear().apply();
            if (OrderWatch.STORE) OfferJob.stopOrders(MainActivity.this);
            else stopService(new Intent(MainActivity.this, OrderWatch.class));
            getSystemService(NotificationManager.class).cancelAll();
        }

        @JavascriptInterface
        public void clearAlert(String orderId) {
            getSystemService(NotificationManager.class).cancel(orderId, 2);
        }

        @JavascriptInterface
        public String alertState() {
            return "{\"on\":" + (OrderWatch.config(MainActivity.this) != null) + ",\"notify\":" + canNotify() + ",\"battery\":" + batteryFree() + "}";
        }

        private boolean canNotify() {
            return getSystemService(NotificationManager.class).areNotificationsEnabled();
        }

        private boolean batteryFree() {
            return getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName());
        }

        /** Opens the one phone setting that is in the way of order alerts. */
        @JavascriptInterface
        public void fixAlerts() {
            Intent i = !canNotify()
                ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())
                : new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()));
            runOnUiThread(() -> {
                try {
                    startActivity(i);
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                }
            });
        }

        @JavascriptInterface
        public void testAlert() {
            OrderWatch.channels(MainActivity.this);
            getSystemService(NotificationManager.class).notify("test", 2, OrderWatch.base(MainActivity.this, OrderWatch.LOUD, "Test alert", "New orders will ring like this.").build());
        }

        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
        }

        @JavascriptInterface
        public void print(String name) {
            runOnUiThread(() -> {
                WebView web = getBridge().getWebView();
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                PrintAttributes at = new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
                pm.print(name, web.createPrintDocumentAdapter(name), at);
            });
        }

        @JavascriptInterface
        public void save(String b64, String name, String mime) {
            String done = "Saved in Downloads: " + name;
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        out.write(data);
                    }
                } else {
                    File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), safe);
                    try (FileOutputStream out = new FileOutputStream(f)) {
                        out.write(data);
                    }
                    done = "Saved: " + f.getPath();
                }
            } catch (Exception e) {
                done = "File was not saved. Try again.";
            }
            final String msg = done;
            runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show());
        }

        @JavascriptInterface
        public void askNotify() {
            if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7);
        }

        /** Reminders for later: [{at, title, text, pic}]. Each call replaces the earlier plan. */
        @JavascriptInterface
        public void nudges(String list) {
            OfferJob.nudges(MainActivity.this, list);
        }

        @JavascriptInterface
        public void notify(String title, String body) {
            show(title, body, null);
        }

        @JavascriptInterface
        public void notifyPic(String title, String body, String pic) {
            show(title, body, pic);
        }

        private void show(String title, String body, String pic) {
            Intent open = new Intent(MainActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent tap = PendingIntent.getActivity(MainActivity.this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            NotificationCompat.Builder n = new NotificationCompat.Builder(MainActivity.this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(0xFF6244EC)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setAutoCancel(true)
                .setContentIntent(tap);
            if (pic != null) OrderWatch.pic(MainActivity.this, n, pic);
            getSystemService(NotificationManager.class).notify((int) (System.currentTimeMillis() % 100000), n.build());
        }
    }
}
