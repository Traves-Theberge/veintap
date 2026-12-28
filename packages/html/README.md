# veintap.html

Marks the elements of `.html` files for the web picker. `veintap instrument` uses it for each `.html` file it copies:

    <button data-veintap="board/board.html:5:5|board.Board" class="add" (click)="add()">

| File | Read as | Owner |
|---|---|---|
| `x/x.html` beside an `x/x.blood` with a `pub struct` | a [blood-clot](https://github.com/ChandlerBaskins/blood-clot) template: `{{ }}` and `@if (..)` are skipped | the struct, such as `board.Board` |
| any other, such as the page of an [Oxy](https://github.com/mysbryce/oxy) webview app | HTML, as a browser reads it | the `id` of the enclosing `<template>`, else the file's name |

Only the attribute is added, and no line moves. Files that aren't UTF-8 are copied as they are.

## Use

- **blood-clot:** run its `webc` and `blood build` in the instrumented copy, not in the source.
- **Oxy:** give `oxy.webview.run` the page folder of the copy, and put the picker's files in that folder.
- Add the picker's script to the copy's page, as in [veintap.web](../web/README.md).

## Limits

- Elements that a script makes, also with `innerHTML`, have no mark: the picker names the nearest marked ancestor and says so. Clones of a `<template>` keep theirs.
- `.jsx`, `.vue` and `.svelte` files, which an Oxy page made with Vite can have, are not marked.
- The boxes that blood-clot's compiler puts around each `@if` have no mark, as they are in no source.
- blood-clot can't escape quotes, so a template whose path has both `'` and `"` is left alone.

## Test

    ./scripts/blood.sh test packages/html
    ./scripts/blood.sh exec bash packages/compat/blood_clot/build.sh
    ./scripts/blood.sh exec bash packages/compat/oxy_webview/build.sh
    PLAYWRIGHT=/path/to/playwright-core node --test packages/compat/blood_clot/browser.mjs packages/compat/oxy_webview/browser.mjs

The last one needs `veintap.wasm` and `blood-dom.min.js` in `target/`, or in the folder `TARGET`.
