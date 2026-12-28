#!/usr/bin/env bash
# Follows "Apps made with ui" of docs/guide.md for two fresh apps, and picks in their copies on a
# window without a screen. Then makes and builds the copy of Blood's own browser example, in target/ui,
# where browser.sh picks in it.
#   ./scripts/blood.sh exec bash tests/ui/build.sh
# BLOOD_REPO is a checkout of https://github.com/anomalyco/blood at v0.0.25; without it, the browser example is left out.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${WORK:-$HOME/.cache/veintap-ui}"
rm -rf "$work/apps" "$root/target/ui"
mkdir -p "$work/apps" "$root/target/ui"
PREFIX="$work/local" bash "$root/scripts/install.sh"
export PATH="$work/local/bin:$PATH"
cp -r "$root/tests/ui/"{prefs,hero,web} "$work/apps/"
cd "$work/apps"

for app in prefs hero; do
  mv "$app/picks.blood.in" "$work/$app.blood"
  (cd "$app" && blood pkg lock)
  find "$app" -type f -exec sha256sum {} + > "$work/before"
  veintap dev "$app"
  sha256sum --check --quiet "$work/before"
  mv "$work/$app.blood" "$app-dev/picks_tests.blood"
  (cd "$app-dev" && blood build "$(sed -n 's/.*entry: "\(.*\)".*/\1/p' package.blood)" -o "$app" && blood test .)
done

[ -d "${BLOOD_REPO:-}" ] || exit 0
mkdir web/page
cp "$BLOOD_REPO/tools/ui-preview/"{frame,switches}.blood web/
cp "$BLOOD_REPO/tools/ui-preview/index.html" "$BLOOD_REPO/pkg/ui/web/js/"{abi,trap,host,window,render,editor}.js web/page/
cp "$BLOOD_REPO/pkg/ui/linux/shaders.wgsl.inc" web/page/ui.wgsl
(cd web && blood pkg lock)
veintap dev web --option hue=240
(cd web-dev && blood build preview --emit cdylib --target wasm32-unknown-unknown -o page/surface.wasm)
cp -r web-dev/page "$root/target/ui/web"
