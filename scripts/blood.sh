#!/usr/bin/env bash
# Runs Blood 0.0.25 on a mirror of this repo on the Linux disk: Blood rejects WSL's Windows mounts.
# Heavy commands share one lock, because two Blood compiles at once can exhaust this computer's memory.
set -euo pipefail
export PATH="$HOME/toolchains/blood-0.0.25:$PATH"
export BLOOD_TOOLCHAIN=local BLOOD_JOBS="${BLOOD_JOBS:-4}" BLOOD_THREADS="${BLOOD_THREADS:-4}"

project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mirror="${HEMOSTAT_MIRROR:-$HOME/.cache/hemostat-mirror}"
need_mb="${HEMOSTAT_FREE_MB:-2560}"
mkdir -p "$mirror" "$HOME/.cache"

free_mb() { awk '/^MemAvailable:/ { print int($2 / 1024) }' /proc/meminfo; }

exec 9>"$HOME/.cache/tarot-build.lock"
flock -n 9 || { echo "blood.sh: waiting for another Blood command" >&2; flock 9; }
while [ "$(free_mb)" -lt "$need_mb" ]; do echo "blood.sh: waiting for $need_mb MB free" >&2; sleep 2; done

rsync -a --delete --exclude .git --exclude .blood --exclude dist --exclude target --exclude package.lock "$project/" "$mirror/"
cd "$mirror"
status=0
if [ "${1:-}" = exec ]; then shift; "$@" 9>&- || status=$?; else blood "$@" 9>&- || status=$?; fi
find . -name package.lock -not -path './.blood/*' -exec cp --parents {} "$project/" \;
for out in dist target; do if [ -d "$out" ]; then rsync -a "$out" "$project/"; fi; done
exit "$status"
