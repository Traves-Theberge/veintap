#!/usr/bin/env bash
# Uses an installed Veintap as docs/guide.md says, on Linux, macOS and Windows (in Git Bash): copies two
# sites, builds the copy of one, and asks `veintap serve` for its page.
#   VEINTAP=/path/to/veintap bash tests/guide/command.sh
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
veintap="${VEINTAP:-veintap}"
port="${PORT:-8123}"
work="$(mktemp -d)"
server=
finish() { if [ -n "$server" ]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi; rm -rf "$work" || true; }
trap finish EXIT
fail() { echo "command.sh: $1" >&2; exit 1; }
has() { grep -qF -- "$2" "$1" || { cat "$1" >&2; fail "$1 has no $2"; }; }

"$veintap" help > "$work/help"
has "$work/help" "veintap dev <dir>"

cp -r "$root/tests/guide/manual" "$root/tests/guide/plain" "$work/"
cd "$work"
version="$(blood --version | awk '{ print $2; exit }')"
sed "s/toolchain: \"[^\"]*\"/toolchain: \"$version\"/" manual/package.blood > pinned
mv pinned manual/package.blood
cp -r manual manual-before

"$veintap" index manual -o index.txt
has index.txt pages.blood

"$veintap" dev plain
has plain-dev/about/index.html 'src="veintap/veintap.js"'
[ -s plain-dev/about/veintap/veintap.wasm ] || fail "the plain copy has no picker"

"$veintap" dev manual
diff -r manual manual-before || fail "veintap dev changed the source"
(cd manual-dev && blood pkg lock && blood run)
has manual-dev/dist/manual/index.html 'data-veintap="pages.blood:'

"$veintap" serve manual-dev/dist/manual --base manual --port "$port" &
server=$!
for _ in $(seq 50); do if curl -fs -o served.html "http://localhost:$port/manual/"; then break; fi; sleep 0.2; done
has served.html '/manual/veintap/veintap.js"'
has served.html 'data-veintap="pages.blood:'
curl -fs -o served.wasm "http://localhost:$port/manual/veintap/veintap.wasm"
cmp served.wasm plain-dev/veintap/veintap.wasm
echo "command.sh: veintap help, index, dev and serve work"
