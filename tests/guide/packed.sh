#!/usr/bin/env bash
# Unpacks the archive that scripts/pack.sh wrote in folder $1, checks its SHA-256, and uses the command in it.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
dist="$(cd "$1" && pwd)"
unpacked="$(mktemp -d)"
trap 'rm -rf "$unpacked"' EXIT
cd "$dist"
if command -v sha256sum >/dev/null; then sha256sum --check ./*.sha256; else shasum -a 256 --check ./*.sha256; fi
case "$(uname -s)" in
  MINGW* | MSYS*) "$(cygpath -S)/tar.exe" -xf ./*.zip -C "$unpacked" ;;
  *) tar -xzf ./*.tar.gz -C "$unpacked" ;;
esac
VEINTAP="$(echo "$unpacked"/*/veintap)" "$here/command.sh"
