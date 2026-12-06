package com.luckypatch.game;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

/**
 * The whole app: one full-screen WebView that runs the game.
 *
 * It always opens the LIVE game from GAME_URL, so testers get every update
 * the next time they open the app. If there's no internet, each file is served
 * from the copy bundled in assets/www instead. Both come from the same web
 * address, so saved progress is shared between online and offline play.
 */
public class MainActivity extends Activity {
    static final String GAME_URL = "https://codename-jamo.github.io/lucky-patch/";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#14240f"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                 // saves (localStorage)
        s.setMediaPlaybackRequiresUserGesture(false); // sound effects
        s.setAllowFileAccess(true);
        s.setTextZoom(100);                           // ignore system font scaling for the game UI
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);    // always ask for the newest files
        web.setWebViewClient(new LiveOrBundledClient());
        web.addJavascriptInterface(new AppBridge(), "AndroidApp");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        hideSystemBars();
        web.loadUrl(GAME_URL);
    }

    /** Lets the game open web pages (like the feedback form) in the phone's browser. */
    private class AppBridge {
        @JavascriptInterface
        public void openExternal(String url) {
            if (url != null && url.startsWith("https://")) openInBrowser(Uri.parse(url));
        }
    }

    private void openInBrowser(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) { /* no browser installed */ }
    }

    /** Fetches game files from the web; falls back to the bundled copy when offline. */
    private class LiveOrBundledClient extends WebViewClient {
        // Any link that leaves the game opens in the phone's browser instead.
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            if (req.getUrl().toString().startsWith(GAME_URL)) return false;
            openInBrowser(req.getUrl());
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            String url = req.getUrl().toString();
            if (!url.startsWith(GAME_URL) || !"GET".equals(req.getMethod())) return null;
            String path = req.getUrl().getPath();
            path = path == null ? "" : path.substring(Math.min(path.length(), "/lucky-patch/".length()));
            if (path.isEmpty() || path.endsWith("/")) path += "index.html";
            String mime = mimeFor(path);
            // 1) try the live site
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(4000);
                c.setReadTimeout(8000);
                c.setUseCaches(false);
                c.setRequestProperty("Cache-Control", "no-cache");
                if (c.getResponseCode() == 200) {
                    return withHeaders(new WebResourceResponse(mime, "UTF-8", c.getInputStream()));
                }
                c.disconnect();
            } catch (Exception ignored) { /* offline: use the bundled copy */ }
            // 2) offline (or the file isn't online yet): bundled copy
            try {
                InputStream in = getAssets().open("www/" + path);
                return withHeaders(new WebResourceResponse(mime, "UTF-8", in));
            } catch (Exception e) {
                return null;
            }
        }
    }

    private static WebResourceResponse withHeaders(WebResourceResponse r) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        r.setResponseHeaders(h);
        return r;
    }

    private static String mimeFor(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private void hideSystemBars() {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    // Back button: let the game close its menu first; otherwise save and leave.
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.androidBack ? window.androidBack() : false", result -> {
            if (!"true".equals(result)) MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.Game && Game.save()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
