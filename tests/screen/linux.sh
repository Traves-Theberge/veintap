#!/usr/bin/env bash
# Picks in the window of prefs, which build.sh leaves in FOLDER, on an X11 screen. Without one: xvfb-run ./tests/screen/linux.sh FOLDER
# Needs xdotool, xclip and ImageMagick.
set -euo pipefail
app="$(cd "$1" && pwd)/prefs.exe"
mkdir -p shots
echo "nothing yet" | xclip -selection clipboard
env -u WAYLAND_DISPLAY "$app" 2> shots/stderr.txt & trap 'kill %1 2>/dev/null; cat shots/stderr.txt' EXIT
window="$(timeout 30 xdotool search --sync --name '^Prefs$' | head -1)"
xdotool getwindowgeometry "$window"
xdotool windowfocus "$window" || true
sleep 3
shot() { import -window root "shots/$1.png"; }
xdotool mousemove --window "$window" 282 20
shot before
# Held down, a key repeats.
xdotool keydown ctrl
for _ in $(seq 30); do xdotool keydown c; sleep 0.05; done
xdotool keyup c keyup ctrl
sleep 0.5
xdotool mousemove --window "$window" 284 20
sleep 1
shot picking
xdotool click 1
sleep 1
shot copied
copied="$(timeout 5 xclip -selection clipboard -o)"
echo "copied: $copied"
[[ "$copied" == *'ui.kit.switch "s"'* ]]
