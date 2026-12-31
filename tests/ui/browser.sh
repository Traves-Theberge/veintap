#!/usr/bin/env bash
# Picks in the browser example that build.sh leaves in target/ui/web, in a Chrome without a window and with an empty profile.
#   CHROME=/path/to/chrome ./scripts/blood.sh exec bash tests/ui/browser.sh
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
work="${WORK:-$HOME/.cache/veintap-ui}"
port="${PORT:-8137}"
[ -f "$root/target/ui/web/surface.wasm" ] || { echo "browser.sh: run tests/ui/build.sh with BLOOD_REPO first" >&2; exit 1; }

mkdir -p "$work/browser"
rsync -a --delete --exclude package.lock "$root/tests/chrome" "$root/tests/ui/picks" "$work/browser/"
printf 'Workspace {\n    members: ["chrome", "picks"]\n    toolchain: "0.0.28"\n%s\n}\n' "$(sed -n '/^    grants: \[/,/^    \]/p' "$root/workspace.blood")" > "$work/browser/workspace.blood"
cd "$work/browser"
# From 0.0.27, `http` asks for `tls.Tls`. A dependency of our own needs no grant. Before that, there is nothing to ask for.
if [ "$(printf '%s\n' 0.0.27 "$BLOOD_VERSION" | sort -V | head -n 1)" = 0.0.27 ]; then
  sed -i '/"tls"\]/d' workspace.blood
else
  sed -i 's/, tls\.\(Tls\|Unaudited\)\b//; /name: "tls"/d' chrome/*.blood picks/*.blood
fi
blood pkg lock
blood build picks -o veintap-picks

profile="$(mktemp -d)"
trap 'kill $(jobs -p) 2>/dev/null || true; wait; rm -rf "$profile" 2>/dev/null || true' EXIT
"$work/local/bin/veintap" serve "$root/target/ui/web" --port "$port" 2>"$profile/serve.log" &
"${CHROME:-google-chrome}" --headless --remote-debugging-port=0 --user-data-dir="$profile/chrome" --no-first-run --enable-unsafe-swiftshader about:blank 2>"$profile/chrome.log" &
for _ in $(seq 600); do [ -s "$profile/chrome/DevToolsActivePort" ] && break; sleep 0.1; done
[ -s "$profile/chrome/DevToolsActivePort" ] || { echo "Chrome did not start:" >&2; cat "$profile/chrome.log" >&2; exit 1; }
{ read -r debug; read -r path; } < "$profile/chrome/DevToolsActivePort" || true
./veintap-picks "ws://127.0.0.1:$debug$path" "http://localhost:$port/"
