# veintap.tui

The picker for terminal apps made with `tui`: point at a part of the app, click, and paste its source into your coding agent. Use it in development builds only.

## Try it

```bash
./scripts/tools.sh try-terminal tui
```

Press Ctrl+G, click something, and paste. `q` quits.

## Use it in an app

`veintap init my-app` once, and then `veintap start my-app`. Your source stays as it is: the picker goes into the development copy, in place of `tui.run`.

## Add it by hand

For an app with a loop of its own, or to set the picker's options. The picker is then in your own source, so take it out before you publish.

1. Add the packages to your app's `package.blood`:

   ```blood
   Dep {
       name: "veintap.tui"
       source: .Git {
           url: "https://github.com/Traves-Theberge/veintap.git"
           rev: "<a commit of Veintap>"
           path: "packages/tui"
       }
       caps: [.Env]
       allow_ffi: true
   }
   ```

   `allow_ffi` is for Blood's own terminal calls, which `tui` needs too.

2. Call `veintap.tui.run` where you called `tui.run`. It takes the same arguments.
3. Make a development copy of the app, and build and run it in `my-app-dev`:

   ```bash
   veintap dev my-app
   ```

## Controls

| Do | Result |
| --- | --- |
| **Ctrl+G**, or click the toolbar | Start or stop picking. Ctrl+C can't do it, because it quits terminal apps |
| Click | Copy the part |
| **Shift** + click | Choose several; **Enter** ends the choosing |
| **Enter** | Add a comment for your agent |
| Right-click | Open the menu |
| Arrow keys | Move to the parent, child or neighbour |
| **Esc** | Go back, then stop |
| Drag the toolbar | Move it to another place |

The toolbar needs a window of at least 24 by 6 cells, and clicks reach it only while the app listens to the mouse. To leave it out, or the blood that runs down when picking starts, call `veintap.tui.run_with` with `veintap.term.Options { toolbar: false, motion: false }`.

While you pick, the app stands still. The copy goes through the terminal, so your terminal must allow programs to write the clipboard (OSC 52). In tmux, turn on `set-clipboard` or `allow-passthrough`.
