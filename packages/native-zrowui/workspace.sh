#!/usr/bin/env bash
# Sourced by test.sh and build.sh: makes a workspace with ZrowUI, as published, and the marked copy of the sample.
# Sets `root` and `work`, and `sandboxed COMMAND..`, which runs a command without a network and with only that folder
# to write to, because ZrowUI has C code.
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
revision=89558ecca6675d33ad66bcd8769820076c9b48fa
work="${VEINTAP_NATIVE_WORK:-$HOME/.cache/veintap-native}/zrowui"
library="$(bash "$root/packages/native-core/fetch.sh" https://github.com/StringNick/zrowui "$revision")"
mkdir -p "$work/packages" "$work/library/pkg"
for package in veintap index term native-core; do rsync -a --delete --exclude package.lock --exclude '/*_tests.blood' "$root/packages/$package/" "$work/packages/$package/"; done
rsync -a --delete --exclude package.lock --exclude app/app.blood --exclude web/source.blood --exclude test/source.blood "$root/packages/native-zrowui/" "$work/packages/native-zrowui/"
rsync -a --delete "$library/pkg/" "$work/library/pkg/"
members=""
for folder in "$work"/packages/{veintap,index,term,native-core,native-zrowui/*} "$work"/library/pkg/*; do
    if [ -f "$folder/package.blood" ]; then members="$members\"${folder#"$work"/}\", "; fi
done
printf 'Workspace {\n    members: [%s]\n    toolchain: "0.0.28"\n}\n' "$members" > "$work/workspace.blood"
sample=packages/native-zrowui/app/app.blood
as_text() { sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/\$/$$/g' "$1" | awk '{ printf "%s\\n", $0 }'; }
# Locations are looked up in the file as it was written, so the page has that one.
source_of() { printf 'namespace %s\nconst PATH: str = "%s"\nconst SOURCE: str = "%s"\n' "$1" "$sample" "$(as_text "$root/$sample")"; }
source_of veintap.zrowui.web > "$work/packages/native-zrowui/web/source.blood"
source_of veintap.zrowui.test > "$work/packages/native-zrowui/test/source.blood"
cd "$work"
# Blood takes no package without a file. The marked one comes below.
[ -f "$sample" ] || cp "$root/$sample" "$sample"
rm -f package.lock
blood pkg lock
blood pkg fetch
blood run packages/native-zrowui/marker -- "$sample" "$root/$sample" "$sample.new"
mv "$sample.new" "$sample"

sandboxed() {
    local toolchain
    toolchain="$(dirname "$(readlink -f "$(command -v blood)")")"
    mkdir -p "$HOME/.cache/blood"
    /usr/bin/bwrap --unshare-all --die-with-parent --new-session --clearenv \
        --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
        --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind-try /etc/alternatives /etc/alternatives --ro-bind-try /etc/fonts /etc/fonts \
        --proc /proc --dev /dev --tmpfs /tmp --tmpfs /run \
        --tmpfs "$HOME" --ro-bind "$toolchain" "$toolchain" --bind "$work" "$work" --bind "$HOME/.cache/blood" "$HOME/.cache/blood" \
        --setenv HOME "$HOME" --setenv PATH "$toolchain:/usr/bin" --setenv LANG C.UTF-8 --setenv BLOOD_TOOLCHAIN local \
        --setenv BLOOD_JOBS "${BLOOD_JOBS:-4}" --setenv BLOOD_THREADS "${BLOOD_THREADS:-4}" \
        --chdir "$work" "$@"
}
