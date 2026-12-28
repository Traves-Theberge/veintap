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
| Stop | Escape |

## Options

| Field | Default | Meaning |
|---|---|---|
| `toolbar` | `.Always` | `.WhileActive` shows it while picking, `.Never` leaves it out |
| `context_lines` | 3 | Lines about the calls around an element |
| `activation` | `.Toggle` | Whether picking stays on after the keys are released |
| `shortcut` | Ctrl+C or Cmd+C | Another shortcut, from `Shortcut.parse("Alt+K")` |
| `hold_ms` | 100 | How long the keys are held |
| `allow_in_field` | `true` | Whether the shortcut works in a text field |
| `confirms_copy` | `false` | The host reports back with `copy_done` or `copy_failed` |
| `is_mac` | `false` | Shows Cmd in place of Ctrl |

`Grab.set_hidden(ids)` passes over nodes that shouldn't be picked, such as a library's invisible frames. What is in them can still be picked.
