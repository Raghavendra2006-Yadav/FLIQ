#!/usr/bin/env bash
# Standalone Linux build, for a preinstalled SDK. Model and runtime downloads are pinned and cached.
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
tools="${ANDROID_BUILD_TOOLS:-$sdk/build-tools/35.0.0}"
platform="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
keyDir="${FLIQ_KEY_DIR:-$HOME/.local/share/fliq-studio-signing}"
[[ "$keyDir" = /* ]] || { echo 'Use an absolute signing directory.'; exit 1; }
[[ -e "$platform" && -x "$tools/aapt2" ]] || { echo 'Install Android platform 35 and build tools 35.0.0.'; exit 1; }
mkdir -p out
rm -rf out/classes out/assets
mkdir -p out/classes
bash ../scripts/vendor.sh
node prepare.cjs
for file in out/assets/*.js; do node --check "$file"; done
"$tools/aapt2" compile --dir res -o out/res.zip
"$tools/aapt2" link -I "$platform" -A out/assets -o out/base.apk --manifest AndroidManifest.xml out/res.zip
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
    -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d out/classes src/*.java
"$tools/d8" --min-api 29 --lib "$platform" --output out out/classes/com/raghavendra/fliq/studio/*.class
(cd out && zip -q -0 base.apk classes.dex)
"$tools/zipalign" -f -p 4 out/base.apk out/aligned.apk
if [[ ! -e "$keyDir/fliq.p12" ]]; then
    (
      umask 077
      mkdir -p "$keyDir"
      openssl rand -hex 32 > "$keyDir/fliq.pass"
      keytool -genkeypair -storetype PKCS12 -keystore "$keyDir/fliq.p12" -alias fliq \
          -storepass:file "$keyDir/fliq.pass" -keyalg RSA -keysize 3072 -validity 10000 \
          -dname 'CN=FLIQ Android, O=FLIQ Studio, C=IN'
    )
fi
output=out/FLIQ-4.0.apk
"$tools/apksigner" sign --ks "$keyDir/fliq.p12" --ks-key-alias fliq --ks-pass "file:$keyDir/fliq.pass" \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true \
  --v4-signing-enabled false --out "$output" out/aligned.apk
"$tools/apksigner" verify --verbose --print-certs "$output"
"$tools/zipalign" -c -p 4 "$output"
unzip -tq "$output"
"$tools/aapt" dump badging "$output" | grep -E '^(package:|sdkVersion|targetSdkVersion|launchable-activity|uses-permission)'
sha256sum "$output"
