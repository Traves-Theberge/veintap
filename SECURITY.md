# Security

Please don't report a vulnerability in a public issue. [Report it privately](https://github.com/Traves-Theberge/veintap/security/advisories/new) instead, with the steps to repeat it and the commit you used.

Only the newest commit on `main` gets fixes.

## What Veintap does with your code

- The picker sends nothing anywhere. It writes what you pick to your clipboard.
- A copy made by `veintap instrument` holds the paths and line numbers of your source, and the picker. Don't publish it. Build production from your own source.
