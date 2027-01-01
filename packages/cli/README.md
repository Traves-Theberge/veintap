# veintap.cli

The `veintap` program. [Install it](../../README.md), then set your project up once, and start it:

```sh
veintap init myapp
veintap start myapp
```

| Command | What it does |
| --- | --- |
| `veintap init DIR` | Remembers in `DIR/.veintap` how to build and show the project |
| `veintap start DIR` | Builds and shows its development copy, and again after each edit |
| `veintap dev DIR` | Makes a copy in `DIR-dev` whose elements say where they were written, with the picker in it. `DIR` is never changed |
| `veintap index DIR` | Writes an index of every call that draws something |
| `veintap serve DIR` | Shows a built site at <http://localhost:8000>, for this computer only |
| `veintap help` | Shows every option |

An app can bring its own `ui`, as one with nako-ui or Vein UI does. `dev` then builds the picker with that one, through [`veintap.fit`](../../tools/fit).

[The guide](../../docs/guide.md) says how to use it with each library.

It is pure Blood without native code. `index` and `dev` read and write files, `start` also runs the commands in `.veintap`, and only `serve`, which `start` uses, listens on the network, for this computer.
