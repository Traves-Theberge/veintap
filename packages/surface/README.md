# veintap.surface

The page's side of the [picker for `ui` apps](../overlay), as a program of its own: `overlay.wasm`. The picker itself is part of the app and decides everything. This program hands it what Blood's `host.js` leaves out, such as shortcuts, key releases and the right button, and does what only a page can: write the clipboard, read a paste, open a source and keep the toolbar's place. It uses the page through [`veintap.page`](../page).

It stands between `host.js` and the app: `host.js` gets the app's functions with the picker's events added. If this program crashes, `host.js` gets the app's own functions back, and the app goes on without the picker.

| File | What is in it |
|---|---|
| `root.blood` | Every callback, and joining the app |
| `surface.blood` | One surface: its events, and what the picker wants of the page |

[`overlay.js`](../overlay/js/overlay.js) starts it. The browser tests of [`veintap.overlay`](../overlay/test/browser.mjs) test it.
