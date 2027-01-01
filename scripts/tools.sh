#!/usr/bin/env bash
# Runs a command of `tools/`, which is what the scripts here do, written in Blood. Builds it first if its source has changed.
#   ./scripts/tools.sh COMMAND ARGS    with the Blood that is on the PATH, or else the pinned one in ~/toolchains
set -euo pipefail
VEINTAP_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; export VEINTAP_ROOT
source="$VEINTAP_ROOT/tools"
if ! command -v blood >/dev/null; then
  PATH="$HOME/toolchains/blood-$(sed -n 's/^ *toolchain: "\([^"]*\)".*/\1/p' "$VEINTAP_ROOT/workspace.blood"):$PATH"
fi
: "${BLOOD_VERSION:=$(blood -V | cut -d " " -f 2)}"
sum="$(cat "$source"/*.blood "$source"/fit/*.blood | cksum)"
home="$HOME/.cache/veintap-tools/$BLOOD_VERSION-${sum%% *}"
if [ ! -x "$home/tools" ]; then
  # Built elsewhere, because Blood rejects WSL's Windows mounts.
  mkdir -p "$home"
  work="$(mktemp -d "$home/build.XXXXXX")"
  trap 'rm -rf "$work"' EXIT
  cp "$source"/*.blood "$work/"
  mkdir "$work/fit"
  cp "$source"/fit/*.blood "$work/fit/"
  (
    if command -v flock >/dev/null; then exec 9>"$HOME/.cache/blood-build.lock"; flock 9; fi
    cd "$work"
    blood pkg lock 9>&- >&2
    blood build . -o built 9>&- >&2
  )
  if [ -f "$work/built.exe" ]; then mv -f "$work/built.exe" "$home/tools"; else mv -f "$work/built" "$home/tools"; fi
  rm -rf "$work"
  trap - EXIT
fi
exec "$home/tools" "$@"
