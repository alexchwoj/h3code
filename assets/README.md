# Brand icons

The mark is "h3" set in Space Grotesk Bold, the Hyaxe wordmark font, drawn as frosted glass over a
light rising from the bottom edge. The renderer in
[`scripts/lib/brand-mark.ts`](../scripts/lib/brand-mark.ts) holds the outlines and colors and is the
source of truth for every tracked icon: web, desktop, Windows, Android, and the layers of the Icon
Composer projects that iOS builds compile.

| Variant                    | Field                | Glass      |
| -------------------------- | -------------------- | ---------- |
| Production and development | near black, red glow | warm white |
| Nightly                    | deep red, warm glow  | white      |

Run `vp run icons:export` after changing the renderer, and `vp run icons:check` to verify the tracked
files. Do not edit generated files by hand. The export runs on any platform and takes a minute or two.

Icons under 64 px drop the bevel and highlights, which turn to noise at that size. Master vectors are
in [`brand/`](./brand). The flat outlines are also drawn inline by the web and mobile `H3Wordmark`
components, the marketing header, the desktop DMG backgrounds, and the mobile widget and
notification marks.
