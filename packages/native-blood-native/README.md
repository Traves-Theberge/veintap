# veintap.blood_native

Points at the views of a [blood-native](https://github.com/erkamyaman/blood-native) app by touch and copies where they come from, also for [rubro](https://github.com/caionunespn/rubro) components. Development only.

**It doesn't work in a real app yet.** The project tool of blood-native writes the code that receives touches, and leaves no way in for another listener. [This issue](https://github.com/Traves-Theberge/veintap/issues/4) says what it would need. Until then it runs in the library's own test host, `native.Test`.

## What works

- A small "Veintap" button at the bottom of the screen starts and stops picking.
- A finger on the screen outlines the innermost visible part. Lifting it copies the call with file, line and column, and the calls around it, to the phone's clipboard.
- "Up: copy what is around it" then copies the part around.
- The app gets no touches while picking is on.

The phone reports which view was touched, and the outline is a child of that view. So the two move together. Texts, pictures and controls take no children, and get a tint and a glow.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.25 or 0.0.26 in `~/toolchains`:

```sh
./scripts/blood.sh exec bash packages/native-blood-native/test.sh --show-output
```

This downloads blood-native and rubro to `~/.cache/veintap-native` and runs the tests there. It needs no phone, simulator or SDK.

## In an app

1. Implement `veintap.blood_native.Page<Msg>` for your state, with your own `draw` and `on`.
2. Read your source and wrap the state:

   ```blood
   let source = veintap.native.Source {}
   source.scan("src/main.blood", TEXT, veintap.blood_native.dialect())
   let state = veintap.blood_native.inspect(State {}, move source)
   ```

3. Give the runtime `veintap.blood_native.draw` and `veintap.blood_native.on` in place of yours.
4. Call `veintap.blood_native.step(mut runtime, input)` in place of `runtime.step(input, draw, on)`. This is the step that an app can't take today.

`app/app.blood` and `app/app_tests.blood` show all four.

## Tested

On 29 December 2026, with blood-native `9784cc1` and rubro `025ac71` **as published**, on Linux: 11 of 11 tests pass with Blood 0.0.25 and with 0.0.26.

| Sample | Parts that show | Picked by themselves | Missed |
|---|---|---|---|
| Page with 14 sections, iOS and Android | 150 | 150 | 0 |
| With a sheet and a toast | 161 | 161 | 0 |

Each part has one source line. The only label of a button counts as picked when the button is.

Not on a phone or a simulator. The tests send the touch to a view directly, so these are unknown: which view a phone reports for a point, and how the outline looks to the pixel.

## Missing

- A way in for touches, as above.
- Dragging, picking several elements, comments and menus.
- [bone-native](https://github.com/tuancookiez-hub/bone-native), which has a similar design. There is no adapter for it.
