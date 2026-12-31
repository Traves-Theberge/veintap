# veintap.native_vein

Points at the views of an app made with [Vein, by atresnjo](https://github.com/atresnjo/vein) and copies where they come from. Development only.

It works in a real Mac app, on macOS 15: the outline, a click, the keys, a sheet and the clipboard. It hasn't been tried on an iPhone or an iPad.

This is not the [Vein by jersco](https://github.com/jersco/vein), which has [tests of its own](../compat/README.md), nor VeinJs.

## What works

- Cmd+Shift+C, or "Pick an element" in the menu "Veintap", starts and stops picking. On a phone, a small "Veintap" button does.
- The innermost visible part under the pointer gets an outline and a label. Letting go copies the call with file, line and function, and the calls around it.
- The arrow keys go around, into and beside the part, Return copies and Escape stops.
- After a copy, "Copy what is around it" copies the part around.
- Sheets, overlays and scrolled lists. The outline follows a part that the app moves.
- The app gets no touches or clicks while picking is on.

Vein keeps no lines. But it numbers each view by the key in its call, and keeps the last frame with every place in it. The picker compares those with the keys and texts in your source.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.29 in `~/toolchains`, or the version in `BLOOD_VERSION`:

```sh
./scripts/blood.sh native vein
```

This runs the picker in Vein's own test host, `vein.Probe`. It downloads Vein to `~/.cache/veintap-native`, makes a copy that names its files for this workspace, gives a few functions a bound for Blood 0.0.25, and runs the tests there. It builds none of Vein's native code, and opens no window.

On a Mac with Xcode, Blood and Clang, this builds the small shop from [`app`](app/app.blood) as a real app and picks in its window. It uses the mouse and the keyboard, so leave them alone until it's done:

```sh
./scripts/tools.sh vein-on-mac /tmp/vein
```

## In an app

Do this in a package for development that uses your app's package, so that what you publish has nothing of Veintap.

1. Add the packages `veintap.index`, `veintap.term`, `veintap.native` and `veintap.native_vein` to your workspace, and the last two to the `deps` of that package, `veintap.native_vein` with `allow_ffi: true`.

2. Write your source into a Blood file. An app on a phone can't read it from your disk:

   ```sh
   ./scripts/tools.sh embed my.dev.sources main.blood page.blood > sources.blood
   ```

3. Read it:

   ```blood
   let source = veintap.native.Source {}
   for file in my.dev.sources.FILES { source.scan(file.0, file.1, veintap.native_vein.dialect()) }
   ```

4. Where the app calls `vein.open`, `vein.take` and `vein.send`, call `veintap.native_vein.open`, `take` and `send`. `open` takes `source` as a second argument, and the others are the same.

[`mac/main.blood`](mac/main.blood) is a whole app that does this, and `vein_on_mac` in [`tools/desktop.blood`](../../tools/desktop.blood) has the steps.

## Tested

On 31 December 2026, with Vein `3fee6eb` and Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28 and 0.0.29. Vein is written for 0.0.26; on 0.0.25 it is a changed copy.

**In a real app on macOS 15**, `vein-on-mac` passes. A click on a text field copies the line of its `v.field`, and the app doesn't get the click. In an open sheet, Up and Return copy the line of its `v.sheet`.

**In the test host on Linux**, 13 of 13 tests pass. Eleven use the same shop, and two use Vein's own gallery:

| Gallery, 40 pages | Result |
|---|---|
| Parts that show | 5,245 |
| Picked by themselves | 4,888 |
| Wholly under another part | 357 |
| Missed | 0 |
| Parts that lead to one line | 4,914 |
| Components that lead to their call | 140 of 142 |

- The two others, `base.rich_at` and `base.rich_beside`, show only at the caret of the native text editor, which the test host doesn't have.
- A component counts when at least one of its calls leads to its own line. 13 more functions, such as `system.spawn`, draw nothing.
- 248 texts have words that the gallery spells in just one `v.text` call. 198 lead to that line. Many of the others are the same words from a list or a variable, and we didn't check each one.

## Missing

- A try on an iPhone and an iPad, and in a large app on a Mac.
- One line for each part. The rest get several possible lines or the line of the part around. That happens to rows and texts that one function draws from a list, and to table cells with an `if` on one line.
- Views inside a text all stand in its corner in the test host, so their places are untested.
- Dragging, picking several elements, comments and menus.
