# veintap.eddatui

The picker for terminal apps made with [eddacraft-tui](https://github.com/eddacraft/eddacraft-tui-blood), and for others with their own loop around a `terminal.Screen`. Use it in development builds only.

## Try it

```bash
./scripts/tools.sh try-terminal eddatui
```

## Use it in an app

`veintap init my-app` once, and then `veintap start my-app`. Your source stays as it is: the picker goes into the development copy. Your loop has to have [the usual shape](../../docs/guide.md#terminal-apps).

## Add it by hand

For another loop, or to set the picker's options. The picker is then in your own source, so take it out before you publish.

Add the package as [`veintap.tui`](../tui/README.md) shows, with `veintap.eddatui` and `packages/eddatui`. Then keep a picker beside your screen, and call it where you called the screen:

```blood
let picker = veintap.eddatui.picker()

picker.present(mut screen, revision)       // was screen.present(revision)
picker.wait_deadline(screen, deadline)     // was screen.wait_deadline(deadline)
picker.read_event(mut screen, bytes)       // was screen.read_event(bytes)
```

Make a development copy of the app with `veintap dev my-app`, and build and run `my-app-dev`. The controls are those of `veintap.tui`.
