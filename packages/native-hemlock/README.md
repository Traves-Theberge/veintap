# Hemlock

Tests Veintap on the desktop part of [hemlock](https://github.com/lpturmel/hemlock). There is nothing to add to an app here.

Hemlock's desktop part draws through Blood's `ui`, so the ordinary [overlay](../overlay/README.md) works with it and needs no adapter. A click on something in a list copies the app's own call. Blank space in a row and the parts of the search box lead to the call of the component.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.28 in `~/toolchains`, or the version in `BLOOD_VERSION`:

```sh
./scripts/blood.sh exec bash packages/native-hemlock/test.sh --show-output
```

This downloads hemlock, makes the changed copy in `~/.cache/veintap-native/hemlock`, and runs the tests there. No window opens.

Hemlock has no licence. So none of its code is in this repository, and the tests download it for your own use.

## Tested

On 30 December 2026, with hemlock `7eccfa0` as a **changed copy**, on Linux: 3 of 3 tests pass with Blood 0.0.25, 0.0.26, 0.0.27 and 0.0.28. The outline is 0.0 px off a list row through 60 frames of scrolling and layout shifts.

Tested without a window, on `ui`'s own test surface. In the copy, `patch.sh` removes the functions that hemlock exports to C, because those need a permission that we haven't given. So hemlock as published isn't tested.

## Missing

- `hemlock.core` and the macOS parts, which draw by themselves. Their elements have no names or parents, so Veintap can't point at them.
- When a function of your own draws the content of a row, the copied text has the right line first, but also names the list as a second possible place.
- Of the desktop part, only the list and the search box are tested.
