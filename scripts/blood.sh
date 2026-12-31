#!/usr/bin/env bash
# Runs Blood on a mirror of this repo on the Linux disk: Blood rejects WSL's Windows mounts.
#   ./scripts/blood.sh test                 any Blood command
#   ./scripts/blood.sh exec COMMAND ARGS    any other command, in the mirror
# Commands wait for each other, because two Blood compiles at once can use up a computer's memory.
#   BLOOD_VERSION    the one that workspace.blood is pinned to, by default; the mirror's pins follow it
#   VEINTAP_MIRROR   the mirror's folder; give every copy of the repo its own
#   VEINTAP_FREE_MB  memory that must be free before a command starts, 2560 by default
# The work is in tools/mirror.blood. This only finds the Blood that builds it.
set -euo pipefail
project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export BLOOD_VERSION="${BLOOD_VERSION:-$(sed -n 's/^ *toolchain: "\([^"]*\)".*/\1/p' "$project/workspace.blood")}"
export PATH="$HOME/toolchains/blood-$BLOOD_VERSION:$PATH"
export BLOOD_TOOLCHAIN=local BLOOD_JOBS="${BLOOD_JOBS:-4}" BLOOD_THREADS="${BLOOD_THREADS:-4}"
exec "$project/scripts/tools.sh" blood "$project" "$@"
