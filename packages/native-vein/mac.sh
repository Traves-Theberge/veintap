#!/usr/bin/env bash
# Builds the shop of app/ with the picker around it as a real Mac app, and picks in its window.
# Usage, on a Mac with Xcode: mac.sh FOLDER. It builds and runs Vein's native code, which test.sh doesn't.
# The keyboard and the mouse are used, so leave them alone until it's done. Pictures go to ./shots.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; root="$(cd "$here/../.." && pwd)"
mkdir -p "$1" shots; work="$(cd "$1" && pwd)"; shots="$PWD/shots"
export VEINTAP_NATIVE_WORK="$work"
version="$(blood -V | awk '{ print $2 }')"
VEIN_BLOOD="$(dirname "$(command -v blood)")"; export VEIN_BLOOD
source="$(bash "$root/packages/native-core/fetch.sh" https://github.com/atresnjo/vein bfe17d649b64ff2b8c93aa4e828cf355cd895f9c)"
vein="$work/vein"
rm -rf "$vein"; mkdir -p "$vein"
rsync -a --exclude .git --exclude package.lock --exclude /apps "$source/" "$vein/"
cd "$vein"
# The gallery and marrowui aren't built here, so what the patch says about them is left out.
awk '/^diff /{ skip = /apps\// } !skip' "$here/patch/newer-blood.patch" > "$work/vein.patch"
patch -s -p1 < "$work/vein.patch"
BLOOD_VERSION="$version" bash -c '. "$1"' _ "$here/patch/older.sh"
# What 0.0.26 refuses in the host too.
perl -pi -e 's/get_view(\(want\[i\]\)) \{ \.Some\(p\) => p\.to_owned\(\)/lookup$1 { .Some(p) => p/' host/shared/order.blood
sed -i '' "s/^BLOOD=0\.0\.23/BLOOD=$version/" bin/vein
app=apps/veintapshop
mkdir -p "$app" build
for package in index term native-core native-vein; do rsync -a --exclude package.lock --exclude '*_tests.blood' --exclude /app "$root/packages/$package/" "packages/$package/"; done
sed 's/^namespace veintap\.native_vein\.app/namespace veintapshop/' "$here/app/app.blood" > "$app/app.blood"
cp "$here/mac/"* "$app/"
(cd "$app" && bash "$here/embed.sh" veintapshop.sources app.blood) > "$work/sources.blood"; mv "$work/sources.blood" "$app/"
sed -i '' 's#"apps/\*\*"#"apps/**", "packages/index", "packages/term", "packages/native-core", "packages/native-vein/adapter"#; s/^Workspace { /Workspace { toolchain: "'"$version"'", /' workspace.blood
blood pkg lock
built="$(bin/vein build veintapshop)"
echo "built $built"
cd "$shots"
echo "nothing yet" | pbcopy
# Started by its file, it would stay behind Finder, which has Cmd+Shift+C too.
open -n --stderr "$shots/stderr.txt" "$vein/${built#"$vein/"}"
trap 'pkill -x veintapshop; cat "$shots/stderr.txt"' EXIT
sleep 6
drive() { swift "$root/tests/screen/drive.swift" veintapshop "$@"; copied="$(pbpaste)"; echo "copied: $copied"; }
drive 45 105 chord
[[ "$copied" == *'app.blood:26:9'* ]]
# The app hears clicks again, and opens its sheet. The keys then take the part around its title.
mkdir -p sheet; cd sheet
drive 45 150 click
sleep 1
drive 60 28 keys
[[ "$(head -1 <<< "$copied")" == *'app.blood:37:9'* ]]
