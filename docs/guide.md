# Use Veintap in a Blood website or app

Veintap latches onto an element of your page or app and draws out its source: the file, the line and the function that wrote it. You click an element, paste the result into your coding agent, and the agent knows where to work.

You work on a development copy. For websites and most apps made with `ui`, your own source never changes and holds nothing of Veintap. So do most terminal apps.

## What you need

- Linux, Windows with WSL, macOS 15 or newer on Apple Silicon, or Windows 10 or 11 itself on x86-64. Blood calls its own support for Windows experimental.
- [Blood](https://github.com/anomalyco/blood) 0.0.25 or newer as `blood` on your `PATH`.
- Clang, `wasm-ld`, Git and curl. On Ubuntu: `sudo apt install clang lld git curl`. On macOS: Xcode's Command Line Tools, and `brew install llvm lld`, because Apple's Clang builds no WebAssembly.
- On Windows itself: Git, [LLVM](https://github.com/llvm/llvm-project/releases), and Visual Studio Build Tools with the C++ desktop workload and a Windows SDK.
- One of these: a site made with [blood-web](https://github.com/anomalyco/blood-web) or [blood-clot](https://github.com/ChandlerBaskins/blood-clot), a [VeinJs](https://github.com/tsiresymila1/vein) or [Lyn](https://github.com/lynjsx/lyn-blood) app, plain `.html` pages, an app made with Blood's `ui`, or a terminal app. [Every library](libraries.md) has its status in our list.
- For web pages, Chrome. Veintap is tested there.

On WSL, keep Veintap and your site in your Linux home folder, not under `/mnt/c`. Blood does not build there.

On macOS and Windows itself we test the `veintap` command, a website made with it, a window of an app made with `ui`, and terminal pickers: in tmux on macOS, and in Windows Terminal. The older console window of Windows shows the picker, but doesn't take what it copies to the clipboard. On Linux we test a window under X11 and under Wayland.

## Install

**Ready-made.** The [latest release](https://github.com/Traves-Theberge/veintap/releases/latest) has the `veintap` command for Linux on x86-64, macOS on Apple Silicon and Windows on x86-64, each with its SHA-256. Unpack it, keep the files together, and add the folder to your `PATH`. You need no Clang or `wasm-ld` for that, only to build your own app. The programs aren't signed, so macOS or Windows may ask before the first start.

**From source.** On Linux, WSL and macOS:

```sh
git clone https://github.com/Traves-Theberge/veintap.git
cd veintap
./scripts/install.sh
```

This builds Veintap and puts the `veintap` command in `~/.local/bin`. If that folder is not on your `PATH`, the script prints the line to add. Check it:

```sh
veintap help
```

On Windows itself, in PowerShell:

```powershell
git clone https://github.com/Traves-Theberge/veintap.git
cd veintap
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

This puts everything in `%LOCALAPPDATA%\Programs\Veintap`. Add that folder to your `PATH`. The other commands in this guide are the same; where one builds a program, give it a name that ends in `.exe`.

To update, run `git pull` and the install script again.

To uninstall, delete what the script wrote, then your clone and your development copies. On Windows itself, that is the `Veintap` folder. Elsewhere:

```sh
rm ~/.local/bin/veintap
rm -r ~/.local/share/veintap
```

The folder holds the program, `veintap.js`, `page.js`, `veintap.wasm`, `hands.wasm`, `blood-dom.min.js`, `LICENSE`, and the source of the picker for apps made with `ui` in `packages`.

## Set up once, then start

Tell Veintap once how you build your project and how you look at it:

```sh
veintap init my-site --build "blood run" --serve dist
```

From then on, one command builds it, shows it with the picker, and does so again after each edit:

```sh
veintap start my-site
```

`init` writes the file `.veintap` in your project. You can change it by hand, and share it with your team. Its commands run on your computer, so look at the file before you start a project of someone else.

| Your project | `veintap init` |
|---|---|
| Plain `.html` pages, VeinJs, Lyn, or one package with an `entry` that opens a window or runs in a terminal | `veintap init my-app` works it out |
| A site that a program builds | `--build` for each command, and `--serve` with the folder of the pages. They load again after each build |
| An app | `--build`, and `--run` with the command that opens it. It opens again after each build |
| A program that follows edits by itself, such as `vein dev` | `--keep` with its command |

- Everything is built in a development copy, `my-site-dev`. Your own source isn't changed, apart from the new `.veintap`.
- When a build fails, what you had stays open, and the next edit tries again.
- A terminal app isn't closed while you use it. Quit it after an edit, and it opens again with the edit.
- **Publish from your own source.** A site or a `ui` app built from that holds nothing of Veintap. Never publish `my-site-dev`: on a web page the picker then stays away from visitors, but in a window it shows.

The rest of this guide does the same steps by hand.

## Set up a blood-web site

Your site is in `my-site`. Make a development copy of it:

```sh
veintap dev my-site
```

It is written to `my-site-dev`, beside your site; `-o` names another folder.

```txt
Copied 7 files to my-site-dev and marked the elements in 2 of them.
Added the picker to every page that site/main.blood builds.
```

In the copy, each element records where it was written, and each page that `web_build` writes loads the picker. There is nothing to add by hand.

Now build the copy with the same commands as your site. For a site with one island, they can be:

```sh
cd my-site-dev
mkdir -p target
blood build counter.root -o target/counter.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
blood build shop.main -o target/shop
./target/shop
```

Serve the result, and open <http://localhost:8000> in Chrome:

```sh
veintap serve dist
```

A small toolbar appears at the bottom of the page. Hold **Ctrl+C** (**⌘C** on a Mac) for a moment, point at an element, and click. Its source is on your clipboard.

`veintap dev` does not copy `dist`, `target`, `.git`, `.blood`, `*_tests.blood` or symbolic links, nor VeinJs's own `gen`, `out` and `.vein`, nor Lyn's cache. Files that your build expects in `dist` or `target` must be built again in the copy.

## Other kinds of Blood site

The command is the same for each. It prints what it did, and what it left alone.

| Your pages | What happens | What you do |
|---|---|---|
| `web_build.Site`, also below a path such as `/docs` | Each page gets the picker when the site is built | Build and serve the copy |
| `.html` files | Each page gets the picker, from a `veintap` folder beside it | Serve the copy |
| blood-clot | Its templates are marked, and its page gets the picker | Build and serve the copy |
| VeinJs | Its `.bloodx` files are marked, and its root layout gets the picker | Run `vein dev` in the copy. [See below](#a-veinjs-app) |
| Lyn | Its `.lynb` files are marked, and its root layout gets the picker | Run `lynb serve` in the copy. [See below](#a-lyn-app) |
| [Serum](https://github.com/VM451/serum), by VM451 | Each node is marked, and Serum's web host puts the marks on the page and gets the picker | Build the wasm file of the copy and serve `adapters/web`. [How](../packages/native-serum/README.md#use-it) |
| `web.Document`, written by your own server | Each `web.Head.new(..)` gets the picker's script | Also serve the copy's `veintap` folder as `/veintap/` |
| HTML that you write as text in Blood | No page is found | Serve the copy's `veintap` folder as `/veintap/`, and add the line below |

```html
<script type="module" src="/veintap/veintap.js"></script>
```

For plain pages, serving the copy is all there is to do:

```sh
veintap dev my-pages
veintap serve my-pages-dev
```

These get no picker, and the command says so: pages with a `<base>` tag, and pages made with Vite. If your source already names `veintap.js`, Veintap takes it that you set up the picker yourself, and adds nothing.

To mark the elements without adding the picker, use `--no-picker`:

```sh
veintap dev my-site --no-picker
```

## A VeinJs app

Give `veintap dev` the folder that holds `workspace.blood`:

```sh
veintap dev my-app
```

```txt
Copied 15 files to my-app-dev and marked the elements in 7 of them.
Added the picker to every page of the VeinJs app, in web/app/layout.bloodx.
```

Then work in the copy as you do in your app, and leave it running:

```sh
cd my-app-dev/web
vein dev
```

Open <http://localhost:3000>. With `veintap init my-app` once and then `veintap start my-app`, one command does all of this, and the open page changes in place after an edit. By hand, run `veintap dev my-app` again after each edit: `vein dev` sees the new files.

- **Blood:** use the VeinJs that is made for your Blood. We test VeinJs 0.15.4 with Blood 0.0.26, 0.0.27 and 0.0.28, and VeinJs 0.14.2 with Blood 0.0.25. VeinJs 0.15.4 pins Blood 0.0.28, and 0.14.2 pins 0.0.24, so with another version set `toolchain` in your `workspace.blood` and run `blood pkg lock`. VeinJs 0.15.4 doesn't build on Blood 0.0.29 and 0.0.30.
- **Security policy:** if `config.blood` has `security()`, leave it as it is. It allows the picker, which comes from your own site.
- **Proxy:** if `proxy.blood` answers requests, let those for `/veintap/` through.
- **No line of their own:** `<vein.Image>`, `<vein.Field>`, pages in Markdown, React components in `.tsx` files, and `html"..."` in `.blood` files. You get the element around them.
- What you copy names functions, not tags: `<TodoRow />` is `app.todos.todo_row`.

## A Lyn app

Lyn, as it is published, takes only Blood 0.0.23, and Veintap needs 0.0.25 or newer. So build Lyn with [our update](https://github.com/lynjsx/lyn-blood/pull/1), which its author hasn't merged yet. It names Blood 0.0.25 in Lyn's `Makefile` and in `server/lyn_lang.h`. We also test with newer versions, up to 0.0.30, named in the same two places.

Give `veintap dev` the folder that holds `lyn.json`, or one around it:

```sh
veintap dev my-app
```

```txt
Copied 7 files to my-app-dev and marked the elements in 5 of them.
Added the picker to every page of the Lyn app, in ui/pages/Layout.lynb.
```

Then run the copy, and leave it running:

```sh
lynb migrate my-app-dev    # if your app has a database
lynb serve my-app-dev
```

Open <http://127.0.0.1:8080>, or the port that your `lyn.json` names. With `veintap init my-app` once and then `veintap start my-app`, one command does all of this, apart from `lynb migrate`, and the open page changes in place after an edit and keeps its state. By hand, run `veintap dev my-app` again after each edit.

- **Layout:** the picker's script goes after `{children}` in your root layout. An app without a root layout gets one in the copy. If your layout has no `{children}` of its own, the command prints the line to add.
- **Data:** the first copy gets your database, and the files in `storage`. After that the copy keeps its own.
- **No picker:** pages that Lyn writes itself: Studio, Admin, the page for a mistake in your source, and the page for a wrong address when you have no `NotFound.lynb`.
- **No line of their own:** components, as they are no elements. `<Card />` leads to the element that `Card` draws, and the function is named with its folder: `ui.components.Card`.
- After a link, Lyn gives the heading of the new page `tabindex="-1"`, so what you copy has that too.

## Apps made with `ui`

An app that Blood's `ui` draws, in a window or in a browser, is set up with the same command:

```sh
veintap dev my-app
```

```txt
Copied 3 files to my-app-dev.
Added the picker to the window that main.blood opens.
A copy can also say where hero, ui.kit draws a part.
```

**In a window.** The picker goes into each `ui.app.run(..)` and `ui.run(..)`. Build and run the copy as you do your app:

```sh
cd my-app-dev
blood run
```

On Linux and WSL, Blood opens a window only when it finds the headers of Wayland, XCB, xkbcommon, FreeType, HarfBuzz and Fontconfig, and `wgpu-native`. If your own app opens its window, so does the copy.

**In a browser.** The picker goes around the `ui.web.Surface`, and Blood's `host.js` gets three files beside it: `overlay.js`, `page.js` and `overlay.wasm`. That works for an app that keeps its surface as Blood's own example, `tools/ui-preview`, does. Build the wasm file of the copy as you do your app's, and serve the folder of the page, for example with `veintap serve my-app-dev/page`. If your build copies `host.js` to another folder, copy those three with it.

The keys and the menu are those of the web picker. What you copy names your own line first, and then the line of the library that draws the part:

```txt
[<switch "Reverse rows" off> inside <ui.kit.switch "reorder"> in preview.draw (at switches.blood:34:9)]
  drawn at ui.kit/switch.blood:135:21
  in preview.draw v.col "general" (at switches.blood:30:5)
```

For that, Veintap reads the libraries in your `package.lock` from Blood's package cache. If it says that a source is missing, run `blood pkg lock` in your app, and then `veintap dev` again.

**A library with its own copy of `ui`,** such as nako-ui, works the same way. See [below](#an-app-with-nako-ui). If the picker can't be fitted to that `ui`, the command says what it lacks and writes nothing.

**An engine of its own around `ui`:** for pyro-swift's [Vein UI](https://github.com/pyro-swift/vein-ui), the command adds the picker to the engine and to the library's own windows. See [below](#an-app-with-vein-ui).

**Libraries that draw with an engine of their own,** such as HemoUI, Mayil, Flodd and BloodKit, aren't set up by this command either. [The list](libraries.md) links the page that says how to add Veintap to each.

**Windows opened with `ui.app.Runner`, and loops of your own,** are left as they are. The command prints what to call instead, and [veintap.overlay](../packages/overlay/README.md) shows how.

**Lines for the copy only:** a line of your source that starts with `// veintap: ` is code in the copy, without those words. So what you add by hand is still there after the next `veintap dev`.

The copy is a workspace, with the picker's packages in its `veintap` folder. Nothing is added to your own app.

### An app with nako-ui

[nako-ui](https://github.com/QuillDev/nako-ui) brings its own `ui`, and [Nako Native](https://github.com/QuillDev/nako-native) opens its windows. Your app has both as folders in its workspace, as Nako Native's README says. Give `veintap dev` the folder that holds your `workspace.blood`:

```sh
veintap dev my-app
```

```txt
Copied 613 files to my-app-dev and marked the elements in 1 of them.
Added the picker to the windows that bill/window.blood opens with ui.app.
```

Build the copy as you build your app. For the browser, that is Nako Native's `scripts/build-wasm.sh`, started in the copy.

- **Blood:** Nako Native needs 0.0.27 or newer.
- **What changes in the copy:** the picker is built with the library's `ui`, and goes into the library's own code that opens windows.
- **Your keys:** in the browser, a `nako_event` of your app hears no keys and no pointer while you pick.
- **A loop of your own** around `ui.Window` is left as it is, and the command prints what to call in it.

### An app with Vein UI

Your workspace has the engine of [Vein UI](https://github.com/pyro-swift/vein-ui), by pyro-swift, its host for your system, and the `ui` that it patches. Give `veintap dev` the folder that holds your `workspace.blood`:

```txt
Copied 367 files to my-app-dev.
Added the picker to each Tree of Vein UI's engine, in engine/identity.blood.
Added it to the windows of LinuxSession.
```

Build the copy as you build your app. In windows that you open with `LinuxSession`, `MacSession` or `WinSession`, you add nothing.

**A loop of your own** has to let the picker hear the events first. Add this line to your own source, after each poll, with your names for the tree, the window and the events:

```blood
let count = window.poll(16, mut events)
// veintap: count = tree.hear_all(window, mut events, count)
```

In your app it is a comment. `veintap dev` makes it code in the copy, each time. The line also writes what you copy to the clipboard. If your loop waits longer for events, `tree.wait_for_veintap(wait_ms)` gives the time that the picker leaves it, in another such line.

- **A changed engine or session:** when the command doesn't find the places that it changes, it says so and writes nothing. It is made for commit `53584d2`.
- **Tried** in one small app, in windows on Linux (X11 and Wayland), macOS and Windows. Vein UI makes the `ui` of its Linux and Windows hosts from Blood 0.0.22's, so those two were tried at its commit `d9ca396`, which is made for that one.
- **Not set up:** `WinStrictSession`, which takes no input.

## Apps made with ZrowUI or Spectrin

An app with one window needs no change. Veintap puts its picker in the copy: in place of ZrowUI's `run` and the like, or around the frame of Spectrin's `while win.frame() { .. }`.

```sh
veintap init my-app     # once
veintap start my-app
```

Press **Ctrl+C** or **Cmd+C** in the window, then click a part. The pages of [ZrowUI](../packages/native-zrowui/README.md#use-it-in-your-app) and [Spectrin](../packages/native-spectrin/README.md#use-it-in-your-app) say what Veintap needs for that, and how to add the picker by hand to another app, such as one with workers or several windows. Veintap tells you when yours is one of those.

## Terminal apps

Try the picker in a sample first, from your clone of Veintap. The samples are `harbor`, made with `tui`, and a smaller one for each library: `tui`, `batatui` and `eddatui`:

```sh
./scripts/tools.sh try-terminal harbor
```

Press **Ctrl+G** to start picking, because Ctrl+C quits terminal apps. Click a part of the app, and paste. While you pick, the app stands still.

An app made with `tui` or batatui needs no change. Veintap puts its picker in the copy, in place of `tui.run` or `batatui.run_app`:

```sh
veintap init my-app     # once
veintap start my-app
```

An app with a loop of its own, as eddacraft-tui's apps have, needs no change either when the loop has this shape:

```blood
let screen = terminal.Screen.from_caps(caps, .Dark, cols, rows)
loop {
    draw(mut screen.grid)
    let written = screen.present(revision)
    if !host.show(mut screen, written) { break }
    let count = host.read(screen.wait_deadline(0), mut buffer)
    let event = screen.read_event(buffer[0..count.to_u64()])
}
```

`screen` is a variable of the function that has the loop, and `present` is called on each round. When your loop is another, `veintap` says so. Then, or to set the picker's options, you add the picker yourself:

| Your app uses | Call | How to add it |
|---|---|---|
| `tui`, with options | its `run_with` | [veintap.tui](../packages/tui/README.md) |
| batatui, with options or inside tmux | its `run_app_with` | [veintap.batatui](../adapters/batatui/README.md) |
| eddacraft-tui, or another loop | see its page | [veintap.eddatui](../packages/eddatui/README.md) |

Then use the same two commands. That app holds the picker in its own source, so take it out before you publish.

What you copy goes through the terminal to your clipboard, so your terminal must let programs write it (OSC 52). In tmux, turn on `set-clipboard` or `allow-passthrough`.

## The daily loop

With `veintap start my-site` running, edit your own source and look at the result. By hand, it is this:

1. Edit your own source, in `my-site`. Never edit the copy: the next run writes over it.
2. Run `veintap dev my-site` again.
3. Build the copy again, and reload the page.

The copy keeps its build cache. Files that you delete from your site stay in the copy; delete the `my-site-dev` folder to start afresh.

## Use the picker

While you pick, a web page stands still: animations stop, and a menu that shows only while you hover over it stays open. Afterwards everything goes on from there. Timers and videos don't stop.

**Pick one element.** Hold **Ctrl+C**, point, and click. A short press is still an ordinary copy. In a text field, or with text selected, hold a little longer.

[![A number on a page is outlined, copied, and pasted into a coding agent with its file and line.](../film/clips/pick-one.webp)](https://traves-theberge.github.io/veintap/guide/#pick-one)

**Pick several.** Hold **Shift** and click each one. Release **Shift** to copy them all.

[![Three numbers are picked while Shift is held; the label says 3 elements, then Copied 3 elements.](../film/clips/pick-several.webp)](https://traves-theberge.github.io/veintap/guide/#pick-several)

**Drag.** Draw a rectangle to copy what it covers. You see what that is before you let go. Around a group, such as a row of buttons, you get each of them. Inside a single element, you get that element.

**Use the arrow keys** when the element you want is under or inside another one.

**Add a comment.** Press **Enter** or **Space**, type what you want changed, and press **Enter** again. The comment is copied above the source.

**Comment on several things.** Right-click the toolbar's button and choose Comment. Then click an element, type, press **Enter**, and go on with the next one until **Esc**. The number on the toolbar says how many comments you have. Click it to see them, find their elements, remove some, or press **Copy all** to copy every comment with its source.

[![Comment is chosen in the menu, 'make this bigger' is typed under the picked number, and it is copied.](../film/clips/add-comment.webp)](https://traves-theberge.github.io/veintap/guide/#add-comment)

**Open the menu.** Right-click an element to copy it, comment on it, or copy only its path.

[![The menu of a picked element opens with Copy, Comment and Copy path; Copy is chosen.](../film/clips/open-menu.webp)](https://traves-theberge.github.io/veintap/guide/#open-menu)

**Open the source in your editor.** Press **Ctrl+O** (**⌘O**), choose Open in the menu, or click the name at the top of the menu. This needs the option `editor-url`, [below](#options).

**Use the toolbar.** Its button starts and stops picking, and lists the keys when you rest the pointer on it. Right-click the button to choose what a click does: copy or comment. Drag the toolbar to any edge. Its arrow folds it, and while it is folded the picker is off.

| Key | While picking |
|---|---|
| Hold **Ctrl+C** or **⌘C** | Start picking |
| **Ctrl+C** or **⌘C** again | Copy the current element |
| Click | Copy the element |
| **Shift** + click | Select one more, or drop it |
| **↑** | Go to the parent |
| **↓** | Go back down, to the child |
| **←** **→** | Go to the element before or after |
| **Enter** or **Space** | Write a comment |
| **Shift** + **Enter** | Start a new line in the comment |
| Right-click, or **Shift** + **F10** | Open the menu |
| **Ctrl+O** or **⌘O** | Open the source in your editor, with `editor-url` |
| **Esc** | Stop |

Put `data-veintap-ignore` on an element that must not be picked.

## Give the result to your agent

Paste it into Claude Code, Codex, Cursor or any other agent. This was copied from a page with a counter island, with a comment:

```txt
Make this button say "Add"

[<button id="add" class="counter__btn" aria-label="Increment" type="button">+</button> in counter.draw (at counter/counter.blood:40:9)]
  in counter.draw <div> (at counter/counter.blood:27:5)
  in shop.home <section> (at site/main.blood:7:9)
  in shop.home <main> (at site/main.blood:5:5)
```

The first line is the element, the function that draws it, and its file, line and column. The lines below it are the elements around it. The agent opens `counter/counter.blood` at line 40, finds the button in `draw`, and changes `v.text("+")` to `v.text("Add")`. It does not have to search.

The paths start at the folder you gave to `veintap dev`, so start your agent in `my-site`, not in the copy.

If the element itself has no mark, the text says whose source it gives:

```txt
[<p id="broken">Broken attribute</p> inside <main id="page"> in counter.page (ancestor's source, at src/main.blood:10:5)]
```

## Options

Give an option to `veintap dev` with `--option`, as often as you need:

```sh
veintap dev my-site --option toolbar=off --option context-lines=0
```

| Option | Meaning | Default |
|---|---|---|
| `toolbar=off` | No toolbar; the keys still work | shown |
| `activation-mode=hold` | Picking stops when you release the keys | `toggle` |
| `key-hold-duration=300` | How long to hold the keys, in milliseconds | `100` |
| `allow-activation-inside-input=false` | Ignore the keys in text fields | `true` |
| `context-lines=0` | How many enclosing elements to list, 0 to 20 | `3` |
| `hue=120` | Turn the colours by this many degrees, -360 to 360: 120 is green, 240 blue. Only for apps made with `ui` | `0` |
| `hosts=my-computer.local` | Other names where the picker may start, with commas between them, for a phone on your network. For pages, and for apps made with `ui` in a browser | your computer only |
| `freezes=false` | Let the page or the app go on while you pick | `true` |
| `shortcut=Alt+K` | Other keys to hold. Only for apps made with `ui` | **Ctrl+C**, **⌘C** |
| `editor-url=vscode://file/home/me/my-site/{file}:{line}:{col}` | The address that opens a source in your editor. For pages, and for apps made with `ui` in a browser | none: no Open |
| `runtime=/assets/app.js` | The address of your page's blood-web script, if its name lacks `blood-dom`. Only for pages | found by name |
| `wasm=/other/veintap.wasm` | The address of `veintap.wasm`, if you moved it. Only for pages | beside `veintap.js` |

Put quotes around `editor-url`, and write the full path of `my-site` in it, because the paths of the sources start there. If VS Code runs on Windows and your site is in WSL, use this:

```sh
veintap dev my-site \
  --option 'editor-url=vscode://vscode-remote/wsl+Ubuntu/home/me/my-site/{file}:{line}:{col}'
```

If your development server opens files by itself, give its address, such as `/__open-in-editor?file={file}&line={line}`. Veintap opens only web addresses, paths on your own server, and links to VS Code, VSCodium, Cursor, Windsurf, Zed, JetBrains editors, Sublime Text, TextMate, MacVim, Emacs and Nova.

If you add the script by hand, each option is an attribute with `data-` before it, such as `data-toolbar="off"`. Pages that your own server writes can't take `--option`.

## From your page's own script

On a web page, `window.__VEINTAP__` starts and stops picking, copies elements, tells where an element is written and changes options. Events on `window`, such as `veintap:copied`, tell what happened. All of it is in [the picker's README](../packages/web/README.md#from-your-own-script).

Use it only in scripts of the development copy, or check that it is there first: your published site has no picker.

## Content security policy

If your development site sends a policy, it must allow this:

```txt
script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'
```

Veintap needs no inline script and no inline style. Change the policy for development only.

## Keep it out of production

Always build production from `my-site`, never from `my-site-dev`. Your source holds nothing of Veintap, so neither does the build.

If a copy is published by mistake, visitors still see no picker: on a page, it starts only on your own computer, at `localhost` or `127.0.0.1` for example. To try the copy from a phone, allow your computer's name or address:

```sh
veintap dev my-site --option hosts=192.168.1.20
```

That doesn't make the copy fit to publish: its pages still say where each element is written, and a window or terminal app made from a copy still has its picker. If the copy is inside a Git repository, add it to `.gitignore`.

Check the folder that you publish. This must print nothing:

```sh
grep -ril veintap my-site/dist
```

## Problems and fixes

**Nothing happens when I hold Ctrl+C.** Look for the toolbar. If it is there but folded, press its arrow. If it is not there, you may have opened the original site: build and serve the copy. If the copy has no toolbar either, open the browser's console and look for a line that starts with `veintap:`.

**The console says that the picker did not start.** A file could not be loaded. Check in the Network tab that `veintap.js`, `page.js`, `veintap.wasm`, `hands.wasm` and a `blood-dom` file are found, and check your content security policy. Open the page through a server, not as a `file://` address.

**Blood 0.0.26 refuses an island with `service_wiring`.** It no longer lets the island's `root` call its other exports, such as `bw_open`, once a page uses the package. Blood has [fixed this](https://github.com/anomalyco/blood/pull/11148) in 0.0.27. On 0.0.26, take those calls out of `root`: the exports stay in the `.wasm` without them.

**`blood pkg` answers `FfiEscalation`.** Since 0.0.29, Blood wants a permission for each library that draws with `ui`. Add `allow_ffi: true` to that library in the `deps` of your app's `package.blood`, and run `blood pkg lock`.

**The line is wrong after an edit.** The page is from before the edit. Run `veintap dev` again, build the copy again, and reload.

**An island starts twice, or acts twice on one click.** Two copies of blood-web's script are running, because yours has a name without `blood-dom`. Give its address with `--option runtime=/your/script.js`.

**The console says that the picker stopped.** It failed and removed itself, so your page still works. Reload to start it again. If it happens again, [open an issue](https://github.com/Traves-Theberge/veintap/issues) with the line from the console.

**`no call of its build() was found`.** Veintap looks for `site.build()` in the file that makes the `web_build.Site`. Call it there on a plain variable, or add the script by hand.

**The copy has no picker, because a file is not beside the program.** Run the install script again. Don't move the `veintap` program out of its folder.

**Blood does not build on WSL.** The site is on a Windows disk. Move it from `/mnt/c/...` to your Linux home folder, such as `~/my-site`. Chrome on Windows can still open `http://localhost:8000`.

## Limits

- These blood-web elements have no mark of their own, so you get the element around them: `v.br()`, `v.hr()`, `v.wbr()`, `v.svg_path(..)`, islands themselves, elements opened with `v.open(..)`, and elements whose block is a named function.
- Elements that JavaScript adds have no mark either. The text then names the nearest marked element around them.
- Closed shadow roots can't be entered, and neither can frames of another origin. Frames of the same origin can.
- While you pick, touch can't scroll the page.
- `veintap dev` does not watch your files. `veintap start` does.
