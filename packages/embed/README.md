# veintap.embed

For a program that shows a Blood app and has a picker of its own, such as an app builder with a preview. It says where the element that someone picked is written:

    [<button>Find the sun</button> in app.controls (at app/app.blood:217:9)]
      in app.controls "search" (at app/app.blood:213:5)
      in app.draw controls(..) (at app/app.blood:180:9)

The app needs no marks and no development copy. All it takes is that each element on the page tells its key, as `data-key` for example, and that you have the source it was built from.

## Use

**1. Describe the view layer**, once: which methods draw an element, and where the key stands among their arguments.

```blood
let dialect = veintap.index.Dialect { view: "vein.View", drawings: [
    veintap.index.Drawing { name: "el", key: 1, nests: true }
    veintap.index.Drawing { name: "text", key: 1 }
    veintap.index.Drawing { name: "button" }
] }
```

**2. Read the source**, again after each change.

```blood
let index = veintap.index.Index {}
veintap.index.scan_with(dialect, "app/app.blood", text, mut index)
```

**3. Ask**, with the keys of the element and of everything around it, outermost first, the function in which drawing starts, and the text of the element.

```blood
let found = veintap.embed.locate(index, "app.draw", ["page", "search", "find"], "Find the sun")
let note = veintap.embed.describe(index, found, "<button>Find the sun</button>", 3)
```

It follows calls of functions that draw, keys such as `"row-$i"`, and keys that a function is given. It asks for no capabilities, so the host reads the files.

## Limits

- Two calls with the same key in the same place, such as in the two halves of an `if`, fit equally well. The text decides if only one of them spells it out; otherwise `Located.places` has both, and `describe` says so.
- An element that isn't in the source, such as one in ready-made markup, gets the nearest one around it. `Located.missing` says how many keys were left.
- The source must be the one that the app was built from. After an edit, the lines are those of the new source.
- What is shown in `describe` comes from the running app. Clean and shorten it first: it ends up in a prompt.
