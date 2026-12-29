#!/usr/bin/env bash
# Copies the pure Blood packages of atresnjo/vein to a throwaway folder and changes there what
# Blood 0.0.25 refuses, because it is written for 0.0.26. Usage: patch.sh VEIN TO
set -euo pipefail
from="$1"; to="$2"; here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$to"
rsync -a --delete --delete-excluded --exclude package.lock --exclude .git --exclude /host --exclude /tools --exclude /trunk --exclude /bin "$from/" "$to/"
cd "$to"
rm -f workspace.blood
find apps -mindepth 1 -maxdepth 1 ! -name gallery -exec rm -rf {} +
# Its packages name their files from the root of the workspace, which is another here.
sed -i -E '/(include|exclude): \[/s#"([a-z0-9_]+/)#"library/\1#g' */package.blood
. "$here/older.sh"
# What a test needs to open the gallery, as `vein.Probe` says to write it.
cat > apps/gallery/probe_app.blood <<'BLOOD'
namespace gallery

impl vein.App<Msg> for State {
    fn init(mut s: State, mut c: vein.Cmds<Msg>) { init(mut s, mut c) }
    fn view(s: State, mut v: vein.View<Msg>) { view(s, mut v) }
    fn on(mut s: State, move msg: Msg, mut c: vein.Cmds<Msg>) { on(mut s, move msg, mut c) }
}
BLOOD
