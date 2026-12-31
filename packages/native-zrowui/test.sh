#!/usr/bin/env bash
# Tests the adapter for ZrowUI with its sample, in a workspace of its own. ZrowUI needs Blood 0.0.28.
# Run it as: ./scripts/blood.sh exec bash packages/native-zrowui/test.sh [blood test options]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/workspace.sh"
parts=(packages/native-zrowui/{mark,marker,adapter,app,web,test})
blood check "${parts[@]}"
blood lint "${parts[@]}"
blood test packages/native-zrowui/mark
sandboxed blood test packages/native-zrowui/test "$@"
