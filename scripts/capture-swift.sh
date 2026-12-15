#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
device=${1:?Pass a booted iPhone simulator UDID}
build=${2:?Pass a DerivedData path}
id=lab.alumni.preview
xcodebuild -project ios/Alumni.xcodeproj -scheme Alumni -configuration Debug \
  -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$build" build
xcrun simctl install "$device" "$build/Build/Products/Debug-iphonesimulator/Alumni.app"
mkdir -p docs/swift
for i in ${SCREENS:-$(seq 1 47)}; do
  xcrun simctl launch --terminate-running-process "$device" "$id" -previewScreen "$i"
  sleep 1.7
  xcrun simctl io "$device" screenshot --type=png "$build/screen$i.png"
  test -s "$build/screen$i.png"
  cp "$build/screen$i.png" docs/swift/
done
