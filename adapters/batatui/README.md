# veintap.batatui

The picker for terminal apps made with [batatui](https://github.com/orhun/batatui): point at a part of the app, click, and paste its source into your coding agent. Use it in development builds only.

## Try it

```bash
./scripts/tools.sh try-terminal batatui
```

Press Ctrl+G, click something, and paste. `q` quits.

## Use it in an app

`veintap init my-app` once, and then `veintap start my-app`. Your source stays as it is: the picker goes into the development copy, in place of `batatui.run_app`, and is built with the batatui that your app names.

## Add it by hand

To set the picker's options, or to copy from inside tmux. The picker is then in your own source, so take it out before you publish.

1. Add the package beside batatui in your app's `package.blood`:

   ```blood
   Dep {
       name: "veintap.batatui"
       source: .Git {
           url: "https://github.com/Traves-Theberge/veintap.git"
           rev: "<a commit of Veintap>"
           path: "adapters/batatui"
       }
       caps: [.Clock, .Stdio, .Tty]
       allow_ffi: true
   }
   ```

   `caps` and `allow_ffi` let the picker read the keys and the mouse and draw, as batatui's own loop does.

2. Call `veintap.batatui.run_app` where you called `batatui.run_app`. It takes the same arguments.
3. Make a development copy of the app, and build and run it in `my-app-dev`:

   ```bash
   veintap dev my-app
   ```

The controls are those of [`veintap.tui`](../../packages/tui/README.md). To copy from inside tmux, call `veintap.batatui.run_app_with(veintap.term.Options {}, true, mut app, options)` instead.

While you pick, the app gets no ticks and no keys.

## Tested

On 31 December 2026 and 1 January 2027, with batatui `95bb3ad` as published, on Linux with Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30: 16 of 16 tests, and 4 of 4 in tmux, with full-screen and inline apps.

```bash
./scripts/blood.sh terminal batatui
./scripts/blood.sh terminal batatui terminal
```
