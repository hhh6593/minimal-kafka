package local.baramsurvivors;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.ComponentCallbacks2;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.Map;

/** Full-screen, landscape WebView on the game served from the APK (see LocalServer). */
public class MainActivity extends Activity {
    private static final String TAG = "BaramSurvivors";
    // A fixed port keeps the page's origin, and so its saved records, the same across launches.
    private static final int PORT = 47823;
    private static final String START_URL = "http://127.0.0.1:" + PORT + "/";

    private static LocalServer server;
    private static final int PICK_PACK = 7;

    private WebView web;
    private NativeMusic music;
    private long lastBack;
    // Renderer deaths (memory) seen lately: a WebView is rebuilt for each, up to a few a minute.
    private long goneAt;
    private int goneN;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            w.getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        try {
            if (server == null) {
                server = new LocalServer(getAssets(), new File(getFilesDir(), "pack"), PORT);
                server.start();
            }
        } catch (IOException e) {
            Log.e(TAG, "cannot start local server", e);
            server = null;
            Toast.makeText(this, "포트 " + PORT + "을 쓸 수 없습니다: " + e.getMessage(), Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        WebView.setWebContentsDebuggingEnabled(true);

        makeWeb();

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START_URL);
        if (savedInstanceState == null) checkPack();
    }

    // ---- (데이터 팩 2026-11-28) ----------------------------------------------------------------
    // The APK would pass 400 MB with every file in it, so the sounds go in a data pack
    // (BaramSurvivors_data.zip, made with the APK by tools/repack_apk.sh). The game plays without it,
    // silent; on start it asks for the pack until one with the APK's pack id is imported.

    /** The pack id this APK wants (assets/www/pack.json), or null when nothing was left out. */
    private String wantedPack() {
        try (InputStream in = getAssets().open("www/pack.json")) {
            return readId(in);
        } catch (IOException e) {
            return null;
        }
    }

    private static String readId(InputStream in) throws IOException {
        byte[] b = new byte[4096];
        int n, len = 0;
        while (len < b.length && (n = in.read(b, len, b.length - len)) > 0) len += n;
        String s = new String(b, 0, len, StandardCharsets.UTF_8);
        int i = s.indexOf("\"id\"");
        if (i < 0) return null;
        int a = s.indexOf('"', s.indexOf(':', i) + 1);
        int z = a < 0 ? -1 : s.indexOf('"', a + 1);
        return z < 0 ? null : s.substring(a + 1, z);
    }

    private String installedPack() {
        File f = new File(new File(getFilesDir(), "pack"), "pack.json");
        if (!f.isFile()) return null;
        try (InputStream in = new java.io.FileInputStream(f)) {
            return readId(in);
        } catch (IOException e) {
            return null;
        }
    }

    private void checkPack() {
        String want = wantedPack();
        if (want == null || want.equals(installedPack())) return;
        boolean old = installedPack() != null;
        new AlertDialog.Builder(this)
                .setTitle("데이터 팩 가져오기")
                .setMessage((old ? "이 버전에 맞는 새 데이터 팩이 필요합니다.\n" : "")
                        + "음악·효과음은 APK와 함께 받은 BaramSurvivors_data.zip 파일에 따로 들어 있습니다.\n"
                        + "파일을 골라 주세요. 없어도 소리 없이 플레이할 수 있습니다.")
                .setPositiveButton("파일 고르기", (d, w) -> pickPack())
                .setNegativeButton("나중에", null)
                .show();
    }

    @SuppressWarnings("deprecation")
    private void pickPack() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"});
        try {
            startActivityForResult(i, PICK_PACK);
        } catch (Exception e) {
            Toast.makeText(this, "파일 선택기를 열 수 없습니다", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_PACK || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        Toast.makeText(this, "데이터 팩을 푸는 중…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            String err = importPack(uri);
            runOnUiThread(() -> {
                if (err != null) {
                    new AlertDialog.Builder(this).setTitle("데이터 팩 오류").setMessage(err)
                            .setPositiveButton("다시 고르기", (d, w) -> pickPack())
                            .setNegativeButton("닫기", null).show();
                    return;
                }
                Toast.makeText(this, "데이터 팩을 넣었습니다", Toast.LENGTH_LONG).show();
                if (web != null) web.evaluateJavascript("location.reload()", null);
            });
        }, "baram-pack").start();
    }

    /** Unzips the chosen pack into filesDir/pack (via a temporary folder); null when it worked. */
    private String importPack(Uri uri) {
        File root = getFilesDir();
        File tmp = new File(root, "pack_tmp");
        File dst = new File(root, "pack");
        deleteTree(tmp);
        tmp.mkdirs();
        String tmpPath;
        try {
            tmpPath = tmp.getCanonicalPath() + File.separator;
        } catch (IOException e) {
            return e.getMessage();
        }
        byte[] buf = new byte[256 * 1024];
        int files = 0;
        try (InputStream raw = getContentResolver().openInputStream(uri);
             ZipInputStream z = new ZipInputStream(new BufferedInputStream(raw, 256 * 1024))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                File f = new File(tmp, e.getName());
                if (!f.getCanonicalPath().startsWith(tmpPath)) return "잘못된 파일 경로: " + e.getName();
                if (e.isDirectory()) { f.mkdirs(); continue; }
                File parent = f.getParentFile();
                if (parent != null) parent.mkdirs();
                try (OutputStream out = new FileOutputStream(f)) {
                    int n;
                    while ((n = z.read(buf)) > 0) out.write(buf, 0, n);
                }
                files++;
            }
        } catch (Exception ex) {
            deleteTree(tmp);
            return "파일을 풀 수 없습니다: " + ex.getMessage();
        }
        String got;
        try (InputStream in = new java.io.FileInputStream(new File(tmp, "pack.json"))) {
            got = readId(in);
        } catch (IOException ex) {
            got = null;
        }
        String want = wantedPack();
        if (got == null) {
            deleteTree(tmp);
            return "바람 서바이버 데이터 팩이 아닙니다 (pack.json 없음).";
        }
        if (want != null && !want.equals(got)) {
            deleteTree(tmp);
            return "이 APK와 다른 버전의 데이터 팩입니다.\n필요: " + want + "\n고른 파일: " + got;
        }
        deleteTree(dst);
        if (!tmp.renameTo(dst)) return "데이터 팩을 옮길 수 없습니다";
        if (server != null) server.setPack(dst);
        Log.i(TAG, "data pack " + got + ": " + files + " files");
        return null;
    }

    private static void deleteTree(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    /** The game's WebView, made at start and again after its renderer dies. */
    private void makeWeb() {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        // A game, not a document: no haptic buzz or overscroll glow when a finger drags.
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        if (Build.VERSION.SDK_INT >= 26) {
            web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        setContentView(web);
        hideSystemBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setSupportZoom(false);
        // The phone's font size setting would scale the game's text and push its windows apart.
        s.setTextZoom(100);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // The game's files come with the APK: never serve an older copy after an update.
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        // Music outside the WebView, so it never takes the audio focus (see NativeMusic).
        if (music == null) music = new NativeMusic(START_URL);
        web.addJavascriptInterface(music, "BaramMusic");
        // 「게임 끝내기」 in the town's 설정 (game.js #opt-exit): back in the town opens 설정 rather than leaving.
        web.addJavascriptInterface(new AppBridge(), "BaramApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // The game never leaves its own page.
                return !String.valueOf(request.getUrl()).startsWith(START_URL);
            }

            // (성능 점검 2 2026-11-28) The game's own files streamed from the APK here, without the loopback
            // socket (LocalServer.intercept); a ranged request (media) and anything else goes on to the server.
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                LocalServer s = server;
                Uri u = request.getUrl();
                if (s == null || u == null || !"GET".equals(request.getMethod())) return null;
                if (!"127.0.0.1".equals(u.getHost()) || u.getPort() != PORT) return null;
                Map<String, String> h = request.getRequestHeaders();
                if (h != null && (h.containsKey("Range") || h.containsKey("range"))) return null;
                return s.intercept(u.getPath());
            }

            // The page's renderer died (on a phone, mostly out of memory). Without this the
            // whole app was killed with it, and Samsung offered to remove the WebView update.
            // Instead: a new WebView on the same page; the hero's records are in its storage.
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.e(TAG, "renderer gone, crashed=" + (Build.VERSION.SDK_INT >= 26 && detail.didCrash()));
                if (view != web) return true;
                long now = SystemClock.uptimeMillis();
                goneN = now - goneAt < 60000 ? goneN + 1 : 1;
                goneAt = now;
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                web = null;
                if (goneN > 3) {
                    Toast.makeText(MainActivity.this, "메모리가 부족해 게임을 종료합니다", Toast.LENGTH_LONG).show();
                    finish();
                    return true;
                }
                makeWeb();
                web.loadUrl(START_URL);
                Toast.makeText(MainActivity.this, "메모리가 부족해 화면을 다시 불러왔습니다", Toast.LENGTH_LONG).show();
                return true;
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) {
            // In the background the hunt pauses and goes quiet (game.js __appPause).
            web.evaluateJavascript("window.__appPause&&__appPause(true)", null);
            web.onPause();
            web.pauseTimers();
        }
        if (music != null) music.hold(true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.resumeTimers();
            web.onResume();
            // Sound comes back; the hunt stays on its menu until the player resumes it.
            web.evaluateJavascript("window.__appPause&&__appPause(false)", null);
        }
        if (music != null) music.hold(false);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        // Back opens the game's menu or steps back through its screens (in the town, 설정 with its
        // 게임 끝내기); on the title, a second press within 1.5 seconds leaves the app.
        web.evaluateJavascript("window.__appBack?__appBack():false", value -> {
            if ("true".equals(value)) return;
            long now = SystemClock.uptimeMillis();
            if (now - lastBack < 1500) {
                finish();
                return;
            }
            lastBack = now;
            Toast.makeText(this, "한 번 더 누르면 종료합니다", Toast.LENGTH_SHORT).show();
        });
    }

    /** The page's way out: 설정's 「게임 끝내기」 (the progress is saved by the page first). */
    private final class AppBridge {
        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::finish);
        }
    }

    /**
     * (성능 점검 2 2026-11-28) The phone short of memory, or the app sent to the background: the page
     * halves its picture and effect budgets for two minutes and lets go of what it is not drawing
     * (game.js __appTrim) — before the system kills the renderer for it.
     */
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (web != null && level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) {
            web.evaluateJavascript("window.__appTrim&&__appTrim(" + level + ")", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (music != null) music.release();
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
