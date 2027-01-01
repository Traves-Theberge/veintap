# veintap.cli

The `veintap` program. [Install it](../../README.md), then make a development copy of your app and build that one:

```sh
veintap dev myapp
```

| Command | What it does |
| --- | --- |
| `veintap dev DIR` | Makes a copy in `DIR-dev` whose elements say where they were written, with the picker in it. `DIR` is never changed |
| `veintap index DIR` | Writes an index of every call that draws something |
| `veintap serve DIR` | Shows a built site at <http://localhost:8000>, for this computer only |
| `veintap help` | Shows every option |

An app can bring its own `ui`, as one with nako-ui or Vein UI does. `dev` then builds the picker with that one, through [`veintap.fit`](../../tools/fit).

[The guide](../../docs/guide.md) says how to use it with each library.

It is pure Blood without native code. `index` and `dev` read and write files, and only `serve` listens on the network.
