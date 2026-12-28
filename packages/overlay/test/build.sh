#!/usr/bin/env bash
# Builds the page of browser.mjs in the folder OUT, with what examples/build.sh does for a sample.
# Run it as: ./scripts/blood.sh exec bash packages/overlay/test/build.sh OUT
# Its colours are turned to blue, and its menu has a row of its own. The file in the index has a name that no address may carry as it is.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" out="$1"
examples="${VEINTAP_EXAMPLES:-$here/../../../examples}"
root="$HOME/.cache/veintap-overlay-test"
mkdir -p "$root/examples/page"
cp "$examples"/{build.sh,extras.js,index.html,samples.json} "$root/examples/"
cp "$examples/ui_kit/package.blood" "$root/examples/page/"
if [ -f "$examples/ui_kit/package.lock" ]; then cp "$examples/ui_kit/package.lock" "$root/examples/page/"; touch "$root/examples/page/package.lock"; fi
cp "$here/app.blood.in" "$root/examples/page/app.blood"
sed -e 's|"EXAMPLE_PATH"|"my app/#1 Blüte \& søn.blood"|' \
    -e 's|confirms_copy: true|confirms_copy: true, editor_url: "/__open-in-editor?file={file}\&line={line}\&column={col}", hue: 240.0, items: [veintap.overlay.MenuItem { key: "ticket", name: "New ticket", letter: "t" }]|' \
    "$examples/grab.blood.in" > "$root/examples/grab.blood.in"
grep -q 'søn' "$root/examples/grab.blood.in" && grep -q 'editor_url' "$root/examples/grab.blood.in" || { echo "build.sh: grab.blood.in has changed" >&2; exit 1; }
ln -sfn "$(cd "$here/../.." && pwd)" "$root/packages"
VEINTAP_EXAMPLES_OUT="$out" VEINTAP_EXAMPLES_WORK="$root/work" bash "$root/examples/build.sh" page
