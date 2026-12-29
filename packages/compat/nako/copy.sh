url=https://github.com/QuillDev/nako-ui
rev=e61dc907d362d12b889d5338ad853016d88b330d
members="kit/ui kit/abi kit/authority kit/doc kit/handoff kit/render_plan kit/tokens ui"
own_ui=kit/ui sandbox=yes declares=${is_newer:-no}
# Blood 0.0.26 refuses these two without the bound: https://github.com/anomalyco/blood/issues/11549
change() {
    [ "${is_newer:-no}" = yes ] || return 0
    sed -i 's/^pub fn press_at<Msg>/pub fn press_at<Msg: std.Storable>/' ui/controls.blood
    sed -i 's/^pub fn sheet<Msg: std\.Clone>/pub fn sheet<Msg: std.Clone + std.Storable>/' ui/sheet.blood
}
