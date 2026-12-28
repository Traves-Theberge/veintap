#!/usr/bin/env bash
# Runs Blood on a mirror of this repo on the Linux disk: Blood rejects WSL's Windows mounts.
#   ./scripts/blood.sh test                 any Blood command
#   ./scripts/blood.sh exec COMMAND ARGS    any other command, in the mirror
# Commands wait for each other, because two Blood compiles at once can use up a computer's memory.
#   BLOOD_VERSION    0.0.25, the oldest supported one, by default; the mirror's pins follow it
#   VEINTAP_MIRROR   the mirror's folder; give every copy of the repo its own
#   VEINTAP_FREE_MB  memory that must be free before a command starts, 2560 by default
set -euo pipefail
oldest=0.0.25
export BLOOD_VERSION="${BLOOD_VERSION:-$oldest}"
export PATH="$HOME/toolchains/blood-$BLOOD_VERSION:$PATH"
export BLOOD_TOOLCHAIN=local BLOOD_JOBS="${BLOOD_JOBS:-4}" BLOOD_THREADS="${BLOOD_THREADS:-4}"

project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mirror="${VEINTAP_MIRROR:-$HOME/.cache/veintap-mirror}"
if [ "$BLOOD_VERSION" != "$oldest" ]; then mirror="$mirror-$BLOOD_VERSION"; fi
need_mb="${VEINTAP_FREE_MB:-2560}"
mkdir -p "$mirror" "$HOME/.cache"

free_mb() { awk '/^MemAvailable:/ { print int($2 / 1024) }' /proc/meminfo; }

exec 9>"$HOME/.cache/blood-build.lock"
flock -n 9 || { echo "blood.sh: waiting for another Blood command" >&2; flock 9; }
while [ "$(free_mb)" -lt "$need_mb" ]; do echo "blood.sh: waiting for $need_mb MB free" >&2; sleep 2; done

rsync -a --delete --exclude .git --exclude .blood --exclude dist --exclude target --exclude package.lock "$project/" "$mirror/"
cd "$mirror"
# Blood builds only what is pinned to its own version.
if [ "$BLOOD_VERSION" != "$oldest" ]; then
  grep -rlF --include='*.blood' --include='*.sh' --exclude-dir=.blood "toolchain: \"$oldest\"" . | xargs -r sed -i "s/toolchain: \"$oldest\"/toolchain: \"$BLOOD_VERSION\"/"
fi
status=0
if [ "${1:-}" = exec ]; then shift; "$@" 9>&- || status=$?; else blood "$@" 9>&- || status=$?; fi
# The locks and the output of another version stay in its mirror.
if [ "$BLOOD_VERSION" != "$oldest" ]; then exit "$status"; fi
find . -name package.lock -not -path './.blood/*' -exec cp --parents {} "$project/" \;
for out in dist target; do if [ -d "$out" ]; then rsync -a "$out" "$project/"; fi; done
exit "$status"
