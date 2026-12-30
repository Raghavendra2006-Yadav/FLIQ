#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache dist/vendor
get_asset() {
  if ! echo "$2  .cache/$1" | sha256sum --check --status 2>/dev/null; then
    curl -fLsS --retry 2 --max-time 240 "$3" -o ".cache/$1"
    echo "$2  .cache/$1" | sha256sum --check
  fi
}
get_asset portrait.tflite c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0 https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite
get_asset ai.tgz 22394f64b4ad92d1e97a586ea08002d73735a390b726af40beac9bb3b0cc6563 https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.22-rc.20250304.tgz
get_asset mp4.tgz 5f6c7bae9ad005b32f7fab99268326fe767d7da23e0bb03798c9139861317162 https://registry.npmjs.org/mp4-muxer/-/mp4-muxer-5.2.2.tgz
cp .cache/portrait.tflite dist/vendor/
tar -xzf .cache/ai.tgz -C dist/vendor --strip-components=1 package/vision_bundle.mjs --wildcards 'package/wasm/*'
tar -xOf .cache/mp4.tgz package/build/mp4-muxer.js > dist/vendor/mux.js
tar -xOf .cache/mp4.tgz package/LICENSE > dist/vendor/mux-license.txt
cp scripts/Apache-2.0.txt dist/vendor/mediapipe-license.txt

get_asset face.task 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
get_asset lite.tflite bc2ffe19c1118de0c0c2a9088992da5589722656e0fba81421385300a4a34b16 https://storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite0/int8/1/efficientnet_lite0.tflite
get_asset abril-fatface.tgz 526cbee63f682b1a53d4343f2812de6e28cce9e54bbd7d028805bcb204390901 https://registry.npmjs.org/@fontsource/abril-fatface/-/abril-fatface-5.2.5.tgz
get_asset anton.tgz 72502e88cb39b2300d13208149557eb551382829f5a9d29aa727c4643b2c04c4 https://registry.npmjs.org/@fontsource/anton/-/anton-5.2.5.tgz
get_asset bangers.tgz dae3da1e6e47943c60a1bf3fc9dcb2d1ca0916b0560ccfefa7b7d1f7bca3303f https://registry.npmjs.org/@fontsource/bangers/-/bangers-5.2.5.tgz
get_asset cormorant-garamond.tgz 5d1944d913c000cc94adf743c265f866c1668bd50eba5a6a0bb9ce65650ab2e8 https://registry.npmjs.org/@fontsource/cormorant-garamond/-/cormorant-garamond-5.2.5.tgz
get_asset dancing-script.tgz b2997bb6e850d597ddfccfb0e92cbf293cfbdc9d7e4403b4730fec9dc004c3bd https://registry.npmjs.org/@fontsource/dancing-script/-/dancing-script-5.2.5.tgz
get_asset lobster.tgz 6dae9b046d216d358817e12f5dad0b5516fca1c60f3900c5d9212d12dc679ebe https://registry.npmjs.org/@fontsource/lobster/-/lobster-5.2.5.tgz
get_asset montserrat.tgz afc8a9ceab4e5b0ace30a9a75bcdac557e1da9656a44e5114bb225cd85b8e9e9 https://registry.npmjs.org/@fontsource/montserrat/-/montserrat-5.2.5.tgz
get_asset noto-sans-devanagari.tgz c9330cb5aa48223d6df1ace39f39eeddc82335ac804d70657005fc3798b2b053 https://registry.npmjs.org/@fontsource/noto-sans-devanagari/-/noto-sans-devanagari-5.2.5.tgz
get_asset oswald.tgz d5f384eac1a86b192a3485c6c8d839a43aa4b39e3d1c9ccac60148fe03d69569 https://registry.npmjs.org/@fontsource/oswald/-/oswald-5.2.5.tgz
get_asset pacifico.tgz ff03e79d07d5fc6e2cb5964bed93d2e9ec233d1f773373bda64b95f0cd33661e https://registry.npmjs.org/@fontsource/pacifico/-/pacifico-5.2.5.tgz
get_asset permanent-marker.tgz 15aa79dc77fce45bbc91e2b7aef3381ee83eb0d5e0e66841c7c3dbd95c6c223a https://registry.npmjs.org/@fontsource/permanent-marker/-/permanent-marker-5.2.5.tgz
get_asset space-grotesk.tgz 37b405d2e590dc0305ab2424372255a2cb70f19f1a0eb90fe6bd7c2e8d8e336c https://registry.npmjs.org/@fontsource/space-grotesk/-/space-grotesk-5.2.5.tgz
cp .cache/{face.task,lite.tflite} dist/vendor/
for face in abril-fatface anton bangers cormorant-garamond dancing-script lobster montserrat noto-sans-devanagari oswald pacifico permanent-marker space-grotesk; do
    subset=latin
    if [[ "$face" == "noto-sans-devanagari" ]]; then subset=devanagari; fi
    tar -xOf ".cache/$face.tgz" "package/files/$face-$subset-400-normal.woff2" > "dist/vendor/$face.woff2"
    tar -xOf ".cache/$face.tgz" package/LICENSE > "dist/vendor/$face-license.txt"
done
get_asset magic.tflite e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25 https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
cp .cache/magic.tflite dist/vendor/
