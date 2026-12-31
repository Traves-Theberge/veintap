#!/usr/bin/env bash
# Pins every workspace and app below the current folder, a copy of this repository, to Blood $1.
# Blood builds only what is pinned to its own version.
set -euo pipefail
version="$1"
pinned="$(sed -n 's/^ *toolchain: "\([^"]*\)".*/\1/p' workspace.blood)"
[ "$version" != "$pinned" ] || exit 0
export version pinned
grep -rlF --include='*.blood' --include='*.sh' --exclude-dir=.blood "toolchain: \"$pinned\"" . | xargs perl -pi -e 's/toolchain: "\Q$ENV{pinned}\E"/toolchain: "$ENV{version}"/'
# From 0.0.27, a Grant says where its packages are from. Before that, it can't.
if [ "$(printf '%s\n' 0.0.27 "$version" | sort -V | head -n 1)" != 0.0.27 ]; then
  grep -rlF --include='*.blood' --exclude-dir=.blood 'Grant { source: .Blood, ' . | xargs perl -pi -e 's/Grant \{ source: \.Blood, /Grant { /'
fi
