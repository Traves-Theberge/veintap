# The picker in Vein UI

An app hands [Vein UI](https://github.com/pyro-swift/vein-ui) a tree of nodes, and the engine keeps its scene to itself. So the picker goes into a copy of the engine. For development only: don't ship it.

`veintap dev` does this. [The guide](../../../../docs/guide.md#an-app-with-vein-ui) says what is left for you to do.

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

4. Give each event of your host to the picker first, and put what it copied on the clipboard:

   ```blood
   if !tree.hear(event) { /* tree.input(..), as before */ }
   if tree.take_copy() is .Some(text) { /* write it to the clipboard */ }
   ```

Your app then draws frames as it did, with `step_frame`.

We test it in a tree without a window, and in a browser with Blood's own surface. It hasn't been tried in Vein UI's own hosts for Linux, macOS and Windows.
