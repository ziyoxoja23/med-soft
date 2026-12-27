#!/bin/sh
# Android ilovasini (APK) yig'adi. Gradle kerak emas.
#   ANDROID_JAR  Android 14 yoki 15 platformasining android.jar fayli
#   R8_JAR       d8/r8 (Android SDK: build-tools/<versiya>/lib/d8.jar)
#   JAVA_LIB     (ixtiyoriy) JDK papkasi, ANDROID_JAR ichida java.* bo'lmasa kerak
#   KEYSTORE, KEYSTORE_PASS  imzo kaliti. Yangi versiya eskisining ustiga o'rnatilishi uchun kalit doim bir xil bo'lsin
# PATH da aapt2, zipalign, apksigner, javac (17 yoki yangi) va node bo'lishi kerak.
set -eu
: "${ANDROID_JAR:?}" "${R8_JAR:?}" "${KEYSTORE:?}" "${KEYSTORE_PASS:?}"
export KEYSTORE_PASS
VERSION_CODE=14
VERSION_NAME=3.2
cd "$(dirname "$0")"
out=build
rm -rf "$out"
mkdir -p "$out/classes" "$out/dex" "$out/gen" "$out/assets"

(cd .. && npx vite build --mode demo --outDir mobile/build/assets/www --emptyOutDir)
# Ilovada ishlatilmaydigan harflar (yunon, vyetnam)
find "$out/assets/www/assets" \( -name '*greek*' -o -name '*vietnamese*' -o -name '*hebrew*' -o -name '*-math-*' -o -name '*symbols*' \) -delete

aapt2 compile --dir res -o "$out/res.zip"
aapt2 link -o "$out/base.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$out/gen" -A "$out/assets" \
  --min-sdk-version 26 --target-sdk-version 34 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" --auto-add-overlay "$out/res.zip"
javac -nowarn -encoding UTF-8 --release 17 -cp "$ANDROID_JAR" -d "$out/classes" $(find src "$out/gen" -name '*.java')
java -cp "$R8_JAR" com.android.tools.r8.D8 --release --min-api 26 --lib "$ANDROID_JAR" ${JAVA_LIB:+--lib "$JAVA_LIB"} --output "$out/dex" $(find "$out/classes" -name '*.class')
(cd "$out/dex" && zip -q ../base.apk classes.dex)
zipalign -f 4 "$out/base.apk" "$out/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --min-sdk-version 26 --out "$out/med-soft.apk" "$out/aligned.apk"
apksigner verify --min-sdk-version 26 "$out/med-soft.apk"
echo "Tayyor: mobile/$out/med-soft.apk"
