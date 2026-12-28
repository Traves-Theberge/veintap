#!/usr/bin/env bash
# Builds a terminal sample with the picker in it, and runs it here: bash examples/terminal/run.sh harbor | tui | eddatui | batatui
# Ctrl+G picks, a click copies, q quits.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cache="$HOME/.cache/veintap-tui"
case "${1:-}" in
    harbor)
        script=packages/tui/test.sh app="$cache/harbor/app-built"
        export VEINTAP_TUI_WORK="$cache/harbor" VEINTAP_TUI_APP="$root/examples/terminal/harbor" ;;
    tui) script=packages/tui/test.sh app="$cache/board/board" ;;
    eddatui) script=packages/eddatui/test.sh app="$cache/desk/desk" ;;
    batatui) script=adapters/batatui/test.sh app="$cache/kitchen/kitchen" ;;
    *) sed -n 2,3p "$0"; exit 2 ;;
esac
"$root/scripts/blood.sh" exec bash "$root/$script" build
# The build's lock is free again while the app is open.
exec "$app" "${@:2}"
