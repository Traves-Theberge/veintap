# Changelog

What changed in Veintap, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

0.1.0 is the first release. What came before it is grouped by the day it reached `main`.

## [Unreleased]

### Added

- An app made with [ZrowUI](https://github.com/StringNick/zrowui) gets the picker in its development copy by itself, when it starts with `run`, `run_text`, `run_events`, `run_app` or `run_of`. Its own source names nothing of Veintap. [How](docs/guide.md#apps-made-with-zrowui-or-spectrin)
- So does an app made with [Spectrin](https://github.com/emmachase/spectrin), when it draws in a `while win.frame() { .. }` loop. Its picker has only been tried without a window.
- `veintap init` works out how to build and start a workspace that has one program.

### Changed

- If you add the Spectrin picker by hand: `veintap.spectrin.File` is now `veintap.spectrin.mark.File`, in a package of its own.

## [0.8.0] - 2027-01-01

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.8.0)

### Added

- `veintap init my-app` sets a project up once. After that, `veintap start my-app` builds it, shows it with the picker, and does so again after each edit. A web page loads again by itself. [How](docs/guide.md#set-up-once-then-start).
- A terminal app made with `tui`, batatui or eddacraft-tui, and most of those with a loop of their own, get the picker in their development copy by themselves. Their own source no longer names anything of Veintap. For another kind of loop, `veintap` says what to add.
- On a web page, the picker starts only on your own computer. A development copy that is published by mistake shows visitors no picker. `--option hosts=NAME` allows another address, such as your computer's for a phone.
- Blood 0.0.30 is supported. Veintap is tested on 0.0.25 to 0.0.30, and its downloads and site are built with 0.0.30. VeinJs 0.15.4, which doesn't build on 0.0.29, doesn't on 0.0.30 either.
- In apps made with [Vein](https://github.com/atresnjo/vein), by atresnjo, on a Mac: Shift and a click choose several parts, a drag copies what it covers, Space writes a comment, and a right-click opens a menu.
- Those apps now have Veintap's own toolbar, in place of a plain button: drag it to any edge, fold it away, and right-click it to choose what a click does.

### Fixed

- The sample `harbor`, which the README starts with, builds on Blood 0.0.26 and newer again.

## [0.7.0] - 2027-01-01

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.7.0)

### Added

- Apps with [nako-ui](https://github.com/QuillDev/nako-ui), which brings its own `ui`: `veintap dev` builds the picker with that `ui` and adds it to the windows of Nako Native. [How](docs/guide.md#an-app-with-nako-ui).
- Apps with [Vein UI](https://github.com/pyro-swift/vein-ui), by pyro-swift: `veintap dev` adds the picker to its engine in the copy, and to the windows of `LinuxSession`, `MacSession` and `WinSession`. A loop of your own needs one line. [How](docs/guide.md#an-app-with-vein-ui).
- A line of your source that starts with `// veintap: ` is code in the copy that `veintap dev` makes, and a comment in your app.
- When an app's own `ui` lacks what the picker needs, `veintap dev` says what, and writes nothing.

### Fixed

- A copy no longer names batches of tests in its `package.blood`. The copy has no tests, and Blood refused to build or check such a package.

## [0.6.0] - 2027-01-01

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.6.0)

### Added

- [Serum](https://github.com/VM451/serum), by VM451, in the browser: `veintap dev` marks each node of the app and sets up Serum's web host. [How to use it](packages/native-serum/README.md).
- [BloodKit](https://github.com/copey02/bloodkit), which builds native Mac apps: [an adapter](packages/native-bloodkit/README.md) for a development copy of your app, tested with every component in a real Mac app.
- Pages made with [Lyn](https://github.com/lynjsx/lyn-blood): `veintap dev` marks the elements in `.lynb` files and adds the picker to the root layout. Lyn needs [an update](https://github.com/lynjsx/lyn-blood/pull/1) that its author hasn't merged yet. [How](docs/guide.md#a-lyn-app).

### Changed

- Vein, by atresnjo: each part leads to its own call when the app is built from a marked copy, which one command writes. In Vein's gallery that are all 5,245 parts that show; without the copy it is 4,377. [How](packages/native-vein/README.md#in-an-app).
- [Vein](https://github.com/jersco/vein), by jersco, is tested at its newest commit, which builds on Blood 0.0.25 to 0.0.29: 182 components, with those of `vein.bare`. The picker itself doesn't run in a Vein app yet.
- VeinJs is tested at 0.15.4, on Blood 0.0.26, 0.0.27 and 0.0.28. On Blood 0.0.25 it is tested at 0.14.2, because 0.15.4 doesn't build there. Nor does it on 0.0.29.
- `veintap`, `veintap.cli`, `veintap.index` and `veintap.term` have a README of their own.
- The samples fit a phone: their columns, tables and labels follow the width of the window. The pages of HemoUI and ZrowUI do too.
- Flodd's sample has a page with a button for each of its dialogs, sheets, drawers and menus.
- bloodcn's sample has a field for notes again, built from another part of bloodcn with the Blood versions that refuse its own.
- ichor, by flazouh, is tested at 0.5.0, now with 303 of its components. It still needs changes to build.

### Fixed

- Vein, by atresnjo: a text made with `v.text_in` leads to its call, also without a marked copy.
- What a dialog dims the page with leads to the dialog's call, in libraries that draw it beside the dialog under its key and `-dim`, as ichor does.
- Everything that a component without a key draws leads to its call when Veintap has the library's source, also a second box without text and the hidden buttons for screen readers, as in jersco's Vein.
- A component whose result is kept, as in `let s = hold(mut v, e, "go", ..)`, is found when a theme comes before its key.
- On web pages, the toolbar can be clicked while a modal dialog of the page is open.
- The outline of a round button is round when the button itself only holds the part that is painted.

### Security

- The repository's tools start every program with a list of arguments. Two of them used a shell.
- The browser tests no longer bring in Blood's TLS, which nobody has audited.
- [SECURITY.md](SECURITY.md) says what a scanner finds here, and why it is there.

## [0.5.0] - 2026-12-31

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.5.0)

### Added

- [ZrowUI](https://github.com/StringNick/zrowui), which draws with its own engine: [an adapter](packages/native-zrowui/README.md) for apps that start with its `run_of` or have a frame loop of their own, and a sample page with every component that a page can show.
- [HemoUI](https://github.com/bloodworksdev/hemoui), which draws with its own engine too: [an adapter](packages/native-hemoui/README.md) and a sample page with every component. The up arrow also goes from a part to the call of your own function that drew it.
- [Spectrin](https://github.com/emmachase/spectrin), which draws with its own engine: [an adapter](packages/native-spectrin/README.md) for a development copy of your app, tested with every component and without a window.
- [Mayil](https://github.com/ChargingTrex/mayil), which paints on a canvas in memory: [an adapter](packages/native-mayil/README.md) and a sample page with everything that it draws.
- [Flodd](https://github.com/herox215/flodd), which draws with its own engine: [an adapter](packages/native-flodd/README.md) and a sample page with every component.
- [`veintap.embed`](packages/embed): for a program that shows an app and has a picker of its own. It says where an element is written from the keys around it, so the app needs no marks and no development copy. It is not in the `veintap` command yet.
- [`veintap.page`](packages/page): a Blood program can use the page it runs in, such as its elements and events. Veintap's own site is made with it.
- `veintap.index.scan_with` reads apps that draw with a view layer that Veintap doesn't know, once you describe its methods.
- On web pages, comments are kept after they were copied. The toolbar counts them, and the count opens a list that points at each one's element, removes one or all, and copies them all at once, each above its own source. They stay until the tab is closed, also when the page is loaded again.
- `veintap:copied` says which comments were in the copy: `detail.comments` lists `{ text, elements }`.
- Resting the pointer on the toolbar's button shows what the picker can do, and with which keys. It only said "Copy" before.
- On web pages, Space opens a comment on the picked element, like Enter.

### Changed

- Blood 0.0.29 is supported. Veintap is tested on 0.0.25 to 0.0.29, and its downloads and site are built with 0.0.29.
- With Blood 0.0.29, a library that draws with `ui` needs `allow_ffi: true` in your app's `deps`. Older versions accept it too.
- The web picker is all in Blood: a second program, `hands.wasm`, uses the page instead of JavaScript. What is left of `veintap.js` only starts it. `veintap` puts `hands.wasm` and `page.js` in your folder with the other files. If you serve the files yourself, copy these two as well.
- For `ui` apps in a browser, the page's side of the picker is in Blood too: `overlay.js` only starts `overlay.wasm`. If your build copies `overlay.js`, copy `overlay.wasm` and `page.js` with it.
- What draws charts and icons on the samples' pages is in Blood. Filled charts have no thin seams any more.
- When picking was started to comment, it goes on after each comment, so that the next one can follow. Escape ends it.
- On web pages, a drag around a group, such as a row of buttons or the squares of a board, copies each of them and not the container around them. A card with a title and a text stays one element. A small drag inside an element takes that element instead of nothing.
- What a drag will take is outlined before you let go.
- On web pages, `getText`, `getSource` and `copyElement` of `window.__VEINTAP__` need Chrome 119, Firefox 121 or Safari 17.4, or newer.
- In a clone of Veintap, `./scripts/tools.sh try-terminal harbor` starts the terminal sample. It was `examples/terminal/run.sh`.

### Fixed

- `veintap dev` never writes outside its copy, also when a page loads `host.js` from another folder or an old copy has a link in it. It no longer replaces files of your app that are named like the picker's.
- In libraries with their own engine, the app gets its next click whole after you pressed to pick and let go outside the window.
- Source that ends in the middle of a word or a call no longer stops `veintap`, or the adapters for these libraries.

### Known limits

- Four components of libraries don't build on Blood 0.0.29: `textarea` of bloodcn and of Plasma, and `markdown_editor` and `text_editor` of SerumUI. An app without them does.
- VeinJs is tested on Blood 0.0.25 and 0.0.26 only. Its versions from 0.15.0 on are made for Blood 0.0.28, and we haven't tried them yet.

## [0.4.0] - 2026-12-31

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.4.0)

### Added

- [nako-ui](https://github.com/QuillDev/nako-ui) is tested at its newest code, with a sample app. What an app writes on a `Paper`, as [Nako Native](https://github.com/QuillDev/nako-native) does, leads to the call that wrote it.
- [Vein UI](https://github.com/pyro-swift/vein-ui), by pyro-swift, is tested, with a sample app. A node of its tree leads to the line that declares it. Its engine needs [a small addition](packages/compat/vein_ui/embed/README.md) that `veintap dev` can't make yet.

### Fixed

- An empty box over a painted word no longer hides the word from the picker.

## [0.3.1] - 2026-12-30

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.3.1)

### Added

- [Bloody UI](https://github.com/hackrlabsinc/bloody-ui) and [cosmospan's Vein](https://github.com/cosmospan/vein) are supported. Each has a sample app, and every component is tested. Both need Blood 0.0.26 or newer.

### Fixed

- The outline of a painted word ends where the next word on its line starts, as in Bloody UI's lines of code.

## [0.3.0] - 2026-12-30

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.3.0)

### Added

- [Blood Material](https://github.com/sargunv/blood-material) and [Dracula](https://github.com/sinhong2011/dracula) are supported. Each has a sample app, and every component is tested. Both need Blood 0.0.26 or newer.
- A copy says which row or item of a component it is from when the library spells the number in a key, as in `row-3`.
- A stack of toasts leads to its call when the library adds a corner or a number to its key, as in jersco's Vein.

## [0.2.5] - 2026-12-30

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.2.5)

### Added

- Blood 0.0.27 and 0.0.28 work. Veintap still supports Blood 0.0.25 and every newer version, and is tested on all four.

### Changed

- Veintap itself, its downloads and its site are now built with Blood 0.0.28.
- SerumUI and Plasma are tested as published: their authors merged our updates. So did the authors of VeinJs and blood-native.
- PoraUI is tested at its own newest code, which is for Blood 0.0.28.

### Known limits

- VeinJs doesn't build on Blood 0.0.28 yet, because of a change in Blood's `http`. It works on 0.0.25 and 0.0.26.

## [0.2.4] - 2026-12-29

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.2.4)

### Fixed

- A component that is disabled inside, such as a button of TOTEMui, now says so in the copy.

### Added

- The picker for [blood-native](packages/native-blood-native/README.md) works in an app that its own tool builds, with [an update](https://github.com/erkamyaman/blood-native/pull/268) that we sent to its author. `add.sh` puts it in your app.

## [0.2.3] - 2026-12-29

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.2.3)

### Fixed

- An app made with [Vein, by atresnjo](packages/native-vein/README.md), couldn't be linked with the picker in it.
- In such an app, "Copied" stayed until picking started again. Now it leaves when you use the app.
- A component without a key is told from others beside it, when the library's source shows which one draws the box. Before, every line that fits was copied. All of nako-ui's components are now named, and 63 of 64 of Blood UI Kit's.
- A box that a component draws around each part of your block, such as a pane of a split view, was taken for the text in it.

### Added

- The picker for Vein is tested in a real Mac app: the outline, a click, the keys, a sheet and the clipboard.
- Every library, sample and picker is tested on GitHub each week, on Blood 0.0.25 and 0.0.26, at the library's newest code.
- The new components of Plasma, SerumUI and Harmo are tested. Harmo and Vein, by atresnjo, are tested as published: their authors merged our updates.

## [0.2.2] - 2026-12-28

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.2.2)

### Fixed

- A component whose own box has no size, but which draws past it, such as `outside` in bloodcn, now has an outline, and the arrow keys reach it.

### Added

- Picking is tested on a Linux screen, under X11 and under Wayland, in a window of an app made with `ui`.

## [0.2.1] - 2026-12-28

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.2.1)

### Fixed

- The copy that `veintap dev` makes of an app made with `ui` didn't build: Blood refused its lock file, because of a package that only the picker's own tests use.

### Added

- Picking is tested on the screens of a Mac and of Windows, in a window of an app made with `ui` and in Windows Terminal, and in tmux on macOS.

## [0.2.0] - 2026-12-28

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.2.0)

### Added

- Ready-made downloads of the `veintap` command for Linux, macOS and Windows, with each release.
- Pages made with [VeinJs](https://github.com/tsiresymila1/vein): `veintap dev` marks the elements in `.bloodx` files and adds the picker to the root layout. [How](docs/guide.md#a-veinjs-app).
- The `veintap` command works on macOS with Apple Silicon and on Windows itself, where `scripts/install.ps1` installs it. Terminal pickers and `ui` windows aren't tried there yet.
- A picker for apps made with [Vein, by atresnjo](packages/native-vein/README.md), which shows native views on iPhone and Mac. It works in our tests, not yet in a real app.
- Blood 0.0.26 works, also for the pickers of ichor, blood-native, bloodcell and hemlock. Veintap supports Blood 0.0.25 and every newer version, and is tested on each.
- The site shows the picker in a terminal. The app in those pictures is a new sample: `bash examples/terminal/run.sh harbor`.
- The picker for web pages opens an element's source in your editor, from the menu, with Ctrl+O or by a click on its name. Set `--option editor-url=…` for it.
- A web page stands still while you pick: animations stop, and what shows only while you hover over it stays. `--option freezes=false` turns that off.
- A web page's own scripts can control the picker with `window.__VEINTAP__`, and hear what happens from events such as `veintap:copied`.
- The picker for web pages works inside frames of the same origin, also when a frame has the keyboard.
- The guide says how to build a site's islands with Blood 0.0.26, which refuses the usual `root`.

### Changed

- The pickers for terminal apps look better: a framed toolbar that shows the keys, a menu that names the element and its place, outlines that keep the text's own colours, and blood that runs down in fine steps.
- Calling `veintap.tui.apply` yourself: the last argument is a `veintap.tui.Depth` now, and `veintap.tui.run` needs `std.sys.Env`.
- SerumUI, PoraUI, BloodlineUI, Plasma, Pulse and bloodcn work on Blood 0.0.26 with updates that we sent to their authors. [The list](docs/libraries.md) links each one.
- BloodHeroUI is called PoraUI now, and so it is here.
- The film lists the libraries that work now.

## [0.1.0] - 2026-12-28

[Download and notes](https://github.com/Traves-Theberge/veintap/releases/tag/v0.1.0)

### Added

- `veintap dev` sets up the picker in an app made with `ui`: in the window that `ui.app.run` or `ui.run` opens, and in a browser. Its copies also say where the app's libraries draw a part, and `--option` sets its options too.
- `veintap serve` shows a built site on your computer. It is written in Blood, on Blood's own web server.
- Sample apps for nine UI libraries, in [examples](examples/README.md). Every one of their 2,611 parts can be picked.
- Tests for 16 UI libraries, with [their results](packages/compat/README.md), one component at a time.
- The first pickers for libraries with a renderer of their own: ichor by pc-style, blood-native with rubro, and bloodcell. They work in our tests, not yet in a real app.
- The picker for `ui` apps opens an element's source in your editor, from the menu, with Ctrl+O or by a click on its name. Set `editor_url` for it.
- In `ui` apps, the app holds still while you pick, and goes on where it was. `freezes: false` turns that off.
- The picker for `ui` apps can be controlled from your own code: turn it on and off, change its options and what is copied, add rows to its menu, and hear what happens. `hue` changes its colours.
- A picker for terminal apps made with batatui, with a sample to try.
- The pickers for terminal apps have a toolbar that you can click and drag, a menu and a comment box with a frame, thinner outlines, and blood that runs down when picking starts.

### Changed

- Veintap has a new logo, on the site and in the README.
- The film opens and closes on the logo, and lists the libraries that work now.
- The guide covers terminal apps too.
- Blood 0.0.25 is the version that Veintap supports from here on.
- A wrong value of `--option` is refused, with the values that there are.
- `veintap dev my-app` makes the development copy, in `my-app-dev` beside the app. `veintap instrument my-app -o my-app-dev` still does the same.
- In `ui` apps, the labels of elements that are close together no longer cover each other.
- What you copy from a `ui` app says which row an element is in, and whether the control it belongs to is on, selected or disabled, in more libraries.
- A drawing in a `ui` app is copied as `<canvas>` and a picture as `<image>`, not as `<spacer>`.
- `veintap.overlay.Options` is no longer copied by itself: write `.clone()` where you use one twice.

### Fixed

- In `ui` apps, an outline could end before its text did, where a library adds a hidden text for screen readers.
- In `ui` apps, the fade at the end of a list was picked instead of the row under it, and the icon of some close buttons instead of the button.
- In `ui` apps, a dialog's title that a library moves to another place in the window is found again.
- In `ui` apps, a faint line under the arrow of a menu is gone.
- In `ui` apps, a field that was clicked no longer stays lit after the shortcut.

## 2026-12-28

### Added

- A 41-second film on the home page.
- Pickers for terminal apps made with `tui` and eddacraft-tui, with a sample of each to try.
- The picker for `ui` apps has the toolbar, menus, comments, keys and look of the web picker.
- What you copy from a `ui` app says the element's text, key, role and state, and where a library draws it.
- `veintap index --library NAME=DIR` adds a library's source to the index.
- Short clips in the guide show how to pick, pick several, comment and use the menu.
- A website, written in Blood, with a demo of the picker that you can use. It is built and published by GitHub Actions.
- `scripts/install.sh`, which builds Veintap and installs the `veintap` command.
- `veintap instrument` adds the picker to the pages of the copy by itself. `--no-picker` leaves it out, and `--option` sets the picker's options.
- Plain `.html` pages are marked too, with the new package `veintap.html`.
- A guide to using Veintap in a Blood website.
- This changelog, a contributing guide, a security policy, and checks on every push and pull request.
- A list of every UI library for Blood that we know of, with its status.
- Forms for reporting a bug and for asking for a library.

### Changed

- The site answers sooner while it loads.
- **The project is now called Veintap.** The command, the packages, the `data-veintap` attribute and the browser's storage keys have the new name, and the old ones no longer work.
- The picker has a new look, and its label, menus and toolbar move from one state to the next.
- The picker's words are the same everywhere: you pick an element, it is copied, and you paste it.
- Every visible part of a blood-web page can be picked, text and numbers inside a component included.
- The README tells first how to install and use Veintap.

### Removed

- The web picker's old theme file, which nothing used.

### Fixed

- In a `ui` app, text and numbers inside a component can be picked by themselves.
- The first build on a new computer failed when the cache folder didn't exist.

## 2026-12-27

The first public version.

### Added

- `index`, which lists where a Blood app's UI calls are written.
- `instrument`, which makes a copy of a blood-web site with the source of each element on it.
- The picker for blood-web pages: point at an element, click, and its source is copied.
- React Grab's toolbar, menus, label and ways to start picking.
- The first packages for apps made with `ui`: one names the elements of a running app, and one draws the overlay.

[Unreleased]: https://github.com/Traves-Theberge/veintap/compare/v0.8.0...main
[0.8.0]: https://github.com/Traves-Theberge/veintap/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/Traves-Theberge/veintap/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/Traves-Theberge/veintap/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/Traves-Theberge/veintap/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Traves-Theberge/veintap/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/Traves-Theberge/veintap/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/Traves-Theberge/veintap/compare/v0.2.5...v0.3.0
[0.2.5]: https://github.com/Traves-Theberge/veintap/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/Traves-Theberge/veintap/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/Traves-Theberge/veintap/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/Traves-Theberge/veintap/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/Traves-Theberge/veintap/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/Traves-Theberge/veintap/compare/v0.1.0...v0.2.0
