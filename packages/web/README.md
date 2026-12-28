# hemostat.web

Point at an element of a page drawn with [blood-web](https://github.com/anomalyco/blood-web) and copy where it is written:

    [<button "Add one"> in counter.draw (at src/main.blood:17:13)]
      in counter.draw <div> (at src/main.blood:16:9)

It reads the `data-hemostat="file:line:col|owner"` attributes that `hemostat instrument` adds to a development copy of the app.

## Use

| Do | Result |
|---|---|
| Ctrl/Cmd+C, or the toolbar | Start picking. With text selected, or in a text field, this is still an ordinary copy |
| Click | Copy the element |
| Shift+click | Select several; releasing Shift copies them |
| Drag | Copy what the rectangle covers (Shift: add it to the selection) |
| Arrow keys | Parent, child, previous, next |
| Ctrl/Cmd+C again | Copy the current element |
| Enter | Write a comment that goes before the context; Shift+Enter for a new line |
| Right-click, Shift+F10 | Copy, Copy path, Comment |
| Escape | Back, then off |

Put `data-hemostat-ignore` on anything that must not be picked.

## Include it, in development only

Serve `js/hemostat.js` and `hemostat.wasm` from one folder and add this to the **development** page:

```html
<script type="module" src="/hemostat/hemostat.js"></script>
```

With `web.Document`, add `"/hemostat/hemostat.js"` to `Head.module_scripts` in the development copy only.

**Never ship it.** There is no production switch inside, on purpose: nothing of Hemostat may reach a production build. Build production from the original source, not from the instrumented copy, then check it; this must print nothing:

```sh
grep -rl "hemostat" dist/
```

Options are attributes of the script tag:

| Attribute | Meaning |
|---|---|
| `data-toolbar="off"` | No toolbar; the keys still work |
| `data-context-lines="3"` | Enclosing elements to list, 0 to 20 |
| `data-runtime` | URL of the page's `blood-dom` file. Found by itself when a module script's name contains `blood-dom`; otherwise the file `blood-dom.min.js` beside `hemostat.js` is used |
| `data-wasm` | URL of `hemostat.wasm`, if it is not beside `hemostat.js` |

If the page loads `blood-dom` in another way, `data-runtime` must name that same URL: two copies of the runtime would mount every island twice.

The module exports `ready`, a promise of `{ close() }`, or of `null` if the picker did not start.

A strict CSP works: `script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'` is enough, and no inline script or style is used.

## How it is built

`picker.blood` is a state machine: facts go in (`facts.blood`), effects come out. `format.blood` writes the clipboard text, `draw.blood` the UI, `island.blood` the wasm exports. `js/hemostat.js` does only what wasm without host imports cannot:

| The JS | Why |
|---|---|
| Hit-tests, walks the DOM, reads rects, text and attributes | There is no DOM access from the wasm |
| Listens on `window` in the capture phase, and keeps presses and handled keys from the page | blood-web hears events only inside its own root, and too late to stop them |
| Writes the clipboard and reports whether it worked | blood-web's clipboard command drops failures |
| Makes the shadow root, puts it in the top layer, adopts the stylesheet | Isolation, and staying above dialogs under a strict CSP |
| Moves focus in and gives it back | blood-web can focus, but not restore |
| Removes everything if the wasm traps | A broken picker must not block the page |

## Build and test

From the repository root, in WSL:

```sh
./scripts/blood.sh test packages/web
./scripts/blood.sh check packages/web && ./scripts/blood.sh lint packages/web
./scripts/blood.sh exec bash -c 'mkdir -p target && blood build hemostat.web.root -o target/hemostat.wasm --emit cdylib --target wasm32-unknown-unknown --opt z'
```

The browser test also needs `js/blood-dom.min.js` from the pinned blood-web commit in `target/`, and Playwright with its Chromium. `target/counter.wasm`, blood-web's counter example, is optional:

```sh
PLAYWRIGHT=/path/to/node_modules/playwright-core node --test packages/web/test/browser.mjs
```

## Limits

- Frames cannot be entered; a frame can be picked only with the arrow keys or a drag. Closed shadow roots are opaque.
- Page listeners on `window` in the capture phase that were added before the picker's still see presses.
- While picking, touch cannot scroll the page.
- Only the picked element's text is quoted; its other attributes are not.
- A page that requires Trusted Types can break `blood-dom` itself, and so the picker.
