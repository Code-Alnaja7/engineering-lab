package com.codealnaja7.sayyarti;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

/** One window that shows the screens from the assets folder. The page itself has no internet: only Bridge can reach a reader or one of the three AI companies. */
public final class MainActivity extends Activity {
    private WebView web;
    private Bridge bridge;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(0xFF05201A);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setBlockNetworkLoads(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() { @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; } });
        bridge = new Bridge(this);
        web.addJavascriptInterface(bridge, "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    void done(int id, boolean ok, String text) {
        String call = "nativeDone(" + id + "," + ok + "," + JSONObject.quote(text) + ")";
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(call, null); });
    }

    void awake(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }

    void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_SHORT).show(); }

    void askBluetooth() { runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, 1)); }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] answers) { bridge.bluetoothAnswer(answers.length > 0 && answers[0] == PackageManager.PERMISSION_GRANTED); }

    @SuppressWarnings("deprecation") @Override public void onBackPressed() { web.evaluateJavascript("appBack()", r -> { if (!"true".equals(r)) finish(); }); }

    @Override protected void onDestroy() { bridge.end(); web.destroy(); web = null; super.onDestroy(); }
}
