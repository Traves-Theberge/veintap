#!/usr/bin/env bash
# Copies the picker into the sources of a blood-native app, as rubro's components are: its tool lets an app have
# no package of its own beside it. Usage: add.sh APP [SOURCE..], the app's folder and the files to pick in, from there.
# Run it again after you change those files. The app's package must be called `app`, as in a new project.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; packages="$(dirname "$here")"
cd "$1"; shift
[ -f src/package.blood ] || { echo "add.sh: no src/package.blood in $PWD" >&2; exit 1; }
[ $# -gt 0 ] || set -- src/main.blood
rm -rf src/veintap; mkdir src/veintap
# Of the terminal picker only the text of a copy is needed.
for folder in index term native-core native-blood-native/adapter; do
    for file in "$packages/$folder"/*.blood; do
        name="$(basename "$file")"
        if [ "$folder" = term ] && [ "$name" != format.blood ]; then continue; fi
        case "$name" in package.blood | *_tests.blood) continue ;; esac
        sed 's/veintap\.\([a-z]\)/app.veintap.\1/g' "$file" > "src/veintap/$(basename "$folder")_$name"
    done
done
bash "$packages/native-vein/embed.sh" app.veintap.sources "$@" > src/veintap/sources.blood
