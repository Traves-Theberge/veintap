# veintap.overlay

Points at elements of a running Blood app and copies where they come from. Development only: don't ship it.

## In a window

```blood
let index = veintap.index.Index {}
veintap.index.scan("src/app.blood", SOURCE, mut index)
let grab = veintap.overlay.Grab.new(move index, veintap.overlay.Options {})
```

Pass `grab` to `veintap.overlay.run`, which opens the window, or call `veintap.overlay.turn` from your own loop.

## In a browser

1. Keep a `Grab` beside the surface and call `veintap.overlay.step(mut grab, mut surface, ..)` where you called `surface.step_with(..)`.
2. Export `overlay_call`. It hands the page's requests to `Grab.host_call`:

   ```blood
   @export("overlay_call")
   pub fn overlay_call(handle: u64, call: u32, mods: u32, code: i32, data: [u8], mut out: [u8]) -> u32 {
       let .Some(s) = std.hot.try_box_take<State>(handle) else { return 0u32 }
       defer { std.hot.box_put<State>(handle, move s) }
       let len = out.len()
       s.grab.host_call(call, mods, code, data, mut out[0..len])
   }
   ```

3. Load `js/overlay.js` with a script tag of its own before Blood's `host.js`:

   ```html
   <script type="module" src="overlay.js"></script>
   <script type="module" src="host.js"></script>
   ```

`overlay.js` forwards what `host.js` leaves out (shortcuts, key releases, the right button), writes the clipboard and stores the toolbar's place. Set `confirms_copy: true` in a browser, so that "Copied" waits for the clipboard. A page that steps the surface itself imports `connect` from the file instead.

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
