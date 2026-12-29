url=https://github.com/flazouh/ichor
rev=1349c1507cfced91e7134d9c83af800c10b611b1
members="ichor"
sandbox=yes declares=${is_newer:-no}
# `Rig`, its tool for tests, keeps the scene to itself, and an inspector has to see that.
change() {
    rename_motion ichor
    sed -i 's/pub struct Rig<S, Msg> { priv w: /pub struct Rig<S, Msg> { pub w: /' ichor/core/rig.blood
    # The name in Blood 0.0.26.
    if [ "${is_newer:-no}" = yes ]; then grep -rl 'ui\.app\.Size' ichor | xargs sed -i 's/\bui\.app\.Size\b/ui.Size/g'; fi
}
