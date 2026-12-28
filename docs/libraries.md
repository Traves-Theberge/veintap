# Blood UI libraries

Every UI library for Blood that we know of, and how far Veintap is with it.

**Yours is missing, or something in it can't be picked?** [Open an issue](https://github.com/Traves-Theberge/veintap/issues/new?template=library.yml). If you make a library, we would love to hear from you.

- **Works**: you can use it today.
- **Tested**: Veintap finds its parts in our tests. The command that sets it up in your app is coming next.
- **In progress**: being built and tested. Expect gaps.
- **Planned**: not started.

We test the libraries that draw with `ui` one component at a time. [The results](../packages/compat/README.md) say what fails.

## Web pages

| Library | Status | Notes |
| --- | --- | --- |
| [blood-web](https://github.com/anomalyco/blood-web) | **Works** | |
| [blood-clot](https://github.com/ChandlerBaskins/blood-clot) | Tested | HTML templates |
| [Oxy](https://github.com/mysbryce/oxy), web pages | Tested | HTML files. Not tried in Oxy's own window yet |
| [bloodshad](https://github.com/CleanSlice/bloodshad) | In progress | Its `html"…"` pages have no source yet |
| [Lyn](https://github.com/lynjsx/lyn-blood) | In progress | Has its own markup files |

## Drawn with Blood's `ui`

| Library | Status | Notes |
| --- | --- | --- |
| [`ui`, `ui.kit`, `ui.web`](https://github.com/anomalyco/blood) | Tested | |
| [SerumUI](https://github.com/rishabhx29/serumui) | Tested | |
| [BloodHeroUI](https://github.com/Porabuild/BloodHeroUI) | Tested | |
| [BloodlineUI](https://github.com/boomytc/BloodlineUI) | Tested | |
| [bloodmagic](https://github.com/voidfab/bloodmagic) | Tested | Its glass parts |
| [Hemocharts](https://github.com/fcaravaca/hemocharts) | Tested | Charts lead to the box around them |
| [bloodcn](https://github.com/dazacode/bloodcn) | Tested | With [an update](https://github.com/dazacode/bloodcn/pull/2) for Blood 0.0.25 that its author hasn't merged yet |
| [TOTEMui](https://github.com/neiii/blood-totem) | Tested | With [an update](https://github.com/neiii/blood-totem/pull/6) for Blood 0.0.25 that its author hasn't merged yet |
| [Harmo](https://github.com/windrunner21/harmo-blood) | Tested | With [an update](https://github.com/windrunner21/harmo-blood/pull/1) for Blood 0.0.25 that its author hasn't merged yet |
| [hemlock](https://github.com/lpturmel/hemlock) | In progress | Its desktop part |
| [nako-ui](https://github.com/QuillDev/nako-ui) | In progress | Has its own copy of `ui` |
| [Vein](https://github.com/jersco/vein) | In progress | Has its own copy of `ui` |
| [Pulse](https://github.com/Ash20pk/pulse-blood) | Tested | The parts that we tried |
| [Plasma](https://github.com/joenilan/plasma-ui) | Tested | Without its gallery |
| [Blood UI Kit](https://github.com/NoxLoveYa/blood-ui-kit) | In progress | |

## Terminal

| Library | Status | Notes |
| --- | --- | --- |
| [`tui`](https://github.com/anomalyco/blood) | **Works** | [Try it](../packages/tui/README.md) |
| [batatui](https://github.com/orhun/batatui) | In progress | |
| [eddacraft-tui](https://github.com/eddacraft/eddacraft-tui-blood) | **Works** | [Try it](../packages/eddatui/README.md) |
| [`ui.terminal`](https://github.com/anomalyco/blood) | Planned | |

## Own renderers, native views and phones

| Library | Status | Notes |
| --- | --- | --- |
| [ichor](https://github.com/pc-style/ichor), by pc-style | In progress | [What works in our tests](../packages/native-ichor/README.md). Needs [changes](https://github.com/Traves-Theberge/veintap/issues/2) for Blood 0.0.25 |
| [blood-native](https://github.com/erkamyaman/blood-native), with [rubro](https://github.com/caionunespn/rubro) | In progress | [What works in our tests](../packages/native-blood-native/README.md). Not tried on a phone yet. Needs [a way to hear touches](https://github.com/Traves-Theberge/veintap/issues/4) |
| [bloodcell](https://github.com/sureshkrishnan-ai/bloodcell) | In progress | [What works in our tests](../packages/native-bloodcell/README.md). Needs [a way in for tools](https://github.com/Traves-Theberge/veintap/issues/3) |
| [bone-native](https://github.com/tuancookiez-hub/bone-native) | Planned | |
| [ichor](https://github.com/flazouh/ichor), by flazouh | In progress | Our tests pass on a changed copy. Needs [changes](https://github.com/Traves-Theberge/veintap/issues/7) for Blood 0.0.25 |
| [Oxy](https://github.com/mysbryce/oxy), native windows | In progress | From Oxy 0.7.16, which runs on Blood 0.0.25 |
| [clots](https://github.com/devagrawal09/clots) | Planned | Needs [an update](https://github.com/devagrawal09/clots/pull/1) for Blood 0.0.25 and [line numbers](https://github.com/Traves-Theberge/veintap/issues/1) |
| [SaltyUI](https://github.com/KVoltNeon/SaltyUI) | Planned | |
| [blood-gtk](https://github.com/nskier/blood-gtk) | Planned | |
| [NativeScript Android for Blood](https://github.com/herefishyfish/nativescript-android-blood) | Planned | |

## Not in the list

[Vorma](https://github.com/samueljcook/vorma) has not published its Blood version yet. [man-ui](https://github.com/andcross-studio/man-ui) decides how lists and motion behave but draws nothing itself, so there is nothing of its own to pick.

Veintap is not affiliated with any of these projects.
