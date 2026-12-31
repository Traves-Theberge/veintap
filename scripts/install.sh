#!/usr/bin/env bash
# Builds Veintap and installs it for this user: the program and the picker's files in
# ~/.local/share/veintap, and the command in ~/.local/bin. PREFIX names another place than ~/.local.
# For Linux and macOS. On Windows itself, use install.ps1. The work is in tools/install.blood. This only finds what that needs.
set -euo pipefail
project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
die() { echo "install.sh: $1" >&2; exit 1; }
case "$project" in /mnt/?/*) die "Blood can't build on a Windows disk: clone Veintap into your Linux home folder" ;; esac
for tool in blood clang wasm-ld curl; do command -v "$tool" >/dev/null || die "$tool is not on your PATH"; done
oldest=0.0.25
BLOOD_VERSION="$(blood --version | awk '{ print $2; exit }')"; export BLOOD_VERSION
[ "$(printf '%s\n' "$oldest" "$BLOOD_VERSION" | sort -V | head -n 1)" = "$oldest" ] || die "Veintap needs Blood $oldest or newer, and this is $BLOOD_VERSION"
exec "$project/scripts/tools.sh" install "${PREFIX:-$HOME/.local}"
