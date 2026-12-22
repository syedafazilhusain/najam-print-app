#!/usr/bin/env bash
# Builds both signed APKs into public/app. Needed only when the icon or the Android shell changes;
# every other change reaches the phones through the website.
# Needs: ANDROID_HOME, Java 21, and the shop's keystore:
#   KEYSTORE=/path/najam-release.jks KEYSTORE_PASS=... tools/build-apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?}" "${KEYSTORE_PASS:?}" "${ANDROID_HOME:?}"
VER=$(cat tools/apk-version.txt); SITE=https://syedafazilhusain.github.io/najam-print-app
mkdir -p public/app
one() { # kind, app id, name, address, file
  rm -rf android tools/.web; cp -r tools/shell-web tools/.web; cp "public/icons/$1-192.png" tools/.web/icon.png
  sed -i "s|__URL__|$4|" tools/.web/index.html
  cat > capacitor.config.json <<J
{"appId":"$2","appName":"$3","webDir":"tools/.web","backgroundColor":"#F5F4FA","server":{"url":"$4","errorPath":"index.html","androidScheme":"https"}}
J
  npx cap add android
  KIND=$1 PKG=$2 VER=$VER python3 tools/android/patch.py
  (cd android && ./gradlew --no-daemon -q assembleRelease)
  cp android/app/build/outputs/apk/release/app-release.apk "public/app/$5"
}
one customer com.najamcybercafe.customer "Najam Print" "$SITE/?mode=customer#app" NajamPrint.apk
one counter com.najamcybercafe.counter "Najam Counter" "$SITE/?mode=counter#counter-app" NajamCounter.apk
rm -rf android tools/.web capacitor.config.json
