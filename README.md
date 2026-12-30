# FLIQ Studio 2.0

A local photo, collage and carousel editor. The Android build includes its editor, fonts, sample images, portrait model and video tools. No account, subscription, watermark or internet permission is required.

## Android and migration

Use Android 10 or later with a current Android System WebView. Studio has a new app ID (`com.raghavendra.fliq.studio`) and signing identity. It installs alongside FLIQ 1.0. To bring a project across, tap the title in 1.0, choose **Download project**, then **Open project** in Studio and select the saved `.fliq` file. Keep the original app until you have verified your drafts. A backup contains the active design and imported media used in its layers. It does not transfer every saved copy, unused upload or favorite.

## Editing

Tap the orange FLIQ logo to reopen Studio home.

- **Auto layout from photos** keeps the selected order. Choose 1–40 pictures and adjust the number of slides, spacing, aspect ratio and paper color. It chooses a sequence of grids that reduces cropping. The suggested paper color is sampled from your pictures. Each frame stays editable.
- **Templates** includes 27 original designs and 216 variants from 18 themes × 12 layout sequences. Search, filter or tap a heart to save a favorite. Add photos fills frames in order. Check for unused sample frames before export.
- **AI portrait** opens Cutout. The local MediaPipe selfie segmenter estimates masks for a person, hair and clothing. Try Lens blur, Color pop, Studio background, Hair tint and Outfit tint. Hold the original to compare. Apply, add a new layer or save the processed image as a PNG. Cutouts preserve transparency. For a person-aware crop, select a photo and choose **Adjust → AI · Center person**. Check fine hair, fingers, clothing and group portraits before sharing.
- **Photo treatments** include Golden hour, Instant film, Disposable, Flash, Auto light, Noir, Soft glow and Dusk. These use image processing. They are independent of the segmentation model.
- **Layers** support movement across slide boundaries, rotation, cropping, frames, shape masks, text outlines and highlights. Elements includes eight emoji packs. Their appearance depends on the device font.
- **Video** adds silent layers with trim, speed and looping preview. Try short H.264 MP4 files up to 80 MB each. Copies of one source share playback. Use distinct imports for independent timing.
- **Feed grid** splits one picture into three columns and 1–4 rows. Choose square, 3:4 or 4:5 tiles. Adjust the crop and post the numbered tiles starting at 01, the bottom right. Pinned posts and profile cropping may change the result.
- **My projects** saves local copies. Auto-save stores the current design in IndexedDB. Download backups before clearing app data or switching devices. Large projects can run into memory or storage limits.

## Export

- Choose JPG or PNG for numbered slides, a single still or a panorama of up to 12 slides. A carousel can have up to 20 slides at 1080 px per slide. Videos become stills in these exports.
- Motion export offers one slide, a continuous swipe or a slideshow, 1–30 seconds at 720 or 1080 px wide. The WebCodecs path writes silent H.264 MP4 at 24 fps. Real-time recording can fall back to WebM and frame rate depends on the device. Keep Studio open during rendering.
- Android saves images to `Pictures/FLIQ`, videos to `Movies/FLIQ`, and ZIP and project files to `Download/FLIQ`. The Android share sheet opens when you request sharing.

## Local web build

Run the asset step before serving or publishing `dist/`. It downloads pinned model, WASM and muxer dependencies, checks their SHA-256 digests and caches them. Use Linux with bash, curl, tar and coreutils.

```sh
bash scripts/vendor.sh
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080. Use HTTPS for remote hosting. Serve .mjs as JavaScript and .wasm as application/wasm. No API key is required.

## Android build and tests

Install JDK 21, Node.js 20+, OpenSSL, zip, unzip, Android SDK Platform 35 and Build Tools 35.0.0 on Linux. Set ANDROID_HOME to the SDK. The build runs the asset step above, stages the editor, compiles the Java shell, signs the APK and verifies it.

```sh
node tests/check.cjs
node tests/android.cjs
bash android/build.sh
```

Output is `android/out/FLIQ-2.0.apk`. The first build creates a private signing key under `~/.local/share/fliq-studio-signing`. Set FLIQ_KEY_DIR to an absolute private directory to use a different location. Back up the key and password securely outside this repository. Updates require the same signing identity.

For browser integration tests after building, install Playwright and ffmpeg with libx264, then supply a path to an H.264-capable Chromium.

```sh
npm install --no-save --package-lock=false playwright
CHROME_BIN=/path/to/chrome node tests/studio.cjs
```

The test uses staged Android assets, a local test server and a mock native bridge. It checks template selection, portrait inference, cutout alpha, PNG, numbered slides, grid tiles, saved projects, MP4, backup restore, auto layout and the MediaRecorder fallback. It writes examples to a temporary directory.

### Physical device checklist

1. Launch in airplane mode. Go to **Studio home → Help → Check this device** to check draft storage, PNG rendering, segmentation and video encoder support.
2. Pick photos and video through Android, adjust framing, trim the video, rotate the screen and test the keyboard and back button.
3. Relaunch and check the draft. Export and reopen a .fliq backup.
4. Inspect the actual files in Gallery, Movies and Downloads. Test the share sheet with a multi-photo carousel and a video.

The browser test and built-in checks do not verify Android picker, MediaStore or share sheet behavior on physical hardware.

## Credits

FLIQ is an independent implementation with original templates and AI-generated sample photos. Font licenses are in `dist/fonts/`. The asset script bundles MediaPipe Tasks Vision and the selfie multiclass model from Google, plus mp4-muxer. Runtime license files are included in the generated vendor directory. No SCRL source code or paid template assets are included.
