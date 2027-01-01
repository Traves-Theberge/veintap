# veintap.index

Reads Blood source and finds every call that draws something: its file, line and column, its key, and the function that it is in. The other packages look up in this index where an element was written.

```blood
let index = veintap.index.Index {}
veintap.index.scan("app/app.blood", text, mut index)
let saved = veintap.index.encode(index)
```

| Function | What it does |
| --- | --- |
| `scan` | Adds the calls of a file of your app |
| `scan_library` | The same for a file of a library that the app draws with |
| `scan_with` | The same for a view layer that Veintap doesn't know, once you [describe its methods](../embed/README.md) |
| `encode`, `decode` | Turn an index into text and back. `veintap index` writes that text |
| `instrument` | Gives the source back with `data-veintap` on each web element that can take it. No line moves |

It asks for no capabilities and has no dependencies. Whoever calls it reads the files.
