#!/usr/bin/env bash
# Tests the ichor adapter in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/native-ichor/test.sh [blood test options]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
revision=9efb932d4f88be216b8a9cb5e2cda08fb62915f7
work="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/ichor"
library="$(bash "$root/packages/native-core/fetch.sh" https://github.com/pc-style/ichor "$revision")"
mkdir -p "$work/packages"
for package in veintap index term native-core; do rsync -a --delete --delete-excluded --exclude 'package.lock' --exclude '/*_tests.blood' "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude package.lock --exclude app/marked.blood "$root/packages/native-ichor/" "$work/packages/native-ichor/"
bash "$root/packages/native-ichor/patch/patch.sh" "$library" "$work/library"
printf 'Workspace {\n    members: ["packages/veintap", "packages/index", "packages/term", "packages/native-core", "packages/native-ichor/adapter", "packages/native-ichor/marker", "packages/native-ichor/app", "library/pkg/*"]\n    toolchain: "0.0.28"\n}\n' > "$work/workspace.blood"
cd "$work"
app=packages/native-ichor/app
mkdir -p original; cp "$app/app.blood" "$app/gallery.blood" original/
rm -f package.lock; blood pkg lock
# The app that is built is the marked copy; tests look lines up in the original.
for file in app gallery; do blood run packages/native-ichor/marker -- ichor.Site "src/$file.blood" "original/$file.blood" "$app/$file.blood"; done
blood check packages/native-core packages/native-ichor/adapter "$app"
blood lint packages/native-core packages/native-ichor/adapter packages/native-ichor/marker
blood test "$app" "$@"
