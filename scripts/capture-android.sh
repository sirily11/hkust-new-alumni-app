#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
device=${1:?Pass the serial of a running Android emulator}
case "$device" in emulator-*) ;; *) echo "Use an emulator serial" >&2; exit 1 ;; esac
adb="${ANDROID_HOME:?Set ANDROID_HOME}/platform-tools/adb"
case "${2:-phone}" in
  phone) output=docs/kotlin; wallet_name=android; agent_prefix=android- ;;
  foldable) output=docs/kotlin/foldable; wallet_name=fold-android; agent_prefix=fold- ;;
  *) echo "Choose phone or foldable" >&2; exit 1 ;;
esac
theme=${3:-system}
case "$theme" in
  system) ;;
  ocean|jade|iris|coral)
    command -v cwebp >/dev/null || { echo "Install cwebp for themed screenshots" >&2; exit 1; }
    output="$output/$theme" ;;
  *) echo "Choose system, ocean, jade, iris or coral" >&2; exit 1 ;;
esac
(cd android && ./gradlew :app:assembleDebug)
"$adb" -s "$device" install -r android/app/build/outputs/apk/debug/app-debug.apk
. ./scripts/capture-screen.sh
mkdir -p "$output" docs/previews/wallet docs/previews/ask-alumni
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
for i in ${SCREENS:-$(seq 1 67)}; do
  capture_screen "$i"
  set --
  if [ "$theme" != system ]; then target="$output/screen$i.webp"; fi
  case $i in 55|56|57|58|66|67) set -- --es agentPreview "$agent" ;; esac
  if [ -n "$wallet" ]; then set -- --es previewWallet "$wallet"; fi
  "$adb" -s "$device" shell am start -W -S -n lab.alumni.preview/lab.alumni.MainActivity --es previewTheme "$theme" --ei previewScreen "$screen" --ei previewSlide "$slide" --ez previewStops "$stops" --es previewPath "$advisor" --ez previewCards "$cards" --ez previewPayment "$payment" "$@"
  if [ "$cards" = true ] || [ -n "$wallet" ]; then sleep 4; elif [ "$screen" = 13 ]; then sleep 9; elif [ "$screen" = 2 ]; then sleep 3; else sleep 2.5; fi
  "$adb" -s "$device" exec-out screencap -p > "$stage/screen$i.png"
  test -s "$stage/screen$i.png"
  if [ "$theme" = system ]; then
    cp "$stage/screen$i.png" "$target"
  else
    cwebp -quiet -q 92 "$stage/screen$i.png" -o "$target"
  fi
done
