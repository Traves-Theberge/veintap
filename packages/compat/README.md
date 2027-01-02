# Compatibility

Each folder tests one library on Blood 0.0.25 and every newer version. Its tests scan source, draw without a screen, pick, and compare
Veintap's answer with the line found by searching the source text, never with Veintap's own output.

```sh
./scripts/blood.sh compat serum
```

- `app.blood` is a small app, written as the library's guide shows. One of its tests goes through the overlay:
  activate, click, copy.
- `pages.blood` has every public component of the library that draws something, one to a page, popups open. The
  middle of every node and of every painted word is picked. Each has to name the component and the line and column
  of its call, have the label `component.part`, and climb to the whole component, whose outline must be within
  0.5 pt of the component's own box. A second possible place counts as a fault, even when the right one is given too.
- `forms.blood` calls one component in a loop, in both branches of a condition and in a helper.
- `harness/judge.blood` has the checks. `bugs/` has small cases with a stand-in library, and `shapes/` only scans source.

Each library gets a workspace of its own, so these tests are not part of the default `blood test`.
Libraries are pinned by revision with `caps: []`. Options of a library in [`tools/copies.blood`](../../tools/copies.blood):

- A library that is named there is tested as a changed copy. The changes are made in a throwaway checkout and are
  listed in `changes.diff` of the workspace. "Changed copy" below never means that the published library works.
- `own_ui` builds Veintap against the library's own copy of `ui`. Where that copy is older, [`veintap.fit`](../../tools/fit) adapts a copy of Veintap to it, as it does for `veintap dev`.
- `is_core` leaves the overlay out, where that copy can't run it, so only picking is tested.
- `known.txt` has the tests that fail because of a known fault below. The kit passes when exactly those fail.
- `is_boxed` builds and runs a library with C code of its own without network, session or home.

## Results

Measured on 31 December 2026 and 1 January 2027, on Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30, with the same results on all unless the table says otherwise. Blood 0.0.29 and 0.0.30 refuse four components, which are left out there: `textarea` of bloodcn and of Plasma, and `markdown_editor` and `text_editor` of SerumUI. "With our update" means the commit of a pull request that we sent to the library and that its author hasn't merged yet.

| Library | Revision | How | Every component | Tests | What fails or isn't tested |
|---|---|---|---|---|---|
| `ui.kit` | of each version | as published | 44 of 44 | 6 of 6 | |
| [SerumUI](https://github.com/rishabhx29/serumui) | `003c45e` | as published | 79 of 79 | 7 of 7 | |
| [PoraUI](https://github.com/Porabuild/PoraUI) | `4fb221b` | as published on 0.0.27 and newer. Before that, `df12975`, with [our update](https://github.com/Porabuild/PoraUI/pull/24) | 106 of 106 | 7 of 7 | |
| [BloodlineUI](https://github.com/boomytc/BloodlineUI) | `a0a0a76` | as published | 72 of 72 | 5 of 5 | |
| [bloodmagic](https://github.com/voidfab/bloodmagic), `bm_glass` | `7c10e4e` | as published | 9 of 9 | 5 of 5 | |
| [Hemocharts](https://github.com/fcaravaca/hemocharts) | `58c9d4a` | as published | 2 of 2 | 6 of 6 | Charts only paint, so they lead to the app's box around them |
| [Plasma](https://github.com/zomlit/plasma-ui) | `d4a47e9` | as published | 79 of 79 | 5 of 5 | `visually_hidden` draws nothing. Its gallery isn't tested: it needs the headers of Pango and Cairo |
| [Blood UI Kit](https://github.com/NoxLoveYa/blood-ui-kit) | `04e93ff` | as published on 0.0.25, changed copy on newer ones, in the sandbox, without its window loop | 63 of 64 | 7 of 7 | 3: `picture_ring`. 4: menus. Its `desktop` package isn't tested. Left out: `ring`, `focus_ring` and `lit`, which draw nothing of their own, and `context_menu`, `menu_area` and `list_menu`, which only add a menu. |
| [Pulse](https://github.com/Ash20pk/pulse-blood) | `1fa2d65` | as published | no pages | 3 of 3 | |
| [bloodcn](https://github.com/dazacode/bloodcn) | `405df53` | with [our update](https://github.com/dazacode/bloodcn/pull/2) | 147 of 147 | 6 of 6 | |
| [TOTEMui](https://github.com/neiii/blood-totem) | `ab1b8e6` | with our updates | 46 of 46 | 6 of 6 | The 6 functions that only paint lead to the app's box around them |
| [Harmo](https://github.com/windrunner21/harmo-blood) | `8ed8783` | as published | 56 of 56 | 6 of 6 | |
| [Blood Material](https://github.com/sargunv/blood-material) | `c3a970c` | as published | 176 of 177 | 18 of 18 | From Blood 0.0.26: it needs `ui.InputMask`. `clickable_surface` only draws in an app whose messages are its own `PressAction`s |
| [Dracula](https://github.com/sinhong2011/dracula) | `40e9636` | as published | 58 of 58 | 5 of 5 | From Blood 0.0.26: it needs `ui.InputMask` |
| [Bloody UI](https://github.com/hackrlabsinc/bloody-ui) | `6e3c4cf` | changed copy, without its C code | 83 of 84 | 6 of 6 | From Blood 0.0.26: it needs `ui.InputMask`. `collapsible` can't be called from the `draw` of a `ui.App` (`view_escapes`), so only its sample has it |
| [Vein](https://github.com/cosmospan/vein), by cosmospan | `8faace1` | the files that its tool copies into an app, as a package | 130 of 130 | 15 of 15 | From Blood 0.0.26: it needs `View.describe_label` |
| [ichor](https://github.com/flazouh/ichor) | `8f6be54`, 0.5.0 | changed copy, in the sandbox | 303 of 303 | 80 of 80 | Left out: `live_region`, `on_shortcut` and `space`, which draw nothing to see, and `as_under_camera`, which takes no key. Its scene is private: the copy makes it public. Its own windows aren't tested |
| [nako-ui](https://github.com/QuillDev/nako-ui) | `805b777`; before Blood 0.0.27, `e61dc90` | with its own `ui`, in the sandbox; changed copy from 0.0.26 | 24 of 24, and what is written on a `Paper` | 6 of 6 | `drag_window` and `window_edges` draw nothing. A text on a `Paper` that comes from another variable leads to `show` |
| [Vein UI](https://github.com/pyro-swift/vein-ui), by pyro-swift | `53584d2` | changed copy: its patches on Blood 0.0.26's `ui`, and [our addition](../../tools/fit/engine.blood) to its engine | every kind of node | 7 of 7 | One test runs the picker in a `Tree` of the engine. A row of a `KeyedList` leads to where the list is opened. Its own hosts for Linux, macOS and Windows aren't tested |
| [Vein](https://github.com/jersco/vein), by jersco | `7a1fb88` | its packages as published, with its own `ui`, in the sandbox, without the overlay | 182 of 182 | 3 of 3 | The overlay doesn't build with its `ui`, and its hosts aren't tested. Left out: what draws no box of its own, such as `spacer`, `shortcut` and `shakes`, and what only works inside another component, such as `toggle_look`, `leading` and `vein.bare.table_row`. `words_made`, which Vein's tool writes for each app, is an empty stand-in |
| [Oxy](https://github.com/mysbryce/oxy), native | `99cca4e`, 0.7.16 | as published, in the sandbox | no pages | 1 of 2 | 1 |
| [bloodshad](https://github.com/CleanSlice/bloodshad) | `da4e5b8` | as published | no pages | 1 of 2 | 2 |

A fault of Veintap or a library that a test shows is written down in the test, or in `known.txt` when the whole test
fails. So a red test is always news. GitHub runs all of this every week, on all five versions of Blood.

The changed copies of Blood UI Kit and nako-ui from 0.0.26 follow what that version renamed, and give the message type of a few
functions the bound `std.Storable`, because of [a fault in Blood 0.0.26](https://github.com/anomalyco/blood/issues/11549).

The changed copy of ichor renames `ui.motion.X` to `motion.X`, which Blood 0.0.24 moved, and what Blood 0.0.26 renamed. It gives
every message type the bounds `std.Clone` and `std.Storable`, and four functions copy a message where they moved or lent it twice.

HTML templates, `.bloodx` and `.lynb` files are tested by `blood_clot`, `oxy_webview`, `veinjs` and `lyn`:

| Library | Revision | How | Result |
|---|---|---|---|
| [blood-clot](https://github.com/ChandlerBaskins/blood-clot) | `afe99ef` | as published | 5 of 5 browser tests. It has no loops or child components |
| Oxy, webview | `99cca4e` | as published | 10 of 10 in Chromium with a stand-in for `window.oxy`. The real window is untested, and Vite pages aren't marked |
| [VeinJs](https://github.com/tsiresymila1/vein) | `8b389ca`, 0.15.4; on Blood 0.0.25, `d9f42f8`, 0.14.2 | as published, in the sandbox | 10 of 10 browser tests, on its own `vein dev` server, with Blood 0.0.25 to 0.0.28: layouts, loops, conditions, a form, a client component, navigation and an edit. It doesn't build on 0.0.29 and 0.0.30, where `http.DetachedConn.into_fd` gives a `Result`. Its package `react`, which is C, and `.tsx` components are untested |
| [Lyn](https://github.com/lynjsx/lyn-blood) | `05fcc4b` | changed copy, in the sandbox | 7 of 7 browser tests, on its own server, with all five versions of Blood: loops, conditions, a component, a layout, navigation, a change of state, an answer of the server and an edit. Lyn also compiles the copies of its own three examples. The change is [our update](https://github.com/lynjsx/lyn-blood/pull/1), with the version that runs. `live`, a database, and `"navigation": "mpa"` are untested in the browser |

nako-ui, blood-clot and cosmospan's Vein have no licence file for their own code, so none of it is copied here.

Libraries with native views or a renderer of their own are tested beside their pickers, and [their pages](../native-core/README.md#used-by) have the results. One of them:

| Library | Revision | How | Result |
|---|---|---|---|
| [Vein](https://github.com/atresnjo/vein), by atresnjo | `3fee6eb` | as published on 0.0.26, changed copy on 0.0.25, in its own test host | 142 of 142 components, all tests, on all five versions. [What fails or isn't tested](../native-vein/README.md) |

## Known faults of Veintap

1. An Oxy view is a value made by calls such as `o.button("Add")`, and Oxy numbers its elements by their place in it.
   The index only reads calls on a `View`, so these have no source.
2. `html"…"` templates in Blood source aren't marked, so bloodshad's page has no lines.
3. A component that takes no key can't always be told from another one without a key. Veintap then gives every place
   that fits. The right one is among them, but it isn't always the first. With the library's source, as `veintap dev` has it, the
   component whose code draws a box with that key is the only one named.
4. Blood UI Kit draws open menus at the top of the window, away from the button that they belong to. Their rows have no
   source.
