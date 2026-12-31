#!/usr/bin/env bash
# Adds Veintap to a copy of Vein UI's engine: ./add.sh FOLDER_OF_THE_ENGINE
# For development only. Every change is marked `veintap`.
set -euo pipefail
engine="$1" from="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
file="$engine/identity.blood"
# put WHAT_IT_FINDS WHAT_IT_BECOMES: stops when the engine isn't as this script knows it.
put() {
    FROM="$1" perl -0ne 'exit(index($_, $ENV{FROM}) < 0)' "$file" || { echo "add.sh: the engine has changed, this isn't in identity.blood: $1" >&2; exit 1; }
    FROM="$1" TO="$2" perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$file"
}
grep -q 'veintap' "$file" && { echo "add.sh: Veintap is in this copy already" >&2; exit 1; }
put $'\nenum Message {' $'\npub enum Message {'
put $'\nstruct Model { ' $'\npub struct Model { veintap: veintap.overlay.Grab = no_grab(), wakeup: ui.Wakeup = .Idle, '
put $'draw_portal(n, spec, m.environment, mut v) } }\n    }\n' $'draw_portal(n, spec, m.environment, mut v) } }\n    }\n    m.veintap.paint(mut v)\n'
put '    let kind = t.scene.step_with(t.model, mut shell, text, draw_model)' '    let kind = t.step_with_veintap(mut shell, text)'
put '(t.pending_backing is .None) && t.scene.wants_frame_now() }' '(t.pending_backing is .None) && (t.scene.wants_frame_now() || t.veintap_wakes()) }'
cp "$from/veintap.blood.in" "$engine/veintap.blood"
sed -i '0,/deps: \[/s//deps: [Dep { name: "veintap.overlay", allow_ffi: true }, Dep { name: "veintap.index" }, /' "$engine/package.blood"
