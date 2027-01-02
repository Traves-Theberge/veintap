# Blood UI libraries

Every UI library for Blood that we know of, and how far Veintap is with it.

**Yours is missing, or something in it can't be picked?** [Open an issue](https://github.com/Traves-Theberge/veintap/issues/new?template=library.yml). If you make a library, we would love to hear from you.

- **Works**: you can use it today.
- **Tested**: it passes our tests, but something is still missing. The notes say what.
- **In progress**: being built and tested. Expect gaps.
- **Planned**: not started.

**Veintap supports Blood 0.0.25 and newer.** An app and its libraries are built by one compiler, so a library has to build with the version that you use. We test them on 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30, every week. From 0.0.29 on, give a library that draws with `ui` `allow_ffi: true` in your app's `deps`, or `blood pkg` answers `FfiEscalation`. Older versions accept it too. Blood 0.0.29 also changed `View.editor`, so four components don't build there yet, and an app without them does: `textarea` of bloodcn and of Plasma, and `markdown_editor` and `text_editor` of SerumUI. Where a library doesn't build with one yet, its row links to the update or to what is missing.

We test the libraries that draw with `ui` one component at a time, in Chrome and in windows without a screen. On a real screen we try one app, made with `ui.kit`, on Linux (X11 and Wayland), macOS and Windows. [The results](../packages/compat/README.md) say what fails.

## Web pages

| Library | Status | Notes |
| --- | --- | --- |
| [blood-web](https://github.com/anomalyco/blood-web) | **Works** | |
| [blood-clot](https://github.com/ChandlerBaskins/blood-clot) | **Works** | HTML templates |
| [VeinJs](https://github.com/tsiresymila1/vein) | **Works** | `.bloodx` files. [How to set it up](guide.md#a-veinjs-app). React components and Markdown pages have no lines of their own. Tested with VeinJs 0.15.4 on Blood 0.0.26 to 0.0.28, and with VeinJs 0.14.2 on 0.0.25. VeinJs 0.15.4 doesn't build on 0.0.29 and 0.0.30 |
| [Oxy](https://github.com/mysbryce/oxy), web pages | Tested | HTML files. Not tried in Oxy's own window yet |
| [bloodshad](https://github.com/CleanSlice/bloodshad) | In progress | Its `html"…"` pages have no source yet |
| [Lyn](https://github.com/lynjsx/lyn-blood) | Tested | `.lynb` and `.lblood` files. [How to set it up](guide.md#a-lyn-app). Needs [an update](https://github.com/lynjsx/lyn-blood/pull/1) for Blood 0.0.25 that its author hasn't merged yet: as published, Lyn takes only 0.0.23. With the same change for each newer version, it passes our tests up to 0.0.30. Lyn's own pages, such as Studio and Admin, have no picker |

## Drawn with Blood's `ui`

| Library | Status | Notes |
| --- | --- | --- |
| [`ui`, `ui.kit`, `ui.web`](https://github.com/anomalyco/blood) | **Works** | |
| [SerumUI](https://github.com/rishabhx29/serumui) | **Works** | Its author merged [our update](https://github.com/rishabhx29/serumui/pull/5): use a commit that has it, because the ones just before it can't be a dependency |
| [PoraUI](https://github.com/Porabuild/PoraUI) | **Works** | Was BloodHeroUI. Its newest code is for Blood 0.0.28. For 0.0.25 and 0.0.26, use the commit of [our update](https://github.com/Porabuild/PoraUI/pull/24) |
| [BloodlineUI](https://github.com/boomytc/BloodlineUI) | **Works** |  |
| [bloodmagic](https://github.com/voidfab/bloodmagic) | **Works** | Its glass parts |
| [Hemocharts](https://github.com/fcaravaca/hemocharts) | **Works** | Charts lead to the box around them |
| [bloodcn](https://github.com/dazacode/bloodcn) | Tested | With [an update](https://github.com/dazacode/bloodcn/pull/2) for Blood 0.0.25 and newer that its author hasn't merged yet |
| [TOTEMui](https://github.com/neiii/blood-totem) | Tested | With two updates that its author hasn't merged yet: [for Blood 0.0.25](https://github.com/neiii/blood-totem/pull/6), and [for controls that are off](https://github.com/neiii/blood-totem/pull/7) |
| [Harmo](https://github.com/windrunner21/harmo-blood) | **Works** | |
| [Blood Material](https://github.com/sargunv/blood-material) | **Works** | From Blood 0.0.26, because it needs `ui.InputMask`. Every component but `clickable_surface`, which only draws in an app whose messages are its own `PressAction`s |
| [Dracula](https://github.com/sinhong2011/dracula) | **Works** | From Blood 0.0.26, because Dracula needs `ui.InputMask` |
| [Bloody UI](https://github.com/hackrlabsinc/bloody-ui) | **Works** | From Blood 0.0.26, because it needs `ui.InputMask`. We test it without its own C code, which opens and drags windows and blurs what is behind them |
| [Vein](https://github.com/cosmospan/vein), by cosmospan | **Works** | From Blood 0.0.26. Its tool copies the components into your app. A copied component leads to your call, and also to its own line where that line has a key |
| [hemlock](https://github.com/lpturmel/hemlock) | In progress | Its desktop part. [An update](https://github.com/lpturmel/hemlock/pull/14) for Blood 0.0.25 is with its author. From Blood 0.0.26, it needs one change more |
| [nako-ui](https://github.com/QuillDev/nako-ui), and [Nako Native](https://github.com/QuillDev/nako-native), which is drawn with it | Tested | Has its own copy of `ui`, which `veintap dev` sets up. [How](guide.md#an-app-with-nako-ui). Picking is tested in Chrome, with Nako Native's example app. Its windows on a desktop were tried without a screen, on Linux. Its newest code is for Blood 0.0.27 and newer; for 0.0.25 and 0.0.26, use the commit of [our update](https://github.com/QuillDev/nako-ui/pull/50). What is written on a `Paper` leads to the call that wrote it. A text that comes from a list or another variable leads to where the paper is shown |
| [Vein UI](https://github.com/pyro-swift/vein-ui), by pyro-swift | Tested | `veintap dev` adds the picker to its engine and its own windows. [How](guide.md#an-app-with-vein-ui). A loop of your own needs one line. Tried in a browser, and with one small app in its own windows on Linux, macOS and Windows. Every kind of node leads to its line. A row of a `KeyedList` leads to where the list is opened |
| [Vein](https://github.com/jersco/vein), by jersco | In progress | You can't use the picker in a Vein app yet. Vein has its own copy of `ui` and its own loop for phones, Macs and browsers, and our picker doesn't build with them. What works in our tests, on Blood 0.0.25 to 0.0.30, is finding the line of a part: all 182 components that we tried lead to their calls |
| [redplot](https://github.com/nejcm/redplot) | Planned | Charts |
| [bloodyfanguikit](https://github.com/nfsprogramming/bloodyfanguikit-by-BLOOD) | Planned | |
| [Pulse](https://github.com/Ash20pk/pulse-blood) | Tested | The parts that we tried. Its author merged [our update](https://github.com/Ash20pk/pulse-blood/pull/16): use a commit that has it |
| [Plasma](https://github.com/zomlit/plasma-ui) | Tested | Without its gallery. Its author merged [our update](https://github.com/zomlit/plasma-ui/pull/43) for Blood 0.0.26 |
| [Blood UI Kit](https://github.com/NoxLoveYa/blood-ui-kit) | In progress | Buttons, rows and dialogs work in our tests. Needs [a way to name an open menu](https://github.com/Traves-Theberge/veintap/issues/16), and [an update](https://github.com/NoxLoveYa/blood-ui-kit/pull/1) for Blood 0.0.25 |

## Terminal

| Library | Status | Notes |
| --- | --- | --- |
| [`tui`](https://github.com/anomalyco/blood) | **Works** | [Try it](../packages/tui/README.md) |
| [batatui](https://github.com/orhun/batatui) | **Works** | [Try it](../adapters/batatui/README.md) |
| [eddacraft-tui](https://github.com/eddacraft/eddacraft-tui-blood) | **Works** | [Try it](../packages/eddatui/README.md) |
| [`ui.terminal`](https://github.com/anomalyco/blood) | Planned | |

## Own renderers, native views and phones

| Library | Status | Notes |
| --- | --- | --- |
| [ichor](https://github.com/pc-style/ichor), by pc-style | In progress | [What works in our tests](../packages/native-ichor/README.md). Needs [changes](https://github.com/Traves-Theberge/veintap/issues/2) for Blood 0.0.25 |
| [blood-native](https://github.com/erkamyaman/blood-native), with [rubro](https://github.com/caionunespn/rubro) | In progress | [What works in our tests](../packages/native-blood-native/README.md). Works in an app, from the commit that merged [our update](https://github.com/erkamyaman/blood-native/pull/268). Not tried on a phone |
| [bloodcell](https://github.com/sureshkrishnan-ai/bloodcell) | In progress | [What works in our tests](../packages/native-bloodcell/README.md). Needs [a way in for tools](https://github.com/Traves-Theberge/veintap/issues/3) |
| [Vein](https://github.com/atresnjo/vein), by atresnjo | In progress | Picking works in [a real Mac app](../packages/native-vein/README.md). [What it lacks](https://github.com/Traves-Theberge/veintap/issues/27): a try on a phone, first of all. Written for Blood 0.0.26 |
| [bone-native](https://github.com/tuancookiez-hub/bone-native) | Planned | |
| [ZrowUI](https://github.com/StringNick/zrowui) | Tested | `veintap dev` sets it up in an app that starts with `run`, `run_text`, `run_events`, `run_app` or `run_of`: [how to use it](../packages/native-zrowui/README.md). Workers, several windows and a frame loop of your own are by hand. Every component but `camera_view`, which needs a camera. Tried in the browser and in a window on Linux. ZrowUI needs Blood 0.0.28 |
| [Flodd](https://github.com/herox215/flodd) | Tested | [How to add it](../packages/native-flodd/README.md). Every component, in our sample and without a window; the sample also in Chrome, by hand. Not yet tried in its desktop windows or on a phone. From Blood 0.0.26, because Flodd doesn't build with 0.0.25 |
| [Spectrin](https://github.com/emmachase/spectrin) | Tested | `veintap dev` sets it up: [how to use it](../packages/native-spectrin/README.md). Every component, in our sample and in Spectrin's own gallery, without a window. Not tried in a real window yet. From Blood 0.0.26, Spectrin itself needs a small change, which the page names |
| [HemoUI](https://github.com/bloodworksdev/hemoui) | Tested | [How to add it](../packages/native-hemoui/README.md). Every component, in our sample and in HemoUI's own demo. In the browser, as HemoUI has no window of its own yet. From Blood 0.0.26, because HemoUI doesn't build with 0.0.25 |
| [Mayil](https://github.com/ChargingTrex/mayil) | Tested | [How to add it](../packages/native-mayil/README.md) to your loop, as Mayil has no windows or events of its own. Every function that draws, without a window and in the browser. An item of a bar, and most blocks of the island, lead to the whole bar or island |
| [BloodKit](https://github.com/copey02/bloodkit) | Tested | [How to add it](../packages/native-bloodkit/README.md) to a Mac app, by hand. Every component, in our sample: without a window, and in the windows of a real Mac app. Not yet on an iPhone or iPad, nor in BloodKit's web prototypes |
| [Serum](https://github.com/VM451/serum), by VM451 | Tested | In the browser, with Serum's own web host. `veintap dev` sets it up: [how to use it](../packages/native-serum/README.md). Every component but `spacer`, which has no height on the page; a row of a list leads to the whole list. Not in its hosts for macOS, iOS, Windows, Linux and Android. From Blood 0.0.26, because Serum doesn't build with 0.0.25. This isn't SerumUI |
| [Hematite](https://github.com/Morphexe/hematite) | Planned | HTML and CSS for games |
| [BloodBane](https://github.com/dmuso/bloodbane) | Planned | For games. The app does the drawing |
| [ichor](https://github.com/flazouh/ichor), by flazouh | In progress | Version 0.5.0 builds on no Blood that Veintap supports: it is written for 0.0.19, and needs [changes](https://github.com/Traves-Theberge/veintap/issues/7). On a copy with those changes, every component that draws something is picked, but we didn't test `as_under_camera`. Not tried in its own windows, which keep their scene to themselves |
| [Oxy](https://github.com/mysbryce/oxy), native windows | In progress | From Oxy 0.7.16, which runs on Blood 0.0.25 |
| [clots](https://github.com/devagrawal09/clots) | Planned | Needs [line numbers](https://github.com/Traves-Theberge/veintap/issues/1) |
| [SaltyUI](https://github.com/KVoltNeon/SaltyUI) | Planned | |
| [blood-gtk](https://github.com/nskier/blood-gtk) | Planned | |
| [NativeScript Android for Blood](https://github.com/herefishyfish/nativescript-android-blood) | Planned | Runs on Blood 0.0.25 |

## Not in the list

[Vorma](https://github.com/samueljcook/vorma) has not published its Blood version yet. [man-ui](https://github.com/andcross-studio/man-ui) decides how lists and motion behave but draws nothing itself, so there is nothing of its own to pick.

Veintap is not affiliated with any of these projects.
