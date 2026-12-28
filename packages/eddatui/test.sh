#!/usr/bin/env bash
# Marks the test desk as `veintap dev` does and tests the copy with eddatui itself, in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/eddatui/test.sh [test | terminal | build | check]
# EDDATUI names a clone of eddatui to test with instead of the revision below.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${VEINTAP_EDDATUI_WORK:-$HOME/.cache/veintap-tui/desk}"
mkdir -p "$work/packages" "$work/source"
if [ -z "${EDDATUI:-}" ]; then
    rev=e150869d1b60a84abf47f67b363460eb613fd2ebd68253ee4f75b8bd5f955f9f
    EDDATUI="$HOME/.cache/veintap-tui/eddatui-$rev"
    if [ ! -d "$EDDATUI/pkg/eddatui" ]; then
        rm -rf "$EDDATUI"
        git clone --quiet https://github.com/eddacraft/eddacraft-tui-blood.git "$EDDATUI"
        git -C "$EDDATUI" checkout --quiet "$rev"
    fi
fi
for package in index term html tui eddatui; do rsync -a --delete --exclude package.lock --exclude test "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude package.lock --exclude test "${VEINTAP_CLI_SOURCE:-$root/packages/cli}/" "$work/packages/cli/"
rsync -a --delete --exclude '*_tests.blood' "$EDDATUI/pkg/eddatui/" "$work/eddatui/"
rsync -a --delete --exclude package.lock --exclude desk_tests.blood "$root/packages/eddatui/test/app/" "$work/source/"
rsync -a --delete --exclude package.lock "$root/tests/tmux" "$root/packages/eddatui/test/terminal" "$work/"
printf 'Workspace {\n    members: ["packages/*", "eddatui", "app", "tmux", "terminal"]\n    toolchain: "0.0.25"\n%s\n}\n' "$(sed -n '/^    grants: \[/,/^    \]/p' "$root/workspace.blood")" > "$work/workspace.blood"

cd "$work"
rm -rf app
cp -r source app
if [ ! -f package.lock ] || [ -n "$(find packages source tmux terminal eddatui -name package.blood -newer package.lock)" ]; then blood pkg lock; fi
blood build packages/cli -o veintap-cli
rm -rf app
./veintap-cli dev source -o app
cp "$root/packages/eddatui/test/app/desk_tests.blood" app/
{
    printf 'namespace desk\n\nconst SOURCE: str = """\n'
    sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/$$/g' source/main.blood
    printf '"""\n'
} > app/source_tests.blood
case "${1:-test}" in
    build) blood build app -o desk ;;
    terminal)
        blood test tmux
        blood build app -o desk
        blood build terminal -o desk-terminal
        ./desk-terminal desk source/main.blood ;;
    check) blood check app ;;
    *) blood check app; blood test app ;;
esac
