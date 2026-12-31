# veintap.hands

What the [web picker](../web) does in the page. `veintap.web` decides; this program finds elements, hears the pointer and the keys, writes the clipboard, and holds the page still. It is all Blood and uses the page through [`veintap.page`](../page).

`hands.wasm` starts up to three times, each with its own memory:

- **The picker** (`picker.blood`) does what `veintap.web` asks for.
- **Its guard** (`guard.blood`) does what can't wait while the picker is at work: it answers when the page asks for a frame, and keeps events from a page that is held still. If the picker crashes, the guard lets the page go and removes the picker.
- **A scripted demo** (`demo.blood`), only for `createGrabDemo`.

| File | What is in it |
|---|---|
| `hands.blood` | Every callback, and who gets it |
| `start.blood` | How a picker begins, also in a frame of a page that has one |
| `picker.blood` | The requests of `veintap.web`, and following elements in each frame |
| `input.blood` | The pointer, the keys, the wheel, and frames |
| `copy.blood` | The clipboard and `getContent` |
| `api.blood` | `window.__VEINTAP__` and the events for the page |
| `still.blood`, `loops.blood` | Holding the page still, and letting it go |
| `reader.blood`, `anchors.blood` | Reading elements, and finding them again |

The browser tests of [`veintap.web`](../web#build-and-test) test this too.
