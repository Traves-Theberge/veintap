url=https://github.com/mysbryce/oxy
rev=99cca4ea03a394a5c1cd25d42b9535db0156aeac
members="pkg/oxy pkg/oxy/style pkg/oxy/native"
sandbox=yes declares=${is_newer:-no}
# The name in Blood 0.0.26.
change() {
    if [ "${is_newer:-no}" = yes ]; then grep -rl 'ui\.app\.Size' pkg/oxy | xargs sed -i 's/\bui\.app\.Size\b/ui.Size/g'; fi
}
