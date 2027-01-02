<h1 align="center">
  <a href="https://traves-theberge.github.io/veintap/"><img src="site/public/logo.svg" width="520" alt="Veintap"></a>
</h1>

<p align="center"><strong>Latches onto an element and draws out its source.</strong></p>

<p align="center">
  <a href="https://traves-theberge.github.io/veintap/demo/"><strong>Try the demo</strong></a> ·
  <a href="https://traves-theberge.github.io/veintap/#film">Watch the film</a> ·
  <a href="docs/guide.md">Guide</a> ·
  <a href="#supported-ui-libraries">Supported libraries</a> ·
  <a href="https://github.com/Traves-Theberge/veintap/releases/latest">Latest release</a>
</p>

<p align="center">
  <a href="https://bloodpkg.org/pkg/traves-theberge/veintap/veintap/"><img src="https://img.shields.io/github/v/release/Traves-Theberge/veintap?label=blood%20pkg&labelColor=17181A&color=B3121F" alt="Veintap on BloodPkg"></a>
</p>

<p>
<a href="https://traves-theberge.github.io/veintap/#film">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/loop-still.webp">
    <img src="docs/media/loop.webp" width="100%" alt="Someone holds Ctrl+C, clicks the number 1,284 on a page, and pastes into a coding agent. The agent gets the line src/main.blood:7:9.">
  </picture>
</a>
</p>

Pick anything that your [Blood](https://github.com/anomalyco/blood) app draws, and paste it into your coding agent. The agent gets the file, the line and the function that drew it, so it doesn't have to search. It works on web pages, in apps made with Blood's `ui`, and in terminal apps.

> [!WARNING]
> Veintap is new and Blood is pre-alpha, so both can change without notice. Veintap supports Blood **0.0.25** and newer, tested up to 0.0.30. Some libraries [don't build](docs/libraries.md) with the newest versions yet.

## How it works

1. Hold **⌘C** or **Ctrl+C** until picking starts, or press the toolbar's button. In a terminal, press **Ctrl+G**.
2. Point at an element and click it. It is copied.
3. Paste into your agent.

What you paste is the element, the function that draws it, and where that is written:

```txt
[<strong class="count">1,284</strong> in desk.stat_card (at src/main.blood:7:9)]
  in desk.stat_card <article> (at src/main.blood:4:5)
  in desk.page <section> (at src/main.blood:22:9)
  in desk.page <main> (at src/main.blood:20:5)
```

## Quick start

You need Blood 0.0.25 or newer, Clang, `wasm-ld`, Git and curl, on Linux, WSL or a Mac with Apple Silicon. On WSL, work in your Linux home folder, not in `/mnt/c`.

```bash
git clone https://github.com/Traves-Theberge/veintap.git
./veintap/scripts/install.sh
```

On Windows itself, for which Blood is still experimental, use PowerShell:

```powershell
git clone https://github.com/Traves-Theberge/veintap.git
powershell -ExecutionPolicy Bypass -File veintap\scripts\install.ps1
```

Or download it ready-made from the [latest release](https://github.com/Traves-Theberge/veintap/releases/latest), for Linux, macOS and Windows. [What each system needs](docs/guide.md#what-you-need) is in the guide.

### A website

For pages made with blood-web, blood-clot, [VeinJs](docs/guide.md#a-veinjs-app) or [Lyn](docs/guide.md#a-lyn-app), or plain `.html` pages.

**1. Set it up once.** Say how you build your site, and which folder has its pages. For plain `.html` pages, VeinJs and Lyn, `veintap init my-site` is enough.

```bash
veintap init my-site --build "blood run" --serve dist
```

**2. Start it.** After each edit, the page loads again by itself.

```bash
veintap start my-site
```

**3. Open <http://localhost:8000>**, hold **⌘C** or **Ctrl+C**, and click an element.

Build production from your own source, which holds nothing of Veintap. The [guide](docs/guide.md) has every step, the options, and fixes for problems.

### An app made with `ui`

```bash
veintap init my-app     # once
veintap start my-app    # builds it, opens it with the picker, and again after each edit
```

The picker is in its window, or around its canvas in a browser. Publish from your own source, never from the copy `my-app-dev`, whose window has the picker. The [guide](docs/guide.md#apps-made-with-ui) says what it can set up by itself, and what is left to do for the rest.

### A terminal app

Try the picker in a sample app first:

```bash
cd veintap
./scripts/tools.sh try-terminal harbor    # or: tui, batatui, eddatui
```

Press **Ctrl+G**, click something with the mouse, and paste. The copied text goes through your terminal to your clipboard, so your terminal must allow that.

An app of yours made with `tui`, [batatui](adapters/batatui/README.md) or [eddacraft-tui](packages/eddatui/README.md) needs no change: run `veintap init my-app` once, and then `veintap start my-app`. Most apps with a loop of their own need none either. For the others, Veintap says [what to add](docs/guide.md#terminal-apps).

## Supported UI libraries

| Libraries | Draw | Status |
| --- | --- | --- |
| [blood-web](https://github.com/anomalyco/blood-web), [blood-clot](https://github.com/ChandlerBaskins/blood-clot), [VeinJs](https://github.com/tsiresymila1/vein) | Web pages | **Works** |
| [Oxy](https://github.com/mysbryce/oxy)'s web pages, [Lyn](https://github.com/lynjsx/lyn-blood) | Web pages | Tested |
| `ui`, `ui.kit`, [SerumUI](https://github.com/rishabhx29/serumui), [PoraUI](https://github.com/Porabuild/PoraUI), [BloodlineUI](https://github.com/boomytc/BloodlineUI), [bloodmagic](https://github.com/voidfab/bloodmagic), [Hemocharts](https://github.com/fcaravaca/hemocharts), [Harmo](https://github.com/windrunner21/harmo-blood), [Blood Material](https://github.com/sargunv/blood-material), [Dracula](https://github.com/sinhong2011/dracula), [Bloody UI](https://github.com/hackrlabsinc/bloody-ui), [Vein by cosmospan](https://github.com/cosmospan/vein) | Canvas and native windows | **Works** |
| [bloodcn](https://github.com/dazacode/bloodcn), [TOTEMui](https://github.com/neiii/blood-totem), [Pulse](https://github.com/Ash20pk/pulse-blood), [Plasma](https://github.com/zomlit/plasma-ui), [nako-ui](https://github.com/QuillDev/nako-ui) with [Nako Native](https://github.com/QuillDev/nako-native)'s papers, [Vein UI by pyro-swift](https://github.com/pyro-swift/vein-ui) | Canvas and native windows | Tested |
| [ZrowUI](https://github.com/StringNick/zrowui) | Its own engine | Tested |
| [HemoUI](https://github.com/bloodworksdev/hemoui) | Its own engine, in the browser | Tested |
| [Mayil](https://github.com/ChargingTrex/mayil) | A canvas in memory | Tested |
| [Serum](https://github.com/VM451/serum), by VM451 | Native controls, and web pages | Tested, on web pages |
| [Spectrin](https://github.com/emmachase/spectrin), [Flodd](https://github.com/herox215/flodd) | Their own engines | Tested |
| [BloodKit](https://github.com/copey02/bloodkit) | Native Mac apps | Tested |
| `tui`, [batatui](https://github.com/orhun/batatui), [eddacraft-tui](https://github.com/eddacraft/eddacraft-tui-blood) | Terminals | **Works** |
| [blood-native](https://github.com/erkamyaman/blood-native), [rubro](https://github.com/caionunespn/rubro), [ichor](https://github.com/pc-style/ichor), [bloodcell](https://github.com/sureshkrishnan-ai/bloodcell), [Vein by atresnjo](https://github.com/atresnjo/vein) | Phones and native views | In progress |

- **Works**: you can use it today.
- **Tested**: it passes our tests, but something is still missing. bloodcn, TOTEMui and Lyn need an update for newer Blood that their authors haven't merged yet. Of Pulse we only tried some parts. nako-ui's windows on a desktop were only tried without a screen. Vein UI's own windows were only tried with one small app, and a loop of your own needs one line. [ZrowUI](packages/native-zrowui/README.md)'s windows were only tried on Linux, and Veintap sets up an app with one window and no workers. [HemoUI](packages/native-hemoui/README.md) works in the browser, and [Mayil](packages/native-mayil/README.md) in your own loop. [Spectrin](packages/native-spectrin/README.md) was only tried without a window, and [Flodd](packages/native-flodd/README.md) without one and in the browser. [BloodKit](packages/native-bloodkit/README.md) was tried in Mac apps, not on an iPhone or iPad. `veintap dev` sets up ZrowUI and Spectrin. You add the other four by hand. [Serum](packages/native-serum/README.md) works on its web page, which `veintap dev` sets up, and not in its native windows.

Picking in `ui` apps is tested in Chrome, in windows without a screen, and in a window on a screen of Linux (X11 and Wayland), macOS and Windows. [Fifteen sample apps](examples/README.md) show it, one for each library.

[Every library we know of](docs/libraries.md) has its status there. **Is yours missing, or is there something in it that you can't pick?** Please [open an issue](https://github.com/Traves-Theberge/veintap/issues/new?template=library.yml). If you make a UI library for Blood, we would love to hear from you.

## Controls

| Do | Result |
| --- | --- |
| Hold **⌘C** / **Ctrl+C** | Start picking; press again to copy the current element |
| Click | Copy the element |
| **Shift** + click | Select several; release **Shift** to copy them |
| Drag | Copy what is in the rectangle |
| Arrow keys | Move to the parent, child or neighbour |
| **Enter**, or **Space** on web pages | Add a comment for your agent, above the source |
| Click the number on the toolbar | On web pages, see your comments, and copy or remove them |
| Right-click | Copy, copy the path, or comment |
| **⌘O** / **Ctrl+O** | Open the source in your editor, on web pages and in `ui` apps in a browser, once you [set its address](docs/guide.md#options) |
| **Esc** | Go back, then stop |
| Drag the toolbar | Move it to any edge, or fold it away |

A short press is still an ordinary copy.

In a terminal, **Ctrl+G** starts picking, because Ctrl+C quits terminal apps. **Enter** ends a selection of several.

## How it finds the source

Blood keeps no data about components while an app runs, so Veintap has two ways to find the source:

- **Marks.** For web pages and terminal apps, the development copy says at each element where it is written: file, line, column and function.
- **Ids.** `ui` apps give every element an id calculated from its key and its parent's id. Veintap tests the keys in your source against those ids, so the app needs no marks. `veintap index` lists the keys and where they are written:

  ```bash
  veintap index my-app -o veintap.index
  ```

  To also learn where a library draws a part, add its source: `--library serum=../serumui`.

## Packages

| Package | Purpose |
| --- | --- |
| [`veintap`](packages/veintap) | Names the elements of a running `ui` app |
| [`veintap.index`](packages/index) | Scans Blood source for UI calls; reads and writes the index; marks blood-web elements |
| [`veintap.html`](packages/html) | Marks the elements of plain `.html` pages |
| [`veintap.web`](packages/web) | The picker for blood-web pages |
| [`veintap.embed`](packages/embed) | Finds the source of an element from its keys, for programs with a picker of their own |
| [`veintap.hands`](packages/hands) | What the web picker does in the page: elements, pointer and keys, clipboard, freezing |
| [`veintap.page`](packages/page) | Lets a Blood program use the page it runs in, through one small loader |
| [`veintap.editor`](packages/editor) | Makes the addresses that open a source in an editor, for the web picker |
| [`veintap.overlay`](packages/overlay) | The picker for `ui` apps |
| [`veintap.surface`](packages/surface) | What that picker does in a page: keys, the right button, clipboard, the toolbar's place |
| [`veintap.tui`](packages/tui), [`veintap.eddatui`](packages/eddatui), [`veintap.batatui`](adapters/batatui) | The pickers for terminal apps |
| [`veintap.term`](packages/term) | The toolbar, labels and menu that the terminal pickers share |
| [`veintap.native`](packages/native-core) | What the adapters for libraries with an engine of their own share |
| [`veintap.fit`](tools/fit) | Fits the picker to a library's own copy of `ui` |
| [`veintap.cli`](packages/cli) | The `veintap` command |

[BloodPkg](https://bloodpkg.org/packages/?q=veintap) lists the packages with their versions.

## Contributing

Found a bug? [Open an issue](https://github.com/Traves-Theberge/veintap/issues/new/choose). To change the code, read [how to contribute](CONTRIBUTING.md). Please report a vulnerability [in private](SECURITY.md).

## Credits

Veintap is a port of [React Grab](https://github.com/aidenybai/react-grab) to Blood and its UI libraries. Written in Blood, for Blood UI.

React Grab, and the design and behaviour that Veintap follows, are by Aiden Bai. The goal is to do everything that React Grab does, in the same way. Not here yet: plugins, and the `init` and `watch` commands.

Veintap is not affiliated with React Grab or with Blood's authors.

[MIT](LICENSE)
