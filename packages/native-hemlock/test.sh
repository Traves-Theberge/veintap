#!/usr/bin/env bash
# Tests Veintap on hemlock's desktop part in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/native-hemlock/test.sh [blood test options]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
revision=7eccfa0981971dbc68cb2d729cef28a895800355
work="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/hemlock"
library="$(bash "$root/packages/native-core/fetch.sh" https://github.com/lpturmel/hemlock "$revision")"
mkdir -p "$work/packages"
for package in veintap index overlay native-hemlock; do rsync -a --delete --delete-excluded --exclude 'package.lock' --exclude '/*_tests.blood' "$root/packages/$package/" "$work/packages/$package/"; done
mkdir -p "$work/packages/harness"; rsync -a --delete --exclude package.lock "$root/packages/compat/harness/" "$work/packages/harness/"
bash "$root/packages/native-hemlock/patch.sh" "$library" "$work/library"
printf 'Workspace {\n    members: ["packages/veintap", "packages/index", "packages/overlay", "packages/harness", "packages/native-hemlock/app", "library/core", "library/desktop"]\n    toolchain: "0.0.28"\n}\n' > "$work/workspace.blood"
cd "$work"
rm -f package.lock; blood pkg lock
blood check packages/native-hemlock/app
blood lint packages/native-hemlock/app
blood test packages/native-hemlock/app "$@"
