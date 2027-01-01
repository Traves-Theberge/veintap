# Serum, by VM451

Points at a part of a [Serum](https://github.com/VM451/serum) app in the browser, and copies the line that made it. This is not about [SerumUI](https://github.com/rishabhx29/serumui), which draws with `ui`.

A Serum app builds a tree of nodes in Blood, and a host for each platform shows them. Veintap works in the web host, `adapters/web`. `veintap dev` sets it up, so there is nothing to add by hand.

## Use it

Your app is in a checkout of Serum, where `serum new` puts it. From the folder that holds the checkout, with `myapp` as your app:

```sh
veintap dev serum
cd serum-dev
blood pkg lock
mkdir -p adapters/web/dist
blood build myapp.abi --target wasm32-unknown-unknown --emit cdylib -o adapters/web/dist/serum.wasm
veintap serve adapters/web
```

Open <http://localhost:8000>, hold **Ctrl+C** or **Cmd+C**, and click a part:

```txt
[<button class="serum-btn serum-role-primary serum-emphasis-normal">Book</button> in ward.today (at apps/ward/app/view.blood:54:9)]
  in ward.today <div> (at apps/ward/app/view.blood:57:15)
  in ward.today <div> (at apps/ward/app/view.blood:59:5)
```

The keys, the toolbar and the comments are those of [the web picker](../web/README.md). `serum.reference.abi` is the app that Serum itself comes with. Your own checkout isn't changed. Build what you ship from that, never from the copy.

## How it works

A node has an id, but the page shows it only for some kinds, a helper can be given it, and two calls in an `if` can share one. So each call gets a mark with its place:

```blood
kids.push({ let veintap_node = serum.core.text("title", "Today", .Title); veintap_node.props.add_str("veintap", "app/view.blood:12:15|app.view"); veintap_node })
```

- It is a plain block, not a function. So the call can still move values, fail with `?` and return early, also in your own helper functions. No line moves.
- Serum's core passes on properties that it doesn't know. Ids, events and snapshots stay as they are.
- The web host refuses such properties, and doesn't show nodes on the page. So three lines of the copy's `renderer.js` and `validate.js` are changed, and `renderer.js` gets two small functions that put the place in `data-veintap`, where the web picker looks.

If you changed those lines in your host, `veintap dev` says so and marks nothing of Serum. The page still opens.

[`veintap.embed`](../embed/README.md) finds a source from keys, without marks. It doesn't fit here: most elements on Serum's page have no id, and a Serum app has no view for it to follow.

## Tested

With Serum `71b3371`, and Blood 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30. Serum's `abi` doesn't build with 0.0.25.

- `./scripts/blood.sh native serum` makes a copy of [a sample](app) with all 21 kinds of node and all 23 functions that give one. Each node that the host gets has the place of its call.
- `./scripts/blood.sh sites serum` picks in that sample in Chrome, and in Serum's own example on each of its four screens.

## Missing

- A `spacer` has no height on Serum's page, so there is nothing to point at.
- Rows of a list, items of a navigation, options of a picker and the buttons of a dialog lead to the call of the whole list, navigation, picker or dialog. They are no nodes of their own.
- The buttons that the host adds, such as "Inspect", lead to the part around them.
- A call through a variable, such as `let make = serum.core.text`, and nodes that a library outside the folder makes, lead to the part around them.
- A copied text names the function that has the call, not who called that function.
- In the copy, the host's "Inspect" also shows the places.
- The hosts for macOS, iOS, Windows, Linux and Android.
- When a text field gets the focus, Serum's page draws again without end and stops answering. That is so without Veintap too, with Serum `71b3371`. Picking a field works, because the page doesn't hear that click.
