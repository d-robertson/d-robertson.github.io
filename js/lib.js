// Shared plumbing: one rule for motion, one loop helper, a few bits of math.

const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

/** True when nothing should move: the visitor's system says so, or they pressed Hold. */
export const held = () => quiet.matches || root.dataset.hold === 'on';

const watchers = new Set();
export const onHoldChange = (fn) => watchers.add(fn);
export function setHold(on) {
  root.dataset.hold = on ? 'on' : 'off';
  watchers.forEach((fn) => fn());
}
quiet.addEventListener('change', () => watchers.forEach((fn) => fn()));

/**
 * Call draw(dt, t) every frame, but only while `el` is on screen, the tab is
 * visible and motion is allowed. When held, draw one still frame instead.
 * Returns { poke, paint }: poke repaints if nothing is running, paint repaints now.
 */
export function loop(el, draw) {
  let raf = 0, last = 0, t = 0, seen = false;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    draw(dt, t);
    raf = requestAnimationFrame(frame);
  };
  const sync = () => {
    const run = seen && !document.hidden && !held();
    el.classList.toggle('is-idle', !run);          // CSS animations can stop too
    if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (seen && held()) draw(0, t);
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { rootMargin: '80px' }).observe(el);
  document.addEventListener('visibilitychange', sync);
  onHoldChange(sync);
  return { poke: () => { if (!raf) draw(0, t); }, paint: () => draw(0, t) };
}

/** Keep a canvas's pixels matched to its box. Calls back with css width, height and the pixel ratio. */
export function fitCanvas(canvas, onSize, maxRatio = 2) {
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const r = Math.min(devicePixelRatio || 1, maxRatio);
    if (!w || !h) return;
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    onSize(w, h, r);
  };
  new ResizeObserver(size).observe(canvas);
  size();
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => 1 - (1 - k) ** 3;
