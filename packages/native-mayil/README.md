# Mayil

Points at a part of a [Mayil](https://github.com/ChargingTrex/mayil) app and copies the line that drew it.

Mayil paints on a canvas in memory. It has no windows and no events of its own, so your app has a loop that shows the pixels and hears the pointer. Veintap goes in that loop.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.30 in `~/toolchains`:

```sh
./scripts/blood.sh sample mayil
veintap serve dist/examples --port 8800
```

Open <http://localhost:8800/mayil/>, click the phone, and press **Ctrl+C** or **Cmd+C**. Then click a part. The arrow keys go to the part around it, inside it or beside it, **Enter** copies, and **Esc** stops. The bar at the bottom of the phone opens the other screens.

## Add it to your app

Do this in a development copy of your app, never in what you ship.

**1. Add the packages.** Put `packages/index`, `packages/term`, `packages/native-core` and the folders `mark`, `marker` and `adapter` from here into your copy's workspace, beside Mayil.

**2. Number the calls.** A call in Mayil doesn't know its line. `marker` writes a copy in which each call that draws has a number. Give it all files of your app at once: the path to show, the file, and where the marked one goes. No line moves.

```sh
blood run packages/native-mayil/marker -- src/app.blood src/app.blood copy/src/app.blood
```

The copy calls functions of `veintap.mayil`, so each package with marked files needs `Dep { name: "veintap.mayil" }`.

**3. Give Veintap the same files in the same order, as they were before.**

```blood
let veintap = veintap.mayil.Veintap.of([veintap.mayil.mark.File { name: "src/app.blood", text: SOURCE }])
```

**4. Call it at three places in your loop.**

| When | Call |
| --- | --- |
| An event comes in | `veintap.hear(.Move { x, y })`, and the same with `.Down { x, y }`, `.Up` and `.Leave`; for a key, `veintap.key("Escape", false)`, with the name that browsers give it and whether Ctrl or Cmd is held. When it is `true`, keep the event from the app and draw a new frame |
| The app has drawn a frame | `veintap.draw(mut c)`, before you show the pixels |
| After an event | `veintap.take_copy()`; put what it gives on the clipboard |

Places are pixels of the canvas. Draw each frame on a new canvas, or paint all of it again and clear `c.semantics`: the outline is drawn on it. [`web/main.blood`](web/main.blood) does all of this.

`draw` takes Veintap's notes out of `c.semantics`, so what is left is what the app's own frame has. It reads them only while the picker is on, so `veintap.shot` is the last frame that was drawn while picking.

## What is picked

- Every function of Mayil that draws, and everything that a `Canvas` paints with, such as `c.fill_rect` and `c.draw_text`. A function of your app that gets the canvas is a part, too, around all that it draws.
- What lies on a card or a glass surface is in it for the arrow keys and in the copied text.
- The pixels that one call of `c.blend_pixel` paints in a loop are one part, as large as the smallest rectangle around them all. It ends where something else is drawn or a marked function of your app returns.
- The buttons of a dialog or an alert, and what Mayil notes in the island and in a Figma frame, are parts of their own. They lead to the line of the whole call.

## Tested

With Mayil `1171bfc` and Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30. `./scripts/blood.sh native mayil` runs the tests without a window. They point at the 113 parts that the sample shows on its five screens and with the dialog, the alert or the island open, and pick 112 of them. The last one lies wholly under the open dialog, alert or island. `./scripts/blood.sh sites mayil` builds the page and uses it in Chrome.

## Missing

- An item of a bar, a segment or a tab is not a part by itself: Mayil notes only the whole bar.
- In the island, a text, a picture, a ring, a bar, a waveform and a sparkline lead to the island as a whole, for the same reason. So do circles and shapes in a Figma frame, to the frame.
- A call right after `try`, or before `??`, gets no number. What it draws inside still has its own.
- Pixels that your app writes in `c.pixels` itself.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
- It was tried in Chrome and without a window, not in a native window.
