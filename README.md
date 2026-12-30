# FLIQ Studio 4.0

A local photo, collage and carousel editor. The Android build includes its editor, fonts, sample images, portrait model and video tools. Editing and AI run on the device without an account or subscription. Exports have no watermark. Android requests network access for optional peer editing and explicitly connected servers.

[Feature checklist and limitations](FEATURES.md) · [Optional server setup](server/README.md)

## Android and migration

Use Android 10 or later with a current Android System WebView. Studio 4.0 keeps the Studio app ID and can update 2.0 and 3.0 when signed with the same key. Compared with 1.0, Studio has a separate app ID (`com.raghavendra.fliq.studio`) and signing identity. It installs alongside FLIQ 1.0. To bring a project across, tap the title in 1.0, choose **Download project**, then **Open project** in Studio and select the saved `.fliq` file. Keep the original app until you have verified your drafts. A backup contains the active design and imported media used in its layers. It does not transfer every saved copy, unused upload or favorite.

## Photo story

1. Tap the orange logo and choose **Create with up to 100 photos**. If the system picker caps the selection earlier, choose **Add** in the preview to complete the set. Reorder shows thumbnails in the order received from the picker. Tap two to swap or use Reverse.
2. Pick a style, spacing, slide count and ratio. A set of 100 pictures fits on 10–20 slides. Seamless shifts frame boundaries across consecutive slides. Other styles include Zine, Scrapbook, Booth, Instant, Album, Film, Mono, Clean and Rounded. Swipe through the preview before choosing **Use layout**.
3. Pinch inside a picture to zoom its crop. Adjust controls the position in the frame. The slide menu can move slides left and right. Try **My layouts** to turn a design into a reusable personal template.
4. FLIQ stores the source on this device when space permits and keeps a normalized working copy up to 2048 px for batches or 2800 px for smaller sets. Backups contain working copies. Keep your originals separately.
5. Open **AI stories** for Best shots, Duplicates, Year recap, Travel diary, Poster and AI layout. Review the picks before applying. Use **Remix** in the batch preview for a different order and layout.
6. Tap a photo and choose **Adjust → Remove object / Make sticker**. Tap a subject, brush or erase the mask, then preview Remove, Cutout or Sticker. Removal uses nearby pixels and can leave artifacts. See **Suggest stickers** for scene-based suggestions.
7. **Projects → Recover earlier edits** restores one of the previous ten edits on this device. **Export → Caption & schedule** saves a caption and time or opens a calendar event on Android. Scheduled publishing requires configuring the optional companion.

## Editing

Tap the orange FLIQ logo to reopen Studio home.

- **Auto layout from photos** keeps the selected order. Choose 1–100 pictures and adjust the number of slides, spacing, aspect ratio and paper color. It chooses a sequence of grids that reduces cropping. The suggested paper color is sampled from your pictures. Each frame stays editable.
- **Templates** includes 1,011 editable choices. These include 27 original designs, 216 earlier variations and 768 combinations from 16 new themes, four covers and 12 layouts. Search, filter or tap a heart to save a favorite. Add photos fills frames in order. Check for unused sample frames before export.
- **AI portrait** opens Cutout. The local MediaPipe selfie segmenter estimates masks for a person, hair and clothing. Try Lens blur, Color pop, Studio background, Hair tint and Outfit tint. Hold the original to compare. Apply, add a new layer or save the processed image as a PNG. Cutouts preserve transparency. For a person-aware crop, select a photo and choose **Adjust → AI · Center person**. Check fine hair, fingers, clothing and group portraits before sharing.
- **Photo treatments** include Golden hour, Instant film, Disposable, Flash, Auto light, Noir, Soft glow and Dusk. Golden hour, Instant film and Disposable use a person mask to ease the color and grain effect on people. Flash, Auto light, Noir, Soft glow and Dusk use standard image processing.
- **Layers** support movement across slide boundaries, rotation, cropping, frames, shape masks, text outlines and highlights. Elements includes eight emoji packs. Their appearance depends on the device font.
- **AI templates** uses a local image classifier on the first picture. It suggests a theme with its own editable heading, sticker, fonts and colors. It does not generate new images or infer a precise location.
- **Adjust → AI split** creates separate person and background layers. Hidden background areas are approximated from nearby pixels. **Text behind** places editable text between the original and a cutout. In Effects studio try Gems (face landmarks), Motion, Paper, Night flash, Sticker or Sunset.
- **Brand kit** stores palettes, typefaces and logos on this device. Apply a kit to a design or place a logo on every slide. Use Background for linear and radial gradients. Elements adds 12 overlays. Adjust the blend mode and opacity in layer editing.
- **Video** adds layers with trim, speed and looping preview. Try short H.264 MP4 files up to 80 MB each. Copies of one source share playback. Use distinct imports for independent timing.
- **Feed grid** splits one picture into three columns and 1–4 rows. Choose square, 3:4 or 4:5 tiles. Adjust the crop and post the numbered tiles starting at 01, the bottom right. Pinned posts and profile cropping may change the result.
- **My projects** saves local copies. Auto-save stores the current design in IndexedDB. Download backups before clearing app data or switching devices. Large projects can run into memory or storage limits.

## Export

- Choose JPG or PNG for numbered slides, a single still or a panorama of up to 12 slides. A carousel can have up to 20 slides. Choose 1080 px wide, 2160 px wide or 3840 px on the longest edge. The single-photo Source option includes color edits at the stored dimensions and omits text, frames and layout crops. Canvas limits apply. Videos become stills in these exports.
- Motion export offers one slide, a continuous swipe or a slideshow, 1–30 seconds at 720 or 1080 px wide. The WebCodecs path writes H.264 MP4 at 24 fps. Sound is optional. Select a clip track or local audio file for that export. Codec availability varies by device. Real-time recording can fall back to WebM and frame rate depends on the device. Keep Studio open during rendering.
- Android saves images to `Pictures/FLIQ`, videos to `Movies/FLIQ`, and ZIP and project files to `Download/FLIQ`. The Android share sheet opens when you request sharing.

## Project review

Comments and resolution state travel inside editable project copies. Only share them with people who should receive the project's source media. Instagram and TikTok actions ask Android to launch a compatible target with the exported images. Posting requires confirmation in the receiving app.

**Live editing** is experimental. Open the same design on both devices. On a trusted Wi-Fi network, create a private invitation in Review, paste it on the second device, and send the answer back. The invitation contains local network details and expires after four minutes. Both editors must keep the project open. Only existing-layer adjustments, captions, colors and review notes sync. Layer additions, reordering, slide count changes or new source pictures end the session. Use file sharing for these changes. Concurrent changes to one field can overwrite each other.

There is no central storage or connection relay. WebView support and Wi-Fi isolation can prevent pairing. The isolated build runner verified synchronization messages with a test transport. It had no usable network interface for WebRTC pairing. Physical Android pairing and system integrations still require device testing.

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
node tests/publisher.cjs
bash android/build.sh
```

Output is `android/out/FLIQ-4.0.apk`. The first build creates a private signing key under `~/.local/share/fliq-studio-signing`. Set FLIQ_KEY_DIR to an absolute private directory to use a different location. Back up the key and password securely outside this repository. Updates require the same signing identity.

For browser integration tests after building, install Playwright and ffmpeg with libx264, then supply a path to an H.264-capable Chromium.

```sh
npm install --no-save --package-lock=false playwright
export CHROME_BIN=/path/to/chrome
node tests/studio.cjs
PHOTO_TEST=1 node tests/studio.cjs
PRO_TEST=1 node tests/studio.cjs
CREATIVE_TEST=1 node tests/studio.cjs
LIVE_TEST=1 TEST_SYNC_ONLY=1 node tests/studio.cjs
# On a network-capable runner, test peer connections
LIVE_TEST=1 node tests/studio.cjs
```

The test uses staged Android assets, a local test server and a mock native bridge. It checks template selection, portrait inference, cutout alpha, PNG, numbered slides, grid tiles, saved projects, MP4, backup restore, auto layout and the MediaRecorder fallback. It writes examples to a temporary directory.

### Physical device checklist

1. Launch in airplane mode. Go to **Studio home → Help → Check this device** to check draft storage, PNG rendering, segmentation and video encoder support.
2. Pick photos and video through Android, adjust framing, trim the video, rotate the screen and test the keyboard and back button.
3. Relaunch and check the draft. Export and reopen a .fliq backup.
4. Inspect the actual files in Gallery, Movies and Downloads. Test the share sheet with a multi-photo carousel and a video.

The browser test and built-in checks do not verify Android picker, MediaStore or share sheet behavior on physical hardware.

## Credits

FLIQ is an independent implementation with original templates and AI-generated sample photos. Font licenses are in `dist/fonts/`. The asset script bundles MediaPipe Tasks Vision and the selfie multiclass model, face landmarker, Magic Touch interactive segmenter and EfficientNet Lite0 from Google, plus mp4-muxer and 12 additional Fontsource families. Runtime license files are included in the generated vendor directory. No SCRL source code or paid template assets are included.
