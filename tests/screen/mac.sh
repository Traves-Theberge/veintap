#!/usr/bin/env bash
# Picks in the window of prefs, which `./scripts/tools.sh screen-apps` leaves in FOLDER, on the screen of a Mac.
#   ./tests/screen/mac.sh FOLDER
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
app="$(cd "$1" && pwd)/prefs.exe"
mkdir -p shots && cd shots
echo "nothing yet" | pbcopy
"$app" & trap 'kill %1' EXIT
sleep 6
swift "$here/drive.swift" prefs 280 21
copied="$(pbpaste)"
echo "copied: $copied"
[[ "$copied" == *'ui.kit.switch "s"'* ]]
