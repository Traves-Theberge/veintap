url=https://github.com/neiii/blood-totem
rev=39dd12852e0b9090629128b5dfad8a94941887c3
members="."
change() {
    rm -r gallery
    rename_motion .
    # Batches name files from the root of the workspace, which is another one here.
    sed -i '/^    batches: \[/,/^    \]/d' package.blood
}
