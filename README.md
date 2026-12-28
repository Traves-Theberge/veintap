# Veintap

**Latches onto an element and draws out its source.**

Point at anything in a [Blood](https://github.com/anomalyco/blood) app, and Veintap copies where it is written for your coding agent: the file, the line and the function that drew it. It is a port of [React Grab](https://github.com/aidenybai/react-grab) from React to Blood and its UI libraries, written in Blood.

> [!WARNING]
> Veintap is new, and Blood is pre-alpha: both change without notice. Use Blood **0.0.25**.

## How It Works

1. Hover any UI element in your app.
2. Hold **⌘C** or **Ctrl+C** until picking starts, or press the toolbar's button. Then click the element.
3. Paste the copied context into your agent.

The copied context is the element, the function that draws it, and where that is written:

```txt
[<button "Add one"> in counter.draw (at src/main.blood:17:13)]
  in counter.draw <div> (at src/main.blood:16:9)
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

For an app made with blood-web. You need Blood 0.0.25, and Clang and `wasm-ld` to build WebAssembly. On Windows, use WSL and clone onto the Linux disk, not `/mnt/c`.

**1. Build Veintap**

```bash
git clone https://github.com/Traves-Theberge/veintap.git
cd veintap
mkdir -p target
blood build veintap.cli.main -o target/veintap
blood build veintap.web.root -o target/veintap.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
```

**2. Make a development copy of your app**

```bash
target/veintap instrument ../my-app -o ../my-app-dev
```

In the copy, every element also records where it was written. Your own source is never changed, and line numbers stay the same. Run the command again after you edit your app.

**3. Add the picker to the copy**

Put `packages/web/js/veintap.js` and `target/veintap.wasm` in one folder that your development site serves, such as `/veintap/`, and add this to the page:

```html
<script type="module" src="/veintap/veintap.js"></script>
```

Build and open the copy, then hold **⌘C** or **Ctrl+C**.

**Keep it out of production.** Build production from your original source, which contains nothing of Veintap. The [picker's README](packages/web/README.md) has a check for this, and the options and limits.

## Controls

| Do | Result |
| --- | --- |
| Hold **⌘C** / **Ctrl+C** | Start picking; press again to copy the current element |
| Click | Copy the element |
| **Shift** + click | Select several; release **Shift** to copy them |
| Drag | Copy everything in the rectangle |
| Arrow keys | Move to the parent, child or neighbour |
| **Enter** | Add a comment for your agent, above the context |
| Right-click | Copy, copy the path, or comment |
| **Esc** | Go back, then stop |
| Drag the toolbar | Move it to any edge, or fold it away |

A short press is still an ordinary copy.

## Finding the source

React keeps data about each component while an app runs. Blood does not, so Veintap finds the source in two other ways:

- **blood-web pages** are real DOM. `veintap instrument` marks each element with its file, line, column and function in the development copy.
- **`ui` apps** draw to a canvas or window, and give every element an id calculated from its key and its parent's id. Veintap tests the keys found in your source against those ids, so a running app needs no marks. `veintap index` lists those keys and where they are written:

```bash
target/veintap index ../my-app -o veintap.index
```

## Build your own picker

The parts are separate Blood packages:

| Package | Purpose |
| --- | --- |
| [`veintap`](packages/veintap) | Names the elements of a running `ui` app. In progress |
| [`veintap.index`](packages/index) | Scans Blood source for UI calls; reads and writes the index; marks blood-web elements |
| [`veintap.web`](packages/web) | The picker for blood-web pages |
| [`veintap.cli`](packages/cli) | The `veintap` command |

## Parity with React Grab

The goal is to do everything React Grab does, in the same way. Not here yet: plugins and the public API, opening in your editor, freezing the page while you pick, picking inside frames, and the `init` and `watch` commands.

## Contributing

Found a bug? [Open an issue](https://github.com/Traves-Theberge/veintap/issues). To run the checks:

```bash
blood test
blood check
blood lint
```

## Credits and license

Veintap follows the design and behaviour of [React Grab](https://github.com/aidenybai/react-grab) by Aiden Bai. It is not affiliated with React Grab or with Blood's authors.

[MIT](LICENSE)
