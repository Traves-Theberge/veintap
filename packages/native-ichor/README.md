# veintap.ichor

Points at elements of an app written with [ichor](https://github.com/pc-style/ichor), by pc-style, and copies where they come from. Development only.

**It doesn't work with ichor as published.** Ichor is written for Blood 0.0.21 and Veintap needs 0.0.25, which doesn't build it. Our tests use a changed copy. [This issue](https://github.com/Traves-Theberge/veintap/issues/2) says what ichor would need.

(There is another library called ichor, by flazouh. Its tests are in [compat](../compat/README.md).)

## What works

- Outlining the innermost visible part under the pointer, with a label.
- Copying its call with file, line and column, and the calls around it, on a click.
- Up, Down, Left and Right to the part around, in or beside it, and Enter to copy. Escape stops.
- Ctrl+C or Cmd+C starts and stops picking. The app gets no clicks while it is on.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.30 in `~/toolchains`, or the version in `BLOOD_VERSION`:

```sh
./scripts/blood.sh native ichor --show-output
```

This downloads ichor, makes the changed copy in `~/.cache/veintap-native/ichor`, and runs the tests there. No window opens.

## In an app

Until ichor builds with 0.0.25, this only works in a copy changed as [`tools/native.blood`](../../tools/native.blood) does.

1. Before each build, write a marked copy of the source file that draws, and build that one. `marker` passes each call its place in the source. Lines don't move.

   ```sh
   blood run packages/native-ichor/marker -- ichor.Site src/app.blood original/app.blood src/app.blood
   ```

2. Read the same original file at the start:

   ```blood
   let source = veintap.native.Source {}
   let _ = veintap.ichor.mark(mut source, "src/app.blood", ORIGINAL, "ichor.Site")
   let picker = veintap.native.Picker.new(move source)
   ```

   For now an app can have only one marked file: `marker` numbers the calls of each file from 1.

3. Pass each window event to `veintap.ichor.hear(mut picker, app, size, event)` first. When it returns `true`, the app doesn't get the event.
4. After `app.paint(mut scene, ..)`, call `veintap.ichor.draw(picker, app, mut scene)`.
5. Put what `picker.take_copy()` returns on the clipboard.

## Tested

On 31 December 2026 and 1 January 2027, with ichor `9efb932` as a **changed copy**, on Linux: 13 of 13 tests pass with Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30.

| Sample | Parts that show | Picked by themselves | Under something else | Missed |
|---|---|---|---|---|
| Page with 14 sections | 151 | 150 | 1 | 0 |
| With a popover | 154 | 153 | 1 | 0 |
| With a dialog and a toast | 159 | 6 | 153 | 0 |

Every picked part has a source line. The one under something else is the box of the text editor, and Up reaches it. A dialog covers the page behind it.

The outline is 0.0 px off when hovering, after a layout shift, a resize, at a density of 1.5 and 3, in nested scrolling, and while a box moves, grows and scales.

Tested without a window, in ichor's own scene. Not in a real window, and not on a Mac or Windows.

Our test changes three things in its copy, and leaves out the packages that need C, Objective-C or a system library:

- `@caller` parameters get an ordinary default, because 0.0.25 doesn't fill them.
- 16 private fields that ichor reads across its packages are made public.
- The check at the start that `@caller` works is removed.

## Missing

The toolbar, menus, comments, dragging and picking several elements.
