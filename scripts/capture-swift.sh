#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
device=${1:?Pass a booted iOS simulator UDID}
build=${2:?Pass a DerivedData path}
layout=${3:-iphone}
case "$layout" in
  iphone) output=docs/swift; wallet_name=iphone; agent_prefix= ;;
  ipad) output=docs/swift/ipad; wallet_name=ipad-iphone; agent_prefix=ipad- ;;
  iphone-duo) output=docs/swift/iphone-duo; wallet_name=duo-iphone; agent_prefix=duo- ;;
  ipad-landscape|iphone-duo-unfolded) output=docs/swift/$layout; wallet_name=; agent_prefix= ;;
  *) echo "Choose iphone, ipad, ipad-landscape, iphone-duo or iphone-duo-unfolded" >&2; exit 1 ;;
esac
. ./scripts/capture-screen.sh
id=lab.alumni.preview
xcodebuild -project ios/Alumni.xcodeproj -scheme Alumni -configuration Debug \
  -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$build" build
xcrun simctl install "$device" "$build/Build/Products/Debug-iphonesimulator/Alumni.app"
xcrun simctl status_bar "$device" override --time "9:41" --batteryState charging --batteryLevel 100
trap 'xcrun simctl status_bar "$device" clear' EXIT
mkdir -p "$output" docs/previews/wallet docs/previews/ask-alumni
for i in ${SCREENS:-$(seq 1 67)}; do
  capture_screen "$i"
  set --
  case "$layout" in
    ipad-landscape|iphone-duo-unfolded) target="$output/screen$i.webp" ;;
  esac
  if [ -n "$wallet" ]; then set -- -previewWallet YES "-$wallet" YES; fi
  capture=
  if [ "$layout" = iphone-duo-unfolded ] || { [ "$layout" = ipad-landscape ] && [ "${HEADLESS:-}" = 1 ]; }; then
    if [ "$layout" = ipad-landscape ]; then flag=-previewLandscape; else flag=-previewInnerDisplay; fi
    set -- "$@" "$flag" YES -previewCaptureID "$i"
    capture="$(xcrun simctl get_app_container "$device" "$id" data)/tmp/inner-$i.png"
    if [ -f "$capture" ]; then mv "$capture" "$build/previous-$i.png"; fi
  fi
  xcrun simctl launch --terminate-running-process "$device" "$id" -previewScreen "$screen" -previewSlide "$slide" -previewStops "$stops" -previewPath "$advisor" -previewCards "$cards" -previewPayment "$payment" -agentPreview "$agent" -previewAppleIntelligence YES "$@"
  if [ -n "$capture" ]; then
    for attempt in $(seq 1 150); do
      if [ -s "$capture" ]; then break; fi
      sleep 0.2
    done
    cwebp -quiet -q 92 "$capture" -o "$target"
    mv "$capture" "$build/screen$i.png"
    continue
  fi
  # Let the launch and sheet animations finish before capture.
  case "$screen" in
    13) sleep 9 ;;
    2|3) sleep 5 ;;
    *) sleep 4 ;;
  esac
  # Duo exposes two displays even when its inner screen is off.
  xcrun simctl io "$device" screenshot --display=1 --type=png "$build/screen$i.png"
  test -s "$build/screen$i.png"
  case "$layout" in
    ipad|ipad-landscape)
      dimensions=$(sips -g pixelWidth -g pixelHeight "$build/screen$i.png" | awk '/pixelWidth/{w=$2} /pixelHeight/{print (w>$2?"ipad-landscape":"ipad")}')
      if [ "$dimensions" != "$layout" ]; then echo "Rotate the simulator to $layout first" >&2; exit 1; fi ;;
  esac
  cwebp -quiet -q 92 "$build/screen$i.png" -o "$target"
done
