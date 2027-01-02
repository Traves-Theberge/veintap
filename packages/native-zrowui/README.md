# ZrowUI

Points at a part of a [ZrowUI](https://github.com/StringNick/zrowui) app and copies the line that made it. Needs Blood 0.0.28 or newer, as ZrowUI does.

## Use it in your app

```sh
veintap init my-app     # once
veintap start my-app
```

Your own source needs no change, and a release built from it holds nothing of Veintap. Veintap puts the picker in the copy `my-app-dev`, in place of ZrowUI's `run`, `run_text`, `run_events`, `run_app` or `run_of`. Press **Ctrl+C** or **Cmd+C** in the window, then click a part.

Veintap says so when it can't do that. It needs this:

- ZrowUI named in your `package.blood` with its `.Git` source, as `zrowui new` writes it.
- The types in the call, `run<State, Msg>(..)`, and functions of your app, not blocks, for `view` and `update`.
- One message without fields, such as `Reset`. ZrowUI gives an app only messages, never the events themselves, so Veintap asks for its events with that one. Your app never gets it from Veintap.

On Linux, ZrowUI itself needs Clang 19 or newer when an app gets it as a package, also without Veintap: Blood refuses the inline assembly that it has for older ones.

What `update` returns in an app of `run_events` has no effect in the copy: there, ZrowUI decides by the kind of an event whether it was taken.

For a start with workers or several windows, and for a frame loop of your own, [add it by hand](#add-it-by-hand).

## Try our sample

From the root of this repository, on Linux or in WSL, with Blood 0.0.28, 0.0.29 or 0.0.30 in `~/toolchains` and `bubblewrap` installed:

```sh
./scripts/blood.sh sample zrowui
veintap serve dist/examples --port 8800
```

Open <http://localhost:8800/zrowui/>, click the page, and press **Ctrl+C** or **Cmd+C**. Then click a part. The arrow keys go to the part around it, inside it or beside it, **Enter** copies, and **Esc** stops.

ZrowUI has C code, so the script builds it in a sandbox without a network.

## Add it by hand

Do this in a development copy of your app, never in what you ship.

**1. Number the views.** A view in ZrowUI doesn't know its line. `marker` gives each call a number that stays with the view. Give it all files of your app at once: the path to show, the file, and where the marked one goes.

```sh
blood run packages/native-zrowui/marker -- src/app.blood src/app.blood copy/src/app.blood
```

**2. Give Veintap the same files in the same order, as they were before.**

```blood
let veintap = veintap.zrowui.Veintap.of([veintap.zrowui.mark.File { name: "src/app.blood", text: SOURCE }])
```

**3. Start your app with Veintap's `run_of`** in place of ZrowUI's. It takes two things more: Veintap, and any message of your app.

```blood
veintap.zrowui.run_of<Notes, Msg>(config, Notes.new(), move veintap, .Save)
```

ZrowUI gives an app only messages, never the events themselves. So Veintap asks for its events with that message, and keeps them from your app: `update` never gets it from Veintap. [`window/main.blood`](window/main.blood) does this.

**Or, with a frame loop of your own, call it at four places there.**

| When | Call |
| --- | --- |
| An event comes in | `if !veintap.hear(mut session, event) { session.feed(event) }` |
| You build the view | `session.mount(veintap.over(view))` |
| The frame is laid out | `veintap.settle(mut session)`; when it is `true`, mount and lay out again before you draw |
| After an event | `veintap.take_copy()`; put what it gives on the clipboard |

[`web/main.blood`](web/main.blood) does all of this.

## Tested

With ZrowUI `89558ec` and Blood 0.0.28, 0.0.29 and 0.0.30. The tests run in a session without a window, and point at everything on the page, in the dialog, the question, the menu and both sheets. Every component is picked and leads to its line, and the outline has the place of its part, also after scrolling. The same page is tested in Chrome.

As an app of `run_of`, the sample is also played on ZrowUI's own stage: a click, the keys, a dialog and the wheel, and that the app hears none of it. And we pick in it with a real mouse, keyboard and clipboard, in ZrowUI's own window on Linux, under Wayland. There we also pick in the copy of [a small app](../../tests/zrowui/water) that knows nothing of Veintap, and find nothing of it in the app's own release.

## Missing

- ZrowUI's windows on macOS and Windows, and phones, haven't been tried.
- Apps with several windows, which start with `run_windows`, and those with workers, which start with `run_jobs` and its like.
- In a text field, Ctrl+C and Cmd+C copy its text, as always. Click elsewhere first.
- `camera_view` is numbered but not tested, because it needs a camera.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
- A layout view, such as `row` or `text`, is named by its kind, `box` or `text`. The line is that of your call.
