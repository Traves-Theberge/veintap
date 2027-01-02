# The picker in Vein UI

An app hands [Vein UI](https://github.com/pyro-swift/vein-ui) a tree of nodes, and the engine keeps its scene to itself. So the picker goes into a copy of the engine. For development only: don't ship it.

`veintap dev` does this. [The guide](../../../../docs/guide.md#an-app-with-vein-ui) says how, and what a loop of your own needs.

To do it without the command:

1. In a copy of your workspace, run `add-vein-ui` on the engine's folder. It stops if the engine isn't as it knows it, which is commit `53584d2`.

   ```sh
   ./scripts/tools.sh add-vein-ui path/to/engine
   ```

2. Add Veintap's packages `veintap`, `veintap.index` and `veintap.overlay` to that workspace. They have to be built against the same `ui` as the engine, which [`veintap.fit`](../../../../tools/fit) makes them fit.
3. Hand the tree a picker once, with the index of your source:

   ```blood
   let index = veintap.index.Index {}
   veintap.index.scan("app.blood", SOURCE, mut index)
   tree.inspect(veintap.overlay.Grab.new(move index, veintap.overlay.Options {}))
   ```

4. After each poll of your window, let the picker hear the events first. What is left is for the tree:

   ```blood
   count = tree.hear_all(window, mut events, count)
   ```

   It also writes what was copied to the clipboard. Without a `ui.Window`, `tree.hear(event)` says whether the picker took an event, and `tree.take_copy()` gives what was copied.

Your app then draws frames as it did, with `step_frame`.

`add-vein-ui` leaves Vein UI's own sessions as they are. `veintap dev` sets them up too.

We test it in a tree without a window, in a browser with Blood's own surface, and, as `veintap dev` sets it up, in windows of Vein UI's own on Linux, macOS and Windows: `./scripts/tools.sh vein-ui-window linux|mac|windows`. That builds and runs the library's native code, and the last two use your mouse and keyboard.
