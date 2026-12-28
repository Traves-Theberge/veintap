#!/usr/bin/env bash
# Marks the test kitchen as `veintap instrument` does and tests the copy, in a workspace of its own.
#
# batatui itself is unmodified and gets no FFI grant. Only its own terminal loop needs one, and the adapter's
# loop takes its place.
# Run it as: ./scripts/blood.sh exec bash adapters/batatui/test.sh [test | terminal | build | check]
# BATATUI names a clone of batatui to test with instead of the revision below.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${VEINTAP_BATATUI_WORK:-$HOME/.cache/veintap-tui/kitchen}"
mkdir -p "$work/packages" "$work/source" "$work/adapter" "$work/batatui"
if [ -z "${BATATUI:-}" ]; then
    rev=148b86ce2f21cf4f38402358762f7bb8d625d682
    BATATUI="$HOME/.cache/veintap-tui/batatui-$rev"
    if [ ! -f "$BATATUI/package.blood" ]; then
        rm -rf "$BATATUI"
        git clone --quiet https://github.com/orhun/batatui.git "$BATATUI"
        git -C "$BATATUI" checkout --quiet "$rev"
    fi
fi
for package in index term html; do rsync -a --delete --exclude package.lock --exclude test "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude package.lock --exclude test "${VEINTAP_CLI_SOURCE:-$root/packages/cli}/" "$work/packages/cli/"
rsync -a --delete --exclude package.lock --exclude test "$root/adapters/batatui/" "$work/adapter/"
rsync -a --delete --exclude package.lock --exclude kitchen_tests.blood "$root/adapters/batatui/test/app/" "$work/source/"
rsync -a --delete --exclude .git --exclude package.lock "$BATATUI/" "$work/batatui/"
printf 'Workspace {\n    members: ["packages/*", "batatui", "adapter", "app"]\n    toolchain: "0.0.25"\n}\n' > "$work/workspace.blood"

cd "$work"
rm -rf app
cp -r source app
if [ ! -f package.lock ] || [ -n "$(find packages source batatui adapter -name package.blood -newer package.lock)" ]; then blood pkg lock; fi
blood build packages/cli -o veintap-cli
rm -rf app
./veintap-cli instrument source -o app
cp "$root/adapters/batatui/test/app/kitchen_tests.blood" app/
{
    printf 'namespace kitchen\n\nconst SOURCE: str = """\n'
    sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/$$/g' source/main.blood
    printf '"""\n'
} > app/source_tests.blood
case "${1:-test}" in
    build) blood build app -o kitchen ;;
    terminal) blood build app -o kitchen && python3 -B "$root/adapters/batatui/test/pty.py" kitchen source/main.blood ;;
    check) blood check app; blood lint adapter ;;
    *) blood check app; blood test app ;;
esac
