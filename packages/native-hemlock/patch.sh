#!/usr/bin/env bash
# patch.sh LIBRARY OUT: a throwaway copy of hemlock's core and desktop parts, without the functions that it
# exports to C. The library has no licence, so nothing of it is kept in this repository.
set -euo pipefail
from=$1; to=$2
rm -rf "$to"; mkdir -p "$to"
cp -r "$from/core" "$from/desktop" "$to/"
sed -i '/^@export(/d' "$to"/core/*.blood
find "$to" -name '*_tests.blood' -delete
sed -i '/ffi: Ffi {/d' "$to/core/package.blood"
sed -i 's|source: .Path { path: "../core" }, allow_ffi: true|source: .Path { path: "../core" }|' "$to/desktop/package.blood"
# 0.0.26 lends `v` on as `mut` only when the type of its messages says that it can be stored.
sed -i 's/<Msg>(/<Msg: std.Storable>(/' "$to"/desktop/*.blood
