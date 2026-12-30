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
