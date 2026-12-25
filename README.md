# d-robertson.github.io

Derek Robertson's site: <https://d-robertson.github.io/>

It's a television test pattern. The seven color bars are the seven sections, in their real broadcast order, brightest to darkest. Plain HTML, CSS and JavaScript, no build step, no dependencies, no trackers. Push to `master` and GitHub Pages serves it.

## Run it

Any static server works. Opening `index.html` straight from disk won't, because the scripts are modules.

    python -m http.server 4171

## What's where

| | |
|---|---|
| `index.html` | All the words. The résumé that prints is at the bottom, in `.paper-copy`. |
| `css/site.css` | Everything visual, including the print styles. |
| `js/ink.js` | The hero: a WebGL shader that prints one photograph (`img/eyes.webp`) through seven ink screens. |
| `js/stretch.js` | The name that stretches toward the pointer without changing length. |
| `js/idents/gate.js` | Hello. The approval desk: an agent asks, a person answers. |
| `js/idents/film.js` | Game Film. Draws `img/ball.bin`, the real path of a ball through one full game. |
| `js/idents/face.js` | No Signal. The assistant's face and its question-and-answer act. |
| `js/idents/wire.js` | Live Wire. A small circuit simulator. |
| `js/idents/static.js` | Static. The word you can only see while it moves, and twenty experiments on noise. |
| `js/idents/merge.js` | Local Programming. Two offline logs that merge. |
| `tools/fit.py` | Works out the font size and width that make a headline fill the page exactly. |
| `tools/eyes.py` | Cuts the hero picture out of the original headshot, which is in the git history. |
| `tools/art.py` | Draws the share card, the icons and the hero picture for browsers without WebGL. |

## Changing things

**A headline.** Every big title fills the page edge to edge in pure CSS. If you change the word, run `python tools/fit.py "NEW WORD" 97 92`, pick a size, and paste the numbers into its `style`.

**Motion.** Everything that moves goes through `loop()` in `js/lib.js`. It stops off screen, in hidden tabs, when the visitor asks for reduced motion, and when they press Hold.

## Fonts

Anybody, Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono, all under the SIL Open Font License. See `fonts/OFL.txt`.
