# Veintap film

The launch film, the README loop, the guide clips and the stills. All of them come from one scene, `source/veintap_film.blood`, drawn with [Bloodshot](https://github.com/anomalyco/bloodshot). They are drawings, not recordings: the page in `source/page` was opened in Chrome with Veintap, and the boxes and the copied text were taken from there.

| Folder | What |
| --- | --- |
| `film/` | The film, dark and light, with posters |
| [`../docs/media/`](../docs/media) | The README's loop, and a still for reduced motion |
| `clips/` | Guide clips without sound, each with a still of its result |
| `stills/` | Ten pictures, 1920x1080 |

## Render

In a Bloodshot checkout:

1. Copy `source/veintap_film.blood` to `src/examples/flagship/` and `source/fonts/` to `target/film/fonts/`.
2. Build: `./scripts/bloodshot build veintap_film`
3. Check: `./target/veintap_film --set clip=film --set theme=dark --shutter-samples 1 --lint`
4. Render: `./target/veintap_film --set clip=film --set theme=dark --shutter-samples 1 --backend ffmpeg -o film.mp4`

`clip` is `film`, `loop`, `pick`, `several`, `comment` or `menu`; `theme` is `dark` or `light`. For stills: `--stills out --at f425,f530 --size 1920x1080 --scale 2`.

All times are in the `Cues` of each clip, near the top of the source. If the widget's look changes, change its colours in `WIDGET` and its boxes in `panel_at`.

The libraries at the end of the film, and in `stills/09-libraries.png`, are those of 29 December 2026. [The list](../docs/libraries.md) has what came after.

The fonts are Geist and Geist Mono, and the letters of the name are Anton: SIL Open Font License, see `source/fonts/OFL.txt`.
