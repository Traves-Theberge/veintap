url=https://github.com/cosmospan/vein
rev=8faace1d04fc8ca39e1b8612f278a78dae5e0fd3
members="cosmospan"
change() {
    # Vein is copied into an app, in the app's own namespace. Here its files are a package, so that they stay out of this repository.
    mkdir cosmospan
    cp official/theme.blood official/components/*.blood cosmospan/
    find . -mindepth 1 -maxdepth 1 ! -name cosmospan -exec rm -r {} +
    sed -i 's/^namespace app$/namespace cosmospan/' cosmospan/*.blood
    cat > cosmospan/package.blood <<'P'
Package {
    name: "cosmospan"
    version: "0.5.0"
    deps: [
        Dep { name: "ui", source: .Blood, allow_ffi: true, allow_callbacks: ["blood_ui_live_relayout_cb"] }
    ]
}
P
}
