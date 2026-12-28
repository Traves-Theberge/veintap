# Veintap

<a href="https://traves-theberge.github.io/veintap/"><img src="docs/media/headline.webp" width="100%" alt="Written in Blood for Blood UI"></a>

**Latches onto an element and draws out its source.**

Point at an element of a page made with [Blood](https://github.com/anomalyco/blood), click, and paste into your coding agent. It gets the file, the line and the function that drew the element, so it doesn't have to search.

[**Try it on the site**](https://traves-theberge.github.io/veintap/demo/) · [Watch the film](https://traves-theberge.github.io/veintap/#film) · [Guide](docs/guide.md) · [Libraries](docs/libraries.md)

Veintap is a port of [React Grab](https://github.com/aidenybai/react-grab) to Blood and its UI libraries. Written in Blood, for Blood UI.

> [!WARNING]
> Pages made with blood-web work today; the other libraries are in progress. Veintap is new and Blood is pre-alpha, so both can change without notice. Use Blood **0.0.25**.

## How It Works

1. Hold **⌘C** or **Ctrl+C** until picking starts, or press the toolbar's button.
2. Point at an element and click it.
3. Paste into your agent.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/loop-still.webp">
  <img src="docs/media/loop.webp" width="100%" alt="Someone holds Ctrl+C, clicks the number 1,284 on a page, and pastes into a coding agent. The agent gets the line src/main.blood:7:9.">
</picture>

What you paste is the element, the function that draws it, and where that is written:

```txt
[<strong class="count">1,284</strong> in desk.stat_card (at src/main.blood:7:9)]
  in desk.stat_card <article> (at src/main.blood:4:5)
  in desk.page <section> (at src/main.blood:22:9)
  in desk.page <main> (at src/main.blood:20:5)
```

## Supported UI libraries

| Libraries | Draw | Status |
| --- | --- | --- |
| [blood-web](https://github.com/anomalyco/blood-web) | Web pages | **Works** |
| [blood-clot](https://github.com/ChandlerBaskins/blood-clot), [Oxy](https://github.com/mysbryce/oxy)'s web pages | Web pages | In progress |
| `ui`, `ui.kit`, [SerumUI](https://github.com/rishabhx29/serumui), [BloodHeroUI](https://github.com/Porabuild/BloodHeroUI), [BloodlineUI](https://github.com/boomytc/BloodlineUI), [bloodmagic](https://github.com/voidfab/bloodmagic), [Hemocharts](https://github.com/fcaravaca/hemocharts), [bloodcn](https://github.com/dazacode/bloodcn), [TOTEMui](https://github.com/neiii/blood-totem), [Harmo](https://github.com/windrunner21/harmo-blood) | Native windows and canvas | In progress |
| `tui`, [batatui](https://github.com/orhun/batatui), [eddacraft-tui](https://github.com/eddacraft/eddacraft-tui-blood) | Terminals | In progress |
| [blood-native](https://github.com/erkamyaman/blood-native), [rubro](https://github.com/caionunespn/rubro), [ichor](https://github.com/pc-style/ichor), [bloodcell](https://github.com/sureshkrishnan-ai/bloodcell) | Phones and native views | In progress |

[All libraries we know of](docs/libraries.md), with their status.

**Is yours missing, or is there something in it that you can't pick?** Please [open an issue](https://github.com/Traves-Theberge/veintap/issues/new?template=library.yml). If you make a UI library for Blood, we would love to hear from you.

## Quick Start

For a website made with blood-web, or plain `.html` pages. You need Linux or WSL, Blood 0.0.25, Clang, `wasm-ld`, Git and curl. On WSL, work in your Linux home folder, not in `/mnt/c`.

**1. Install Veintap**

```bash
git clone https://github.com/Traves-Theberge/veintap.git
./veintap/scripts/install.sh
```

**2. Make a development copy of your site**

```bash
veintap instrument my-site -o my-site-dev
```

The copy already has the picker on its pages. Your own source never changes. Run this again after each edit.

**3. Build the copy as you build your site, and serve it**

```bash
python3 -m http.server 8000 --directory my-site-dev/dist
```

Open <http://localhost:8000>, hold **⌘C** or **Ctrl+C**, and click an element.

**Keep it out of production.** Build production from your own source, which holds nothing of Veintap.

The [guide](docs/guide.md) has every step, the other kinds of site, the options, and fixes for problems.

## Controls

| Do | Result |
| --- | --- |
| Hold **⌘C** / **Ctrl+C** | Start picking; press again to copy the current element |
| Click | Copy the element |
| **Shift** + click | Select several; release **Shift** to copy them |
| Drag | Copy everything in the rectangle |
| Arrow keys | Move to the parent, child or neighbour |
| **Enter** | Add a comment for your agent, above the source |
| Right-click | Copy, copy the path, or comment |
| **Esc** | Go back, then stop |
| Drag the toolbar | Move it to any edge, or fold it away |

A short press is still an ordinary copy.

## Finding the source

React keeps data about each component while an app runs. Blood does not, so Veintap finds the source in two other ways:

- **blood-web pages** are real DOM. `veintap instrument` marks each element with its file, line, column and function in the development copy.
- **`ui` apps** draw to a canvas or window, and give every element an id calculated from its key and its parent's id. Veintap tests the keys found in your source against those ids, so a running app needs no marks. `veintap index` lists those keys and where they are written:

```bash
veintap index my-app -o veintap.index
```

To also learn where a library draws a part, add its source: `--library serum=../serumui`.

## Build your own picker

The parts are separate Blood packages:

| Package | Purpose |
| --- | --- |
| [`veintap`](packages/veintap) | Names the elements of a running `ui` app. In progress |
| [`veintap.index`](packages/index) | Scans Blood source for UI calls; reads and writes the index; marks blood-web elements |
| [`veintap.html`](packages/html) | Marks the elements of plain `.html` pages |
| [`veintap.web`](packages/web) | The picker for blood-web pages |
| [`veintap.overlay`](packages/overlay) | The picker for `ui` apps. In progress |
| [`veintap.tui`](packages/tui), [`veintap.eddatui`](packages/eddatui) | The pickers for terminal apps. In progress |
| [`veintap.cli`](packages/cli) | The `veintap` command |

## Parity with React Grab

The goal is to do everything React Grab does, in the same way. Not here yet: plugins and the public API, opening in your editor, freezing the page while you pick, picking inside frames, and the `init` and `watch` commands.

## Contributing

Found a bug? [Open an issue](https://github.com/Traves-Theberge/veintap/issues/new/choose). To change the code, read [how to contribute](CONTRIBUTING.md). Please report a vulnerability [in private](SECURITY.md).

[The changelog](CHANGELOG.md) says what is new.

## Credits and license

Veintap follows the design and behaviour of [React Grab](https://github.com/aidenybai/react-grab) by Aiden Bai. It is not affiliated with React Grab or with Blood's authors.

[MIT](LICENSE)
