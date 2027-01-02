# veintap.native

What the adapters for UI libraries that don't draw through Blood's `ui` have in common. It is for writing an adapter, not for use in an app. Development only.

It holds four things:

- **`Source`** reads an app's source and finds the calls that declare elements. A `Dialect` says what the library's view and methods are called.
- **`Shot`** is one drawn frame: each element with its place, its parent and the calls that could have made it. `finish` rules out the calls that don't fit. `pick` finds the innermost visible part at a point, `neighbour` steps to the part around it, in it or beside it, and `survey` counts which visible parts can be picked.
- **`Picker`** hears the pointer and keys, and says what to outline and copy. It draws nothing. What it copies is worded by [`veintap.term`](../term), as in the terminal pickers.
- **`marked`** writes a development copy of a source in which each call notes its number, for libraries that don't say which call made an element. Vein's and BloodKit's adapters use it.

```blood
let source = veintap.native.Source {}
source.scan("src/app.blood", TEXT, veintap.native.Dialect { views: ["native.View"] })
let picker = veintap.native.Picker.new(move source)
```

It doesn't need Blood's `ui`, because an app with windows of its own can't be linked with it. Places are `veintap.native.Rect`.

An adapter turns each frame into a `Shot`, passes events to `Picker.hear`, draws `Picker.mark` and hands `Picker.take_copy` to the clipboard.

## Used by

| Adapter | Library |
|---|---|
| [native-ichor](../native-ichor/README.md) | ichor, by pc-style |
| [native-blood-native](../native-blood-native/README.md) | blood-native, with rubro |
| [native-bloodcell](../native-bloodcell/README.md) | bloodcell, which only uses `Source` and `Shot` |
| [native-vein](../native-vein/README.md) | Vein, by atresnjo. It rules out calls itself, and uses `Shot.agree` in place of `finish` |
| [native-zrowui](../native-zrowui/README.md) | ZrowUI |
| [native-hemoui](../native-hemoui/README.md) | HemoUI |
| [native-spectrin](../native-spectrin/README.md) | Spectrin |
| [native-mayil](../native-mayil/README.md) | Mayil |
| [native-flodd](../native-flodd/README.md) | Flodd |
| [native-serum](../native-serum/README.md) | Serum, by VM451. It only uses `Tokens` |
| [native-bloodkit](../native-bloodkit/README.md) | BloodKit, on a Mac |

## Tested

Through those adapters, with Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30 on Linux, and through Vein's and BloodKit's in real Mac apps. It has no tests of its own.

`./scripts/tools.sh fetch URL REVISION` downloads a library at a fixed commit, as their tests do. It needs git and a network the first time, and runs nothing from the library.

## Missing

The toolbar, menus, comments, dragging and picking several elements. Those are in [`veintap.overlay`](../overlay/README.md), which only works where the library draws through `ui`.
