# FLIQ

FLIQ is a browser-based photo editor for swipeable carousels, panoramas and collages. It renders each slide on a canvas, with no subscription check or watermark.

## Run locally

Serve the dist folder with a static HTTP server.

```sh
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080. On Windows, use `py` instead of `python3`. For a hosted deployment, publish the contents of `dist/` on an HTTPS static web host. No build step or API key is needed.

## Editing

1. Pick one of 27 templates or create a blank project from the title menu. For an adjustable grid, choose **Grid → Make your own grid**.
2. Use **Add photos** to fill frames from left to right. Extra photos go on new slides, up to 20. Check for unused sample frames before export.
3. Tap a layer to select it. Drag it across boundaries, resize from a corner, or open **Adjust** for crop, color, rotation and filters. Double-tap a photo to replace it. On a phone, swipe an unselected photo to scroll.
4. Use **Preview** to check individual slides. Export one JPG or PNG, a ZIP of numbered slides, or one continuous image for up to 12 slides. Unzip first and select images in numeric order in Instagram.

## Project data

One active project and imported photos are retained in IndexedDB in the current browser profile. Clearing site data removes them. Download an editable `.fliq` backup from the title menu before changing projects or devices. Backups include imported photos used on the canvas. There is no cloud sync. Photos may be downscaled for memory use. Try JPG, PNG or WebP if a camera format is unsupported.

## Implementation

- `dist/art.js` defines layouts, coordinates and rendering.
- `dist/app.js` manages gestures, layers, history, persistence, import and export.
- `dist/ui.js` contains icons, navigation and dialog helpers.
- `dist/style.css` adapts the workspace for desktop and phone screens.

Run `node tests/check.cjs` with Node.js 20+ for layout and ZIP checks.

Sample photos are AI-generated examples. Font license files are in `dist/fonts/`. FLIQ is an independent implementation. It does not include SCRL source code or premium template files.

## FLIQ for Android

The Android app bundles the editor, fonts, templates and sample photos in the APK. Use Android 10 or later and a current Android System WebView. It requests no internet or broad storage permission. The system picker provides selected pictures, and MediaStore saves results to Pictures/FLIQ. Projects and ZIP exports go to Download/FLIQ. The share sheet opens only when you choose **Save & share**.

### Build

On Linux, install JDK 21, Node.js 20+, OpenSSL, zip, unzip, Android SDK Platform 35 and Build Tools 35.0.0. Set ANDROID_HOME to your SDK directory and run these commands from the repository root.

```sh
node tests/check.cjs
node tests/android.cjs
bash android/build.sh
```

The script stages the web editor into APK assets, compiles the Android shell and signs and verifies `android/out/FLIQ-1.0.apk`. A first build generates a signing key under `~/.local/share/fliq-signing`. To use another directory, set FLIQ_KEY_DIR to an absolute private path. Keep those files private and backed up. A build signed with a different key cannot update the installed app in place. Export a .fliq backup before uninstalling.

### Device smoke test

- Start in airplane mode and confirm the template gallery and canvas load.
- Choose photos with the system picker, replace one frame and relaunch to confirm draft recovery.
- Export a three-slide JPG carousel and check Pictures/FLIQ for three numbered files. Repeat with PNG and preview a shared carousel.
- Download a ZIP and an editable project. Reopen the project through the title menu.
- Check the keyboard while editing text, screen rotation and back navigation.

The Node.js Android test uses a mock JavaScript bridge. Hardware and Android system interactions require a device or emulator.
