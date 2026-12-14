#!/bin/sh
# アイコンの PNG を SVG（tools/icon/icon.svg）から作り直す。
# アイコンを直したときに手元で実行し、できた PNG もコミットする。
# 必要なもの：rsvg-convert（librsvg）
set -e
cd "$(dirname "$0")/.."
cp tools/icon/icon.svg site/favicon.svg
rsvg-convert -w 32 -h 32 tools/icon/icon.svg -o site/favicon-32.png
rsvg-convert -w 180 -h 180 tools/icon/icon.svg -o site/apple-touch-icon.png
echo "site/favicon.svg・favicon-32.png・apple-touch-icon.png を作りました（og-image.png は tools/build-site.mjs が docs/social-preview.png から作ります）。"
