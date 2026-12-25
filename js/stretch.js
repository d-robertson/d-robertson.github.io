// The name in the hero. Letters near the pointer widen and the rest give way,
// so the line always stays exactly as wide as the page.

import { held } from './lib.js';

// Advance widths (em) at 50, 75, 100, 125 and 150% width, read from the font.
const ADV = { D: [.3705, .549, .7275, .9065, 1.085], E: [.251, .429, .6065, .7845, .962], R: [.376, .5505, .7245, .899, 1.0735], K: [.383, .5435, .7035, .8645, 1.025], O: [.3685, .559, .749, .9395, 1.13], B: [.372, .553, .734, .9155, 1.097], T: [.3105, .5, .6895, .8795, 1.069], S: [.375, .556, .737, .9185, 1.1], N: [.4805, .675, .869, 1.0635, 1.258] };
const REST = 80, GAP = 0.207;
const adv = (c, w) => { const k = Math.min(3.999, Math.max(0, (w - 50) / 25)), i = Math.floor(k), a = ADV[c]; return a[i] + (a[i + 1] - a[i]) * (k - i); };

export function startStretch(name, area) {
  const wide = matchMedia('(hover: hover) and (min-width: 700px)');
  if (!wide.matches) return () => {};
  const letters = [];
  for (const part of name.querySelectorAll('.first, .last')) {
    const word = part.textContent.toUpperCase();
    part.textContent = '';
    for (const c of word) {
      const el = document.createElement('i');
      el.textContent = c;
      part.append(el);
      letters.push({ el, c, w: REST, gap: letters.length === 5 ? GAP : 0 });
    }
  }
  const full = letters.reduce((s, l) => s + adv(l.c, REST) + l.gap, 0);
  let at = -1, raf = 0;                      // pointer position along the line, 0..1

  function targets() {
    if (at < 0) return letters.map(() => REST);
    let x = 0;
    const pull = letters.map((l) => { x += l.gap; const a = adv(l.c, REST), mid = (x + a / 2) / full; x += a; return Math.exp(-(((mid - at) / 0.085) ** 2)); });
    let lo = 0, hi = 60, w;
    for (let n = 0; n < 18; n++) {           // squeeze the others until the line fits again
      const c = (lo + hi) / 2;
      w = letters.map((l, i) => Math.max(50, Math.min(150, REST + 58 * pull[i] - c * (1 - pull[i]))));
      if (letters.reduce((s, l, i) => s + adv(l.c, w[i]) + l.gap, 0) > full) lo = c; else hi = c;
    }
    return w;
  }
  function step() {
    raf = 0;
    const goal = targets();
    let moving = false;
    letters.forEach((l, i) => {
      const d = goal[i] - l.w;
      if (Math.abs(d) < 0.15) { if (d) { l.w = goal[i]; l.el.style.fontStretch = `${l.w}%`; } return; }
      l.w += d * 0.17; moving = true;
      l.el.style.fontStretch = `${l.w.toFixed(1)}%`;
    });
    if (moving) raf = requestAnimationFrame(step);
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(step); };
  wide.addEventListener('change', () => { cancelAnimationFrame(raf); raf = 0; at = -1; letters.forEach((l) => { l.w = REST; l.el.style.fontStretch = ''; }); });
  area.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !wide.matches || held()) return; const r = area.getBoundingClientRect(); at = (e.clientX - r.left) / r.width; go(); });
  area.addEventListener('pointerleave', () => { at = -1; go(); });
  return (x) => { at = x; go(); };
}
