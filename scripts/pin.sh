#!/usr/bin/env bash
# Pins every workspace and app below the current folder, a copy of this repository, to Blood $1, which has to be on the PATH.
# Blood builds only what is pinned to its own version. The work is in tools/pins.blood.
set -euo pipefail
[ "$1" != "$(sed -n 's/^ *toolchain: "\([^"]*\)".*/\1/p' workspace.blood)" ] || exit 0
export BLOOD_VERSION="$1"
exec "$(dirname "${BASH_SOURCE[0]}")/tools.sh" pin "$PWD" "$1"
