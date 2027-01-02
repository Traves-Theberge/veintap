# spectrin

Points at a part of a [spectrin](https://github.com/emmachase/spectrin) app and copies the line that made it. It stays inside the app's own window.

It works in our tests, which run spectrin without a window. It hasn't been tried in a real window yet.

## Use it in your app

```sh
veintap init my-app     # once
veintap start my-app
```

Your own source needs no change, and a release built from it holds nothing of Veintap. Veintap puts the picker in the copy `my-app-dev`, around what your loop does in each frame:

```blood
while win.frame() { view(mut app, mut win.ui) }
```

The loop can do more than that, but it has to hand `mut win.ui` to your view, and `continue` can't cut a frame short. Veintap says so when yours is another, and then you [add it by hand](#add-it-by-hand). Packages of spectrin in your workspace, as `sp new` puts them there, stay as they are.

## Run our tests

From the root of this repository, on Linux or in WSL, with Blood in `~/toolchains`:

```sh
./scripts/blood.sh native spectrin
```

This downloads spectrin and runs the tests. There is no sample in the browser, because spectrin has no page. The program below shows our sample in a window. The tests only check that it compiles.

## Add it by hand

Do this in a development copy of your app, never in what you ship. Put the packages `index`, `term`, `native-core`, `native-spectrin/mark` and `native-spectrin/adapter` of this repository in its workspace, and add `Dep { name: "veintap.spectrin" }` to your app.

**1. Number the calls.** spectrin doesn't know which line made a node. `marker` writes a copy in which each call that draws passes on its number. Give it all files of your app at once: the path to show, the file, and where the marked one goes. No line moves.

```sh
blood run packages/native-spectrin/marker -- src/main.blood src/main.blood copy/src/main.blood
```

**2. Give Veintap the same files in the same order, as they were before.**

```blood
let picker = veintap.spectrin.Veintap.of([veintap.spectrin.mark.File { name: "src/main.blood", text: SOURCE }])
```

**3. Call it before and after your view.** This is our sample as a whole program:

```blood
namespace veintap.spectrin.window

// spectrin's windows ask for `std.Unsafe`: they call the system's graphics. Veintap itself needs neither.
pub fn main() { provide { std.Unsafe } { provide { sp.Native } { run() } } }

fn run() needs { sp.Native, std.Unsafe } {
    let state = veintap.spectrin.app.State {}
    let picker = veintap.spectrin.Veintap.of([veintap.spectrin.mark.File { name: veintap.spectrin.app.PATH, text: veintap.spectrin.app.SOURCE }])
    let win = sp.open(title: "Blood bank", w: 1000.0, h: 760.0)
    while win.frame() {
        picker.hear(mut win.ui)
        veintap.spectrin.app.view(mut state, mut win.ui)
        picker.draw(mut win.ui)
    }
}
```

Press **Ctrl+C** or **Cmd+C**, then click a part. The arrow keys go to the part around it, inside it or beside it, **Enter** copies, and **Esc** stops. The wheel still scrolls. The text goes on the clipboard by itself.

A menu, a tooltip or a list of suggestions that is open stays open, so you can pick in it.

## Tested

With spectrin `82580b0` and Blood 0.0.25 to 0.0.30. The tests run in spectrin's own tree without a window, with its font for tests. They use a sample with every method of `sp.Ui` that adds a node, and all eight pages of spectrin's gallery, with its popover, dialog, sheet and question open.

The copy that `veintap dev` makes of [a small app](../../tests/spectrin/counter) is type-checked, but not built.

Every part that isn't wholly under another is picked and leads to a call. A row that its own parts cover is reached with the up arrow.

spectrin's core builds with Blood 0.0.25 as it is published. From 0.0.26 on it needs one bound more, on `Ui.state`: `T: bind.Pack + std.Storable`. Its `dwrite`, for Windows, needs two `.to_owned()` written as `.clone()`. The tests make these changes in a throwaway copy.

## Missing

- A real window, on any system.
- What is drawn in a `canvas`, or a part of a `rich` text, is picked as the whole canvas or text.
- A part that is turned gets an upright box around it, and the corners of that box count as the part.
- While something moves, the outline is a little behind it.
- With text selected that isn't in a field, Ctrl+C copies that text, as spectrin does. In a field, Ctrl+C turns Veintap on instead of copying.
- Tab still moves the focus of the app while Veintap is on.
- Calls to a function of yours that `needs` a service aren't numbered. What is drawn in it is.
- A call isn't numbered if its arguments hold `?`, `return`, `break`, `continue`, `fail` or `move`, if it is written `try call(..)`, or if it is a function of another package with `?` or `??` after it. What is drawn in it is.
- A file in which a bracket or a text isn't closed is left without numbers, and `marker` names it.
- The view must be a parameter of type `sp.Ui`, or that of a block. `win.ui.text(..)` isn't numbered.
- Menus and file dialogs of the system.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
