#!/usr/bin/env bash
# Builds the signed APKs into public/app: tools/build-apk.sh [customer|counter|admin], or all.
# tools/build-apk.sh play builds the Play Store bundle: OUT=/path/NajamPrint.aab
# First raise that app's number in tools/apk-version.json. Needed only when the icon or the Android shell changes;
# every other change reaches the phones through the website.
# Needs: ANDROID_HOME, Java 21, and the shop's keystore:
#   KEYSTORE=/path/najam-release.jks KEYSTORE_PASS=... tools/build-apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?}" "${KEYSTORE_PASS:?}" "${ANDROID_HOME:?}"
SITE=https://syedafazilhusain.github.io/najam-print-app
mkdir -p public/app; ONLY=${1:-}
one() { # kind, app id, name, address, file
  [ "${ONLY:-$1}" = "$1" ] || return 0
  VER=$(python3 -c "import json;print(json.load(open('tools/apk-version.json'))['${STORE:+play}' or '$1'])")
  rm -rf android tools/.web; cp -r tools/shell-web tools/.web; cp "public/icons/$1-192.png" tools/.web/icon.png
  sed -i "s|__URL__|$4|" tools/.web/index.html
  cat > capacitor.config.json <<J
{"appId":"$2","appName":"$3","webDir":"tools/.web","backgroundColor":"#F5F4FA","server":{"url":"$4","errorPath":"index.html","androidScheme":"https"}}
J
  npx cap add android
  KIND=$1 PKG=$2 VER=$VER python3 tools/android/patch.py
  if [ -n "${STORE:-}" ]; then (cd android && ./gradlew --no-daemon -q bundleRelease); cp android/app/build/outputs/bundle/release/app-release.aab "$5"; return; fi
  (cd android && ./gradlew --no-daemon -q assembleRelease)
  cp android/app/build/outputs/apk/release/app-release.apk "public/app/$5"
}
if [ "$ONLY" = play ]; then # the .aab for the Play Console, written outside the website
  # Its id can never change once it is on Google Play, so it carries the brand and not the shop.
  ONLY=customer; export STORE=1
  one customer com.najamprint.app "Najam Print" "$SITE/?mode=customer#app" "${OUT:?}"
  rm -rf android tools/.web capacitor.config.json; exit
fi
one customer com.najamcybercafe.customer "Najam Print" "$SITE/?mode=customer#app" NajamPrint.apk
one counter com.najamcybercafe.counter "Najam Counter" "$SITE/?mode=counter#counter-app" NajamCounter.apk
one admin com.najamcybercafe.admin "Najam Admin" "$SITE/?mode=admin#admin-app" NajamAdmin.apk
rm -rf android tools/.web capacitor.config.json
