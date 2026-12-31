#!/usr/bin/env bash
# Windows o'rnatuvchisini yig'adi (Linux, nsis va node kerak): bash deploy/windows/yigish.sh [chiqish.exe]
set -euo pipefail
cd "$(dirname "$0")/../.."
NODE=v22.24.0
out=$(realpath -m "${1:-data/MedSoft-Ornatish.exe}")
ish=$(mktemp -d); trap 'rm -rf "$ish"' EXIT
app=$ish/app; mkdir -p "$app/deploy/windows" "$(dirname "$out")"

curl -fsSL --retry 3 -o "$ish/node.exe" "https://nodejs.org/dist/$NODE/win-x64/node.exe"
curl -fsSL --retry 3 "https://nodejs.org/dist/$NODE/SHASUMS256.txt" | awk -v f="$ish/node.exe" '$2 == "win-x64/node.exe" { print $1 "  " f }' > "$ish/sum"
[ -s "$ish/sum" ] && sha256sum -c --quiet "$ish/sum"

npx vite build --outDir "$app/dist" --emptyOutDir --logLevel warn
cp "$ish/node.exe" package.json package-lock.json "$app/"
cp -r core server "$app/"
cp deploy/windows/*.{mjs,ps1} "$app/deploy/windows/"
(cd "$app" && npm ci --omit=dev --no-audit --no-fund --silent && rm package-lock.json)
node deploy/windows/belgi.mjs public/icons/app-192.png "$app/belgi.ico"
cp "$app/belgi.ico" deploy/windows/ornatuvchi.nsi "$ish/"
makensis -V2 -INPUTCHARSET UTF8 -DVERSIYA="$(node -p "require('./package.json').version")" -DMANBA="$app" -DCHIQISH="$out" "$ish/ornatuvchi.nsi"
ls -la "$out"
