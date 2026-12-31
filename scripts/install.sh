#!/usr/bin/env bash
# Builds Veintap and installs it for this user: the program and the picker's files in
# ~/.local/share/veintap, and the command in ~/.local/bin. PREFIX names another place than ~/.local.
# For Linux and macOS. On Windows itself, use install.ps1.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
prefix="${PREFIX:-$HOME/.local}"
share="$prefix/share/veintap"

die() { echo "install.sh: $1" >&2; exit 1; }
case "$PWD" in /mnt/?/*) die "Blood can't build on a Windows disk: clone Veintap into your Linux home folder" ;; esac
for tool in blood clang wasm-ld curl; do command -v "$tool" >/dev/null || die "$tool is not on your PATH"; done
# macOS has shasum instead.
sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d " " -f 1; }

# Veintap is built with the Blood that builds your apps.
oldest=0.0.25
version="$(blood --version | awk '{ print $2; exit }')"
[ "$(printf '%s\n' "$oldest" "$version" | sort -V | head -n 1)" = "$oldest" ] || die "Veintap needs Blood $oldest or newer, and this is $version"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Only the packages that the program and the picker need: the others have large dependencies.
used=()
use() {
  [[ " ${used[*]-} " == *" packages/$1 "* ]] && return
  used+=("packages/$1")
  local name
  for name in $(sed -n 's/.*Dep { name: "veintap\.\([a-z-]*\)".*/\1/p' "packages/$1/package.blood"); do use "$name"; done
}
use cli
use web
mkdir "$work/packages" "$work/built"
cp -r "${used[@]}" "$work/packages/"
members=$(printf '"%s", ' "${used[@]}")
pinned="$(sed -n 's/^ *toolchain: "\([^"]*\)".*/\1/p' workspace.blood)"
printf 'Workspace {\n    members: [%s]\n    toolchain: "%s"\n%s\n}\n' "${members%, }" "$pinned" "$(sed -n '/^    grants: \[/,/^    \]/p' workspace.blood)" > "$work/workspace.blood"
pin="$PWD/scripts/pin.sh"
(cd "$work" && bash "$pin" "$version")
if [ -f package.lock ] && [ "$version" = "$pinned" ]; then cp package.lock "$work/"; fi

# blood-web's browser file, from the revision that the picker is built with.
rev=$(sed -n 's/.*rev: "\([0-9a-f]*\)".*/\1/p' packages/web/package.blood)
sum=ee7a888f44edfa51099a4505876afb41029f27dbbcd28f45e6d875e64fe4b393
dom="$work/built/blood-dom.min.js"
if [ -f target/blood-dom.min.js ]; then cp target/blood-dom.min.js "$dom"; fi
if [ ! -f "$dom" ] || [ "$(sha256 "$dom")" != "$sum" ]; then
  curl -fsSL --retry 3 -o "$dom" "https://raw.githubusercontent.com/anomalyco/blood-web/$rev/js/blood-dom.min.js"
  [ "$(sha256 "$dom")" = "$sum" ] || die "blood-dom.min.js is not the file that Veintap expects"
fi
cp packages/web/js/veintap.js LICENSE "$work/built/"

# The source of the picker for apps made with ui: Blood builds it into the development copy.
for name in index veintap overlay; do
  mkdir -p "$work/built/packages/$name"
  find "packages/$name" -maxdepth 1 -name '*.blood' ! -name '*_tests.blood' -exec cp {} "$work/built/packages/$name/" \;
done
mkdir "$work/built/packages/overlay/js"
cp packages/overlay/js/overlay.js "$work/built/packages/overlay/js/"

(
  cd "$work"
  blood pkg lock
  blood build veintap.cli.main -o built/veintap
  blood build veintap.web.root -o built/veintap.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
)

mkdir -p "$share" "$prefix/bin"
# A running program can't be written over, but it can be replaced.
rm -rf "$share/veintap" "$share/packages"
cp -r "$work/built/"* "$share/"
ln -sfn "$share/veintap" "$prefix/bin/veintap"
echo "Installed veintap in $prefix/bin."
case ":$PATH:" in *":$prefix/bin:"*) ;; *) echo "Add it to your PATH: export PATH=\"$prefix/bin:\$PATH\"" ;; esac
