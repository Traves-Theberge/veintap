#!/usr/bin/env bash
# Tests the adapter for Vein, by atresnjo, with its gallery, in a workspace of its own.
# Run it as: ./scripts/blood.sh exec bash packages/native-vein/test.sh [blood test options]
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/vein-atresnjo"
source="$(bash "$root/packages/native-core/fetch.sh" https://github.com/atresnjo/vein 3fee6eb22f62ae3824d7347c3058fb757c69441c)"
mkdir -p "$work/packages"
for package in index term native-core native-vein; do rsync -a --delete --delete-excluded --exclude 'package.lock' --exclude '/*_tests.blood' "$root/packages/$package/" "$work/packages/$package/"; done
bash "$root/packages/native-vein/patch/patch.sh" "$source" "$work/library"
printf 'Workspace {\n    members: ["packages/index", "packages/term", "packages/native-core", "packages/native-vein/adapter", "packages/native-vein/app", "library/vein", "library/base", "library/native", "library/system", "library/desktop", "library/mobile", "library/plot", "library/i18n", "library/group", "library/objc", "library/apple", "library/apps/gallery"]\n    toolchain: "0.0.28"\n}\n' > "$work/workspace.blood"
cd "$work"
# A test without a host has no files, so it brings the text of its sources.
(cd packages/native-vein/app; bash ../embed.sh veintap.native_vein.app.sources app.blood) > sources.blood; mv sources.blood packages/native-vein/app/
(cd library/apps/gallery; bash "$work/packages/native-vein/embed.sh" veintap.native_vein.gallery.sources *.blood) > gallery.blood; mv gallery.blood packages/native-vein/app/gallery_sources.blood
rm -f package.lock; blood pkg lock
blood check packages/native-core packages/native-vein/adapter packages/native-vein/app
blood lint packages/native-core packages/native-vein/adapter packages/native-vein/app
# The gallery takes about 30 seconds, which is where Blood stops a test.
blood test packages/native-vein/app '--timeout=veintap.native_vein.gallery.tests.every component of Vein in the gallery leads to its call=120' "$@"
