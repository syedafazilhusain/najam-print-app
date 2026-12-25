package __PKG__;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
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
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.app.NotificationCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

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
        // The back button closes the open box or screen of the page. Only when nothing is open the app goes away.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript("!!(window.__najamBack && window.__najamBack())", done -> {
                    if (!"true".equals(done)) moveTaskToBack(true);
                });
            }
        });
        if (savedInstanceState == null) takeShared(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        takeShared(intent);
    }

    // Files sent here with "Share" in WhatsApp, Gmail or the file manager. They are copied first, because
    // the sender's permission ends with this screen. The page then collects them with shared() and sharedPart().
    private static final int MAX_FILES = 20;
    private static final long MAX_BYTES = 25L * 1048576;
    private static final long MAX_OPEN = 80L * 1048576; // a PDF that is only read
    private boolean sharedOpen;
    private final Object sharedLock = new Object();
    private String sharedList = "";
    private String sharedId = "";

    private void takeShared(Intent i) {
        String act = i == null ? null : i.getAction();
        boolean many = Intent.ACTION_SEND_MULTIPLE.equals(act);
        boolean open = Intent.ACTION_VIEW.equals(act); // "Open with" on a PDF
        if (!many && !open && !Intent.ACTION_SEND.equals(act)) return;
        if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return; // reopened from the recent apps
        List<Uri> uris = new ArrayList<>();
        try {
            if (open) {
                if (i.getData() != null && "content".equals(i.getData().getScheme())) uris.add(i.getData());
            } else if (many) {
                List<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) uris.addAll(l);
            } else {
                Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) uris.add(u);
            }
        } catch (RuntimeException e) {
            return;
        }
        if (open && uris.isEmpty()) return;
        setIntent(new Intent(Intent.ACTION_MAIN));
        new Thread(() -> copyShared(uris, open)).start();
    }

    private void copyShared(List<Uri> uris, boolean open) {
        long most = open ? MAX_OPEN : MAX_BYTES;
        String id = String.valueOf(System.nanoTime());
        File dir = new File(getCacheDir(), "shared-" + id);
        JSONArray list = new JSONArray();
        dir.mkdirs();
        for (Uri u : uris) {
            // Only files that another app really hands over, never a path into this app's own storage.
            if (list.length() >= MAX_FILES || u == null || !"content".equals(u.getScheme())) continue;
            if (u.getAuthority() == null || u.getAuthority().contains(getPackageName())) continue;
            File f = new File(dir, String.valueOf(list.length()));
            try {
                long size = 0;
                try (InputStream in = getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(f)) {
                    byte[] buf = new byte[65536];
                    for (int n; size <= most && (n = in.read(buf)) > 0; size += n) out.write(buf, 0, n);
                }
                String mime = getContentResolver().getType(u);
                list.put(new JSONObject().put("name", sharedName(u, mime)).put("mime", mime == null ? "" : mime).put("size", size));
            } catch (Exception e) {
                f.delete();
            }
        }
        synchronized (sharedLock) {
            dropShared();
            sharedId = id;
            sharedOpen = open;
            sharedList = list.toString();
        }
        runOnUiThread(() -> getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('najam-shared'))", null));
    }

    private String sharedName(Uri u, String mime) {
        String name = null;
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) name = c.getString(0);
        } catch (Exception e) {
            // some apps give no name
        }
        if (name == null || name.isEmpty()) name = "file";
        String ext = mime == null ? null : MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
        boolean has = name.matches("(?i).*\\.(pdf|jpe?g|png|webp|docx?|xlsx?|pptx?)$");
        return has || ext == null ? name : name + "." + ext;
    }

    private void dropShared() {
        File dir = new File(getCacheDir(), "shared-" + sharedId);
        File[] old = sharedId.isEmpty() ? null : dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        if (old != null) dir.delete();
        sharedId = "";
        sharedList = "";
    }

    private class Shell {

        /** Files shared into the app: {id, files:[{name, mime, size}]}, or "" when there are none. */
        @JavascriptInterface
        public String shared() {
            synchronized (sharedLock) {
                return sharedId.isEmpty() ? "" : "{\"id\":\"" + sharedId + "\",\"open\":" + sharedOpen + ",\"files\":" + sharedList + "}";
            }
        }

        /** One piece of a shared file as base64. Empty at the end. */
        @JavascriptInterface
        public String sharedPart(String id, int file, int at) {
            synchronized (sharedLock) {
                if (!id.equals(sharedId) || file < 0 || at < 0) return "";
                try (RandomAccessFile f = new RandomAccessFile(new File(getCacheDir(), "shared-" + sharedId + "/" + file), "r")) {
                    byte[] buf = new byte[(int) Math.max(0, Math.min(786432, f.length() - at))];
                    f.seek(at);
                    f.readFully(buf);
                    return Base64.encodeToString(buf, Base64.NO_WRAP);
                } catch (Exception e) {
                    return "";
                }
            }
        }

        @JavascriptInterface
        public void sharedDone(String id) {
            synchronized (sharedLock) {
                if (id.equals(sharedId)) dropShared();
            }
        }

        @JavascriptInterface
        public int version() {
            return __VERSION__;
        }

        /** True in the Play Store build, which may not update itself with an APK. */
        @JavascriptInterface
        public boolean store() {
            return OrderWatch.STORE;
        }

        // The same after the app is removed and installed again; since Android 8 every maker's app gets its own, so no other app knows it.
        @JavascriptInterface
        public String phoneKey() {
            if (Build.VERSION.SDK_INT < 26) return "";
            String id = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);
            return id == null ? "" : id;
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

        /** The phone's share list for a file: WhatsApp, Gmail, Drive. */
        @JavascriptInterface
        public void shareFile(String b64, String name, String mime) {
            try {
                File dir = new File(getCacheDir(), "out");
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600000) f.delete();
                dir.mkdirs();
                File f = new File(dir, name.replaceAll("[\\\\/:*?\"<>|]", "_"));
                try (FileOutputStream out = new FileOutputStream(f)) {
                    out.write(Base64.decode(b64, Base64.DEFAULT));
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", f);
                Intent send = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(ClipData.newRawUri(name, uri));
                runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Not shared. Save the file and share it from Downloads.", Toast.LENGTH_LONG).show());
            }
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
