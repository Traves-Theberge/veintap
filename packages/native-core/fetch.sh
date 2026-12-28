#!/usr/bin/env bash
# fetch.sh URL REVISION: downloads that commit of a library once and prints its folder. Runs nothing from it.
set -euo pipefail
source="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/sources/$2"
if [ ! -d "$source" ]; then
    rm -rf "$source.part"
    git init -q "$source.part"
    git -C "$source.part" fetch -q --depth 1 "$1" "$2"
    git -C "$source.part" -c core.hooksPath=/dev/null checkout -q FETCH_HEAD
    mv "$source.part" "$source"
fi
echo "$source"
