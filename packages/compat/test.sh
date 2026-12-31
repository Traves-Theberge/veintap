#!/usr/bin/env bash
# Tests one library in a workspace of its own, so that its dependencies stay out of the main
# lock file and a library that doesn't compile can't stop the others.
# Run it as: ./scripts/blood.sh exec bash packages/compat/test.sh NAME [blood test options]
#
# NAME/copy.sh, where there is one, says that the library is tested as a changed copy: it sets
# `url`, `rev` and `members`, and its `change` function edits a throwaway checkout in vendor/.
# With `sandbox=yes` the library's own C is compiled and run without network, session or home.
# `own_ui` is the folder of the library's own copy of `ui`, which Veintap is then built against.
# `slow` is a test that may take three minutes.
# `declares=yes` adds the dependencies that a newer Blood wants to see.
# NAME/known.txt has the tests that are known to fail.
# `core=yes` leaves the overlay out, where that copy can't run it: only picking is tested.
set -euo pipefail
name="$1"; shift
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
from="$root/packages/compat/$name"
[ -f "$from/package.blood" ] || { echo "test.sh: no library named $name" >&2; exit 2; }
work="${VEINTAP_COMPAT_WORK:-$HOME/.cache/veintap-compat}/$name"
mkdir -p "$work/packages/compat"

# VEINTAP_PACKAGES tests another copy of Veintap, such as an export of a commit.
veintap="${VEINTAP_PACKAGES:-$root/packages}"
for package in veintap index overlay; do
    rsync -a --delete --exclude package.lock "$veintap/$package/" "$work/packages/$package/"
done
for package in harness "$name"; do
    rsync -a --delete --exclude package.lock --exclude copy.sh "$root/packages/compat/$package/" "$work/packages/compat/$package/"
done
# As text, because shapes/ reads apps whose libraries aren't in this workspace.
mkdir -p "$work/apps"
for app in "$root"/packages/compat/*/app.blood; do cp "$app" "$work/apps/$(basename "$(dirname "$app")").txt"; done

# Blood 0.0.24 moved these names out of `ui`. Renames them in one package of the checkout.
rename_motion() {
    find "$1" -name '*.blood' -exec sed -i 's/\bui\.motion\.\([A-Z]\)/motion.\1/g' {} +
    sed -i '0,/deps: \[/s//deps: [\n        Dep { name: "motion", source: .Blood },/' "$1/package.blood"
}

# Blood 0.0.26 moved this name out of `ui.kit`, and gives an option.
if [ "$name" = ui_kit ] && [ "${BLOOD_VERSION:-0.0.28}" != 0.0.25 ]; then
    kit="$work/packages/compat/ui_kit"
    sed -i 's/=> \(ui\.kit\.rolling_number(.*\)ui\.kit\.\(Odometer\.new([^)]*)\)\(.*\)$/=> if motion.\2 is .Some(rolled) { \1rolled\3 }/' "$kit/pages.blood"
    sed -i "0,/deps: \[/s//deps: [\n        Dep { name: \"motion\", source: .Blood },/" "$kit/package.blood"
fi

# Blood 0.0.26 refuses a name of a package that isn't among the `deps`. Adds what `blood check` asks for, until it asks no more.
declare_deps() {
    local asked package name file round
    for round in 1 2 3 4 5 6; do
        asked="$(blood check --all-errors 2>&1 | grep -o 'which package `[^`]*`.s .*add `Dep { name: "[^"]*"' | sed 's/which package `\([^`]*\)`.*name: "\([^"]*\)"/\1 \2/' | sort -u)" || true
        [ -n "$asked" ] || return 0
        while read -r package name; do
            file="$(grep -rl --include=package.blood "^ *name: \"$package\"" vendor | head -1)" || true
            [ -n "$file" ] || continue
            grep -q 'deps: \[' "$file" || sed -i '0,/name: "[^"]*"/s//&\n    deps: [\n    ]/' "$file"
            sed -i "0,/deps: \[/s//deps: [\n        Dep { name: \"$name\" },/" "$file"
        done <<< "$asked"
        blood pkg lock
    done
}

is_newer=no
if [ "${BLOOD_VERSION:-0.0.28}" != 0.0.25 ]; then is_newer=yes; fi
sandbox=no slow="" own_ui="" core=no declares=no members="" url="" rev=""
if [ -f "$from/copy.sh" ]; then
    . "$from/copy.sh"
    source="${VEINTAP_COMPAT_WORK:-$HOME/.cache/veintap-compat}/sources/$rev"
    if [ ! -d "$source" ]; then
        rm -rf "$source.part"
        git init -q "$source.part"
        git -C "$source.part" fetch -q --depth 1 "$url" "$rev"
        git -C "$source.part" -c core.hooksPath=/dev/null checkout -q FETCH_HEAD
        mv "$source.part" "$source"
    fi
    mkdir -p "$work/vendor"
    rsync -a --delete --delete-excluded --exclude .git --exclude /workspace.blood "$source/" "$work/vendor/"
    (cd "$work/vendor" && change)
    diff -ru --exclude .git "$source" "$work/vendor" > "$work/changes.diff" || true
    echo "$name: a changed copy, $(grep -c '^+[^+]' "$work/changes.diff" || true) lines added or replaced"
fi

list='"packages/veintap", "packages/index", "packages/overlay", "packages/compat/harness", "packages/compat/'"$name"'"'
for member in $members; do list="$list, \"vendor/$member\""; done
# A library's own copy of `ui` can be older than 0.0.24, which added the scale of an element and a
# reader of its names, or have fewer roles. Veintap's copy here does without.
for_own_ui() {
    rm -f packages/*/*_tests.blood
    has() { grep -rqF --include='*.blood' "$1" "$work/vendor/$own_ui"; }
    has 'fn SemTree.name_bytes' || sed -i 's/\.name_bytes()/.bytes/' packages/veintap/*.blood
    local role
    for role in RadioButton Image Dialog Heading; do
        grep -rqE --include='*.blood' "^ *$role,?$" "$work/vendor/$own_ui" || sed -i "s/ | \.$role\b//; /^ *\.$role => /d" packages/veintap/*.blood
    done
    has 'enum Glass' || sed -i 's/ || !(s\.glass is ui\.Glass\.Flat)//' packages/veintap/*.blood
    ! grep -rqE --include='*.blood' '^    Fit\b' "$work/vendor/$own_ui" || sed -i 's/^\( *\)\.Surface { \.\. } => "surface"/&\n\1.Fit { .. } => "fit"/' packages/veintap/format.blood
    has 'const MARK_CLICK_LABEL' || sed -i 's/mark\.extra != ui\.engine\.MARK_CLICK_LABEL/true/' packages/veintap/*.blood
    has '    vibrancy: bool' || sed -i 's/|| s\.vibrancy //' packages/veintap/*.blood
    has '    frost: f32' || sed -i 's/|| s\.frost > 0\.0 //' packages/veintap/*.blood
    has 'stretch_finish_all' || sed -i '/w\.eph\.stretch_finish_all(/d' packages/overlay/*.blood
    has 'fn Shown.scale_at' || {
        sed -i 's/w\.slab\.shown\.scale\(_y\)\?_at([a-z]*)/1.0/; s/\bitem\.scale\b/1.0/g' packages/veintap/*.blood
        perl -0pi -e 's/[,\n]\s*(?:scale|anchor_[xy]): (?!f32|Option)(?:[^,(){}\n]|(\((?:[^()]|(?1))*\))|\{[^{}]*\})+(?=\s*[,}\n])//g; s/, scale(?= \})//g' packages/overlay/*.blood
    }
}

if [ -n "$own_ui" ]; then
    rsync -a --delete "$root/packages/compat/host/" "$work/packages/compat/host/"
    (cd "$work" && for_own_ui)
    list="$list, \"packages/compat/host\""
    sed -i '/name: "ui\(\.web\)\?"/s/ source: \.Blood,//; /name: "ui"/s/, allow_callbacks: \[[^]]*\]//' "$work"/packages/*/package.blood "$work"/packages/compat/*/package.blood
fi
if [ "$core" = yes ]; then
    rm -rf "$work/packages/overlay" "$work/packages/compat/host" "$work/packages/compat/harness/bench.blood"
    sed -i '/name: "veintap.overlay"\|name: "ui.web"/d' "$work/packages/compat/harness/package.blood"
    list="${list/, \"packages\/overlay\"/}"; list="${list/, \"packages\/compat\/host\"/}"
fi
printf 'Workspace {\n    members: [%s]\n    toolchain: "0.0.28"\n}\n' "$list" > "$work/workspace.blood"

cd "$work"
# A lock file is for one version of Blood, and this folder is used for all of them.
if [ "$(cat blood-version 2>/dev/null)" != "${BLOOD_VERSION:-0.0.28}" ]; then rm -f package.lock; echo "${BLOOD_VERSION:-0.0.28}" > blood-version; fi
if [ -f "$from/package.lock" ]; then cp -p "$from/package.lock" package.lock; fi
if [ ! -f package.lock ] || [ "$from/package.blood" -nt package.lock ] || [ "$from/copy.sh" -nt package.lock ]; then blood pkg lock; fi
if [ "$declares" = yes ]; then declare_deps; fi
# A test can read the library's own source under library/, as if the app had copied it.
# The library's package, where it isn't named after its folder here.
package="$(sed -n 's/^ *Dep { name: "\([a-z._]*\)", source: \.Git.*/\1/p' "$from/package.blood" | head -1)"
hash="$(grep -A8 "name: \"${package:-$name}\"" package.lock | sed -n 's/.*hash: "blake3:\([0-9a-f]*\)".*/\1/p' | head -1)" || true
if [ -n "$hash" ]; then ln -sfn "$HOME/.cache/blood/v1/pkgs/$hash" library; fi

# The sandbox sees only this workspace, the toolchain, system files and a package cache of its own.
# That cache is filled first, from the lock file, because the sandbox has no network.
sandboxed() {
    local toolchain
    toolchain="$(dirname "$(readlink -f "$(command -v blood)")")"
    mkdir -p "$work.cache/blood"
    XDG_CACHE_HOME="$work.cache" blood pkg fetch
    /usr/bin/bwrap --unshare-all --die-with-parent --new-session --clearenv \
        --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
        --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind-try /etc/alternatives /etc/alternatives --ro-bind-try /etc/fonts /etc/fonts \
        --proc /proc --dev /dev --tmpfs /tmp --tmpfs /run \
        --tmpfs "$HOME" --ro-bind "$toolchain" "$toolchain" --bind "$work" "$work" --bind "$work.cache/blood" "$HOME/.cache/blood" \
        --setenv HOME "$HOME" --setenv PATH "$toolchain:/usr/bin" --setenv LANG C.UTF-8 --setenv BLOOD_TOOLCHAIN local \
        --setenv BLOOD_JOBS "${BLOOD_JOBS:-4}" --setenv BLOOD_THREADS "${BLOOD_THREADS:-4}" \
        --chdir "$work" "$@"
}

limits=()
if [ -n "$slow" ]; then limits=("--timeout=$slow=180"); fi
started=$SECONDS
status=0
said="$work.txt"
if [ "$sandbox" = yes ]; then
    sandboxed blood test "packages/compat/$name" "${limits[@]}" "$@" 2>&1 | tee "$said" || status=$?
else
    blood test "packages/compat/$name" "${limits[@]}" "$@" 2>&1 | tee "$said" || status=$?
fi
# NAME/known.txt has the tests that fail because of a limit that is written down, one to a line. The kit
# passes when exactly those fail: a new failure shows, and so does one that is over.
if [ -f "$from/known.txt" ] && [ $# = 0 ] && ! grep -aq '^refused ' "$said"; then
    failed="$(grep -a -B1 '^  fail cases=' "$said" | sed -n 's/ (depth [0-9]*, .*//p' | sort)"
    if [ "$failed" = "$(sort "$from/known.txt")" ]; then status=0; echo "$name: only the known failures"; else status=1; echo "$name: not the failures in known.txt"; fi
fi
if [ -f package.lock ]; then cp -p package.lock "$from/package.lock"; fi
echo "$name: exit $status after $((SECONDS - started)) s"
exit "$status"
