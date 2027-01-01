# HemoUI

Points at a part of a [HemoUI](https://github.com/bloodworksdev/hemoui) app and copies the line that drew it.

HemoUI is all in Blood, so nothing here needs a sandbox. It has no window of its own yet, only the browser.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.30 in `~/toolchains`:

```sh
./scripts/blood.sh sample hemoui
veintap serve dist/examples --port 8800
```

Open <http://localhost:8800/hemoui/>, click the page, and press **Ctrl+C** or **Cmd+C**. Then click a part. The arrow keys go to the part around it, inside it or beside it, **Enter** copies, and **Esc** stops. The up arrow also goes from a part to the call of your own function that drew it.

The page uses HemoUI's own files for the browser, which the script downloads.

## Add it to your app

Do this in a development copy of your app, never in what you ship.

**1. Add the packages.** Put `index`, `term`, `native-core` and the folders `mark`, `marker`, `adapter` and `browser` from here into your copy's workspace, beside HemoUI. Your app needs `veintap.hemoui.mark` and `veintap.hemoui`, and for the browser `veintap.hemoui.browser`.

**2. Number the calls.** A node in HemoUI doesn't know its line, and its key can't tell: a loop gives many nodes one call, and two calls can share a key. `marker` makes each call note its number for the node that it draws. No line moves. Give it all files of your app at once: the path to show, the file, and where the marked one goes.

```sh
blood run packages/native-hemoui/marker -- src/app.blood src/app.blood copy/src/app.blood
```

**3. Give Veintap the same files in the same order, as they were before.**

```blood
let veintap = veintap.hemoui.Veintap.of([veintap.hemoui.mark.File { name: "src/app.blood", text: SOURCE }])
```

**4. Call it at two places.**

| When | Call |
| --- | --- |
| An event comes in | In the browser, `veintap.hemoui.browser.push(mut veintap, mut session, bytes)` in place of `session.push_event_bytes(bytes)`. In a host of your own, `if !veintap.hear(event) { let _ = runtime.dispatch_event(event) }` |
| Right after `end_frame` | `veintap.over(mut runtime)` |

The copy goes to the clipboard as HemoUI's own `SetClipboard`. [`web/main.blood`](web/main.blood) does all of this.

## Tested

With HemoUI `7e94cf1` and Blood 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30. HemoUI is written for 0.0.28, and doesn't build with 0.0.25. The tests run without a window:

- The sample has every component: `row`, `column`, `scroll_view`, `overlay`, `label`, `button`, `text_input`, `surface`, `spacer`, `icon`, `icon_labeled`, `image`, `image_labeled` and `push_container`. Each is picked and leads to its line, on the page, in a dialog and in a menu.
- In HemoUI's own demo, wide and narrow, on both tabs and with its dialog open, every part that shows leads to its call.
- Rows from a loop, two calls with one key, functions of the app, two windows, scrolling, and a dialog while it opens.

The sample was also built with Blood 0.0.28 and tried in Chrome: all 23 of its texts that show were clicked, two of them in the dialog, and each click copied its line. We looked at the outline as Canvas2D draws it, not yet as WebGPU does.

## Missing

- A `spacer` in a row that doesn't stretch its parts has no height, so there is nothing to point at.
- Behind a modal dialog, everything leads to the dialog, as its shade covers it.
- HemoUI doesn't draw an overlay that is inside another overlay, so that can't be picked either.
- A call is numbered when its runtime is a parameter, a block's parameter, a field, or made with `UiRuntime.new` in the same function. What isn't numbered leads to the part around it.
- When a function of yours is called with `??` after it, its parts lead to their lines, but not to that call.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
