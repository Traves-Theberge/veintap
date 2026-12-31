#!/usr/bin/env bash
# Builds the sample as a page in dist/examples/zrowui, or in the folder that VEINTAP_EXAMPLES_OUT names.
# VEINTAP_BUILD_FLAGS can replace `--opt z`: `--dev --symbols` builds faster and names functions in a crash.
# Run it as: ./scripts/blood.sh exec bash packages/native-zrowui/build.sh
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/workspace.sh"
out="${VEINTAP_EXAMPLES_OUT:-$root/dist/examples}/zrowui"
sandboxed blood build packages/native-zrowui/web --target wasm32-unknown-unknown --emit cdylib ${VEINTAP_BUILD_FLAGS:---opt z} -o page.wasm
mkdir -p "$out"
cp page.wasm packages/native-zrowui/web/index.html packages/native-zrowui/web/host.js "$out/"
