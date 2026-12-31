url=https://github.com/pyro-swift/vein-ui
rev=53584d2f967403f4595b2697ddeea80cd24dc83e
members="engine pkg/abi pkg/color pkg/gpu pkg/motion pkg/ui pkg/ui/authority pkg/ui/doc pkg/ui/handoff pkg/ui/render_plan pkg/ui/tokens"
own_ui=pkg/ui declares=${is_newer:-no}
# The engine stands on Blood 0.0.26's `ui` with two patches of its own, which are Blood code only. This does
# what its scripts/prepare-blood26-portable.sh does, and then adds the picker to the engine with embed/add.sh.
change() {
    local blood=5e39bf1df33b6f948a10ad29dc8060682bf0233d from name
    from="$HOME/.cache/veintap-examples/sources/$blood"
    if [ ! -d "$from" ]; then
        from="$HOME/.cache/veintap-compat/sources/blood-$blood"
        if [ ! -d "$from" ]; then
            rm -rf "$from.part"
            git init -q "$from.part"
            git -C "$from.part" fetch -q --depth 1 --filter=blob:none https://github.com/anomalyco/blood "$blood"
            git -C "$from.part" sparse-checkout set --cone pkg/ui pkg/abi pkg/color pkg/gpu pkg/motion
            git -C "$from.part" -c core.hooksPath=/dev/null -c remote.origin.url=https://github.com/anomalyco/blood -c remote.origin.promisor=true checkout -q FETCH_HEAD
            mv "$from.part" "$from"
        fi
    fi
    mkdir -p pkg
    for name in ui abi color gpu motion; do rsync -a --delete "$from/pkg/$name/" "pkg/$name/"; done
    for name in composite layout-environment; do GIT_CEILING_DIRECTORIES="$(dirname "$PWD")" git apply --whitespace=nowarn "patches/blood-v0.0.26-$name.patch"; done
    sed -i "/^    test_deps: \[Dep/d" pkg/ui/package.blood
    find pkg engine -name '*_tests.blood' -delete
    find . -mindepth 1 -maxdepth 1 ! -name engine ! -name pkg ! -name LICENSE -exec rm -r {} +
    bash "$root/packages/compat/vein_ui/embed/add.sh" engine
}
