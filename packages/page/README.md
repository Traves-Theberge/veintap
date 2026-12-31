# veintap.page

Lets a Blood program use the page it runs in: elements, events, timers and anything else that JavaScript can reach. The program is all Blood. One small loader, [`js/page.js`](js/page.js), starts it and holds the page's values for it.

```js
import { start } from "./page.js";
await start("app.wasm");
```

```blood
let button = veintap.page.must_find("button")?
button.on("click", calls.add(.Click))?
button.set("textContent", veintap.page.text("Ready"))?
```

[`test/app`](test/app) is a whole program, and [the site's](../../site/program) a larger one. A program needs `Dep { name: "veintap.page", allow_ffi: true, caps: [] }`, and exports `page_start` and `page_called`.

- **A value lasts for one callback.** `keep` it to use it later, and `forget` it when you are done.
- **An error of the page** becomes `Thrown` with its message. It doesn't stop the program. `pass_on` throws it again at whoever called the callback.
- **A callback lasts as long as the program**, so make each one once.
- **While the program is at work**, a callback that its own call causes, as `focus()` does, waits until the program is done, and can't give the page an answer.
- **A page's function that calls you back at once** should run without the program. `soon` calls it when the program is done, and `bind` makes a function that you can give to a promise or a timer: its callbacks then find the program free.
- **A program that crashes** ends. `start` takes a function that hears of it.

For work on thousands of elements, `items` gives a whole list in one call, `numbers` several fields, `bytes` what is in a `Uint8Array` (and, called by itself, makes one), and `get_named` and `call_named` take a name that the page already has.

Each call to the page has a price. On our site, a pointer event that finds an element, sets its value and sends an event takes about 19 µs, and 8 µs in JavaScript.
