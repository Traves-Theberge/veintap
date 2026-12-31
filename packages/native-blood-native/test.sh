#!/usr/bin/env bash
# Tests the blood-native adapter, with rubro's components, in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/native-blood-native/test.sh [blood test options]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/blood-native"
library="$(bash "$root/packages/native-core/fetch.sh" https://github.com/erkamyaman/blood-native 9784cc122d20b1ff3014c157cefc66200574cf7c)"
rubro="$(bash "$root/packages/native-core/fetch.sh" https://github.com/caionunespn/rubro 025ac71d0475d0efb7bb06195b77936bbf0dec5f)"
mkdir -p "$work/packages"
for package in index term native-core native-blood-native; do rsync -a --delete --delete-excluded --exclude 'package.lock' --exclude '/*_tests.blood' "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude '*_tests.blood' --exclude package.lock "$library/blood/native/" "$work/library/"
# Rubro is copied into an app's own sources; here it is the package `app`, as in its gallery.
mkdir -p "$work/rubro"; rsync -a --delete --exclude '*_tests.blood' "$rubro/gallery/src/ui/" "$work/rubro/"
printf 'Package {\n    name: "app"\n    version: "0.1.0"\n    deps: [Dep { name: "native", source: .Path { path: "../library" } }]\n}\n' > "$work/rubro/package.blood"
printf 'Workspace {\n    members: ["packages/index", "packages/term", "packages/native-core", "packages/native-blood-native/adapter", "packages/native-blood-native/app", "library", "rubro"]\n    toolchain: "0.0.25"\n}\n' > "$work/workspace.blood"
cd "$work"
rm -f package.lock; blood pkg lock
blood check packages/native-core packages/native-blood-native/adapter packages/native-blood-native/app
blood lint packages/native-core packages/native-blood-native/adapter packages/native-blood-native/app
blood test packages/native-blood-native/app "$@"
