# Flodd

Points at a part of a [Flodd](https://github.com/herox215/flodd) app and copies the line that made it. Development only.

Flodd is all in Blood and draws everything itself. Each of its hosts, in a browser, on a phone or in a window, calls the same few functions of the app. The picker sits in those functions, so it hears the pointer and the keys before the app does. So far we have only tried it in the browser and without a window.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.28 in `~/toolchains` and `bubblewrap` installed:

```sh
VEINTAP_EXAMPLES_OUT="$PWD/dist/examples" BLOOD_VERSION=0.0.28 ./scripts/blood.sh sample flodd
veintap serve dist/examples --port 8800
```

Open <http://localhost:8800/flodd/> and press **Ctrl+C** or **Cmd+C**. Then click a part. The arrow keys go to the part around it, inside it or beside it, **Enter** copies, and **Esc** stops.

Flodd's tool for pages doesn't build with 0.0.29, and wasn't tried with 0.0.30. Nothing in C is built. The page is put together by Flodd's own tool, which can load native code, so the script runs that in a sandbox without a network.

## Add it to your app

Do this in a development copy, never in what you ship. The steps are for an app in Flodd's own workspace, in `examples/NAME`.

**1. Copy Flodd's repository**, at commit `6d99608`, with your app in it.

**2. Copy these packages of this repository into its `packages` folder:** `index`, `term`, `native-core`, and `mark`, `marker` and `adapter` of `native-flodd`.

**3. Run `marker` once.** A box in Flodd doesn't know its line. `marker` numbers the calls of your app, and makes the copy of Flodd keep the number for each box. No line of your app moves. The last word is what locations start with.

```sh
blood run packages/native-flodd/marker -- PATH/TO/THE/COPY NAME src/
```

It stops at a half-typed file, such as one with a bracket that isn't closed, and says where. Run it before `adapter` is a member of the workspace, because `adapter` doesn't build with an unchanged Flodd. For a later change of your app, start from a fresh copy.

| It changes | How |
| --- | --- |
| `examples/NAME/*.blood` | Each call that makes a box gets its number |
| `examples/NAME/embed.blood` | `fl_event` and `fl_frame` go through the picker. An app without this file gets it |
| `examples/NAME/embed_veintap.blood` | New: your files as you wrote them |
| `examples/NAME/package.blood` | Two more dependencies. It needs `Dep { name: "flodd" }` as written here |
| `packages/flodd` | Five lines more, and the file `veintap.blood`. If Flodd has changed there, `marker` says so and stops |

**4. In a browser, add [`web/keys.js`](web/keys.js) to the page**, before `</body>`. Flodd's page passes keys on only while a text field has the focus.

A host of your own starts and stops the picker with `fl_event(app, 0x5645, 0, 0, 0, 0, time)`. When an event answers `COPY`, `fl_copied` has the text, as when a person copies in the app.

## Tested

With Flodd `6d99608` and Blood 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30 on Linux, in Flodd's own host without a window. Flodd is written for 0.0.28, and doesn't build with 0.0.25.

- [The sample](app) has all 127 blocks of `flodd.Ui` and all 28 components of `flodd.Kit`. Everything that shows on its ten pages, in its dialogs, sheets, drawer, menu and message, and on the page behind can be picked, and leads to its line.
- A click copies and the app doesn't hear it. The arrow keys, Enter and Esc. A password isn't copied.
- The outline is around its part after scrolling, over the page, and where the part is turned.
- The functions that every host calls, `fl_event`, `fl_frame` and `fl_copied`.

We also pointed at everything on the 21 pages of Flodd's own showcase, once, with Blood 0.0.28. Of what isn't covered by another part, all 1104 parts led to their calls. That isn't one of our tests.

The sample was also built with Blood 0.0.28 and tried in Chrome. On each of its first nine pages we picked a part with a click, and on the first one also with the keys.

## Missing

- Flodd's windows on a desktop and its apps for phones. They need C, Objective-C or Java, which we haven't built.
- What is in `ui.draw`, `ui.space` or a chart, such as one bar or one solid, leads to the whole call.
- `ui.video`, `ui.web_page`, `ui.moving_image` and `ui.native_view` were picked as empty boxes. In a browser their content lies over the app as an element of the page, and we haven't tried to pick through that.
- A call inside another expression gets no number, nor does a function of yours that gives something back without `let`. Its parts lead to the call around it.
- Hot reload with `flodd dev` hasn't been tried.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
