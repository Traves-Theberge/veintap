url=https://github.com/jersco/vein
rev=35647d455bd61bfa4c6519c9ccde95b8cea2c347
members="pkg/**"
slow="veintap.compat.vein.pages.tests.every component of Vein is named, wherever it is picked"
own_ui=pkg/ui core=yes sandbox=yes declares=${is_newer:-no}
# Its components, with the packages that they need and without its tools, plugins, apps and tests.
# `words_made` holds an app's translations: `vein` writes it for each app, and this one has none.
change() {
    find pkg -mindepth 1 -maxdepth 1 -type d ! -name abi ! -name color ! -name gpu ! -name markdown ! -name motion ! -name native ! -name ui ! -name vein -exec rm -r {} +
    find pkg/vein pkg/markdown -name '*_tests.blood' -delete
    sed -i '/test_deps/d' pkg/vein/package.blood pkg/markdown/package.blood
    mkdir pkg/words_made
    echo 'Package { name: "words_made" }' > pkg/words_made/package.blood
    cat > pkg/words_made/words.blood <<'END'
namespace words_made

pub fn tested() -> u32 { 0 }
pub fn set_of(_app: str) -> u32 { 0 }
pub fn number(_set: u32, _tag: str) -> u32 { 4294967294 }
pub fn tag_of(_language: u32) -> str { "en" }
pub fn look(_set: u32, _language: u32, text: str) -> str { text.clone() }
END
}
