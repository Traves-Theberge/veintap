#!/usr/bin/env bash
# Picks in the window of prefs, which `./scripts/tools.sh screen-apps` leaves in FOLDER, under Wayland: ./tests/screen/wayland.sh FOLDER
# Starts a sway of its own that nobody sees. Needs sway, wtype, wl-clipboard, wayland-info, socat, grim, jq and ImageMagick.
set -euo pipefail
app="$(cd "$1" && pwd)/prefs.exe"
mkdir -p shots
XDG_RUNTIME_DIR="$(mktemp -d)"; export XDG_RUNTIME_DIR
unset DISPLAY WAYLAND_DISPLAY
config="$XDG_RUNTIME_DIR/config"
printf 'xwayland disable\noutput HEADLESS-1 resolution 1280x800\ndefault_border none\n' > "$config"
WLR_BACKENDS=headless WLR_LIBINPUT_NO_DEVICES=1 WLR_RENDERER=pixman sway --config "$config" 2> shots/sway.txt &
trap 'kill $(jobs -p) 2>/dev/null; cat shots/stderr.txt; tail -5 shots/sway.txt' EXIT
touch shots/stderr.txt
wait_for() { for _ in $(seq 60); do if "$@"; then return; fi; sleep 0.5; done; echo "wayland.sh: waited too long for: $*" >&2; exit 1; }
has_socket() { [ -S "$XDG_RUNTIME_DIR/wayland-1" ] && ls "$XDG_RUNTIME_DIR"/sway-ipc.*.sock > /dev/null 2>&1; }
wait_for has_socket
export WAYLAND_DISPLAY=wayland-1
SWAYSOCK="$(ls "$XDG_RUNTIME_DIR"/sway-ipc.*.sock)"; export SWAYSOCK
# This screen has no mouse, and an app hears one only while it's plugged in. These are the three messages of
# the Wayland protocol that plug one in: get the registry, bind the manager, make a pointer.
manager="$(wayland-info | sed -n "s/.*'zwlr_virtual_pointer_manager_v1'.*name: *\([0-9]*\).*/\1/p")"
{
    printf '\x01\0\0\0\x01\0\x0c\0\x02\0\0\0'
    printf "\\x02\\0\\0\\0\\0\\0\\x38\\0\\x$(printf %02x "$manager")\\0\\0\\0\\x20\\0\\0\\0zwlr_virtual_pointer_manager_v1\\0\\x01\\0\\0\\0\\x03\\0\\0\\0"
    printf '\x03\0\0\0\0\0\x10\0\0\0\0\0\x04\0\0\0'
    sleep 120
} | socat - "UNIX-CONNECT:$XDG_RUNTIME_DIR/wayland-1" > /dev/null &
has_mouse() { swaymsg -t get_inputs | jq -e 'any(.[]; .type == "pointer")' > /dev/null; }
wait_for has_mouse
echo "nothing yet" | wl-copy
"$app" 2> shots/stderr.txt &
rect() { swaymsg -t get_tree | jq -r '[.. | objects | select(.name? == "Prefs")][0].rect | "\(.x) \(.y) \(.width) \(.height)"'; }
is_open() { rect | grep -q '^[0-9]'; }
wait_for is_open
shot() { grim "shots/$1.png"; }
is_drawn() { shot before && [ "$(identify -format '%k' shots/before.png)" -gt 1 ]; }
wait_for is_drawn
sleep 1
read -r x y w _ <<< "$(rect)"
echo "window at $x,$y, $w wide"
swaymsg -q '[title="Prefs"] focus'
point() { swaymsg -q "seat - cursor set $1 $2"; }
switch_x=$((x + w - 38)); switch_y=$((y + 20))
point $((switch_x - 2)) "$switch_y"
sleep 1
shot still
# Held down, a key repeats. The picker then shows its toolbar, which a processor can take seconds to draw.
is_picking() { shot picking && ! cmp -s <(convert shots/still.png rgb:-) <(convert shots/picking.png rgb:-); }
wtype -M ctrl -P c -s 1600 -p c -m ctrl
wait_for is_picking
point "$switch_x" "$switch_y"
sleep 1
shot picking
swaymsg -q 'seat - cursor press button1'
sleep 0.1
swaymsg -q 'seat - cursor release button1'
has_copy() { copied="$(timeout 5 wl-paste --no-newline)" && [ "$copied" != "nothing yet" ]; }
wait_for has_copy
shot copied
echo "copied: $copied"
[[ "$copied" == *'ui.kit.switch "s"'* ]]
