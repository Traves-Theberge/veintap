# Hemostat

Copy any UI element of a [Blood](https://github.com/anomalyco/blood) app for your agent.

Hemostat points agents to the actual source behind each selection: the file, the line and the function that drew it. It is a port of [React Grab](https://github.com/aidenybai/react-grab) from React to Blood and its UI libraries, written in Blood.

A hemostat is the clamp a surgeon uses to grab a blood vessel.

> [!WARNING]
> Hemostat is new, and Blood is pre-alpha: both change without notice. Use Blood **0.0.25**.

## How It Works

1. Hover any UI element in your app.
2. Press **⌘C** or **Ctrl+C** to start picking, then click the element.
3. Paste the copied context into your agent.

The copied context is the element, the function that draws it, and where that is written:

```txt
[<button "Add one"> in counter.draw (at src/main.blood:17:13)]
  in counter.draw <div> (at src/main.blood:16:9)
```

## Supported UI libraries

| Library | Draws | Status |
| --- | --- | --- |
| [blood-web](https://github.com/anomalyco/blood-web) | Web pages | **Works** |
| `ui`, `ui.kit`, `ui.web` | Native windows and canvas | In progress |
| [serum](https://github.com/rishabhx29/serumui) | On `ui` | In progress |
| [BloodHeroUI](https://github.com/Porabuild/BloodHeroUI) | On `ui` | In progress |

## Quick Start

For an app made with blood-web. You need Blood 0.0.25, and Clang and `wasm-ld` to build WebAssembly. On Windows, use WSL and clone onto the Linux disk, not `/mnt/c`.

**1. Build Hemostat**

```bash
git clone https://github.com/Traves-Theberge/hemostat.git
cd hemostat
mkdir -p target
blood build hemostat.cli.main -o target/hemostat
blood build hemostat.web.root -o target/hemostat.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
```

**2. Make a development copy of your app**

```bash
target/hemostat instrument ../my-app -o ../my-app-dev
```

In the copy, every element also records where it was written. Your own source is never changed, and line numbers stay the same. Run the command again after you edit your app.

**3. Add the picker to the copy**

Put `packages/web/js/hemostat.js` and `target/hemostat.wasm` in one folder that your development site serves, such as `/hemostat/`, and add this to the page:

```html
<script type="module" src="/hemostat/hemostat.js"></script>
```

Build and open the copy, then press **⌘C** or **Ctrl+C**.

**Keep it out of production.** Build production from your original source, which contains nothing of Hemostat. The [picker's README](packages/web/README.md) has a check for this, and the options and limits.

## Controls

| Do | Result |
| --- | --- |
| **⌘C** / **Ctrl+C** | Start picking; again to copy the current element |
| Click | Copy the element |
| **Shift** + click | Select several; release **Shift** to copy them |
| Drag | Copy everything in the rectangle |
| Arrow keys | Move to the parent, child or neighbour |
| **Enter** | Add a comment for your agent, above the context |
| Right-click | Copy, copy the path, or comment |
| **Esc** | Go back, then stop |

Selected text and text fields still copy as usual.

## Finding the source

React keeps data about each component while an app runs. Blood does not, so Hemostat finds the source in two other ways:

- **blood-web pages** are real DOM. `hemostat instrument` marks each element with its file, line, column and function in the development copy.
- **`ui` apps** draw to a canvas or window, and give every element an id calculated from its key and its parent's id. Hemostat tests the keys found in your source against those ids, so a running app needs no marks. `hemostat index` lists those keys and where they are written:

```bash
target/hemostat index ../my-app -o hemostat.index
```

## Build your own picker

The parts are separate Blood packages:

| Package | Purpose |
| --- | --- |
| [`hemostat`](packages/hemostat) | Names the elements of a running `ui` app. In progress |
| [`hemostat.index`](packages/index) | Scans Blood source for UI calls; reads and writes the index; marks blood-web elements |
| [`hemostat.web`](packages/web) | The picker for blood-web pages |
| [`hemostat.cli`](packages/cli) | The `hemostat` command |

## Parity with React Grab

The goal is to do everything React Grab does, in the same way. Not here yet: plugins and the public API, opening in your editor, freezing the page while you pick, picking inside frames, a movable toolbar, and the `init` and `watch` commands.

## Contributing

Found a bug? [Open an issue](https://github.com/Traves-Theberge/hemostat/issues). To run the checks:

```bash
blood test
blood check
blood lint
```

## Credits and license

Hemostat follows the design and behaviour of [React Grab](https://github.com/aidenybai/react-grab) by Aiden Bai. It is not affiliated with React Grab or with Blood's authors.

[MIT](LICENSE)
