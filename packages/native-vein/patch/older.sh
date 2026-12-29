# 0.0.25 has a stricter check on borrows, which 0.0.26 no longer needs. Read by patch.sh and mac.sh, in the changed copy.
if [ "${BLOOD_VERSION:-}" = 0.0.25 ]; then
    perl -pi -e 's/^pub fn accordion<Msg>/pub fn accordion<Msg: std.Storable>/' base/accordion.blood
    perl -pi -e 's/^pub fn grid<Msg>/pub fn grid<Msg: std.Storable>/' base/grid.blood
    perl -pi -e 's/^pub fn table_rows<Msg>/pub fn table_rows<Msg: std.Storable>/' base/table.blood
    perl -pi -e 's/^((?:pub )?fn [a-z_]+)<Msg>/$1<Msg: std.Storable>/' base/md_view.blood
fi
