# Contributing

Bugs, ideas and missing libraries go in [the issues](https://github.com/Traves-Theberge/veintap/issues/new/choose). For a larger change, please open an issue before you write it.

## Set up

Veintap supports Blood 0.0.25 and every newer version from the same source, and has no workarounds for older ones. CI tests them all. You need Linux or WSL for all of the tests, or macOS or Windows itself for the first three commands below, with [Blood](https://github.com/anomalyco/blood) 0.0.25 or newer, Clang, `wasm-ld` and rsync. The browser tests also need Chrome.

## Check a change

From the repo's folder:

```bash
blood test
blood check
blood lint
```

Blood can't build on a Windows disk. If your clone is under `/mnt/c`, use `scripts/blood.sh`, which works on a copy on the Linux disk. That script is for Linux and WSL; on macOS and Windows itself, run `blood` as above. It looks for Blood in `~/toolchains/blood-0.0.30`, the version that `workspace.blood` is pinned to, or for the one in `BLOOD_VERSION`. The copy is pinned to that version. `blood.sh`, and `tools.sh` below, only build and start the program in `tools/`, which does the work, so change it there:

```bash
./scripts/blood.sh pkg lock    # the first time, and after a change of the dependencies
./scripts/blood.sh test
./scripts/blood.sh check
./scripts/blood.sh lint
```

The web picker is tested in Chrome:

```bash
CHROME=/path/to/chrome ./scripts/blood.sh web
```

The terminal pickers are tested in tmux:

```bash
./scripts/blood.sh terminal tui terminal
./scripts/blood.sh terminal eddatui terminal
./scripts/blood.sh terminal batatui terminal
```

The setup of web sites is tested as [the guide](docs/guide.md) says it, and with libraries that have page files of their own:

```bash
CHROME=/path/to/chrome ./scripts/blood.sh sites guide
CHROME=/path/to/chrome ./scripts/blood.sh sites blood_clot    # or: oxy_webview, veinjs, lyn, zrowui, mayil, serum, nako, vein_ui
```

Lyn's server is C and needs the headers of SQLite, such as Ubuntu's `libsqlite3-dev`.

The setup of apps made with `ui` is tested with Blood's own browser example, which is downloaded:

```bash
./scripts/blood.sh ui page
CHROME=/path/to/chrome ./scripts/blood.sh ui chrome
```

The picker for `ui` apps is also tested in a page of its own, and in [the samples](examples/README.md):

```bash
CHROME=/path/to/chrome ./scripts/blood.sh overlay
./scripts/blood.sh sample ui_kit
CHROME=/path/to/chrome ./scripts/blood.sh try-sample ui_kit
```

[`veintap.page`](packages/page) is tested in Chrome too:

```bash
CHROME=/path/to/chrome ./scripts/blood.sh page
```

The adapters for libraries with a renderer of their own each have a test, which downloads the library:

```bash
./scripts/blood.sh native vein
./scripts/blood.sh native ichor
./scripts/blood.sh native blood-native
./scripts/blood.sh native bloodcell
./scripts/blood.sh native hemlock
./scripts/blood.sh native zrowui    # Blood 0.0.28 or newer
./scripts/blood.sh native hemoui    # Blood 0.0.26 or newer
./scripts/blood.sh native spectrin
./scripts/blood.sh native mayil
./scripts/blood.sh native flodd     # Blood 0.0.26 or newer
./scripts/blood.sh native serum     # Blood 0.0.26 or newer
./scripts/blood.sh native bloodkit
```

CI also picks in real windows, on Linux under X11 and Wayland, on macOS and on Windows. On macOS and Windows a pull request is tried with the oldest and the newest Blood, and `main` with every version. `./scripts/tools.sh screen-apps` builds the apps, and `./scripts/tools.sh screen x11|wayland|mac|windows FOLDER` picks in them. [`tools/screen.blood`](tools/screen.blood) says what each needs. Those for macOS and Windows use your mouse and keyboard. A change to the adapter for Vein is also tried in [a real Mac app](packages/native-vein/README.md#try-it), and so is one to [that for BloodKit](packages/native-bloodkit/README.md#try-it).

The site builds to `dist/site`:

```bash
./scripts/blood.sh site
CHROME=/path/to/chrome ./scripts/blood.sh site-tests    # uses it as a visitor would
```

## Before you open a pull request

- Add a test that fails without your change.
- If you change how elements are picked or named, also test the libraries, one at a time: `./scripts/blood.sh compat hero`. [What each one tests](packages/compat/README.md). The [Libraries workflow](.github/workflows/libraries.yml) tests every library, sample and picker on every supported Blood, each week and when it is started by hand: `gh workflow run libraries.yml --ref BRANCH`.
- If people will notice the change, add a line to [the changelog](CHANGELOG.md) under "Unreleased".
- Write it in Blood where Blood can do it.
- Don't copy code from a library that has no licence.
