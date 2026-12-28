#!/usr/bin/env bash
# patch.sh LIBRARY OUT: a throwaway copy of bloodcell without its C code, for tests without a window.
# Leaves out what needs that code (the GTK, QuickJS and shader hosts and the loops that open a window) and
# adds compose.blood, because an app can't build a `cell.Ui` screen itself.
set -euo pipefail
from=$1; to=$2; here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
rm -rf "$to"; mkdir -p "$to"
cp -r "$from/src" "$from/LICENSE" "$to/"
rm -rf "$to/src/js" "$to/src/hosts/gtk" "$to/src/demos"
rm -f "$to/src/hosts/gpu/app.blood" "$to/src/effects/fx_host.blood" "$to/src/app/run.blood"
find "$to/src" -name '*_tests.blood' -delete
cp "$here/compose.blood.txt" "$to/src/app/compose.blood"
sed '/^    entry:/d; /^    ffi: Ffi {/,/^    }$/d' "$from/package.blood" > "$to/package.blood"
