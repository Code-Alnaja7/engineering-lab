package com.codealnaja7.sayyarti;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** What the screens (app.js) may ask Android to do. Long jobs run on their own threads and answer through nativeDone(id, ok, text). */
final class Bridge {
    private static final UUID SERIAL = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final MainActivity a;
    private final Safe safe;
    private final ConnectivityManager net;
    private final ExecutorService car = Executors.newSingleThreadExecutor(), ai = Executors.newFixedThreadPool(2);
    private volatile Link link;
    private volatile Integer waiting;                       // the question that waits for the Bluetooth permission

    Bridge(MainActivity a) { this.a = a; safe = new Safe(a); net = (ConnectivityManager) a.getSystemService(Context.CONNECTIVITY_SERVICE); }

    private interface Job { String run() throws Exception; }

    private void run(ExecutorService on, int id, Job job) {
        on.execute(() -> { try { a.done(id, true, job.run()); } catch (Exception e) { a.done(id, false, String.valueOf(e.getMessage())); } });
    }

    /* ---------- the car */
    @JavascriptInterface public void connectWifi(int id, String host, int port) {
        run(car, id, () -> {
            byte[] address = Guard.address(host);
            if (address == null || port < 1 || port > 65535) throw new IOException("address");
            drop();
            Network wifi = find(NetworkCapabilities.TRANSPORT_WIFI, false);
            if (wifi == null) throw new IOException("no wifi");
            InetSocketAddress to = new InetSocketAddress(InetAddress.getByAddress(address), port);
            try { line(wifi.getSocketFactory().createSocket(), to); } // through the Wi-Fi, even when Android prefers mobile data because the reader has no internet
            catch (IOException e) {
                if (!vpn()) throw e;
                try { line(new Socket(), to); }             // under a VPN Android forbids that way; many VPNs let addresses at home pass by the ordinary one
                catch (IOException x) { throw new IOException("vpn"); }
            }
            return "";
        });
    }

    private void line(Socket s, InetSocketAddress to) throws IOException {
        try { s.setTcpNoDelay(true); s.connect(to, 6000); use(new Link(s.getInputStream(), s.getOutputStream(), s)); }
        catch (IOException e) { s.close(); throw e; }
    }

    private boolean vpn() {
        for (Network n : net.getAllNetworks()) { NetworkCapabilities c = net.getNetworkCapabilities(n); if (c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return true; }
        return false;
    }

    @JavascriptInterface public void paired(int id) {
        if (Build.VERSION.SDK_INT >= 31 && a.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) { waiting = id; a.askBluetooth(); return; }
        run(car, id, this::devices);
    }

    void bluetoothAnswer(boolean yes) { Integer id = waiting; waiting = null; if (id == null) return; if (yes) run(car, id, this::devices); else a.done(id, false, "permission"); }

    @SuppressLint("MissingPermission") private String devices() throws Exception {
        BluetoothAdapter b = adapter();
        JSONArray list = new JSONArray();
        for (BluetoothDevice d : b.getBondedDevices()) list.put(new JSONObject().put("name", d.getName() == null ? "" : d.getName()).put("address", d.getAddress()));
        return list.toString();
    }

    private BluetoothAdapter adapter() throws IOException {
        BluetoothAdapter b = ((BluetoothManager) a.getSystemService(Context.BLUETOOTH_SERVICE)).getAdapter();
        if (b == null || !b.isEnabled()) throw new IOException("bluetooth off");
        return b;
    }

    @SuppressLint("MissingPermission") @JavascriptInterface public void connectBluetooth(int id, String address) {
        run(car, id, () -> {
            drop();
            BluetoothDevice d = adapter().getRemoteDevice(address);
            IOException last = new IOException("connect");
            for (int way = 0; way < 3; way++) {             // cheap readers differ in which of these they accept
                BluetoothSocket s = null;
                try {
                    s = way == 0 ? d.createRfcommSocketToServiceRecord(SERIAL) : way == 1 ? d.createInsecureRfcommSocketToServiceRecord(SERIAL) : (BluetoothSocket) d.getClass().getMethod("createRfcommSocket", int.class).invoke(d, 1);
                    s.connect();
                    use(new Link(s.getInputStream(), s.getOutputStream(), s));
                    return "";
                } catch (IOException | ReflectiveOperationException e) { if (e instanceof IOException) last = (IOException) e; if (s != null) try { s.close(); } catch (IOException x) { /* never opened */ } }
            }
            throw last;
        });
    }

    @JavascriptInterface public void ask(int id, String command, int ms) { run(car, id, () -> { Link l = link; if (l == null) throw new IOException("closed"); return l.ask(command, ms); }); }

    @JavascriptInterface public void close() { car.execute(this::drop); }

    private void use(Link l) { link = l; a.awake(true); }

    private void drop() { Link l = link; link = null; if (l != null) l.close(); a.awake(false); }

    /* ---------- the three AI companies */
    @JavascriptInterface public String aiState() { return safe.state(); }

    @JavascriptInterface public void aiKey(int id, String who, String key) { run(ai, id, () -> { safe.put(who, key); return ""; }); }

    @JavascriptInterface public void aiPage(String who) { open(new Intent(Intent.ACTION_VIEW, Uri.parse(Ask.keyPage(who)))); }

    @JavascriptInterface public void ai(int id, String who, String what, String model, String body) {
        run(ai, id, () -> {
            Hold hold = new Hold();
            try {
                Network n = internet(hold);
                if (n == null) throw new IOException("net");
                Ask.Answer r = Ask.send(u -> (HttpURLConnection) n.openConnection(u), who, what, model, body, safe.get(who));
                return new JSONObject().put("status", r.status).put("body", r.body).toString();
            } finally { hold.free(); }
        });
    }

    private final class Hold { ConnectivityManager.NetworkCallback mine; void free() { if (mine != null) try { net.unregisterNetworkCallback(mine); } catch (RuntimeException e) { /* already let go */ } } }

    /** A network that really reaches the internet. While the phone sits on the reader's Wi-Fi, that is mobile data, and Android has to be asked for it. */
    private Network internet(Hold hold) throws InterruptedException {
        Network now = net.getActiveNetwork();               // the one Android uses itself, a VPN included; the reader's Wi-Fi is not taken, because it reaches nothing
        if (now != null && online(net.getNetworkCapabilities(now))) return now;
        for (int t : new int[]{NetworkCapabilities.TRANSPORT_VPN, NetworkCapabilities.TRANSPORT_WIFI, NetworkCapabilities.TRANSPORT_CELLULAR, NetworkCapabilities.TRANSPORT_ETHERNET}) { Network n = find(t, true); if (n != null) return n; }
        AtomicReference<Network> got = new AtomicReference<>();
        CountDownLatch ready = new CountDownLatch(1);
        ConnectivityManager.NetworkCallback c = new ConnectivityManager.NetworkCallback() {
            @Override public void onAvailable(Network n) { got.set(n); ready.countDown(); }
            @Override public void onUnavailable() { ready.countDown(); }
        };
        hold.mine = c;
        net.requestNetwork(new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_CELLULAR).addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), c, 9000);
        ready.await(10, TimeUnit.SECONDS);
        return got.get();
    }

    private Network find(int transport, boolean online) {
        for (Network n : net.getAllNetworks()) {
            NetworkCapabilities c = net.getNetworkCapabilities(n);
            if (c == null || !c.hasTransport(transport)) continue;
            if (!online) { if (!c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return n; }
            else if (online(c)) return n;
        }
        return null;
    }

    private static boolean online(NetworkCapabilities c) { return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED); }

    /* ---------- the phone */
    @JavascriptInterface public void settings(String which) { open(new Intent("wifi".equals(which) ? Settings.ACTION_WIFI_SETTINGS : Settings.ACTION_BLUETOOTH_SETTINGS)); }

    @JavascriptInterface public void share(String text) { open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)); }

    @JavascriptInterface public void copy(String text) { a.runOnUiThread(() -> ((ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("سيارتي", text))); }

    private void open(Intent i) { a.runOnUiThread(() -> { try { a.startActivity(i); } catch (RuntimeException e) { a.toast("ما في تطبيق بيفتح هاي الصفحة"); } }); }

    void end() { car.execute(this::drop); car.shutdown(); ai.shutdown(); }
}
