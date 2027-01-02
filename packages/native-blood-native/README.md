# veintap.blood_native

Points at the views of a [blood-native](https://github.com/erkamyaman/blood-native) app by touch and copies where they come from, also for [rubro](https://github.com/caionunespn/rubro) components. Development only.

**It works in an app that blood-native's own tool builds, but not on a phone yet that we know of.** It needs [our update to blood-native](https://github.com/erkamyaman/blood-native/pull/268), which its author has merged. We tried it on the phone that blood-native's tests imitate, and not on a real one.

## What works

- A small "Veintap" button at the bottom of the screen starts and stops picking.
- A finger on the screen outlines the innermost visible part. Lifting it copies the call with file, line and column, and the calls around it, to the phone's clipboard.
- "Up: copy what is around it" then copies the part around.
- The app gets no touches while picking is on.

The phone reports which view was touched, and the outline is a child of that view. So the two move together. Texts, pictures and controls take no children, and get a tint and a glow.

## Try it

From the root of this repository, on Linux or in WSL, with Blood 0.0.30 in `~/toolchains`, or the version in `BLOOD_VERSION`:

```sh
./scripts/blood.sh native blood-native --show-output
```

This downloads blood-native and rubro to `~/.cache/veintap-native` and runs the tests there. It needs no phone, simulator or SDK.

## In an app

Do this in a copy of your app, so that what you publish has nothing of Veintap. The package of your sources must be called `app`, as in a new project.

1. Copy the picker into your sources, with the files that you want to pick in. Run this again after you change them, because the copy names their lines:

   ```sh
   ./scripts/tools.sh add-blood-native /path/to/your/app src/main.blood
   ```

2. Give your state the picker, and take away its `@derive(Eq, std.Json)`. The app then starts fresh after a hot reload.

   ```blood
   pub struct State {
       pub picker: app.veintap.native.Picker
       // what you have
   }
   ```

3. Copy [`phone/picker.blood`](phone/picker.blood) to `src/`. It connects your `draw` and `on`, starts the picker in `init`, and hears each touch in `step`. If you have an `init` of your own, put both together.

For copies on the phone, the app needs `expo-clipboard`, as for blood-native's own `cmds.copy_text`.

`./scripts/tools.sh on-phone CHECKOUT` does these steps to the app that blood-native starts a new project with, builds it and taps it. If you make the runtime yourself, `app/app.blood` and `app/app_tests.blood` show the shorter way, with `veintap.blood_native.inspect`.

## Tested

On 31 December 2026 and 1 January 2027, with blood-native `9784cc1` and rubro `025ac71` **as published**, on Linux: 11 of 11 tests pass with Blood 0.0.25, 0.0.26, 0.0.27, 0.0.28, 0.0.29 and 0.0.30.

In an app built with our update to blood-native, on Blood 0.0.25, 3 of 3 tests pass: the app works as before, and a touch on its button or on a text copies the line, without the app getting the touch.

| Sample | Parts that show | Picked by themselves | Missed |
|---|---|---|---|
| Page with 14 sections, iOS and Android | 150 | 150 | 0 |
| With a sheet and a toast | 161 | 161 | 0 |

Each part has one source line. The only label of a button counts as picked when the button is.

Not on a phone or a simulator. The tests send the touch to a view directly, so these are unknown: which view a phone reports for a point, and how the outline looks to the pixel.

## Missing

- A try on a real phone.
- Dragging, picking several elements, comments and menus.
- [bone-native](https://github.com/tuancookiez-hub/bone-native), which has a similar design. There is no adapter for it.
