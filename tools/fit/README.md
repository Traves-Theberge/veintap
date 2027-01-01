# veintap.fit

Some libraries bring their own copy of Blood's `ui`. This package fits the picker to that copy: it takes out what an older `ui` doesn't have, and puts the picker in the library's own window runner or engine.

`veintap dev` uses it, and so do the tests in `tools`, so both build the same picker.

| Function | What it does |
| --- | --- |
| `Ui.of` | Takes the source files of a `ui` |
| `Ui.missing` | Names what the picker needs and this `ui` lacks. When it is empty, the picker fits |
| `Ui.fit` | Gives a file of `veintap.veintap` or `veintap.overlay` back as this `ui` needs it |
| `own_deps` | Makes a `package.blood` take `ui` from its own workspace in place of Blood's |
| `fit_engine`, `engine_deps`, `engine_file` | Put the picker in the engine of pyro-swift's Vein UI. `fit_engine` gives nothing back for an engine that it doesn't know |
| `host_of`, `Host.fit` | Put the picker in the sessions that open Vein UI's own windows. `Host.fit` gives nothing back for one that it doesn't know |
| `with_kept`, `names_overlay` | Make the lines that an app keeps for its copy, after `// veintap: `, code |
| `fit_runner` | Puts the picker in a library's `ui.app.Runner`. It gives nothing back for a runner that it doesn't know |

It only changes text: it asks for no capabilities and has no dependencies. It is in `tools` because that is a workspace of its own, and Blood takes no member from outside a workspace.
