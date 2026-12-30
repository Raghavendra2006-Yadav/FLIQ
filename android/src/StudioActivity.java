package com.raghavendra.fliq.studio;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public final class StudioActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int PICK = 71;
    private WebView editor;
    private ExportBridge exports;
    private ValueCallback<Uri[]> selection;
    private boolean multiple;

    @Override @SuppressLint("SetJavaScriptEnabled")
    public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout surface = new FrameLayout(this);
        surface.setBackgroundColor(0xff19191b);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            surface.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets pad = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        editor = new WebView(this);
        editor.setBackgroundColor(0xff19191b);
        surface.addView(editor, new FrameLayout.LayoutParams(-1, -1));
        setContentView(surface);
        WebSettings settings = editor.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        editor.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri url = r.getUrl();
                String path = url.getPath();
                if ("https".equals(url.getScheme()) && !HOST.equals(url.getHost()) && !r.isForMainFrame()
                        && path != null && path.matches("/fliq/v1/(jobs(/[0-9a-f-]{36})?|status|templates)")) {
                    return null;
                }
                if ("https".equals(url.getScheme()) && HOST.equals(url.getAuthority())
                        && "GET".equals(r.getMethod()) && path != null
                        && path.matches("/(index[.]html|[a-z]+[.]js|style[.]css|fonts/[A-Za-z0-9_]+[.]ttf|img/[a-z]+[.]png|vendor/(vision_bundle[.]mjs|mux[.]js|[a-z-]+[.]woff2|face[.]task|magic[.]tflite|lite[.]tflite|portrait[.]tflite|wasm/vision_wasm_(nosimd_)?internal[.](js|wasm)))")) {
                    String mime = (path.endsWith(".js") || path.endsWith(".mjs")) ? "application/javascript" :
                            path.endsWith(".wasm") ? "application/wasm" :
                            path.endsWith(".woff2") ? "font/woff2" :
                            (path.endsWith(".task") || path.endsWith(".tflite")) ? "application/octet-stream" :
                            path.endsWith(".css") ? "text/css" :
                            path.endsWith(".ttf") ? "font/ttf" :
                            path.endsWith(".png") ? "image/png" : "text/html";
                    try {
                        InputStream stream = getAssets().open(path.substring(1));
                        Map<String,String> headers = new HashMap<>();
                        headers.put("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob: https:; media-src blob: data:; "
                                + "style-src 'self' 'unsafe-inline'; font-src 'self' blob:; "
                                + "img-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-src 'none'");
                        headers.put("X-Content-Type-Options", "nosniff");
                        boolean binary = mime.startsWith("image/") || mime.startsWith("font/") || mime.equals("application/wasm") || mime.equals("application/octet-stream");
                        return new WebResourceResponse(mime, binary ? null : "UTF-8", 200, "OK", headers, stream);
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, null);
            }
        });
        editor.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (selection != null) selection.onReceiveValue(null);
                selection = callback;
                multiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                boolean image = false, video = false, audio = false;
                for (String type : params.getAcceptTypes()) {
                    if (type != null && type.startsWith("audio/")) audio = true;
                    if (type != null && type.startsWith("image/")) image = true;
                    if (type != null && type.startsWith("video/")) video = true;
                }
                if ((image || video) && Build.VERSION.SDK_INT >= 33) {
                    Intent picker = new Intent(MediaStore.ACTION_PICK_IMAGES).setType(video ? "video/*" : "image/*");
                    if (multiple) picker.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX,
                            Math.min(100, MediaStore.getPickImagesMaxLimit()));
                    if (multiple && Build.VERSION.SDK_INT >= 35)
                        picker.putExtra(MediaStore.EXTRA_PICK_IMAGES_IN_ORDER, true);
                    try {
                        startActivityForResult(picker, PICK);
                        return true;
                    } catch (RuntimeException unavailable) { /* fall back to DocumentsUI */ }
                }
                Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(video ? "video/*" : image ? "image/*" : audio ? "audio/*" : "*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try {
                    startActivityForResult(open, PICK);
                } catch (RuntimeException unavailable) {
                    selection.onReceiveValue(null);
                    selection = null;
                    Toast.makeText(StudioActivity.this, "No system file picker available.", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        exports = new ExportBridge(this);
        editor.addJavascriptInterface(exports, "FliqDevice");
        editor.loadUrl("https://" + HOST + "/index.html");
    }

    private void accept(ArrayList<Uri> files, Uri uri) {
        if (uri != null && "content".equals(uri.getScheme()) && !files.contains(uri)
                && files.size() < (multiple ? 100 : 1)) files.add(uri);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK || selection == null) return;
        ArrayList<Uri> files = new ArrayList<>();
        if (result == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) for (int i=0; i<clip.getItemCount(); i++) {
                accept(files, clip.getItemAt(i).getUri());
            }
            accept(files, data.getData());
        }
        ValueCallback<Uri[]> cb = selection;
        selection = null;
        cb.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
    }

    @Override public void onBackPressed() {
        editor.evaluateJavascript("typeof fliqBack==='function' && fliqBack()", value -> {
            if (!"true".equals(value)) moveTaskToBack(true);
        });
    }

    @Override protected void onDestroy() {
        if (selection != null) selection.onReceiveValue(null);
        if (exports != null) exports.abort();
        if (editor != null) {
            editor.removeJavascriptInterface("FliqDevice");
            ((FrameLayout)editor.getParent()).removeView(editor);
            editor.destroy();
        }
        super.onDestroy();
    }
}
