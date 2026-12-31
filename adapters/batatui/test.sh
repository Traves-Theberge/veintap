#!/usr/bin/env bash
# Marks the test kitchen as `veintap dev` does and tests the copy, in a workspace of its own.
#
# batatui itself is unmodified. It needs allow_ffi for its own terminal loop, which calls Blood's terminal functions.
# Run it as: ./scripts/blood.sh exec bash adapters/batatui/test.sh [test | terminal | build | check]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${VEINTAP_BATATUI_WORK:-$HOME/.cache/veintap-tui/kitchen}"
mkdir -p "$work/packages" "$work/source" "$work/adapter"
for package in index term html; do rsync -a --delete --exclude package.lock --exclude test "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude package.lock --exclude test "${VEINTAP_CLI_SOURCE:-$root/packages/cli}/" "$work/packages/cli/"
rsync -a --delete --exclude package.lock --exclude test "$root/adapters/batatui/" "$work/adapter/"
rsync -a --delete --exclude package.lock --exclude kitchen_tests.blood "$root/adapters/batatui/test/app/" "$work/source/"
rsync -a --delete --exclude package.lock "$root/tests/tmux" "$root/adapters/batatui/test/terminal" "$work/"
printf 'Workspace {\n    members: ["packages/*", "adapter", "app", "tmux", "terminal"]\n    toolchain: "0.0.25"\n%s\n}\n' "$(sed -n '/^    grants: \[/,/^    \]/p' "$root/workspace.blood")" > "$work/workspace.blood"

cd "$work"
rm -rf app
cp -r source app
if [ ! -f package.lock ] || [ -n "$(find packages source tmux terminal adapter -name package.blood -newer package.lock)" ]; then blood pkg lock; fi
blood build packages/cli -o veintap-cli
rm -rf app
./veintap-cli dev source -o app
cp "$root/adapters/batatui/test/app/kitchen_tests.blood" app/
{
    printf 'namespace kitchen\n\nconst SOURCE: str = """\n'
    sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/$$/g' source/main.blood
    printf '"""\n'
} > app/source_tests.blood
case "${1:-test}" in
    build) blood build app -o kitchen ;;
    terminal)
        blood test tmux
        blood build app -o kitchen
        blood build terminal -o kitchen-terminal
        ./kitchen-terminal kitchen source/main.blood ;;
    check) blood check app; blood lint adapter ;;
    *) blood check app; blood test app ;;
esac
