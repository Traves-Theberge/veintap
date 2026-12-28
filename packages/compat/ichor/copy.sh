url=https://github.com/flazouh/ichor
rev=1349c1507cfced91e7134d9c83af800c10b611b1
members="ichor"
sandbox=yes
# `Rig`, its tool for tests, keeps the scene to itself, and an inspector has to see that.
change() {
    rename_motion ichor
    sed -i 's/pub struct Rig<S, Msg> { priv w: /pub struct Rig<S, Msg> { pub w: /' ichor/core/rig.blood
}
