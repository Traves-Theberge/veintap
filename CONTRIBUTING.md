# Contributing

Bugs, ideas and missing libraries go in [the issues](https://github.com/Traves-Theberge/veintap/issues/new/choose). For a larger change, please open an issue before you write it.

## Set up

Veintap supports Blood 0.0.25 and every newer version from the same source, and has no workarounds for older ones. CI tests them all. You need Linux or WSL for all of the tests, or macOS or Windows itself for the first three commands below, with [Blood](https://github.com/anomalyco/blood) 0.0.25 or newer, Clang, `wasm-ld` and rsync. The browser tests also need Node.js, Chrome and [Playwright](https://playwright.dev).

## Check a change

From the repo's folder:

```bash
blood test
blood check
blood lint
```

Blood can't build on a Windows disk. If your clone is under `/mnt/c`, use `scripts/blood.sh`, which works on a copy on the Linux disk. That script is for Linux and WSL; on macOS and Windows itself, run `blood` as above. It looks for Blood in `~/toolchains/blood-0.0.28`, the version that `workspace.blood` is pinned to, or for the one in `BLOOD_VERSION`. The copy is pinned to that version. Both scripts only build and start the program in `tools/`, which does the work, so change it there:

```bash
./scripts/blood.sh test
./scripts/blood.sh check
./scripts/blood.sh lint
```

The picker's browser tests need the picker built first. `PLAYWRIGHT` is the folder of `playwright-core`:

```bash
./scripts/blood.sh build veintap.web.root -o target/veintap.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
PLAYWRIGHT=/path/to/playwright-core node packages/web/test/browser.mjs
```

The terminal pickers are tested in tmux:

```bash
./scripts/blood.sh exec bash packages/tui/test.sh terminal
./scripts/blood.sh exec bash packages/eddatui/test.sh terminal
./scripts/blood.sh exec bash adapters/batatui/test.sh terminal
```

The setup of apps made with `ui` is tested with Blood's own browser example. `BLOOD_REPO` is a checkout of Blood v0.0.28:

```bash
BLOOD_REPO=/path/to/blood ./scripts/blood.sh exec bash tests/ui/build.sh
CHROME=/path/to/chrome ./scripts/blood.sh exec bash tests/ui/browser.sh
```

The adapters for libraries with a renderer of their own each have a test, which downloads the library:

```bash
./scripts/blood.sh exec bash packages/native-vein/test.sh
./scripts/blood.sh exec bash packages/native-ichor/test.sh
./scripts/blood.sh exec bash packages/native-blood-native/test.sh
./scripts/blood.sh exec bash packages/native-bloodcell/test.sh
./scripts/blood.sh exec bash packages/native-hemlock/test.sh
./scripts/blood.sh exec bash packages/native-zrowui/test.sh    # Blood 0.0.28
```

CI also picks in real windows, on Linux under X11 and Wayland, on macOS and on Windows. The scripts are in [`tests/screen`](tests/screen), and the first lines of each say what it needs. Those for macOS and Windows use your mouse and keyboard. A change to the adapter for Vein is also tried in [a real Mac app](packages/native-vein/README.md#try-it).

The site builds to `dist/site`:

```bash
bash site/build.sh
```

## Before you open a pull request

- Add a test that fails without your change.
- If you change how elements are picked or named, also test the libraries, one at a time: `./scripts/blood.sh exec bash packages/compat/test.sh hero`. [What each one tests](packages/compat/README.md). The [Libraries workflow](.github/workflows/libraries.yml) tests every library, sample and picker on every supported Blood, each week and when it is started by hand: `gh workflow run libraries.yml --ref BRANCH`.
- If people will notice the change, add a line to [the changelog](CHANGELOG.md) under "Unreleased".
- Write it in Blood where Blood can do it.
- Don't copy code from a library that has no licence.
