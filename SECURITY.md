# Security

Please don't report a vulnerability in a public issue. [Report it privately](https://github.com/Traves-Theberge/veintap/security/advisories/new) instead, with the steps to repeat it and the commit you used.

Only the newest commit on `main` gets fixes.

## What Veintap does with your code

- The picker sends nothing anywhere. It writes what you pick to your clipboard. On web pages, your comments stay in the tab's storage until you close the tab.
- A development copy made by `veintap dev` holds the paths and line numbers of your source, and the picker. Don't publish it. Build production from your own source.

## What a scanner will find

A scan of this repository reports the following. Each is there for a reason:

- **It starts other programs.** `veintap` and the tools behind `scripts/` start the Blood compiler, Git, a browser and your editor. Each gets its arguments as a list: no shell reads them.
- **Packages have `ffi`, or allow it for others.** Blood's own `ui` needs it on a web page, and so do the libraries that we support.
- **The terminal packages use `std.os.Libc`.** Blood's `terminal` and batatui ask for it to read the keys.
- **Windows of some libraries need `std.Unsafe`,** such as [spectrin's](packages/native-spectrin/README.md), to call the system's graphics. Veintap's own code doesn't use it.
- **A test app's dependency may use the network, files and programs.** That is [VeinJs](packages/compat/veinjs), which has a web server. Only the tests build it. They also build [Lyn](packages/compat/lyn), whose server is C, and run both in a sandbox without a network.
