#!/usr/bin/env bash
# Run from a network-enabled development machine, then commit the assets.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
mkdir -p assets
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl --fail --location --retry 2 --max-time 120 \
  https://registry.npmjs.org/mammoth/-/mammoth-1.9.1.tgz -o "$tmp/mammoth.tgz"
curl --fail --location --retry 2 --max-time 120 \
  https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz -o "$tmp/xlsx.tgz"
mkdir "$tmp/word" "$tmp/excel"
tar -xzf "$tmp/mammoth.tgz" -C "$tmp/word"
tar -xzf "$tmp/xlsx.tgz" -C "$tmp/excel"
test -s "$tmp/word/package/mammoth.browser.min.js"
test -s "$tmp/excel/package/dist/xlsx.full.min.js"
cp "$tmp/word/package/mammoth.browser.min.js" assets/
cp "$tmp/excel/package/dist/xlsx.full.min.js" assets/
for pair in 'word MAMMOTH' 'excel SHEETJS'; do
  read -r folder prefix <<< "$pair"
  for notice in "$tmp/$folder/package"/LICENSE* "$tmp/$folder/package"/NOTICE*; do
    if [[ -f "$notice" ]]; then
      cp "$notice" "assets/$prefix-$(basename "$notice")"
    fi
  done
done
echo 'Local document libraries installed. Review licenses and dependencies, then run drush cr.'
