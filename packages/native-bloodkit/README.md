# bloodkit

Points at a part of a [BloodKit](https://github.com/copey02/bloodkit) app on a Mac and copies the line that made it. It works in the windows of the app, its sheets and its Settings.

BloodKit itself isn't changed. Veintap hears the mouse and the keys before the app does, and asks where things are as VoiceOver does.

## Try it

From the root of this repository, on Linux or in WSL, with Blood in `~/toolchains`:

```sh
./scripts/blood.sh native bloodkit
```

This downloads BloodKit, builds its Blood without its Objective-C, and runs the tests without a window.

On a Mac with Apple silicon and Xcode 27, this builds [our sample](app/draw.blood) as a real app and picks in it. It uses your mouse and keyboard:

```sh
./scripts/tools.sh bloodkit-on-mac /tmp/bloodkit
```

The app stays in `/tmp/bloodkit/bloodkit/build/Greenhouse.app`.

## Add it to your app

Do this in a development copy of your app, never in what you ship. These steps are for an app in `apps/garden` of a workspace that has BloodKit and its `scripts`.

**1. Add the packages.** Put `index`, `term`, `native-core` and `native-bloodkit` of this repository in `packages/` of the copy. Add `packages/index`, `packages/term`, `packages/native-core`, and `adapter`, `marker` and `mac` of `packages/native-bloodkit` to the members in `workspace.blood`. Then add these to your app's `package.blood`, and run `blood pkg lock`:

```blood
Dep { name: "veintap.bloodkit", allow_ffi: true }
Dep { name: "veintap.bloodkit.mac", allow_ffi: true }
```

**2. Number the calls.** BloodKit doesn't know which line made a part. `marker` writes a copy in which each call that draws leaves its number. Give it all files that draw at once: the path to show, the file as you wrote it, and where the marked one goes. No line moves.

```sh
blood run packages/native-bloodkit/marker -- \
  src/draw.blood ../garden/src/draw.blood apps/garden/src/draw.blood
```

**3. Put Veintap in the entry.** BloodKit writes the program around your `draw`. Let it, and then let `marker` add Veintap, with the same files in the same order:

```sh
scripts/gen-entry.sh apps/garden garden Garden com.example.garden
blood run packages/native-bloodkit/marker -- \
  --entry apps/garden/src/bk_entry_gen.blood apps/garden/src/bk_entry_gen.blood \
  src/draw.blood ../garden/src/draw.blood
```

**4. Build with that entry.** With `--app`, BloodKit would write the entry again.

```sh
scripts/build-mac.sh --entry garden.main --name Garden --bundle-id com.example.garden
```

Press **Cmd+Shift+C**, then click a part. The arrow keys go to the part around it, inside it or beside it, **Return** copies, and **Esc** stops. The wheel still scrolls. The text goes on the clipboard by itself.

After a change, do steps 2 to 4 again.

## Tested

With BloodKit `804e6f0`, of version 0.7.0, and Blood 0.0.25 to 0.0.29:

- **Without a window,** on Linux. The tests use a sample with every public component, and BloodKit's own layout. Each part must lead to its line, which the tests find without Veintap. They also check that BloodKit gets the plan that your app made, without a number in it.
- **In a real Mac app,** on macOS 27. The same sample is built with BloodKit's own scripts. The test points at 199 parts on its 27 pages and windows, clicks, and reads the clipboard. It also takes one with the up arrow and Return.

CI runs the second for a change to this adapter, [apart from the rest](../../.github/workflows/bloodkit-mac.yml).

`app/picks.txt` lists each part and its line. BloodKit changes daily, so a newer one may need a newer adapter.

## Missing

- On the Mac, Esc and the other arrows, and the wheel while Veintap is on, were not tried.
- iPhone and iPad. BloodKit's web prototypes. A Mac with an Intel processor, which BloodKit doesn't support either.
- A call that only changes another part leads to that part: the title, icon or cell of a row, what stands on a card of a grid, the words of a header or a player, and `card`, `hstack` and `vstack`.
- Menus, their options and the keys for them: a menu that is open gets the mouse itself. `cancel` in a sheet, and the buttons to edit or remove a queued message, lead to the sheet and the message.
- A picture without a description has no place of its own. Veintap takes the space between its neighbours. We tested that without a window only.
- A shape in a canvas is found by a text, a region or a description in the same canvas. Without any of them, none of its parts can be picked.
- Two windows of the same size share what was drawn last in either.
- Two parts with the same words and no id, one of which isn't on the screen, may not be found.
- A function of yours that `needs` a service, and one that you pass on as a value, aren't numbered. What is drawn in them is.
- A call isn't numbered if something has to be done about its failure and its arguments hold `?`, `return`, `break`, `continue` or `fail`. What is drawn in it is.
- A file in which a bracket or a text isn't closed is left without numbers, and `marker` names it.
- Selecting several parts, dragging and comments, which Veintap has on web pages and in `ui` apps.
