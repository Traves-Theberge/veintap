#!/usr/bin/env bash
# Builds one library's example, with Veintap in it, as a page in dist/examples/NAME.
# Run it as: ./scripts/blood.sh exec bash examples/build.sh NAME
# VEINTAP_EXAMPLES_OUT puts the page in another folder, to try it before it replaces a working one.
# It uses the browser host in Blood's repository, at the toolchain's version. That is fetched once into
# ~/.cache/veintap-examples. BLOOD_REPO names a checkout of yours to use in its place.
#
# examples/NAME/package.blood pins the library. Where packages/compat/NAME/copy.sh exists, the library
# is too old for this toolchain and is built from a changed copy, as packages/compat/test.sh does.
set -euo pipefail
name="$1" root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="${VEINTAP_EXAMPLES_WORK:-$HOME/.cache/veintap-examples}/$name" out="${VEINTAP_EXAMPLES_OUT:-$root/dist/examples}/$name"
mkdir -p "$work/packages/example" "$out"
# fetch URL REVISION: downloads that commit once and prints its folder. Runs nothing from it.
fetch() {
    local folder="$(dirname "$work")/sources/$2"
    if [ ! -d "$folder" ]; then
        rm -rf "$folder.part" && git init -q "$folder.part" &&
            git -C "$folder.part" fetch -q --depth 1 "$1" "$2" &&
            git -C "$folder.part" -c core.hooksPath=/dev/null checkout -q FETCH_HEAD &&
            mv "$folder.part" "$folder" || return
    fi
    echo "$folder"
}
# The commits of these releases.
case "${BLOOD_VERSION:-0.0.28}" in
    0.0.25) release=427981f4d5a53da52eaa1f70b75170bd23c2de46 ;;
    0.0.26) release=5e39bf1df33b6f948a10ad29dc8060682bf0233d ;;
    0.0.27) release=635fdfc3b31d20361847ba01d5da6d3fd8193937 ;;
    0.0.28) release=c3b7430d145ebedb7248e0b92a86780d14c8c211 ;;
    *) release="" ;;
esac
[ -n "${BLOOD_REPO:-$release}" ] || { echo "build.sh: set BLOOD_REPO to a checkout of Blood $BLOOD_VERSION" >&2; exit 1; }
blood_repo="${BLOOD_REPO:-$(fetch https://github.com/anomalyco/blood "$release")}"
for package in veintap index overlay; do
    rsync -a --delete --exclude package.lock --exclude '*_tests.blood' "${VEINTAP_PACKAGES:-$root/packages}/$package/" "$work/packages/$package/"
done
rsync -a --delete --exclude package.lock "$root/examples/$name/" "$work/packages/example/"
# An app that doesn't have its own state uses the shared one. One can also take a library's messages, and names them.
message="$(sed -n 's/^\/\/\/ Its messages are `\(.*\)`\.$/\1/p' "$root/examples/$name/app.blood")"
shared=""
if ! grep -q '^struct Model' "$root/examples/$name/app.blood"; then shared=1; cp "$root/examples/shared.blood" "$work/packages/example/"; fi

# Blood 0.0.24 moved these names out of `ui`. Renames them in one package of the checkout.
rename_motion() {
    find "$1" -name '*.blood' -exec sed -i 's/\bui\.motion\.\([A-Z]\)/motion.\1/g' {} +
    sed -i '0,/deps: \[/s//deps: [\n        Dep { name: "motion", source: .Blood },/' "$1/package.blood"
}
members="" url="" rev="" own_ui=""
if [ -f "$root/packages/compat/$name/copy.sh" ]; then
    . "$root/packages/compat/$name/copy.sh"
    source="$(fetch "$url" "$rev")"
    mkdir -p "$work/vendor"
    rsync -a --delete --delete-excluded --exclude .git --exclude /workspace.blood "$source/" "$work/vendor/"
    (cd "$work/vendor" && change)
fi
# A library with its own copy of `ui` gets Blood's browser adapter built against that copy.
if [ -n "$own_ui" ]; then
    rsync -a --delete --exclude '*_tests.blood' --exclude js "$blood_repo/pkg/ui/web/" "$work/packages/ui_web/"
    # An older copy names these otherwise.
    has_in_ui() { grep -rqF --include='*.blood' "$1" "$work/vendor/$own_ui"; }
    has_in_ui 'fn SemTree.name_bytes' || sed -i 's/a11y\.curr\.name_bytes()/a11y.curr.bytes/' "$work/packages/ui_web/surface.blood"
    has_in_ui 'fn Shown.live_row_len' || sed -i 's/shown\.live_row_len()/std.num.min<u64>(shown.presented.len(), shown.exiting_from.to_u64())/' "$work/packages/ui_web/surface.blood"
    ! has_in_ui 'struct FieldSelection' || sed -i 's/ui\.doc\.Selection {/ui.FieldSelection {/' "$work/packages/ui_web/surface.blood"
    has_in_ui 'struct FieldSelection' || sed -i 's/ui\.FieldSelection {/ui.doc.Selection {/' "$work/packages/ui_web/surface.blood"
    . "$root/packages/compat/own_ui.sh"
    (cd "$work" && for_own_ui)
    sed -i '/name: "ui\(\.web\)\?"/s/ source: \.Blood,//; /name: "ui"/s/, allow_callbacks: \[[^]]*\]//' "$work"/packages/*/package.blood
else rm -rf "$work/packages/ui_web"; fi
list='"packages/*"'
for member in $members; do list="$list, \"vendor/$member\""; done
printf 'Workspace {\n    members: [%s]\n    toolchain: "0.0.28"\n}\n' "$list" > "$work/workspace.blood"

# Once the first frame is drawn, one key that no keyboard has starts what the app does by itself.
sed -e 's/^namespace preview/namespace example/' -e '/^struct State {/,/^}/d' -e 's/model: Model {}/model: Model {}\n        grab: new_grab()/' \
    -e 's/s.surface.step_with(mut s.model, now_ns, kind, mods, a, b, draw, on)/veintap.overlay.step(mut s.grab, mut s.surface, mut s.model, now_ns, kind, mods, a, b, draw, on)/' \
    -e 's/^    ui.web.write_header(h, mut header)$/    if !s.has_started {\n        s.has_started = true\n        h = veintap.overlay.step(mut s.grab, mut s.surface, mut s.model, now_ns, ui.engine.EV_KEY, 0, START_KEY, 0, draw, on)\n    }\n&/' \
    "$blood_repo/tools/ui-preview/frame.blood" > "$work/packages/example/frame.blood"
if [ -n "$message" ]; then sed -i "s/<Msg>/<$message>/g" "$work/packages/example/frame.blood"; fi
cd "$work"
# A lock file is for one version of Blood, and this folder is used for all of them.
if [ "$(cat blood-version 2>/dev/null)" != "${BLOOD_VERSION:-0.0.28}" ]; then rm -f package.lock; echo "${BLOOD_VERSION:-0.0.28}" > blood-version; fi
lock="$root/examples/$name/package.lock"
if [ -f "$lock" ]; then cp "$lock" package.lock; fi
if [ ! -f "$lock" ] || [ "$root/examples/$name/package.blood" -nt "$lock" ]; then blood pkg lock; cp package.lock "$lock"; fi
# The library's own source, so that a copy can say where in the library a part is drawn. It is read from
# Blood's package cache, or from the changed copy, and goes into the page only, never into the repository.
library_folders() {
    for member in $members; do echo "$(basename "$work/vendor/$member" | sed "s/^\.$/$name/") $work/vendor/$member"; done
    awk '/LockedDep \{/ { name = url = hash = "" } /^ *name:/ { name = $2 } /^ *url:/ { url = $2 } /^ *hash:/ { hash = $2 }
        /^    }/ && url != "" && url !~ /anomalyco\/blood/ { sub(/.*blake3:/, "", hash); print name, hash }' package.lock | tr -d '",' |
    while read -r package hash; do
        folder="${XDG_CACHE_HOME:-$HOME/.cache}/blood/v1/pkgs/$hash"
        if [ -f "$folder/package.blood" ]; then echo "$package $folder"; else echo "build.sh: the source of $package isn't in the cache, left out" >&2; fi
    done
    if [ "$name" = ui_kit ]; then echo "ui.kit $blood_repo/pkg/ui/kit"; fi
}
as_text() { sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/\$/$$/g' "$1" | awk '{ printf "%s\\n", $0 }'; }
{
    printf 'namespace example\n\nconst SOURCE: str = "%s"\n' "$(as_text "$root/examples/$name/app.blood")"
    printf 'const SHARED: str = "%s"\n' "$(if [ -n "$shared" ]; then as_text "$root/examples/shared.blood"; fi)"
    sed "s|EXAMPLE_PATH|examples/$name/app.blood|" "$root/examples/grab.blood.in" |
        if grep -q '^fn hidden_nodes' "$root/examples/$name/app.blood"; then sed 's/set_hidden(\[\])/set_hidden(hidden_nodes())/'; else cat; fi
    printf '\nfn scan_libraries(mut index: veintap.index.Index) {\n'
    library_folders | while read -r package folder; do
        find "$folder" -name '*.blood' ! -name '*_tests.blood' ! -name package.blood | sort | while read -r file; do
            printf '    veintap.index.scan_library("%s", "%s", mut index)\n' "$package/${file#"$folder"/}" "$(as_text "$file")"
        done
    done
    printf '}\n'
} > "$work/packages/example/grab.blood"
if [ -n "$message" ]; then sed -i "/^const /!s/<Msg>/<$message>/g; /^const /!s/move msg: Msg/move msg: $message/" "$work/packages/example/grab.blood"; fi

blood build example --all-errors --dev --emit cdylib --target wasm32-unknown-unknown -o surface.wasm
cp surface.wasm "$blood_repo"/pkg/ui/web/js/{abi,trap,host,window,render,editor}.js "${VEINTAP_PACKAGES:-$root/packages}/overlay/js/overlay.js" "$out/"
# Blood's browser host gives each letter the same width when it lays text out, and then cuts what doesn't fit:
# wide letters lose their ends. Here such text may run over its box by a little.
grep -q '^      ink\.rect(x, y, w, h)$' "$out/render.js" || { echo "build.sh: render.js has changed, text may be cut" >&2; exit 1; }
sed -i 's/^      ink\.rect(x, y, w, h)$/      const spill = Math.min(0.3 * w + 2, 24)\n      ink.rect(x - spill, y, w + 2 * spill, h)/' "$out/render.js"
# Blood 0.0.26 went from sixteenths of a point to sixty-fourths for the size of a text. A library's own `ui` can be of the other sort than the host.
if [ -n "$own_ui" ]; then
    if has_in_ui 'RUN_SIZE_UNITS_PER_PT' || has_in_ui 'size_milli.to_f32() / 64.0'; then units=64; else units=16; fi
    sed -i -E "s#izeMilli / (16|64)\)#izeMilli / $units)#" "$out/render.js"
fi
# extras.js draws the triangles and icons that the host skips.
cp "$root/examples/extras.js" "$out/"
grep -q '^    lastInterleaved = !!draw(' "$out/host.js" && grep -qE '^  const handle = (guard|callExport)\(' "$out/window.js" || { echo "build.sh: host.js or window.js has changed" >&2; exit 1; }
sed -i -e "0,/^import /s//import { paintExtras } from '.\/extras.js'\nimport /" -e 's/^    lastInterleaved = !!draw(.*/&\n    paintExtras(frame, scale, ink, overlayInk)/' "$out/host.js"
sed -i -E 's/^  const handle = (guard|callExport)\(.*/&\n  globalThis.veintapHost = { exports: e, handle }/' "$out/window.js"
cp "$blood_repo/pkg/ui/linux/shaders.wgsl.inc" "$out/ui.wgsl"
sed -e '/data-example/d' -e 's/data-height="134"/data-height="640"/' -e "s/<title>.*/<title>Veintap in $name<\/title><link rel=\"icon\" href=\"data:,\">/" \
    -e 's/488px/640px/' -e 's/<section>/<section hidden>/; s/<aside>/<aside hidden>/; s/<footer>/<footer hidden>/; s/<style>/<style>[hidden]{display:none!important}body{background:#0d0304!important}#surface{background:#1c0608!important}/' \
    -e 's#<script type="module" src="host.js">#<script type="module" src="overlay.js"></script>\n&#' \
    "$blood_repo/tools/ui-preview/index.html" > "$out/index.html"
printf '{}\n' > "$out/checks.json"
mkdir -p "$root/dist/examples"
cp "$root/examples/index.html" "$root/examples/samples.json" "$root/dist/examples/"
