# veintap.bloodcell

Finds the source of elements in an app written with [bloodcell](https://github.com/sureshkrishnan-ai/bloodcell), so that Veintap's [overlay](../overlay/README.md) can point at them. Development only.

**It doesn't work in a real app yet.** Bloodcell runs its own window loop, which has no way in for a tool. [This issue](https://github.com/Traves-Theberge/veintap/issues/3) says what it would need.

## What works

Bloodcell draws through Blood's `ui`, but names its elements by number. The adapter gives the overlay an index in which each number leads to the app's call. The overlay's outline and label, its copying and its arrow keys then work as in any `ui` app.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.30 in `~/toolchains`, or the version in `BLOOD_VERSION`:

```sh
./scripts/blood.sh native bloodcell --show-output
```

This downloads bloodcell, copies it without its C code to `~/.cache/veintap-native/bloodcell`, and runs the tests there. No window opens, and GTK isn't needed.

## In an app

This needs access to bloodcell's screen (`cell.Ui`) and tree (`cell.Tree`), which only its window loop has today.

```blood
let source = veintap.native.Source {}
veintap.bloodcell.scan(mut source, "src/app.blood", TEXT)

// Whenever tree.version has changed:
grab.set_index(veintap.bloodcell.index_of(source, screen, tree))
grab.set_hidden(veintap.bloodcell.frames_of(tree))

// What goes to the clipboard, without bloodcell's numbers:
let text = veintap.bloodcell.clean(copied)
```

`frames_of` lists the invisible boxes that bloodcell places its elements with, so that they aren't picked. It relies on names inside bloodcell, which can change with a new version.

## Tested

On 31 December 2026 and 1 January 2027, with bloodcell `2111c3c` as a **changed copy**, on Linux: 10 of 10 tests pass with Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30.

| Sample | Parts that show | Picked by themselves | Under something else | Missed |
|---|---|---|---|---|
| Page with 14 sections | 149 | 147 | 2 | 0 |
| With a dialog and a toast | 159 | 10 | 149 | 0 |

Each picked part has one source line. The two under something else are the boxes of a text field and an accordion. A dialog covers the page behind it.

The outline is 0.0 px off when hovering, during a layout shift, after a resize and while scrolling.

Tested without a window, on `ui`'s own test surface. The copy leaves out the GTK, QuickJS and shader code and the window loop, and `patch/compose.blood.txt` adds a function that builds a screen. The rest of bloodcell is as published.

## Missing

- A way into the window loop, as above.
- Bloodcell's GTK, Android, web and terminal hosts. Only its GPU host is covered.
- Not tried: the toolbar, menus, comments and dragging.
