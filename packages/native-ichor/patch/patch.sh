#!/usr/bin/env bash
# Copies pc-style/ichor's pure Blood packages to a throwaway folder and changes there what Blood 0.0.25
# refuses. The library was written for 0.0.21. Usage: patch.sh ICHOR TO
set -euo pipefail
from="$1"; to="$2"; here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$to"
rsync -a --delete --exclude '*_tests.blood' "$from/pkg" "$to/"
cd "$to/pkg"
# The rest has or needs C, Objective-C or system libraries, and a test without a window doesn't use it.
for each in *; do
    case "$each" in
        site|access|buffer|core|edit|event|input|layout|motion|perf|scene|state|text|tree|ichor) ;;
        *) rm -rf "$each" ;;
    esac
done
sed -i -E '/^\s*test_deps:/d; s/test_caps: \[[^]]*\]/test_caps: []/' ./*/package.blood
# 0.0.25 enforces `priv` on fields between packages.
sed -i -E 's/^(\s+)priv (held|first|place|ring|traps|behind|order|bindings|before|older|went|shown|key|stack|exits|buffer|waiting|entries|deadline|cells)(\s*:)/\1\2\3/' {input,edit,tree,state,motion}/*.blood
# It checks at run time that `@caller` works, which it doesn't here.
sed -i -E 's/^    require_sites\(\)$//' ichor/ui.blood
# 0.0.26 lends a value on as `mut` only when its type says that it can be stored.
sed -i -E 's/^(pub fn Ui\.local<T: ichor\.state\.Local \+ std\.Default)>/\1 + std.Storable>/' ichor/ui.blood
# In a folder of its own, because the workspace that holds the copy doesn't build before this.
rm -rf "$to.sites"; cp -r "$here/sites" "$to.sites"
(cd "$to.sites" && printf 'Workspace { members: ["."], toolchain: "0.0.28" }\n' > workspace.blood && blood pkg lock && blood check && blood lint && blood run . -- "$to/pkg")
