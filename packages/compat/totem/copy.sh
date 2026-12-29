url=https://github.com/Traves-Theberge/blood-totem
rev=ab1b8e6057cbd0cb7a63a5d65065c7c667940d3c
members="."
change() {
    rm -r gallery
    # Batches name files from the root of the workspace, which is another one here.
    sed -i '/^    batches: \[/,/^    \]/d' package.blood
}
