#!/usr/bin/env bash
# Puts the picker in the app that blood-native starts a new project with, as the README says, builds it with
# blood-native's own tool and taps it on the phone of its tests.
# Usage: phone.sh CHECKOUT, a checkout of blood-native after `npm ci`. It runs that checkout's tools, and needs Node and clang.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; checkout="$(cd "$1" && pwd)"
app="$(mktemp -d)"; test="$checkout/packages/blood-native/tests/veintap.test.mts"
trap 'rm -rf "$app" "$test"' EXIT
cp -r "$checkout/template/src" "$checkout/template/package.json" "$app/"
rm -f "$app"/src/*_tests.blood
sed -i '/^@derive(Eq, std\.Json)$/d; s/^pub struct State {$/&\n    pub picker: app.veintap.native.Picker/' "$app/src/main.blood"
cp "$here/phone/picker.blood" "$app/src/"
"$here/../../scripts/tools.sh" add-blood-native "$app" src/main.blood
cp "$here/phone/phone.test.mts" "$test"
cd "$checkout"
VEINTAP_APP="$app" node --test "$test"
