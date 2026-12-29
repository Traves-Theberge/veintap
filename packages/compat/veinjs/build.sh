#!/usr/bin/env bash
# Builds a small VeinJs app of ours: as it is with `vein build`, and as a copy that `veintap dev` made, which
# browser.mjs then runs. VeinJs's own programs run in a sandbox without network or Windows files. Its package
# `react`, which is C, and its npm packages are not used.
#   ./scripts/blood.sh exec bash packages/compat/veinjs/build.sh
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
from="$root/packages/compat/veinjs"
work="${VEINJS_WORK:-$HOME/.cache/veintap-veinjs}-${BLOOD_VERSION:-0.0.25}"
rev="$(sed -n 's/.*vein\.git", rev: "\([0-9a-f]*\)".*/\1/p' "$from/app/web/package.blood")"
source="$HOME/.cache/veintap-compat/sources/$rev"
. "$from/sandbox.sh"

if [ ! -d "$source" ]; then
    rm -rf "$source.part"
    git init -q "$source.part"
    git -C "$source.part" fetch -q --depth 1 https://github.com/tsiresymila1/vein.git "$rev"
    git -C "$source.part" -c core.hooksPath=/dev/null checkout -q FETCH_HEAD
    mv "$source.part" "$source"
fi
rm -rf "$work"
mkdir -p "$work/home/.cache" "$work/tools" "$work/vein"
PREFIX="$work/local" bash "$root/scripts/install.sh"
cp -r "$work/local/share/veintap/." "$work/tools/"

# The sandbox has no network, so what the lock files name is fetched before.
fetch() { (cd "$1" && XDG_CACHE_HOME="$work/home/.cache" blood pkg lock && XDG_CACHE_HOME="$work/home/.cache" blood pkg fetch); }

cp -r "$source/vein" "$source/cli" "$work/vein/"
sed 's/members: .*/members: ["vein", "cli"]/' "$from/app/workspace.blood" > "$work/vein/workspace.blood"
fetch "$work/vein"
sandboxed "$work/vein" blood build vein.cli.main -o vein.program --dev
cp "$work/vein/vein.program" "$work/tools/vein"

cp -r "$from/app" "$work/app"
fetch "$work/app"
(cd "$work/app" && find . -type f -exec sha256sum {} +) > "$work/before"
"$work/tools/veintap" dev "$work/app"
(cd "$work/app" && sha256sum --check --quiet "$work/before")

# A normal build holds nothing of Veintap.
cp -r "$work/app" "$work/production"
sandboxed "$work/production/web" vein build
if grep -ril veintap "$work/production" --exclude-dir=blood; then echo "build.sh: the normal build names Veintap" >&2; exit 1; fi

# Fills the store of `vein dev`, so that browser.mjs doesn't wait long. It ends the server at once.
sandboxed "$work/app-dev/web" vein gen
sandboxed "$work/app-dev/web" vein check
echo "veinjs: built with Blood ${BLOOD_VERSION:-0.0.25} in $work"
