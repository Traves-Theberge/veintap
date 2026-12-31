#!/usr/bin/env bash
# Runs `vein dev` on the copy that build.sh made, in its sandbox, and passes requests on to it: the server has no network,
# so each line read here names a request, and the answer is a line too. browser.mjs starts it, through scripts/blood.sh.
#   request:  METHOD PATH HEADERS BODY, the last three in base64, `-` for none
#   edit:     puts two lines above the tasks page of the source, and runs `veintap dev` again
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
work="${VEINJS_WORK:-$HOME/.cache/veintap-veinjs}-${BLOOD_VERSION:-0.0.28}"
. "$root/packages/compat/veinjs/sandbox.sh"

# The browser's test edits the source, so every run starts from the same.
cp "$root/packages/compat/veinjs/app/web/app/tasks/page.bloodx" "$work/app/web/app/tasks/page.bloodx"
"$work/tools/veintap" dev "$work/app" 2>&1 | sed 's/^/veintap: /' >&2

sandboxed "$work/app-dev/web" bash -c '
    PORT=3000 vein dev >&2 < /dev/null &
    until curl -s -o /dev/null http://127.0.0.1:3000/_vein/dev; do kill -0 $! || exit 1; sleep 0.2; done
    echo ready
    while read -r method path headers body; do
        if [ "$method" = edit ]; then
            sed -i "1i // One line more.\n// And another." "'"$work"'/app/web/app/tasks/page.bloodx"
            veintap dev "'"$work"'/app" >&2
            echo edited
            continue
        fi
        base64 -d <<< "$headers" > /tmp/headers
        : > /tmp/body
        if [ "$body" != - ]; then base64 -d <<< "$body" > /tmp/body; fi
        # A server that was just exchanged for a new build gets another try.
        curl -s -i --max-time 30 --retry 20 --retry-connrefused --retry-delay 1 -X "$method" -H @/tmp/headers --data-binary @/tmp/body \
            "http://127.0.0.1:3000$(base64 -d <<< "$path")" | base64 -w 0
        echo
    done
'
