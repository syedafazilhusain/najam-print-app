package __PKG__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.widget.Toast;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Rings for new orders while the app is closed.
 * Shop phone: looks for orders waiting for approval, all day. Customer phone: follows an open order,
 * and stops by itself once it is ready.
 */
public class OrderWatch extends Service {

    static final String LOUD = "orders_loud_1", QUIET = "orders_quiet_1", RUNNING = "watching_1";
    /** The Play Store build has no always-on service: the phone checks an open order every 15 minutes instead. */
    static final boolean STORE = __STORE__;
    private static final int ME = 1;

    private HandlerThread thread;
    private Handler handler;
    private PowerManager.WakeLock awake;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("watch", MODE_PRIVATE);
    }

    static JSONObject config(Context c) {
        try {
            return new JSONObject(prefs(c).getString("config", ""));
        } catch (JSONException e) {
            return null;
        }
    }

    static void start(Context c) {
        if (STORE) OfferJob.followOrders(c);
        else c.startForegroundService(new Intent(c, OrderWatch.class));
    }

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        Uri bell = Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.order);
        NotificationChannel loud = new NotificationChannel(LOUD, "New orders, loud", NotificationManager.IMPORTANCE_HIGH);
        // Alarm volume: it rings even when the phone's notification volume is low.
        loud.setSound(bell, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        loud.enableVibration(true);
        loud.setVibrationPattern(new long[] { 0, 600, 250, 600, 250, 900 });
        loud.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(loud);
        nm.createNotificationChannel(new NotificationChannel(QUIET, "Order updates", NotificationManager.IMPORTANCE_HIGH));
        nm.createNotificationChannel(new NotificationChannel(RUNNING, "Order alerts are on", NotificationManager.IMPORTANCE_MIN));
    }

    static boolean shopHours() {
        Calendar now = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
        int m = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        return m >= 9 * 60 + 45 && m < 23 * 60 + 45;
    }

    static NotificationCompat.Builder base(Context c, String channel, String title, String text) {
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return new NotificationCompat.Builder(c, channel)
            .setSmallIcon(R.drawable.ic_stat)
            .setColor(0xFF6244EC)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    /** Printu beside the text: ok, sorry, hi, wait or cool. */
    static NotificationCompat.Builder pic(Context c, NotificationCompat.Builder n, String name) {
        int id = "ok".equals(name) ? R.drawable.printu_ok : "sorry".equals(name) ? R.drawable.printu_sorry : "wait".equals(name) ? R.drawable.printu_wait : "cool".equals(name) ? R.drawable.printu_cool : R.drawable.printu_hi;
        return n.setLargeIcon(BitmapFactory.decodeResource(c.getResources(), id));
    }

    /** One new order with its two buttons. trouble is set when an earlier tap did not reach the server. */
    static void ask(Context c, JSONObject order, String trouble) {
        String id = order.optString("id");
        double rupees = order.optDouble("amount", 0);
        String amount = rupees == Math.rint(rupees) ? String.valueOf((long) rupees) : String.format(java.util.Locale.ENGLISH, "%.2f", rupees);
        String text = order.optString("name") + "\n" + order.optString("what") + "\n" + order.optString("code");
        NotificationCompat.Builder n = base(c, shopHours() ? LOUD : QUIET, "New order, ₹" + amount, trouble == null ? text : trouble + "\n" + text)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setOnlyAlertOnce(trouble != null)
            .addAction(0, "Approve", decision(c, order, true))
            .addAction(0, "Reject", decision(c, order, false));
        c.getSystemService(NotificationManager.class).notify(id, 2, n.build());
    }

    private static PendingIntent decision(Context c, JSONObject order, boolean approve) {
        Intent i = new Intent(c, Decide.class)
            .setData(Uri.parse("najam:" + order.optString("id") + "/" + approve)) // keeps every button's intent separate
            .putExtra("order", order.toString())
            .putExtra("approve", approve);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static String call(JSONObject cfg, String fn, JSONObject body) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(cfg.optString("url") + "/rest/v1/rpc/" + fn).openConnection();
        try {
            h.setConnectTimeout(10000);
            h.setReadTimeout(10000);
            h.setRequestMethod("POST");
            h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json");
            h.setRequestProperty("apikey", cfg.optString("api"));
            h.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));
            if (h.getResponseCode() != 200) throw new IOException("HTTP " + h.getResponseCode());
            try (InputStream in = h.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
                return out.toString("UTF-8").trim();
            }
        } finally {
            h.disconnect();
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        channels(this);
        thread = new HandlerThread("orders");
        thread.start();
        handler = new Handler(thread.getLooper());
        awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "najam:orders");
        awake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        JSONObject cfg = config(this);
        String text = cfg == null ? "" : cfg.optString("on", "New orders will ring on this phone");
        Notification n = base(this, RUNNING, "Order alerts are on", text).setPriority(NotificationCompat.PRIORITY_MIN).setOngoing(true).setAutoCancel(false).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(ME, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(ME, n);
        if (cfg == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        handler.removeCallbacksAndMessages(null);
        handler.post(this::round);
        return START_STICKY;
    }

    private void round() {
        JSONObject cfg = config(this);
        if (cfg == null) {
            stopSelf();
            return;
        }
        boolean shop = "owner".equals(cfg.optString("role"));
        boolean busy = !shop || shopHours();
        if (busy) awake.acquire(3 * 60000L);
        boolean more = true;
        try {
            String reply = call(cfg, "device_orders", new JSONObject().put("key", cfg.optString("key")));
            if ("null".equals(reply) || reply.isEmpty()) more = false; // logged out: the key is no longer known
            else if (shop) shopRound(new JSONArray(reply));
            else more = customerRound(this, new JSONArray(reply), cfg);
        } catch (IOException | JSONException e) {
            // No internet right now. The next round tries again.
        }
        if (more) handler.postDelayed(this::round, shop ? (busy ? 8000 : 60000) : 25000);
        else stopSelf();
    }

    private void shopRound(JSONArray list) throws JSONException {
        Set<String> told = prefs(this).getStringSet("told", new HashSet<>());
        Set<String> now = new HashSet<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.getJSONObject(i);
            now.add(o.getString("id"));
            if (!told.contains(o.getString("id"))) ask(this, o, null);
        }
        NotificationManager nm = getSystemService(NotificationManager.class);
        for (String id : told) if (!now.contains(id)) nm.cancel(id, 2); // answered in the app or on another phone
        if (!now.equals(told)) prefs(this).edit().putStringSet("told", now).apply();
    }

    static boolean customerRound(Context c, JSONArray list, JSONObject cfg) throws JSONException {
        JSONObject before = new JSONObject(prefs(c).getString("last", "{}"));
        JSONObject now = new JSONObject();
        JSONObject say = cfg.optJSONObject("say");
        boolean open = false;
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.getJSONObject(i);
            String id = o.getString("id"), status = o.getString("status");
            now.put(id, status);
            open |= o.optBoolean("open", "pending".equals(status) || "accepted".equals(status));
            String text = say == null ? "" : say.optString(o.optBoolean("home") ? status + "_home" : status, say.optString(status));
            if (before.has(id) && !status.equals(before.getString(id)) && !text.isEmpty()) {
                c.getSystemService(NotificationManager.class).notify(id, 2, pic(c, base(c, QUIET, "Najam Print", text.replace("%s", o.getString("code"))), "printed".equals(status) ? "ok" : "cancelled".equals(status) ? "sorry" : "accepted".equals(status) ? "cool" : "hi").setDefaults(NotificationCompat.DEFAULT_ALL).build());
            }
        }
        prefs(c).edit().putString("last", now.toString()).apply();
        return open;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        thread.quitSafely();
        if (awake.isHeld()) awake.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** Approve or Reject tapped on the notification. */
    public static class Decide extends BroadcastReceiver {

        @Override
        public void onReceive(Context c, Intent i) {
            boolean approve = i.getBooleanExtra("approve", false);
            PendingResult result = goAsync();
            new Thread(() -> {
                try {
                    work(c, new JSONObject(i.getStringExtra("order")), approve);
                } catch (JSONException e) {
                    // Not one of our notifications.
                } finally {
                    if (result != null) result.finish();
                }
            }).start();
        }

        static void work(Context c, JSONObject order, boolean approve) throws JSONException {
            JSONObject cfg = config(c);
            String id = order.getString("id"), msg;
            try {
                if (cfg == null) throw new IOException("logged out");
                String now = call(cfg, "device_decide", new JSONObject().put("key", cfg.optString("key")).put("order_id", id).put("approve", approve)).replace("\"", "");
                c.getSystemService(NotificationManager.class).cancel(id, 2);
                boolean asWished = now.equals(approve ? "accepted" : "cancelled");
                msg = order.optString("code") + (asWished ? (approve ? " approved" : " rejected") : " was already answered");
            } catch (IOException e) {
                ask(c, order, "Not saved. Check the internet and tap again.");
                msg = "Not saved. Check the internet and tap again.";
            }
            final String text = msg;
            new Handler(Looper.getMainLooper()).post(() -> Toast.makeText(c, text, Toast.LENGTH_LONG).show());
        }
    }

    /** Starts the shop's alerts again after the phone restarts or the app is updated. */
    public static class Boot extends BroadcastReceiver {

        @Override
        public void onReceive(Context c, Intent i) {
            JSONObject cfg = config(c);
            if (cfg != null && "owner".equals(cfg.optString("role"))) start(c);
        }
    }
}
