# veintap.html

Marks the elements of `.html` and `.bloodx` files for the web picker. `veintap dev` uses it for each one it copies:

    <button data-veintap="board/board.html:5:5|board.Board" class="add" (click)="add()">

| File | Read as | Owner |
|---|---|---|
| `x/x.html` beside an `x/x.blood` with a `pub struct` | a [blood-clot](https://github.com/ChandlerBaskins/blood-clot) template: `{{ }}` and `@if (..)` are skipped | the struct, such as `board.Board` |
| `x.bloodx` | Blood with markup in it, as [VeinJs](https://github.com/tsiresymila1/vein) compiles it | the function, such as `app.todos.todo_row` |
| any other `.html` file, such as the page of an [Oxy](https://github.com/mysbryce/oxy) webview app | HTML, as a browser reads it | the `id` of the enclosing `<template>`, else the file's name |

Only the attribute is added, and no line moves. Files that aren't UTF-8 are copied as they are.

## Use

- **blood-clot:** run its `webc` and `blood build` in the development copy, not in the source.
- **VeinJs:** run `vein dev` or `vein build` in the development copy.
- **Oxy:** give `oxy.webview.run` the page folder of the copy, and put the picker's files in that folder.
- Add the picker's script to the copy's page, as in [veintap.web](../web/README.md).

## Limits

- Elements that a script makes, also with `innerHTML`, have no mark: the picker names the nearest marked ancestor and says so. Clones of a `<template>` keep theirs.
- `.jsx`, `.vue` and `.svelte` files, which an Oxy page made with Vite can have, are not marked.
- The boxes that blood-clot's compiler puts around each `@if` have no mark, as they are in no source.
- blood-clot can't escape quotes, so a template whose path has both `'` and `"` is left alone.

- In a `.bloodx` file, components get no mark, as they are no elements. `<vein.Link>`, `<vein.Form>` and `<vein.Retry>` do: they pass it on to the one element that they draw. After markup that VeinJs refuses, nothing more is marked.

## Test

    ./scripts/blood.sh test packages/html
    ./scripts/blood.sh exec bash packages/compat/blood_clot/build.sh
    ./scripts/blood.sh exec bash packages/compat/oxy_webview/build.sh
    ./scripts/blood.sh exec bash packages/compat/veinjs/build.sh
    PLAYWRIGHT=/path/to/playwright-core node --test packages/compat/blood_clot/browser.mjs packages/compat/oxy_webview/browser.mjs
    PLAYWRIGHT=/path/to/playwright-core node --test packages/compat/veinjs/browser.mjs

The one with `oxy_webview` needs `veintap.wasm`, `hands.wasm` and `blood-dom.min.js` in `target/`, or in the folder `TARGET`.
