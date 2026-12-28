#!/usr/bin/env bash
# Packs an installed Veintap for download, with its SHA-256 beside it. It needs no other file to run.
#   ./scripts/pack.sh FOLDER NAME OUT
# FOLDER is what install.sh or install.ps1 wrote, and NAME the archive's name without its ending:
# .zip on Windows, .tar.gz elsewhere.
set -euo pipefail
from="$(cd "$1" && pwd)" name="$2"
mkdir -p "$3"
out="$(cd "$3" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -R "$from" "$work/$name"

# The program holds parts of Blood's library, and blood-dom.min.js is blood-web's: both have this license.
blood="$(dirname "$(command -v blood)")"
if [ ! -f "$blood/LICENSE" ]; then blood="$(dirname "$blood")"; fi
cp "$blood/LICENSE" "$work/$name/LICENSE-blood"
cp "$blood/THIRD-PARTY-NOTICES.md" "$work/$name/THIRD-PARTY-NOTICES-blood.md"

cd "$work"
case "$(uname -s)" in
  MINGW* | MSYS*) file="$name.zip"; "$(cygpath -S)/tar.exe" -a -cf "$file" "$name" ;;
  *) file="$name.tar.gz"; COPYFILE_DISABLE=1 tar -czf "$file" "$name" ;;
esac
if command -v sha256sum >/dev/null; then sha256sum "$file"; else shasum -a 256 "$file"; fi | sed 's/ \*/  /' > "$file.sha256"
mv "$file" "$file.sha256" "$out/"
cat "$out/$file.sha256"
