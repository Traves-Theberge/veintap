url=https://github.com/NoxLoveYa/blood-ui-kit
rev=04e93ffa46e459d35316af36ac104e5e0c6fbcba
members="kit"
sandbox=yes declares=${is_newer:-no}
# What Blood 0.0.26 renamed or asks for: https://github.com/anomalyco/blood/issues/11549 is why `bar` needs the bound.
change() {
    [ "${is_newer:-no}" = yes ] || return 0
    sed -i 's/^\( *\)ui\.dispatch_commit(\(mut w\), move sink)$/\1ui.dispatch_enqueue(\2, move sink)\n\1ui.start_refresh_draft(\2)/; s/mark\.input_handler/mark.input_mask != 0u16/' kit/run.blood
    sed -i 's/\(mark_input_last\|take_input_event\)(mut v)/\1(mut v, ui.InputMask.all())/' kit/entry.blood kit/colour.blood
    sed -i "s/^pub fn \(bar\|list\)<M>/pub fn \1<M: std.Storable>/" kit/bar.blood kit/list.blood
    sed -i '0,/deps: \[/s//deps: [\n        Dep { name: "ui.doc", source: .Blood },/' kit/package.blood
}
