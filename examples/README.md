# UI library samples

Fifteen small apps, one for each Blood UI library, with Veintap in them. Each has the same sections, so you can compare how Veintap picks in each library. The sections are buttons, badges, live data, motion, a media card, loading, a form, tabs, a table, overlays, a list, nesting, text, and what only that library has.

| Folder | Library | Built from |
|---|---|---|
| `ui_kit` | `ui.kit`, Blood's own | your version of Blood |
| `serum` | [SerumUI](https://github.com/rishabhx29/serumui) | as published |
| `bloodline` | [BloodlineUI](https://github.com/boomytc/BloodlineUI) | as published |
| `bloodmagic` | [bloodmagic](https://github.com/voidfab/bloodmagic) | the library, its glass parts only |
| `hemocharts` | [Hemocharts](https://github.com/fcaravaca/hemocharts) | the library, with `ui.kit`'s buttons |
| `hero` | [PoraUI](https://github.com/Porabuild/PoraUI) | as published; before Blood 0.0.27, with our update |
| `bloodcn` | [bloodcn](https://github.com/dazacode/bloodcn) | the library, with our update |
| `totem` | [TOTEMui](https://github.com/neiii/blood-totem) | with our update |
| `harmo` | [Harmo](https://github.com/windrunner21/harmo-blood) | as published |
| `material` | [Blood Material](https://github.com/sargunv/blood-material) | as published |
| `dracula` | [Dracula](https://github.com/sinhong2011/dracula) | as published |
| `bloody` | [Bloody UI](https://github.com/hackrlabsinc/bloody-ui) | the library, without its C code |
| `cosmospan` | [Vein](https://github.com/cosmospan/vein), by cosmospan | the files that its tool copies into an app |
| `nako` | [nako-ui](https://github.com/QuillDev/nako-ui) | with its own copy of `ui`, and a bill on a `Paper` as in Nako Native |
| `vein_ui` | [Vein UI](https://github.com/pyro-swift/vein-ui), by pyro-swift | its engine, on the `ui` that it patches. Blood's own browser surface shows it |

"With our update" is the commit of a pull request that we sent to the library, and that its author hasn't merged yet. [The list](../docs/libraries.md) links each one.

Some libraries are built from a changed copy. The build fetches the library and changes that copy. [`tools/copies.blood`](../tools/copies.blood) has each change.

ichor, Oxy and jersco's Vein aren't here. They have C code of their own, or a fork of `ui`, so they run only in a sandbox.

ZrowUI, HemoUI, Mayil and Flodd don't draw with `ui`. Each has a sample page too, and its own page says how to build it: [ZrowUI](../packages/native-zrowui/README.md#try-it), [HemoUI](../packages/native-hemoui/README.md#try-it), [Mayil](../packages/native-mayil/README.md#try-it) and [Flodd](../packages/native-flodd/README.md#try-it).

## Build one

You need what [CONTRIBUTING.md](../CONTRIBUTING.md) lists, and git. From the repo's folder, on Linux or WSL:

```bash
./scripts/blood.sh sample ui_kit
```

The page goes to `dist/examples/ui_kit`. The first build fetches Blood's repository at your version into `~/.cache/veintap-examples`. To use a checkout of your own, set `BLOOD_REPO` to its folder.

## Try it

```bash
veintap serve dist/examples --port 8800
```

Open <http://localhost:8800/> and choose a sample that you built. Hold Ctrl+C or Cmd+C until picking starts, click a part to copy it, and paste the copy into your coding agent. Right-click a part to add a comment.

## Don't put a page online without a check

A built page contains the library's source, so that a copy can name the line that draws a part. Read the library's licence before you put such a page online. cosmospan's Vein and nako-ui have none, so keep their pages to yourself.

## Test them

The tests use the built pages in real Chrome. Name the samples, or give no name to test all that are built. `CHROME` names the browser's program, `google-chrome` by default.

```bash
./scripts/blood.sh try-sample ui_kit
```

They first point at every part on every screen and in every popup, and check its outline and its copy. Then they pick, copy, comment and use the menu as a person would, and check the outline at four pixel ratios. The overview page shows the result. On a computer without a graphics card, set `NO_GPU=1`: the pages then draw on a Canvas 2D. The checks are in [`checks`](checks), written in Blood.

## Results

The runs on GitHub of 31 December 2026 and 1 January 2027: everything passes on Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30. Blood Material, Dracula, Bloody UI and Vein need 0.0.26 or newer. The numbers are from 0.0.28. A run can find a few parts more or less, because some parts move. A part is a text, an icon or a filled shape. A known limit is something that the library doesn't give, so Veintap can't read it. It isn't counted as passed. From 0.0.29 on, bloodcn's sample has a plain field for its `textarea`, which those versions refuse. bloodmagic has one check less, because it has no tabs.

| Library | Parts picked | Outlines within 0.5 px | Live checks | Known limits |
|---|---|---|---|---|
| ui.kit | 263 of 263 | 132 of 132 | 42 of 42 | - |
| SerumUI | 306 of 306 | 154 of 154 | 42 of 42 | - |
| BloodlineUI | 282 of 282 | 142 of 142 | 42 of 42 | - |
| bloodmagic | 273 of 273 | 124 of 124 | 41 of 41 | - |
| Hemocharts | 300 of 300 | 161 of 161 | 42 of 42 | - |
| PoraUI | 278 of 278 | 100 of 100 | 42 of 42 | - |
| bloodcn | 319 of 319 | 133 of 133 | 42 of 42 | 1 on 0.0.25 |
| TOTEMui | 337 of 337 | 178 of 178 | 42 of 42 | - |
| Harmo | 253 of 253 | 124 of 124 | 42 of 42 | - |
| Blood Material | 257 of 257 | 161 of 161 | 42 of 42 | - |
| Dracula | 262 of 262 | 141 of 141 | 42 of 42 | - |
| Bloody UI | 284 of 284 | 163 of 163 | 42 of 42 | - |
| Vein, by cosmospan | 319 of 319 | 144 of 144 | 42 of 42 | - |
| nako-ui | 210 of 210 | 132 of 132 | 41 of 41 | 1 |
| Vein UI, by pyro-swift | 155 of 155 | 74 of 74 | 41 of 41 | - |

Together that is 4,098 parts. The known limits:

- bloodcn, on Blood 0.0.25: the check "a checkbox says whether it's checked" can't pass, because shadcn.checkbox gives its state to a row, and ui takes it from a button only.
- nako-ui: the same check can't pass, because nako.ui.tick_box gives its button the state "selected" instead of "checked".
