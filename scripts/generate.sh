#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

version=7.14.0
cache="${XDG_CACHE_HOME:-$HOME/.cache}/ust-alumni"
jar="${OPENAPI_JAR:-$cache/openapi-generator-cli-$version.jar}"
if [ ! -f "$jar" ]; then
  mkdir -p "$(dirname "$jar")"
  curl -fsSL --retry 3 "https://repo.maven.apache.org/maven2/org/openapitools/openapi-generator-cli/$version/openapi-generator-cli-$version.jar" -o "$jar.download"
  mv "$jar.download" "$jar"
fi
echo "e03186835022ca02da4aa95e3967b6a3b6d44c2e5f7606e6d5c22466f519c757  $jar" | shasum -a 256 -c -
generate() {
  java -jar "$jar" "$@"
}
generate validate -i openapi.yaml
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
swift() {
  generate generate -i openapi.yaml -g swift5 -o "$stage/swift" \
    --additional-properties projectName=AlumniClient,responseAs=AsyncAwait,useSPMFileStructure=true,hideGenerationTimestamp=true
  test -f "$stage/swift/Sources/AlumniClient/APIs.swift"
  rm -rf ios/Generated
  mv "$stage/swift/Sources/AlumniClient" ios/Generated
  if command -v xcodegen >/dev/null; then
    (cd ios && xcodegen generate)
  else
    echo "Run xcodegen generate in ios/ if the set of Swift files changed."
  fi
}
kotlin() {
  generate generate -i openapi.yaml -g kotlin -o "$stage/kotlin" --library jvm-retrofit2 \
    --global-property apis,models,supportingFiles=CollectionFormats.kt,apiTests=false,modelTests=false,apiDocs=false,modelDocs=false \
    --additional-properties packageName=lab.alumni.api,serializationLibrary=gson,useCoroutines=true,hideGenerationTimestamp=true
  test -f "$stage/kotlin/src/main/kotlin/lab/alumni/api/infrastructure/CollectionFormats.kt"
  rm -rf android/generated
  mv "$stage/kotlin/src/main/kotlin" android/generated
}
case "${1:-all}" in
  validate) ;;
  swift) swift ;;
  kotlin) kotlin ;;
  all) swift; kotlin ;;
  *) echo "Usage: $0 [all|swift|kotlin|validate]" >&2; exit 2 ;;
esac
