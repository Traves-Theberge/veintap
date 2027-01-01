# veintap.term

What the terminal pickers share: the toolbar, the labels and the menu, which part is under the pointer, and the text that is copied. It only decides what to draw and never touches the terminal.

To use Veintap in a terminal app, take the package for its library instead:

- [`veintap.tui`](../tui/README.md)
- [`veintap.eddatui`](../eddatui/README.md)
- [`veintap.batatui`](../../adapters/batatui/README.md)

For a library of your own, this is the way through it:

1. Make a `Frame` with a `Node` for each part on the screen, and call `seal`.
2. Give it to the `Picker` with `show`, and each key and movement of the pointer with `input`.
3. Draw what `patches` says over your app.
4. When `take_copy` has a text, put it on the clipboard.

It asks for no capabilities.
