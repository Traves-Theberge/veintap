url=https://github.com/windrunner21/harmo-blood
rev=74ee2f5ae9c1b5d4802ef6cf0cb909d46fc3be71
members="pkg/harmo"
change() {
    rename_motion pkg/harmo
    # Batches name files from the root of the workspace, which is another one here.
    sed -i '/^    batches: \[/,/^    \]/d' pkg/harmo/package.blood
}
