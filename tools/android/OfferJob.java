package __PKG__;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Looks for a new offer about twice an hour, as often as the phone allows, and shows it once. */
public class OfferJob extends JobService {

    private static final int ID = 71, NOW = 72, ORDERS = 73;
    private static final String CHANNEL = "offers_1";

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("offers", MODE_PRIVATE);
    }

    static void setUp(Context c, String config) {
        try {
            JSONObject cfg = new JSONObject(config);
            long last = Math.max(prefs(c).getLong("last", 0), cfg.optLong("last"));
            prefs(c).edit().putString("url", cfg.getString("url")).putString("api", cfg.getString("api")).putLong("last", last).apply();
        } catch (JSONException e) {
            return;
        }
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, "Offers from the shop", NotificationManager.IMPORTANCE_HIGH));
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js.getPendingJob(ID) != null) return;
        js.schedule(new JobInfo.Builder(ID, new ComponentName(c, OfferJob.class))
            .setPeriodic(30 * 60000L)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .build());
    }

    /** Play Store build only: looks at the customer's open order now, then every 15 minutes until it is done. */
    static void followOrders(Context c) {
        OrderWatch.channels(c);
        ComponentName me = new ComponentName(c, OfferJob.class);
        JobScheduler js = c.getSystemService(JobScheduler.class);
        js.schedule(new JobInfo.Builder(NOW, me).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
        if (js.getPendingJob(ORDERS) == null) js.schedule(new JobInfo.Builder(ORDERS, me).setPeriodic(15 * 60000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    static void stopOrders(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        js.cancel(NOW);
        js.cancel(ORDERS);
    }

    private static void orders(Context c) throws IOException, JSONException {
        JSONObject cfg = OrderWatch.config(c);
        String reply = cfg == null ? "null" : OrderWatch.call(cfg, "device_orders", new JSONObject().put("key", cfg.optString("key")));
        if ("null".equals(reply) || reply.isEmpty() || !OrderWatch.customerRound(c, new JSONArray(reply), cfg)) c.getSystemService(JobScheduler.class).cancel(ORDERS);
    }

    static void check(Context c) throws IOException, JSONException {
        String url = prefs(c).getString("url", null);
        if (url == null) return;
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        long last = prefs(c).getLong("last", 0);
        HttpURLConnection h = (HttpURLConnection) new URL(url + "/rest/v1/offers?select=id,title,body&order=id.desc&limit=1&id=gt." + last + "&ends_at=gt." + iso.format(new Date())).openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(15000);
            h.setRequestProperty("apikey", prefs(c).getString("api", ""));
            if (h.getResponseCode() != 200) return;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = h.getInputStream()) {
                byte[] b = new byte[4096];
                for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            }
            JSONArray list = new JSONArray(out.toString("UTF-8"));
            if (list.length() == 0) return;
            JSONObject o = list.getJSONObject(0);
            prefs(c).edit().putLong("last", o.getLong("id")).apply();
            c.getSystemService(NotificationManager.class).notify("offer", 3, OrderWatch.base(c, CHANNEL, o.getString("title"), o.optString("body")).build());
        } finally {
            h.disconnect();
        }
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            try {
                if (p.getJobId() == ID) check(this);
                else orders(this);
            } catch (IOException | JSONException e) {
                // The next round tries again.
            }
            jobFinished(p, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return false;
    }
}
