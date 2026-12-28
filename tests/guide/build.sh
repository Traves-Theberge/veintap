#!/usr/bin/env bash
# Follows docs/guide.md for five fresh sites: installs Veintap, copies each site, and builds both the
# copy and the original. browser.mjs then picks elements of the copies and searches the originals.
#   ./scripts/blood.sh exec bash tests/guide/build.sh
#   PLAYWRIGHT=/path/to/playwright-core node --test tests/guide/browser.mjs
# CLOT is a checkout of https://github.com/ChandlerBaskins/blood-clot; without it, that site is left out.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
out="$root/target/guide"
clot="${CLOT:-}"
work="${WORK:-$HOME/.cache/veintap-guide}"
toolchain="$(dirname "$(command -v blood)")"

rm -rf "$work/sites" "$out"
mkdir -p "$work/sites" "$out"
PREFIX="$work/local" bash "$root/scripts/install.sh"
export PATH="$work/local/bin:$PATH"

cp -r "$root/tests/guide/"{shop,manual,plain,served} "$work/sites/"
cd "$work/sites"
cp "$work/local/share/veintap/blood-dom.min.js" shop/

# Runs a command in folder $1; blood-clot's own programs get no network and no other folder.
sandboxed() {
  bwrap --unshare-all --die-with-parent --clearenv --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
    --proc /proc --dev /dev --tmpfs /tmp --ro-bind "$toolchain" /toolchain --bind "$1" /app --chdir /app \
    --setenv HOME /tmp --setenv PATH /toolchain:/usr/bin --setenv BLOOD_TOOLCHAIN local --setenv BLOOD_WASM_LD /app/tools/wasm-ld.sh \
    --setenv BLOOD_JOBS "${BLOOD_JOBS:-4}" --setenv BLOOD_THREADS "${BLOOD_THREADS:-4}" "${@:2}"
}
build() {
  case "$1" in
    shop*) (cd "$1" && blood pkg lock && bash build.sh) ;;
    manual* | served*) (cd "$1" && blood pkg lock && blood run) ;;
    clot*)
      sandboxed "$PWD/$1" blood run tools/webc.blood -- counter --scope c0 --gen-dir gen --css-out dist
      sandboxed "$PWD/$1" blood build blood_web.main --target wasm32-unknown-unknown --emit cdylib -o dist/app.wasm
      ;;
  esac
}
sites=(shop manual plain served)
if [ -d "$clot" ]; then
  mkdir clot
  cp -r "$clot"/{counter,web,js,tools,index.html,main.blood,package.blood} clot/
  sites+=(clot)
fi
for site in "${sites[@]}"; do
  find "$site" -type f -exec sha256sum {} + > "$work/before"
  veintap instrument "$site" -o "$site-dev"
  sha256sum --check --quiet "$work/before"
  build "$site-dev"
  build "$site"
done
# The daily loop: an edit moves each place by a line, and the second run and build follow it.
sed -i '1i // A new first line.' shop/counter/counter.blood
sed -i '1i <!-- A new first line. -->' plain/about/index.html
sed -i 's/Start here/Start there/' manual/pages.blood
options=(--option toolbar=off --option context-lines=0)
veintap instrument shop -o shop-dev
veintap instrument plain -o plain-dev
veintap instrument manual -o manual-dev "${options[@]}"
for site in shop manual; do build "$site-dev"; build "$site"; done
# As the program says for a server's own pages.
cp -r served-dev/veintap served-dev/dist/
for site in "${sites[@]}"; do
  mkdir "$out/$site"
  case "$site" in
    plain) cp -r plain "$out/plain/production"; cp -r plain-dev "$out/plain/copy" ;;
    clot) for kind in production copy; do from=clot; [ $kind = copy ] && from=clot-dev; mkdir "$out/clot/$kind"; cp -r $from/{index.html,js,dist} "$out/clot/$kind/"; done
      cp -r clot-dev/veintap "$out/clot/copy/" ;;
    *) cp -r "$site/dist" "$out/$site/production"; cp -r "$site-dev/dist" "$out/$site/copy" ;;
  esac
  cp -r "$site" "$out/$site/source"
  rm -rf "$out/$site/source/"{dist,target,.blood}
done
