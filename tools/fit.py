"""Headlines on this site fill the page edge to edge with no JavaScript.

Anybody has a width axis (50-150%), so for a given type size there is one width
at which a word exactly fills its box. This script solves for that width, and for
the small nudge that makes the first letter's ink sit flush with the margin.

    pip install fonttools brotli
    python tools/fit.py "HELLO" 97 92
                         word   desktop box, phone box (in % of page width)
"""
import sys
from functools import lru_cache
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen

FONT = Path(__file__).resolve().parent.parent / "fonts" / "anybody.woff2"


@lru_cache(None)
def cut(width):
    f = instantiateVariableFont(TTFont(FONT), {"wdth": width, "wght": 900})
    return f, f.getBestCmap(), f.getGlyphSet(), f["hmtx"], f["head"].unitsPerEm


def ink(word, width):
    """(ink width, left bearing), both in em."""
    _, cmap, glyphs, hmtx, upm = cut(width)
    names = [cmap[ord(c)] for c in word]
    total = sum(hmtx[n][0] for n in names)
    pen = BoundsPen(glyphs); glyphs[names[0]].draw(pen); left = pen.bounds[0]
    pen = BoundsPen(glyphs); glyphs[names[-1]].draw(pen); right = hmtx[names[-1]][0] - pen.bounds[2]
    return (total - left - right) / upm, left / upm


def at(word, width):
    lo = int(width // 5 * 5); hi = min(150, lo + 5)
    a, b = ink(word, lo), ink(word, hi)
    k = 0 if hi == lo else (width - lo) / (hi - lo)
    return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k


def solve(word, box, size):
    lo, hi = 50.0, 150.0
    if size * at(word, hi)[0] < box: size = box / at(word, hi)[0]; return size, hi, at(word, hi)[1]
    if size * at(word, lo)[0] > box: size = box / at(word, lo)[0]; return size, lo, at(word, lo)[1]
    for _ in range(30):
        mid = (lo + hi) / 2
        if size * at(word, mid)[0] > box: hi = mid
        else: lo = mid
    return size, lo, at(word, lo)[1]


if __name__ == "__main__":
    word, desk, phone = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    for name, box, sizes in (("desktop", desk, (9, 10, 11, 12, 13, 14, 15, 16, 18, 20)), ("phone", phone, (14, 16, 18, 20, 22, 24, 28, 32))):
        print(name)
        for s in sizes:
            size, width, left = solve(word, box, s)
            print(f"  --s:{size:.2f}cqw;--w:{width:.1f}%;--l:{-left:.4f}em   letters {size*.675:.1f}% of page width tall")
