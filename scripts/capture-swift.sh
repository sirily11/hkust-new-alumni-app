#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
device=${1:?Pass a booted iOS simulator UDID}
build=${2:?Pass a DerivedData path}
case ${3:-iphone} in
  iphone) output=docs/swift ;;
  ipad|iphone-duo) output=docs/swift/$3 ;;
  *) echo "Choose iphone, ipad or iphone-duo" >&2; exit 1 ;;
esac
id=lab.alumni.preview
xcodebuild -project ios/Alumni.xcodeproj -scheme Alumni -configuration Debug \
  -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$build" build
xcrun simctl install "$device" "$build/Build/Products/Debug-iphonesimulator/Alumni.app"
xcrun simctl status_bar "$device" override --time "9:41" --batteryState charging --batteryLevel 100
trap 'xcrun simctl status_bar "$device" clear' EXIT
mkdir -p "$output"
for i in ${SCREENS:-$(seq 1 47)}; do
  xcrun simctl launch --terminate-running-process "$device" "$id" -previewScreen "$i"
  sleep 1.7
  # Duo exposes two displays even when its inner screen is off.
  xcrun simctl io "$device" screenshot --display=1 --type=png "$build/screen$i.png"
  test -s "$build/screen$i.png"
  cp "$build/screen$i.png" "$output/"
done
