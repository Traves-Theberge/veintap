# ZrowUI

Points at a part of a [ZrowUI](https://github.com/StringNick/zrowui) app and copies the line that made it. Needs Blood 0.0.28 or newer, as ZrowUI does.

It works in an app that has a frame loop of its own, as our sample in the browser does. It can't be added yet to an app that starts with ZrowUI's `run`, `run_app` or `run_of`: [what that takes](https://github.com/Traves-Theberge/veintap/issues/75).

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.28 or 0.0.29 in `~/toolchains` and `bubblewrap` installed:

```sh
./scripts/blood.sh sample zrowui
veintap serve dist/examples --port 8800
```

Open <http://localhost:8800/zrowui/>, click the page, and press **Ctrl+C** or **Cmd+C**. Then click a part. The arrow keys go to the part around it, inside it or beside it, **Enter** copies, and **Esc** stops.

ZrowUI has C code, so the script builds it in a sandbox without a network.

## Add it to your app

Do this in a development copy of your app, never in what you ship.

**1. Number the views.** A view in ZrowUI doesn't know its line. `marker` gives each call a number that stays with the view. Give it all files of your app at once: the path to show, the file, and where the marked one goes.

```sh
blood run packages/native-zrowui/marker -- src/app.blood src/app.blood copy/src/app.blood
```

**2. Give Veintap the same files in the same order, as they were before.**

```blood
let veintap = veintap.zrowui.Veintap.of([veintap.zrowui.mark.File { name: "src/app.blood", text: SOURCE }])
```

**3. Call it at four places in your loop.**

| When | Call |
| --- | --- |
| An event comes in | `if !veintap.hear(mut session, event) { session.feed(event) }` |
| You build the view | `session.mount(veintap.over(view))` |
| The frame is laid out | `veintap.settle(mut session)`; when it is `true`, mount and lay out again before you draw |
| After an event | `veintap.take_copy()`; put what it gives on the clipboard |

[`web/main.blood`](web/main.blood) does all of this.

## Tested

With ZrowUI `89558ec` and Blood 0.0.28 and 0.0.29. The tests run in a session without a window, and point at everything on the page, in the dialog, the question, the menu and both sheets. Every component is picked and leads to its line, and the outline has the place of its part, also after scrolling. The same page was tried in Chrome.

## Missing

- Apps that start with `run`, `run_app` or `run_of`, as above. So nothing here was tried in ZrowUI's own windows or on a phone.
- `camera_view` is numbered but not tested, because it needs a camera.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
- A layout view, such as `row` or `text`, is named by its kind, `box` or `text`. The line is that of your call.
