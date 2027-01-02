# veintap.overlay

Points at elements of a running Blood app and copies where they come from. Development only: don't ship it.

## Set it up

```sh
veintap dev my-app
```

This writes a development copy, `my-app-dev`, in which the picker is already set up when your app

- opens its window with `ui.app.run(..)` or `ui.run(..)`,
- opens its windows with the `ui.app` of a library that brings its own `ui`, such as nako-ui, or
- keeps a `ui.web.Surface` in a struct in a `std.hot` box, as Blood's own `tools/ui-preview/frame.blood` does, and has a page that loads Blood's `host.js`.

The [guide](../../docs/guide.md#apps-made-with-ui) has the steps and the options. For any other app, the command prints what is left to do, and you add it to the copy as below. The copy has a package `veintap.setup`, which holds the index of your source and of your libraries:

- `veintap.setup.grab()` is the picker of a window, and `veintap.setup.browser_grab()` that of a browser surface.
- Your app's package already depends on `veintap.setup` and `veintap.overlay`.

The next `veintap dev` writes your files again. To keep a line that you add, put it in your own source after `// veintap: `: it is a comment there, and code in the copy.

## By hand, in a window

`veintap.overlay.run_app(grab, ..)` takes what `ui.app.run(..)` takes, `run_ui` what `ui.run(..)` takes, and `run` a `ui.App`.

In a loop of your own, `turn_with` handles the events and draws one frame, in place of your calls that route events and step the scene. `draw` and `on` are those of `ui.run`:

```blood
let grab = veintap.setup.grab()
let events = [ui.engine.HostEvent { kind: 0, mods: 0, a: 0, b: 0, t_ns: 0 } for _ in 0..32]
let count: u64 = 0
while veintap.overlay.turn_with(mut grab, mut state, mut window, mut scene, events[0..count], draw, on) {
    count = window.poll_window(16, mut events[0..32], mut scene, ui.OutlineText {})
}
```

`turn` does the same for a `ui.App`. A window that Blood's `ui.app.Runner` opens can't have the picker, because the runner shows neither its events nor its scene. A library with its own runner can: `Hook` has what a runner calls for each window, and `veintap dev` adds those calls to the runner that it knows, nako-ui's.

## By hand, in a browser

1. Keep a field `grab: veintap.overlay.Grab` beside the surface, made with `veintap.setup.browser_grab()`, and call `veintap.overlay.step(mut s.grab, mut s.surface, ..)` where you called `s.surface.step_with(..)`. For `s.surface.step(..)`, it is `veintap.overlay.step_app`.
2. Export `overlay_call`; its name is already in the `ffi` symbols of the copy's `package.blood`. It hands the page's requests to `Grab.host_call`:

   ```blood
   @export("overlay_call")
   pub fn overlay_call(handle: u64, call: u32, mods: u32, code: i32, data: [u8], mut out: [u8]) -> u32 {
       let .Some(s) = std.hot.try_box_take<State>(handle) else { return 0u32 }
       defer { std.hot.box_put<State>(handle, move s) }
       let len = out.len()
       s.grab.host_call(call, mods, code, data, mut out[0..len])
   }
   ```

3. Put `overlay.js`, `page.js` and `overlay.wasm`, which `veintap dev` writes, beside Blood's `host.js`, and load the first of them before it:

   ```html
   <script type="module" src="overlay.js"></script>
   <script type="module" src="host.js"></script>
   ```

`overlay.js` only starts `overlay.wasm`, a Blood program made from [`veintap.surface`](../surface). That forwards what `host.js` leaves out (shortcuts, key releases, the right button), writes the clipboard and stores the toolbar's place. `browser_grab()` sets `confirms_copy: true`, so that "Copied" waits for the clipboard. A page that steps the surface itself imports `connect` from `overlay.js` instead.

## Controls

| To | Do |
|---|---|
| Start picking | Hold Ctrl+C or Cmd+C, or click the toolbar |
| Copy an element | Click it |
| Copy several | Shift+click each, or drag over them |
| Reach the part around, or back in | Up, Down |
| Open the menu | Right-click |
| Open the source in an editor | Ctrl+O or Cmd+O, or click its name in the menu or over a comment, once `editor_url` is set |
| Stop | Escape |

## Options

`veintap dev` sets most of them with [`--option`](../../docs/guide.md#options). In code they are fields of `veintap.overlay.Options`:

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | `false` leaves the overlay out: it draws nothing and takes no event |
| `toolbar` | `.Always` | `.WhileActive` shows it while picking, `.Never` leaves it out |
| `context_lines` | 3 | Lines about the calls around an element |
| `activation` | `.Toggle` | Whether picking stays on after the keys are released |
| `shortcut` | Ctrl+C or Cmd+C | Another shortcut, from `Shortcut.parse("Alt+K")` |
| `hold_ms` | 100 | How long the keys are held |
| `allow_in_field` | `true` | Whether the shortcut works in a text field |
| `confirms_copy` | `false` | The host reports back with `copy_done` or `copy_failed` |
| `waits_for_page` | `false` | Shows and hears nothing until the page calls `host_call`. `browser_grab()` has it on, and `overlay.js` calls only on your own computer |
| `is_mac` | `false` | Shows Cmd in place of Ctrl |
| `freezes` | `true` | Holds the app still while picking: its timers, motion and canvases stop, then go on where they were |
| `shows` | all | The parts that are drawn: `Parts { outline, drag_box, copied, label }` |
| `hue` | 0 | Turns the colours by this many degrees: 120 is green, 240 blue |
| `items` | none | Rows of your own in an element's menu: `MenuItem { key, name, letter, needs_source }` |
| `editor_url` | none | The address that opens a source, with `{file}`, `{line}` and `{col}` in it |

`Grab.set_options(options)` changes them at any time, also while picking.

With `freezes`, a change that comes from outside, such as an answer from a server, still shows at once.

`Grab.set_hidden(ids)` passes over nodes that shouldn't be picked, such as a library's invisible frames. What is in them can still be picked.

## Open in an editor

`editor_url` adds "Open" to the menu. The file is written as in the index, so put the project's folder in front if your editor needs it:

- VS Code: `vscode://file/home/me/app/{file}:{line}:{col}`
- A development server that opens files: `/__open-in-editor?file={file}&line={line}&column={col}`

In a browser, `overlay.js` opens the address. In a window, `ui` opens only web and mail addresses, so `run` leaves "Open" out. A loop of your own calls `take_opening()` after each `turn` and starts the editor with its `source`; `open_failed()` says so at the element.

Only these addresses are opened: `http:`, `https:`, a path on the page's own server, and links to VS Code, VSCodium, Cursor, Windsurf, Zed, JetBrains editors, Sublime Text, TextMate, MacVim, Emacs and Nova. A page can't tell whether an editor answered a link, so "Couldn't open" shows only when the server refuses.

## From your own code

| Call | Does |
|---|---|
| `activate(scene)`, `deactivate()`, `toggle(scene)`, `is_active()` | Starts and stops picking |
| `activate_comment(scene)` | Starts picking an element to comment on; a second call stops |
| `set_enabled(on)`, `is_enabled()` | Turns the shortcut and the toolbar off and on |
| `reset()` | Stops, and drops every outline and message |
| `copy_elements(scene, ids)` | Copies without showing anything; `false` when none of the ids is in the scene |
| `source(scene, id)` | File, line, column, function and call of an element, when they are certain |
| `bar_state()`, `restore_bar(state)`, `take_bar_state()` | Reads, sets and stores the toolbar's place |
| `pending_copy()`, `replace_copy(text)` | Reads and changes the text before it is copied; an empty text copies nothing |
| `take_opening()` | The source that "Open" asked for: `url` and `source` |
| `take_events()` | What happened since the last call, oldest first |

Blood can't keep a function that captures something, so there are no callbacks: call `take_events` after each step.

```blood
for event in grab.take_events() {
    match event {
        .Selected { ids, .. } => grab.replace_copy("${ids.len()} picked\n${grab.pending_copy()}")
        .Copied { text } => log(text)
        _ => ()
    }
}
```

The events are `Activated`, `Deactivated`, `Hovered`, `DragStarted`, `DragEnded`, `MenuOpened`, `CommentStarted`, `CommentEnded`, `Selected`, `Copied`, `CopyFailed`, `OpenFailed` and `ItemChosen`, which has the `key` of the row and the elements' `ids`. The last 64 are kept.
