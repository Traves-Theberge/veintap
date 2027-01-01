# veintap.web

Point at an element of a page drawn with [blood-web](https://github.com/anomalyco/blood-web) and copy where it is written:

    [<button id="add">Add one</button> in counter.draw (at src/main.blood:17:13)]
      in counter.draw <div> (at src/main.blood:16:9)

It reads the `data-veintap="file:line:col|owner"` attributes that `veintap dev` adds to a development copy of the app.

The first line shows the element with its own text and up to 8 attributes: first `id`, `class`, `aria-label`, `data-testid`, `role`, `name` and `title`, then those that say what it does, such as `href` and `type`, then the rest. Long values are cut. Attributes that blood-web, blood-clot or Veintap add (`data-b`, `data-bw-…`, `data-c`, `data-veintap`, …) are left out. An element without a source of its own is shown inside the nearest one that has it: `[<em id="inner">one</em> inside <button id="add"> in counter.draw (ancestor's source, at …)]`.

## Use

| Do | Result |
|---|---|
| Hold Ctrl/Cmd+C, or press the toolbar's button | Start picking. A short press is still an ordinary copy; in a text field, or with text selected, the hold is longer |
| Click | Copy the element, or comment on it if that is the toolbar's default action |
| Shift+click | Select several; releasing Shift copies them |
| Drag | Copy what the rectangle covers, outlined while you drag (Shift: add it to the selection). Around a group, that is each element in it; inside a single element, that element |
| Arrow keys | Parent, child, previous, next |
| Ctrl/Cmd+C again | Copy the current element |
| Enter, Space | Write a comment that goes before the context; Shift+Enter for a new line. A click outside asks before it is lost. If picking was started to comment, it goes on with the next element |
| Click on the toolbar's count | List the comments: point at one to see its element, click it to scroll there, remove one or all, or copy them all |
| Right-click, Shift+F10 | Copy, Comment, Copy path, and Open once `data-editor-url` is set |
| Ctrl/Cmd+O, or a click on the name in the menu or over a comment | Open the source in an editor, once `data-editor-url` is set |
| Escape | Off |

The toolbar can be dragged to any edge and folded; folded, the picker is off. Rest the pointer on its button to see what the picker can do. Right-click the button to choose the default action. Its place, fold and action are kept in `localStorage` under `veintap-toolbar`. Up to 100 comments are kept in `sessionStorage` under `veintap-comments`, for the tab only; without storage they last as long as the page. The picker looks the same on every page: each panel and outline has a light and a dark edge, so that it shows on any background.

Put `data-veintap-ignore` on anything that must not be picked.

## Include it, in development only

Serve `js/veintap.js`, `page.js` of [`veintap.page`](../page), `veintap.wasm` and `hands.wasm` from one folder and add this to the **development** page:

```html
<script type="module" src="/veintap/veintap.js"></script>
```

With `web.Document`, add `"/veintap/veintap.js"` to `Head.module_scripts` in the development copy only.

The picker starts only on your own computer: at `localhost`, a name that ends in `.localhost`, `127.x.x.x`, `[::1]`, `0.0.0.0` or a `file:` address. Anywhere else it writes one line to the console and loads nothing more. `data-hosts` allows other names, such as your computer's on your network, for a phone.

**Still don't ship it.** That is a safety net: the marks in the page would stay. Build production from the original source, not from the development copy, then check it; this must print nothing:

```sh
grep -rl "veintap" dist/
```

Options are attributes of the script tag:

| Attribute | Meaning |
|---|---|
| `data-toolbar="off"` | No toolbar; the keys still work |
| `data-activation-mode="hold"` | Picking ends when the keys go up. The default, `toggle`, keeps it on until a copy or Escape |
| `data-key-hold-duration="100"` | How long to hold the keys, in milliseconds |
| `data-allow-activation-inside-input="false"` | Ignore the keys in text fields |
| `data-context-lines="3"` | Enclosing elements to list, 0 to 20 |
| `data-freezes="false"` | The page goes on moving while you pick. See below |
| `data-hosts="my-computer.local"` | Other names where the picker may start, with commas between them. In place of the attribute, `veintap.js?hosts=…` works too |
| `data-editor-url` | The address that opens a source, with `{file}`, `{line}` and `{col}` in it. See below |
| `data-runtime` | URL of the page's `blood-dom` file. Found by itself when a module script's name contains `blood-dom`; otherwise the file `blood-dom.min.js` beside `veintap.js` is used |
| `data-wasm` | URL of `veintap.wasm`, if it is not beside `veintap.js` |

If the page loads `blood-dom` in another way, `data-runtime` must name that same URL: two copies of the runtime would mount every island twice.

### The page stands still

While you pick, the page holds still, and afterwards it goes on from there:

- CSS animations, transitions, Web Animations and animated SVG stop. Animations that follow the scroll go on.
- `requestAnimationFrame` loops stop; callbacks that run once still run. A loop that reads a clock sees the time that has passed.
- What is hovered or focused keeps its look, and the page hears nothing of the pointer and the focus. So a menu that shows only while you hover over it can be picked.

Timers, videos and answers from a server go on, and so do the changes that an island makes because of them.

### Open in an editor

`data-editor-url` adds "Open". The file is written as in `data-veintap`, so put the project's folder in front if your editor needs it:

- VS Code: `vscode://file/home/me/app/{file}:{line}:{col}`
- A development server that opens files: `/__open-in-editor?file={file}&line={line}&column={col}`

Only these addresses are opened: `http:`, `https:`, a path on the page's own server, and links to VS Code, VSCodium, Cursor, Windsurf, Zed, JetBrains editors, Sublime Text, TextMate, MacVim, Emacs and Nova. Nothing in the page can change the address: the file is escaped. A page can't tell whether an editor answered a link, so "Couldn't open" shows only when the page's own server refuses.

## From your own script

The picker is `window.__VEINTAP__`. The module's `ready` is a promise of the same object, or of `null` if the picker did not start. With `window.__VEINTAP_DISABLED__ = true` before the module loads, there is none. The object can't be changed, because all scripts of the page share it.

| Call | Does |
|---|---|
| `activate()`, `deactivate()`, `toggle()`, `isActive()` | Starts and stops picking |
| `comment()` | Starts picking an element to comment on; a second call stops |
| `setEnabled(isOn)`, `isEnabled()` | Turns the keys off and on. Off, the toolbar is folded |
| `copyElement(elements)` | Copies one element or a list of them without showing anything; a promise of whether it worked |
| `getText(elements)` | A promise of the text that a copy would give |
| `getSource(element)` | A promise of `{ filePath, lineNumber, columnNumber, componentName }`, from the element or the nearest one around it that has a source, or of `null` |
| `getState()` | `isActive`, `isDragging`, `isCopying`, `isCommenting`, `isMenuOpen`, `targetElement`, `elements` (what a copy would take), `dragBounds`, `toolbarState` |
| `setOptions(options)` | Changes options, also while picking. They are named as in the table above without `data-`: `{ contextLines: 0, freezes: false }` |
| `getToolbarState()`, `setToolbarState(state)` | `edge`, `ratio` (0 to 1), `collapsed`, `enabled`, `defaultAction` (`copy` or `comment`) |
| `onToolbarStateChange(callback)` | Calls back after each change; returns the function that ends this |
| `reset()` | Stops, and takes away what a copy left on the screen |
| `dispose()`, `close()` | Removes the picker. The module's `start(options)` makes a new one |

`setOptions({ getContent })` takes a function that writes the copied text: it gets the elements and the usual text, and returns the text or a promise of it. `undefined` keeps the usual text; an empty text, or a function that fails, copies nothing.

```js
window.addEventListener("veintap:copied", ({ detail }) => console.log(detail.elements[0].filePath, detail.text));
```

Events on `window`: `veintap:init` (its `detail` is the object), `activated`, `deactivated`, `hovered`, `drag-started`, `drag-ended`, `menu-opened`, `comment-started`, `comment-ended`, `element-selected`, `copied`, `copy-failed`, `open-failed` and `toolbar-changed`, each with `veintap:` before it. `detail.elements` lists `{ element, tagName, id, className, textContent, filePath, lineNumber, columnNumber, componentName }`; without a source the last four are missing. For `copied` and `copy-failed`, `detail.text` is the text and `detail.comments` lists the comments that were copied with it, `{ text, elements }`, the elements as above.

`js/demo.js` exports `createGrabDemo({ container, scopeContainer, onCopy, wasm, runtime })`, a scripted demo for a website: the real picker, limited to `scopeContainer` and driven by made-up events. It writes nothing to the clipboard or to storage.

A strict CSP works: `script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'` is enough, and no inline script or style is used.

## How it is built

`picker.blood` is a state machine: facts go in (`facts.blood`), effects come out. `bar.blood` is the toolbar's part of it, `format.blood` writes the clipboard text, `draw.blood` and `style.blood` draw the UI, `api.blood` tells a page's script what happens, `island.blood` the wasm exports. blood-web runs only programs that never call the page, so what needs the page is done outside this one. [`veintap.hands`](../hands), also in Blood, does that. `js/veintap.js` and `js/demo.js` only start it, through the loader of [`veintap.page`](../page).

[`veintap.hands`](../hands) does this:

| What | Why |
|---|---|
| Listens on `window` in the capture phase, and keeps presses and handled keys from the page | blood-web hears events only inside its own root, and too late to stop them |
| Writes the clipboard and reports whether it worked | blood-web's clipboard command drops failures |
| Makes the shadow root, puts it in the top layer, adopts the stylesheet | Isolation, and staying above dialogs under a strict CSP |
| Reports the sizes of the label and menus, and toolbar presses with their times | Panels are placed by their size, and a drag must continue outside our root |
| Stops animations and `requestAnimationFrame` loops, and pins the look of hovered elements | Only a page's script can |
| Asks for the places of the picked elements in every frame while something is drawn, after the page's own callbacks and before paint | The outline, label and arrow stay on an element that moves |
| Moves focus in and gives it back | blood-web can focus, but not restore |
| Removes everything if a program traps | A broken picker must not block the page |

## Build and test

From the repository root, in WSL:

```sh
./scripts/blood.sh test packages/web
./scripts/blood.sh check packages/web && ./scripts/blood.sh lint packages/web
./scripts/blood.sh exec bash -c 'mkdir -p target && blood build veintap.web.root -o target/veintap.wasm --emit cdylib --target wasm32-unknown-unknown --opt z && blood build veintap.hands.root -o target/hands.wasm --emit cdylib --target wasm32-unknown-unknown --opt z'
```

The browser tests, in [`test/checks/`](test/checks), use the picker in Chrome as a person would. They build what they need and run in four groups side by side:

```sh
CHROME=/path/to/chrome ./scripts/blood.sh web
CHROME=/path/to/chrome ./scripts/blood.sh web keys panels
SHOTS=/path/to/pictures CHROME=/path/to/chrome ./scripts/blood.sh web
```

The second runs only some of them, by the names in `test/checks/main.blood`. The third takes pictures of every state instead, for you to look at.

`test/kinds.html` is made from `test/kinds.blood.in`: `./scripts/blood.sh kinds`.

## Limits

- Frames of another origin and closed shadow roots are opaque. In a frame of the same origin everything works, but a rotated frame gets a wrong outline, and in a frame inside a shadow root keys don't reach the picker. If the frame's page has the picker's script too, the picker of the page around it is used, and its events are told there.
- Page listeners on `window` in the capture phase that were added before the picker's still see presses.
- Chromium reports a copy for Ctrl+C even with nothing selected. Like React Grab, the picker then starts at the next key repeat or when keys held for 200 ms go up, not in the middle of the hold.
- A loop is held only if it asks for each frame with `window.requestAnimationFrame`, not with a copy of it from before the picker started.
- While picking, touch cannot scroll the page.
- If the element that a comment is about is removed and nothing takes its place, the comment closes and its text is lost.
- After a reload, a comment finds its element by its source and its place among others with the same source. If their number has changed, nothing is outlined; the comment can still be copied. Its source is the one from when it was written.
- A page that requires Trusted Types can break `blood-dom` itself, and so the picker.
