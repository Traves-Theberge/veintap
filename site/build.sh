#!/usr/bin/env bash
# Builds the project's site into dist/site. It is built from a copy made by `veintap dev`,
# with the real picker on it: the page is the demo, and so the one exception to "never ship it".
# VEINTAP_REV is the revision that links to the source name; by default, main.
set -euo pipefail

if [ "${1:-}" != --locked ]; then
  project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  # blood.sh copies results back without deleting what an older build left.
  rm -rf "$project/dist/site"
  exec "$project/scripts/blood.sh" exec bash site/build.sh --locked "$project"
fi

# From here on, this runs in blood.sh's mirror of the repository, and holds its lock.
WEB_REV=0cad9e775519704e4b986a0b8c9a15ffa6078bd4 # as pinned in site/page/package.blood
root=$PWD lock="$2/package.lock" # blood.sh leaves the lock file out of the mirror
# Outside the repository, so that its workspace is not taken for part of this one.
work="${XDG_CACHE_HOME:-$HOME/.cache}/veintap-site"
tools="$work/tools" source="$work/source" copy="$work/copy" parts="$work/parts"
rm -rf "$tools" "$source" "$copy" "$parts" dist/site
mkdir -p "$tools/packages" "$source" "$parts"

# Makes folder $1 a workspace of the packages named after it: what the page doesn't use can't break it.
workspace() {
  local members
  members=$(printf '"%s", ' "${@:2}")
  printf 'Workspace {\n    members: [%s]\n    toolchain: "0.0.28"\n%s\n}\n' "${members%, }" "$grants" > "$1/workspace.blood"
  cp "$lock" "$1/package.lock"
}

# blood-web's own browser files: name, then SHA-256.
fetch() {
  local file="$work/$WEB_REV-$1"
  if ! echo "$2  $file" | sha256sum --check >/dev/null 2>&1; then
    curl -fsSL --retry 3 -o "$file" "https://raw.githubusercontent.com/anomalyco/blood-web/$WEB_REV/js/$1"
    echo "$2  $file" | sha256sum --check --quiet
  fi
  cp "$file" "$parts/$1"
}
fetch blood-dom.min.js ee7a888f44edfa51099a4505876afb41029f27dbbcd28f45e6d875e64fe4b393
fetch blood-gpu.min.js b748dca7bf14ebfdc94b0f1a5dcd48620bf8e5bafc77f46ccae50b85e45f8a29
cp packages/web/js/veintap.js packages/web/js/demo.js "$parts/"

cp docs/guide.md docs/libraries.md "$parts/"
cp -r film/clips "$parts/"
cp -r film/film "$parts/"

island=(--emit cdylib --target wasm32-unknown-unknown --opt z)
# The program and the picker, and the packages of this repository that they are built on.
used=()
use() {
  [[ " ${used[*]-} " == *" packages/$1 "* ]] && return
  used+=("packages/$1")
  local name
  for name in $(sed -n 's/.*Dep { name: "veintap\.\([a-z-]*\)".*/\1/p' "packages/$1/package.blood"); do use "$name"; done
}
use cli
use web
cp -r "${used[@]}" "$tools/packages/"
# What the program's web server needs. The site itself gets none of it.
grants=$(sed -n '/^    grants: \[/,/^    \]/p' workspace.blood)
workspace "$tools" "${used[@]}"
grants=
cd "$tools"
blood pkg lock
blood build veintap.cli.main -o "$work/veintap"
blood build veintap.web.root -o "$parts/veintap.wasm" "${island[@]}"

# Only site/ is copied, from a folder that holds nothing else, so that places read `site/page/...`.
cp -r "$root/site" "$source/"
workspace "$source" site/page site/demo
(cd "$source" && blood pkg lock && blood test site/page)
"$work/veintap" instrument "$source" -o "$copy" --no-picker # the demo page loads it by itself
cd "$copy"
blood pkg lock
blood build veintap.demo.root -o "$parts/demo.wasm" "${island[@]}"
blood build veintap.site.main -o "$work/site"
"$work/site" site "$parts" "$root/dist/site" "${VEINTAP_REV:-main}"
