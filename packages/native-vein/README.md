# veintap.native_vein

Points at the views of an app made with [Vein, by atresnjo](https://github.com/atresnjo/vein) and copies where they come from. Development only.

It works in a real Mac app, on macOS 15: the outline, a click, the keys, a sheet and the clipboard. It hasn't been tried on an iPhone or an iPad.

This is not the [Vein by jersco](https://github.com/jersco/vein), which has [tests of its own](../compat/README.md), nor VeinJs.

## What works

- Veintap's toolbar stands at the edge of the window. Its pointer starts and stops picking, and so does Cmd+Shift+C or "Pick an element" in the menu "Veintap".
- Drag the toolbar to any edge. Its arrow folds it away, which also turns the shortcut off. On a Mac, a right-click on it chooses whether a click copies or writes a comment. It starts at the bottom each time: your choices aren't kept.
- The innermost visible part under the pointer gets an outline and a label. Letting go copies the call with file, line and function, and the calls around it.
- The arrow keys go around, into and beside the part, Return copies and Escape stops.
- On a phone, "Copy what is around it" beside the toolbar copies the part around the last one.
- On a Mac, hold Shift and click to choose several. Release Shift and move the pointer, or press Return, to copy them all. Another click on one drops it.
- On a Mac, drag to copy all that the rectangle covers. Hold Shift to add it to what you chose. Inside one part, you get that part.
- Space opens a field for a comment. Return copies it above the source, and Escape closes it.
- On a Mac, a right-click opens a menu with Copy, Comment and Copy path.
- Sheets, overlays and scrolled lists. The outline follows a part that the app moves.
- The app gets no touches or clicks while picking is on.

Vein keeps no lines. So a small tool, [`marker`](marker/main.blood), writes a development copy of your app in which each call that draws notes its number. Vein itself isn't changed, no line moves, and the notes never reach Vein's native code.

In an app without notes, the picker compares the keys and texts on the screen with those in your source. That is often right, but not always.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.30 in `~/toolchains`, or the version in `BLOOD_VERSION`:

```sh
./scripts/blood.sh native vein
```

This runs the picker in Vein's own test host, `vein.Probe`. It downloads Vein to `~/.cache/veintap-native`, makes a copy that names its files for this workspace, gives a few functions a bound for Blood 0.0.25, marks its gallery, and runs the tests there. It builds none of Vein's native code, and opens no window.

On a Mac with Xcode, Blood and Clang, this builds the small shop from [`app`](app/app.blood) as a real app and picks in its window. It uses the mouse and the keyboard, so leave them alone until it's done:

```sh
./scripts/tools.sh vein-on-mac /tmp/vein
```

## In an app

Do this in a package for development, so that what you publish has nothing of Veintap.

1. Add the packages `veintap.index`, `veintap.term`, `veintap.native`, and the folders `mark` and `adapter` from here to your workspace. Add `veintap.native` and `veintap.native_vein` to the `deps` of your package for development, the last with `allow_ffi: true`.

2. Copy your app's files into that package, marked. From the root of your workspace, name the package and its folder first, and then all files that draw:

   ```sh
   ../veintap/scripts/tools.sh mark-vein shopdev apps/shopdev apps/shop/app.blood apps/shop/page.blood
   ```

   In the copy, the namespace of your app is `shopdev`. Beside it stands `sources.blood` with the files as you wrote them, because an app on a phone can't read them from your disk. Do this again after each change.

3. Read it:

   ```blood
   let source = veintap.native.Source {}
   for file in shopdev.sources.FILES { source.scan(file.0, file.1, veintap.native_vein.dialect()) }
   ```

4. Where the app calls `vein.open`, `vein.take` and `vein.send`, call `veintap.native_vein.open`, `take` and `send`. `open` takes `source` as a second argument, and the others are the same. Leave the file with these calls out of step 2, and write one for development.

[`mac/main.blood`](mac/main.blood) is such a file, and `vein_on_mac` in [`tools/desktop.blood`](../../tools/desktop.blood) has the steps.

If you would rather use your app's package as it is, write only the sources: `./scripts/tools.sh embed shopdev.sources app.blood page.blood > sources.blood`. Then the picker works out each call, as far as it can.

## Tested

On 1 January 2027, with Vein `3fee6eb` and Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30. Vein is written for 0.0.26; on 0.0.25 it is a changed copy.

**In a real app on macOS 15**, `vein-on-mac` passes, with a marked copy. A click on a text field copies the line of its `v.field`, and the app doesn't get the click. In an open sheet, Up and Return copy the line of its `v.sheet`. Two clicks with Shift copy both lines, and a drag over two rows copies both. A comment that is typed comes before the source, and "Copy path" in the menu copies only the place. The toolbar picks at the bottom and, after a drag, at the right edge, and folded it turns the shortcut off.

**In the test host on Linux**, all tests pass. They use the same shop without notes, and Vein's own gallery with them:

| Gallery, 40 pages | Result |
|---|---|
| Parts that show | 5,245 |
| Picked by themselves | 4,888 |
| Wholly under another part | 357 |
| Missed | 0 |
| Parts that lead to one call | 5,245 |
| Components that lead to their call | 142 of 142 |

How we know that it is the right call:

- On every page, as it opens and with all that its switches open, 19,683 parts are compared with the text of the gallery at the place that they lead to. Each has the kind that the call there draws. Where the call spells out the key or the text, 3,257 times, that is the same too.
- For 20 texts of the kinds that are hard to tell apart, we looked the call up in the gallery by hand.
- 248 texts have words that the gallery spells in just one `v.text` call. 217 lead to that line. The other 31 lead to a call that is given the same words in a variable or chooses them with `if` or `match`, or to a component that shows them. A test checks that for each.
- A component counts when at least one of its calls leads to its own line. 13 more functions, such as `system.spawn`, draw nothing. `base.rich_at` and `base.rich_beside` stand at the caret of the native text editor. There the test sends what the editor says of its caret on a Mac.

Without notes, 4,377 of the 5,245 parts lead to just that call. The others get several lines, the line of the part around, or a wrong one.

## Missing

- A try on an iPhone and an iPad, and in a large app on a Mac.
- A function of yours that `needs` a service, and one that you pass on as a value, get no number. What is drawn in them does.
- A call gets no number if something has to be done about its failure and its arguments hold `?`, `return`, `break`, `continue` or `fail`. It leads to the part around. Nor does a method of the view that isn't in [the list](mark/mark.blood).
- A file in which a bracket or a text isn't closed is left without numbers, and `marker` names it.
- Views inside a text all stand in its corner in the test host, so their places are untested.
- On a phone, choosing several, comments and the menu.
