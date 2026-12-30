package com.raghavendra.fliq.studio;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.MediaStore.MediaColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.*;
import java.util.ArrayList;
import java.util.Locale;

/** Only publishes bytes from the bundled editor, never reads an arbitrary URI. */
public final class ExportBridge {
    private final Activity activity;
    private final ContentResolver resolver;
    private final ArrayList<Uri> images = new ArrayList<>();
    private Uri pending;
    private OutputStream stream;
    private boolean picture, video, project;
    private long remaining;
    private final long maxBytes = 300L * 1024 * 1024;

    ExportBridge(Activity activity) {
        this.activity = activity;
        resolver = activity.getContentResolver();
    }

    private String shareText = "";
    @JavascriptInterface public synchronized void setCaption(String value) {
        shareText = value != null && value.length() <= 2200 ? value : "";
    }
    @JavascriptInterface public void reminder(String caption, long when) {
        activity.runOnUiThread(() -> {
            Intent calendar = new Intent(Intent.ACTION_INSERT, android.provider.CalendarContract.Events.CONTENT_URI)
                .putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME, when)
                .putExtra(android.provider.CalendarContract.EXTRA_EVENT_END_TIME, when + 900000L)
                .putExtra(android.provider.CalendarContract.Events.TITLE, "Share FLIQ carousel")
                .putExtra(android.provider.CalendarContract.Events.DESCRIPTION, caption);
            try { activity.startActivity(calendar); }
            catch (ActivityNotFoundException ex) {
                Toast.makeText(activity, "Install a calendar to add reminders.", Toast.LENGTH_SHORT).show();
            }
        });
    }

    @JavascriptInterface public synchronized void reset() {
        shareText = "";
        abort();
        images.clear();
    }

    @JavascriptInterface public synchronized boolean begin(String name, String type, long size) {
        if (stream != null || size <= 0 || size > maxBytes || type == null || name == null) return false;
        String extension;
        switch (type) {
            case "video/mp4": extension = ".mp4"; break;
            case "video/webm": extension = ".webm"; break;
            case "image/jpeg": extension = ".jpg"; break;
            case "image/png": extension = ".png"; break;
            case "application/zip": extension = ".zip"; break;
            case "application/octet-stream": extension = ".fliq"; break;
            default: return false;
        }
        if (!name.toLowerCase(Locale.ROOT).endsWith(extension)) return false;
        String stem = name.substring(0, name.length()-extension.length())
                .replaceAll("[^\\p{L}\\p{N} _-]", "_").trim();
        if (stem.length() > 68) stem = stem.substring(stem.length()-68);
        if (stem.isEmpty()) stem = "FLIQ";
        project = extension.equals(".fliq");
        picture = type.startsWith("image/");
        video = type.startsWith("video/");
        String folder = video ? Environment.DIRECTORY_MOVIES : picture ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS;
        Uri collection = video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : picture ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI :
                MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaColumns.DISPLAY_NAME, stem + extension);
            values.put(MediaColumns.MIME_TYPE, type);
            values.put(MediaColumns.RELATIVE_PATH, folder + "/FLIQ/");
            values.put(MediaColumns.IS_PENDING, 1);
            pending = resolver.insert(collection, values);
            if (pending == null) return false;
            OutputStream out = resolver.openOutputStream(pending, "w");
            if (out == null) throw new IOException("Storage unavailable");
            stream = new BufferedOutputStream(out, 65536);
            remaining = size;
            return true;
        } catch (Exception problem) {
            abort();
            return false;
        }
    }

    @JavascriptInterface public synchronized boolean chunk(String data) {
        if (stream == null || data == null || data.length() > 131072) return false;
        try {
            byte[] bytes = Base64.decode(data, Base64.NO_WRAP);
            if (bytes.length > remaining) throw new IOException("Wrong size");
            stream.write(bytes);
            remaining -= bytes.length;
            return true;
        } catch (Exception problem) {
            abort();
            return false;
        }
    }

    @JavascriptInterface public synchronized boolean finish() {
        if (stream == null || remaining != 0) {
            abort();
            return false;
        }
        try {
            stream.close();
            stream = null;
            ContentValues done = new ContentValues();
            done.put(MediaColumns.IS_PENDING, 0);
            if (resolver.update(pending, done, null, null) < 1) throw new IOException("Cannot publish file");
            if ((picture || video || project) && images.size() < 20) images.add(pending);
            pending = null;
            return true;
        } catch (Exception problem) {
            abort();
            return false;
        }
    }

    @JavascriptInterface public synchronized void abort() {
        if (stream != null) {
            try { stream.close(); } catch (Exception ignored) { }
            stream = null;
        }
        if (pending != null) {
            try { resolver.delete(pending, null, null); } catch (Exception ignored) { }
            pending = null;
        }
        remaining = 0;
    }

    @JavascriptInterface public synchronized boolean share() { return send(null); }

    @JavascriptInterface public synchronized boolean social(String destination) {
        if (project) return false;
        if ("instagram".equals(destination)) return send("com.instagram.android");
        if ("tiktok".equals(destination)) return send("com.zhiliaoapp.musically");
        return false;
    }

    private boolean send(String destination) {
        if (images.isEmpty()) return false;
        ArrayList<Uri> selected = new ArrayList<>(images);
        boolean isVideo = video, isProject = project;
        String caption = shareText;
        shareText = "";
        activity.runOnUiThread(() -> {
            boolean multi = selected.size() > 1;
            Intent send = new Intent(multi ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
            send.setType(isProject ? "application/octet-stream" : isVideo ? "video/*" : "image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            ClipData clip = ClipData.newRawUri("FLIQ", selected.get(0));
            for (int i=1; i<selected.size(); i++) clip.addItem(new ClipData.Item(selected.get(i)));
            send.setClipData(clip);
            if (!isProject && !isVideo && !caption.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, caption);
            if (multi) send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, selected);
            else send.putExtra(Intent.EXTRA_STREAM, selected.get(0));
            try {
                if (destination != null) {
                    try {
                        activity.startActivity(new Intent(send).setPackage(destination));
                        return;
                    } catch (RuntimeException unavailable) {
                        Toast.makeText(activity, "Choose a compatible app to share.", Toast.LENGTH_SHORT).show();
                    }
                }
                activity.startActivity(Intent.createChooser(send, isProject ? "Share editable project" : "Share your carousel"));
            } catch (RuntimeException ex) {
                Toast.makeText(activity, "File saved. No sharing app available.", Toast.LENGTH_LONG).show();
            }
        });
        return true;
    }
}
