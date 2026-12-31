#!/usr/bin/env bash
# Tests the bloodcell adapter in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/native-bloodcell/test.sh [blood test options]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
revision=2111c3c23b99e335c454b16ce628b0034d906758
work="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/bloodcell"
library="$(bash "$root/packages/native-core/fetch.sh" https://github.com/sureshkrishnan-ai/bloodcell "$revision")"
mkdir -p "$work/packages"
for package in veintap index term overlay native-core native-bloodcell; do rsync -a --delete --delete-excluded --exclude 'package.lock' --exclude '/*_tests.blood' "$root/packages/$package/" "$work/packages/$package/"; done
bash "$root/packages/native-bloodcell/patch/patch.sh" "$library" "$work/library"
printf 'Workspace {\n    members: ["packages/veintap", "packages/index", "packages/term", "packages/overlay", "packages/native-core", "packages/native-bloodcell/adapter", "packages/native-bloodcell/app", "library"]\n    toolchain: "0.0.25"\n}\n' > "$work/workspace.blood"
cd "$work"
rm -f package.lock; blood pkg lock
blood check packages/native-core packages/native-bloodcell/adapter packages/native-bloodcell/app
blood lint packages/native-core packages/native-bloodcell/adapter packages/native-bloodcell/app
blood test packages/native-bloodcell/app "$@"
