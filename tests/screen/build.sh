#!/usr/bin/env bash
# Makes and builds the copies of two apps that people use on a screen, in FOLDER: prefs, made with ui, and board, for a terminal.
#   VEINTAP=/path/to/veintap ./tests/screen/build.sh FOLDER
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
mkdir -p "$1/board/packages"
cp -r "$root/tests/ui/prefs" "$1/"
rm "$1/prefs/picks.blood.in"
(cd "$1/prefs" && blood pkg lock)
"$VEINTAP" dev "$1/prefs"
(cd "$1/prefs-dev" && blood build prefs.main -o ../prefs.exe)

cd "$1/board"
for package in index term html tui cli; do cp -r "$root/packages/$package" packages/; rm -rf "packages/$package/test"; done
cp -r "$root/packages/tui/test/app" source
rm source/board_tests.blood
sed 's|members: .*|members: ["packages/*", "app"]|' "$root/workspace.blood" > workspace.blood
"$VEINTAP" dev source -o app
blood pkg lock
blood build app -o ../board.exe
