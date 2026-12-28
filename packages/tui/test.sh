#!/usr/bin/env bash
# Marks the test board as `veintap instrument` does and tests the copy, in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/tui/test.sh [test | terminal | build | check]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${VEINTAP_TUI_WORK:-$HOME/.cache/veintap-tui/board}"
mkdir -p "$work/packages" "$work/source"
for package in index term html tui; do rsync -a --delete --exclude package.lock --exclude test "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude package.lock --exclude test "${VEINTAP_CLI_SOURCE:-$root/packages/cli}/" "$work/packages/cli/"
rsync -a --delete --exclude package.lock --exclude board_tests.blood "$root/packages/tui/test/app/" "$work/source/"
printf 'Workspace {\n    members: ["packages/*", "app"]\n    toolchain: "0.0.25"\n%s\n}\n' "$(sed -n '/^    grants: \[/,/^    \]/p' "$root/workspace.blood")" > "$work/workspace.blood"

cd "$work"
rm -rf app
cp -r source app
if [ ! -f package.lock ] || [ -n "$(find packages source -name package.blood -newer package.lock)" ]; then blood pkg lock; fi
blood build packages/cli -o veintap-cli
rm -rf app
./veintap-cli instrument source -o app
cp "$root/packages/tui/test/app/board_tests.blood" app/
{
    printf 'namespace board\n\nconst SOURCE: str = """\n'
    sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/$$/g' source/main.blood
    printf '"""\n'
} > app/source_tests.blood
case "${1:-test}" in
    build) blood build app -o board ;;
    terminal) blood build app -o board && python3 -B "$root/packages/tui/test/pty.py" board source/main.blood ;;
    check) blood check app ;;
    *) blood check app; blood test app ;;
esac
