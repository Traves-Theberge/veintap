url=https://github.com/hackrlabsinc/bloody-ui
rev=6e3c4cf4d4d8f5dd2d22c388d48aae439732d8d2
members="lib"
change() {
    rm -r gallery www web lib/native lib/*_tests.blood
    # Its C opens and drags windows, blurs behind them and shares the GPU. No component calls it, so none is compiled.
    sed -i '/c_sources: \[/d' lib/package.blood
}
