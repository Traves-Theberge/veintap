# veintap

Names the elements of a running `ui` app: which one is under the pointer, what it is called, and where it was written. [`veintap.overlay`](../overlay/README.md) is the picker that is made with it, and what an app takes in.

- `pick` and `pick_rect` find the elements at a point or in an area. `neighbour` goes from one to the next.
- `visible_rect` and `visible_corners` say where its outline belongs.
- A `Resolver`, made from a [`veintap.index`](../index/README.md), says where an element was written, and writes the text that is copied.

It reads the scene that `ui` has drawn and changes nothing in it.
