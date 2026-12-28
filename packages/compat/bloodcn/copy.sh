url=https://github.com/dazacode/bloodcn
rev=61e18c43eec5372071c5197008e61724f54c890c
members="shadcn"
change() {
    rename_motion shadcn
    # 0.0.25 rejects `table`: "this call's arguments alias one another". Its rows and footer become functions.
    perl -0pi -e '
        s/0\.\.cols\.len\(\)/0..columns/g;
        s/^    v\.col\(key, ui\.Box \{\}\) \{ mut v =>/    let columns = cols.len()\n$&/m;
        s/^ {12}v\.col_ix\(r, ui\.Box \{\}\) \{ mut v =>\n(.*?)^ {12}\}\n/            table_row(mut v, r, st, cols, columns, r + 1 < body_rows || has_footer, t, cell)\n/ms or die "table.blood has changed";
        my $body = $1; $body =~ s/r \+ 1 < body_rows \|\| has_footer/has_rule/; $body =~ s/^ {8}//mg;
        s/^ {12}v\.grid\("footer"(.*?)^ {12}\}\n/            table_footer(mut v, rows - 1, fst, cols, columns, cell)\n/ms or die "table.blood has changed";
        my $foot = "v.grid(\"footer\"$1}\n"; $foot =~ s/rows - 1/r/; $foot =~ s/^ {8}//mg;
        $_ .= "\nfn table_footer<Msg>(mut v: ui.View<Msg>, r: u64, fst: ui.StyleId, cols: [ui.GridTrack], columns: u64, cell: |mut ui.View<Msg>, u64, u64| -> ()) {\n    $foot}\n";
        $_ .= "\nfn table_row<Msg>(mut v: ui.View<Msg>, r: u64, st: ui.StyleId, cols: [ui.GridTrack], columns: u64, has_rule: bool, t: Theme, cell: |mut ui.View<Msg>, u64, u64| -> ()) {\n    v.col_ix(r, ui.Box {}) { mut v =>\n$body    }\n}\n";
    ' shadcn/table.blood
}
