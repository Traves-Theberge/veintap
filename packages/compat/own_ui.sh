# Read by test.sh and by examples/build.sh.
# A library's own copy of `ui` can be older than 0.0.24, which added the scale of an element and a
# reader of its names, or have fewer roles. Veintap's copy here does without.
for_own_ui() {
    rm -f packages/*/*_tests.blood
    sed -i '/^ *test_deps:/d' packages/*/package.blood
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
