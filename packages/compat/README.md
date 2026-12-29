# Compatibility

Each folder tests one library on Blood 0.0.25 and 0.0.26. Its tests scan source, draw without a screen, pick, and compare
Veintap's answer with the line found by searching the source text, never with Veintap's own output.

```sh
./scripts/blood.sh exec bash packages/compat/test.sh serum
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
Libraries are pinned by revision with `caps: []`. Options in a library's `copy.sh`:

- With a `copy.sh`, the library is tested as a changed copy. The changes are made in a throwaway checkout and are
  listed in `changes.diff` of the workspace. "Changed copy" below never means that the published library works.
- `own_ui` builds Veintap against the library's own copy of `ui`. Where that copy is older, `test.sh` adapts a copy of Veintap to it.
- `core=yes` leaves the overlay out, where that copy can't run it, so only picking is tested.
- `sandbox=yes` builds and runs a library with C code of its own without network, session or home.

## Results

Measured on 28 December 2026, on Blood 0.0.25. "With our update" means the commit of a pull request that we sent to the library and that its author hasn't merged yet.

| Library | Revision | How | Every component | Tests | What fails or isn't tested |
|---|---|---|---|---|---|
| `ui.kit` | v0.0.25 | as published | 44 of 44 | 6 of 6 | |
| [SerumUI](https://github.com/rishabhx29/serumui) | `4f99e51` | with [our update](https://github.com/rishabhx29/serumui/pull/5) | 69 of 69 | 7 of 7 | |
| [PoraUI](https://github.com/Porabuild/PoraUI) | `b0e6830` | with [our update](https://github.com/Porabuild/PoraUI/pull/24) | 106 of 106 | 7 of 7 | |
| [BloodlineUI](https://github.com/boomytc/BloodlineUI) | `7194ee0` | with [our update](https://github.com/boomytc/BloodlineUI/pull/1) | 72 of 72 | 5 of 5 | |
| [bloodmagic](https://github.com/voidfab/bloodmagic), `bm_glass` | `2156d26` | as published | 9 of 9 | 5 of 5 | |
| [Hemocharts](https://github.com/fcaravaca/hemocharts) | `7cc0ad6` | as published | 2 of 2 | 6 of 6 | Charts only paint, so they lead to the app's box around them |
| [Plasma](https://github.com/zomlit/plasma-ui) | `54fd573` | with [our update](https://github.com/zomlit/plasma-ui/pull/43) | 61 of 61 | 5 of 5 | `visually_hidden` draws nothing. Its gallery isn't tested: it needs the headers of Pango and Cairo |
| [Blood UI Kit](https://github.com/NoxLoveYa/blood-ui-kit) | `04e93ff` | as published, in the sandbox, without its window loop | 57 of 61 | 5 of 7 | 4: `card`, `picture_ring`, `head` and `bar`. 6: menus. Its `desktop` package isn't tested. Left out: `ring`, `focus_ring` and `lit`, which draw nothing of their own, and `context_menu`, `menu_area` and `list_menu`, which only add a menu. |
| [Pulse](https://github.com/Ash20pk/pulse-blood) | `0a9a5ed` | with [our update](https://github.com/Ash20pk/pulse-blood/pull/16) | no pages | 3 of 3 | |
| [bloodcn](https://github.com/dazacode/bloodcn) | `405df53` | with [our update](https://github.com/dazacode/bloodcn/pull/2) | 146 of 147 | 5 of 6 | 3: `outside` |
| [TOTEMui](https://github.com/neiii/blood-totem) | `39dd128` | changed copy | 46 of 46 | 6 of 6 | The 6 functions that only paint lead to the app's box around them |
| [Harmo](https://github.com/windrunner21/harmo-blood) | `74ee2f5` | changed copy | 45 of 45 | 6 of 6 | |
| [ichor](https://github.com/flazouh/ichor) | `1349c15` | changed copy, in the sandbox | no pages | 3 of 3 | Its scene is private: the copy makes it public |
| [nako-blood-ui](https://github.com/QuillDev/nako-blood-ui) | `64ba9ab` | with its own `ui`, in the sandbox | 22 of 24 | 4 of 5 | 4: `tick_mark` and `captions`. `drag_window` and `window_edges` draw nothing |
| [Vein](https://github.com/jersco/vein), by jersco | `15f9cda` | with its own `ui`, in the sandbox, without the overlay | 146 of 150 | 2 of 3 | 3: `strike`. 4: `move_buttons` and `page_dots`. 5: `toasts` |
| [Oxy](https://github.com/mysbryce/oxy), native | `99cca4e`, 0.7.16 | as published, in the sandbox | no pages | 1 of 2 | 1 |
| [bloodshad](https://github.com/CleanSlice/bloodshad) | `da4e5b8` | as published | no pages | 1 of 2 | 2 |

On Blood 0.0.26, `ui.kit`, SerumUI, PoraUI, BloodlineUI, bloodmagic, Hemocharts, Plasma, Pulse, bloodcn, TOTEMui and Harmo
give the same test results. The others weren't run there.

The changed copies of TOTEMui, Harmo and ichor rename `ui.motion.X` to `motion.X`, which Blood 0.0.24
moved.

HTML templates and `.bloodx` files are tested by `blood_clot`, `oxy_webview` and `veinjs`:

| Library | Revision | How | Result |
|---|---|---|---|
| [blood-clot](https://github.com/ChandlerBaskins/blood-clot) | `afe99ef` | as published | 5 of 5 browser tests. It has no loops or child components |
| Oxy, webview | `31f4709` | as published | 10 of 10 in Chromium with a stand-in for `window.oxy`. The real window is untested, and Vite pages aren't marked |
| [VeinJs](https://github.com/tsiresymila1/vein) | `3ff4a4c`, 0.12.11 | as published, in the sandbox | 10 of 10 browser tests, on its own `vein dev` server, with Blood 0.0.25 and 0.0.26: layouts, loops, conditions, a form, a client component, navigation and an edit. Its package `react`, which is C, and `.tsx` components are untested |

SerumUI, nako-blood-ui and blood-clot have no licence file for their own code, so none of it is copied here.

[Lyn](https://github.com/lynjsx/lyn-blood) has no test yet: it is a web framework whose `.lynb` pages
Veintap doesn't mark yet.

Libraries with native views or a renderer of their own are tested beside their pickers:

| Library | Revision | How | Result |
|---|---|---|---|
| [Vein](https://github.com/atresnjo/vein), by atresnjo | `bfe17d6` | changed copy, in its own test host | 140 of 142 components, 12 of 12 tests, with Blood 0.0.25 and 0.0.26. [What fails or isn't tested](../native-vein/README.md) |

## Known faults of Veintap

1. An Oxy view is a value made by calls such as `o.button("Add")`, and Oxy numbers its elements by their place in it.
   The index only reads calls on a `View`, so these have no source.
2. `html"…"` templates in Blood source aren't marked, so bloodshad's page has no lines.
3. bloodcn's `outside` and Vein's `strike` give their own box no size and draw past it. Their parts lead to the right
   line, but there is no whole component to outline, so the arrow keys can't reach it.
4. A component that takes no key can't always be told from another one without a key. Veintap then gives every place
   that fits. The right one is among them, but it isn't always the first.
5. The toasts of jersco's Vein have no source: the library makes their key itself.
6. Blood UI Kit draws open menus at the top of the window, away from the button that they belong to. Their rows have no
   source.
