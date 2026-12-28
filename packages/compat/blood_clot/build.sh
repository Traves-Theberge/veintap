#!/usr/bin/env bash
# Builds two blood-clot apps from copies that `veintap instrument` made: our board, and the library's own counter.
# Its compiler and its wasm imports run in a sandbox without network or Windows files. Nothing of the library stays here.
#   ./scripts/blood.sh exec bash packages/compat/blood_clot/build.sh
# CLOT is a checkout of https://github.com/ChandlerBaskins/blood-clot at afe99ef.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
from="$root/packages/compat/blood_clot"
clot="${CLOT:-$HOME/blood-research/uilibs/ChandlerBaskins__blood-clot}"
work="${CLOT_WORK:-$HOME/.cache/veintap-clot}"
out="$root/target/compat/blood_clot"
toolchain="$(dirname "$(command -v blood)")"

rm -rf "$work" "$out"
mkdir -p "$work/home" "$out"
blood build veintap.cli.main -o "$work/veintap" --dev
printf '#!/bin/sh\nexec wasm-ld "$@" --allow-undefined\n' > "$work/wasm-ld"
chmod +x "$work/wasm-ld"

sandboxed() {
    bwrap --unshare-all --die-with-parent --clearenv --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
        --proc /proc --dev /dev --tmpfs /tmp --ro-bind "$toolchain" /toolchain --ro-bind "$work/wasm-ld" /wasm-ld --bind "$work/home" /home/clot --bind "$1" /app --chdir /app \
        --setenv HOME /home/clot --setenv PATH /toolchain:/usr/bin --setenv BLOOD_TOOLCHAIN local --setenv BLOOD_WASM_LD /wasm-ld \
        --setenv BLOOD_JOBS "${BLOOD_JOBS:-4}" --setenv BLOOD_THREADS "${BLOOD_THREADS:-4}" "${@:2}"
}

for app in board counter; do
    source="$work/$app-source" copy="$work/$app"
    mkdir -p "$source/tools" "$source/js"
    cp -r "$clot/web" "$clot/main.blood" "$clot/package.blood" "$source/"
    cp "$clot/tools/webc.blood" "$clot/tools/package.blood" "$source/tools/"
    cp "$clot/js/runtime.js" "$source/js/"
    if [ "$app" = board ]; then cp -r "$from/app/." "$source/"; else cp -r "$clot/counter" "$clot/index.html" "$source/"; fi
    (cd "$source" && find . -type f -exec sha256sum {} +) > "$work/before"
    "$work/veintap" instrument "$source" -o "$copy" --no-picker
    (cd "$source" && find . -type f -exec sha256sum {} +) | cmp - "$work/before"
    sandboxed "$copy" blood run tools/webc.blood -- "$app" --scope c0 --gen-dir gen --css-out dist
    sandboxed "$copy" blood build blood_web.main --target wasm32-unknown-unknown --emit cdylib -o dist/app.wasm
    mkdir -p "$out/$app"
    cp -r "$copy/index.html" "$copy/js" "$copy/dist" "$out/$app/"
    cp "$source/$app/$app.html" "$out/$app/source.html"
    cp "$source/index.html" "$out/$app/page.html"
done
