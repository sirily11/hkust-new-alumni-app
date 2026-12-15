#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
device=${1:?Pass the serial of a running Android emulator}
case "$device" in emulator-*) ;; *) echo "Use an emulator serial" >&2; exit 1 ;; esac
adb="${ANDROID_HOME:?Set ANDROID_HOME}/platform-tools/adb"
(cd android && ./gradlew :app:assembleDebug)
"$adb" -s "$device" install -r android/app/build/outputs/apk/debug/app-debug.apk
mkdir -p docs/kotlin
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
for i in ${SCREENS:-$(seq 1 47)}; do
  "$adb" -s "$device" shell am start -W -S -n lab.alumni.preview/lab.alumni.MainActivity --ei previewScreen "$i"
  sleep 1.2
  "$adb" -s "$device" exec-out screencap -p > "$stage/screen$i.png"
  test -s "$stage/screen$i.png"
  cp "$stage/screen$i.png" docs/kotlin/
done
