# The project's site

<https://traves-theberge.github.io/veintap/>, written in Blood with blood-web. Its layout and measurements follow [React Grab's own site](https://github.com/aidenybai/react-grab) (MIT, Copyright (c) 2025 Aiden Bai). It is built from a copy made by `veintap dev`, and the demo page includes the picker. That is the one exception to "never ship it".

| Path | What it is |
|---|---|
| `page/` | The home page, the demo page, the guide, and the program that writes them |
| `page/guide.blood` | Draws `docs/guide.md`, which is the only copy of the guide |
| `page/screen.blood`, `page/screens/` | The pictures of a terminal, and the captured screens that they are drawn from |
| `../film/film/`, `../film/clips/` | The home page's film, and the guide's clips with their stills. The build stops if one is missing |
| `page/content.blood` | The text to update when Veintap changes. The list of what works is `docs/libraries.md` |
| `demo/story.blood` | The home page's staged demo: what the hand and the terminal do |
| `demo/uses.blood`, `cue.blood` | The use cases, and whose turn it is with the scripted hand |
| `demo/film.blood` | The blood's shaders, and the headline's letters |
| `demo/bleed.blood` | The blood on the headline: the film's shape and the drips |
| `demo/flood.blood` | The blood behind every page: the sheet at the top, the drips and the pool |
| `demo/scene.blood`, `solid.blood`, `shaders.blood` | The 3D scene: three shapes, each with a real button over it |
| `demo/controls.blood`, `popup.blood`, `live.blood`, `readout.blood` | The demo page's other moving parts |
| `program/` | The site's program, which works with the page itself through [`veintap.page`](../packages/page/page.blood): the demo's hand, the copied text, the clock, the clips |
| `start.js` | Starts it |
| `test/checks/`, `test/server/` | The tests, which use the built site in Chrome, and the server that shows it as GitHub Pages does |
| `test/checks/images.blood` | Redraws the social image and touch icon |

## Build and test

```sh
./scripts/blood.sh site                # in the folder above; writes dist/site
./scripts/blood.sh site-tests          # uses dist/site in Chrome; with home, demo, guide or fit, only those tests
./scripts/blood.sh site-images         # draws public/social.png and public/apple-touch-icon.png again; then build again
```

`CHROME` names the browser, and `SHOTS=/some/folder` also writes screenshots.

How fast the scenes run is judged only on a computer with a graphics card. Without one, as in WSL, the tests only print it.

`VEINTAP_REV` sets the revision that links to the source name; the default is `main`. The lines are right only for the revision the site was built from, so the workflow sets it to the commit.

The site is dark unless a visitor picks light with its switch: a browser can't tell "no preference" from light.

## The headline

The text is real, in Anton (only its letters are in `public/fonts/anton.woff2`), and red without WebGL2. The canvas over it draws the same letters from their outlines in `film.blood`. To change the words, make a new subset, put the new letters' outlines there, and set the lines and drips in `bleed.blood`.

The story shows an edit to the line under `v.h2` in `sample_page`. Keep that line as `BEFORE` says; the tests compare them.

## Adding the canvas demo

`canvas_demo` in `page/demo.blood` is the section for a `ui.View` app with the overlay. It is left out until the demo's files exist. In `site` of `tools/site.blood`, before the last step, put them in the folder `canvas` of `gathered`:

- `demo.js`, a module that starts the app inside `<div id="canvas-demo">`. The page loads it only if this file is there.
- anything `demo.js` loads, such as its wasm. The files are served from `/veintap/canvas/`, without subfolders.

The page's own picker ignores that element, so the overlay gets its clicks. Holding `Ctrl+C` still starts the page's picker unless the demo keeps that key to itself while it has focus. The canvas app must be built from its own source, with its own index.
