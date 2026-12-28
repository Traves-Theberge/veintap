#!/usr/bin/env bash
# Writes instrumented copies of our page and of Oxy's own example pages. Oxy shows a page as it is, so there is nothing to
# compile. Its window needs C code with GTK and WebKit, which isn't built here.
#   ./scripts/blood.sh exec bash packages/compat/oxy_webview/build.sh
# OXY is a checkout of https://github.com/mysbryce/oxy at 31f4709.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
oxy="${OXY:-$HOME/blood-research/uilibs/mysbryce__oxy}"
work="${OXY_WORK:-$HOME/.cache/veintap-oxy}"
out="$root/target/compat/oxy_webview"

rm -rf "$work" "$out"
mkdir -p "$work" "$out/source"
blood build veintap.cli.main -o "$work/veintap" --dev
cp -r "$root/packages/compat/oxy_webview/page" "$out/source/tasks"
for page in "$oxy"/examples/*/page "$oxy"/examples/*/webview/page; do
    name="${page#"$oxy"/examples/}"
    cp -r "$page" "$out/source/example-${name%%/*}"
done
(cd "$out/source" && find . -type f -exec sha256sum {} +) > "$work/before"
"$work/veintap" instrument "$out/source" -o "$out/copy" --no-picker
(cd "$out/source" && find . -type f -exec sha256sum {} +) | cmp - "$work/before"
