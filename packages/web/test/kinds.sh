#!/usr/bin/env bash
# Writes test/kinds.html from test/kinds.blood.in with `veintap instrument` and blood-web.
# Run it as: ./scripts/blood.sh exec bash packages/web/test/kinds.sh OUT
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)" out="$1"
work="$HOME/.cache/veintap-web-kinds"
mkdir -p "$work/packages/kinds" "$work/app/src"
for package in cli html index term; do rsync -a --delete --exclude package.lock --exclude '*_tests.blood' "${VEINTAP_PACKAGES:-$root/packages}/$package/" "$work/packages/$package/"; done
printf 'Workspace {\n    members: ["packages/*"]\n    toolchain: "0.0.28"\n%s\n}\n' "$(sed -n '/^    grants: \[/,/^    \]/p' "$root/workspace.blood")" > "$work/workspace.blood"
sed -e '/^\/\/\//d' -e 's/name: "veintap.web"/name: "shop.kinds"/' -e 's/entry: .*/entry: "shop.kinds.main"/' -e 's/caps: \[\]$/caps: [.Stdio]/' -e '/ffi:/d; /test_caps/d' "$root/packages/web/package.blood" > "$work/packages/kinds/package.blood"
cd "$work"
cp "$root/packages/web/test/kinds.blood.in" app/src/main.blood
cp app/src/main.blood packages/kinds/main.blood
blood pkg lock
blood build veintap.cli.main -o veintap
rm -rf marked && ./veintap instrument app -o marked
cp marked/src/main.blood packages/kinds/main.blood
blood build shop.kinds.main -o kinds
{
    printf '<!doctype html>\n<html lang="en">\n<meta charset="utf-8" />\n<title>Kinds</title>\n<link rel="stylesheet" href="/kinds.css" />\n'
    ./kinds
    printf '<script type="module" src="/veintap/veintap.js" data-runtime="/assets/blood-dom.min.js" data-wasm="/veintap/veintap.wasm"></script>\n</html>\n'
} > "$out"
