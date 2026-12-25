// Channel 4, two pieces about telling a signal from noise.
//
// 1. The title. Letters and background are the same random dots at the same
//    density, so no single frame contains the word. They only drift in opposite
//    directions, and your eye does the rest. Freeze it and the word is gone.
//
// 2. Twenty experiments on nothing. Every chart is pure noise, tested at the
//    usual bar (p < .05, two-sided, 24 points). About one in twenty clears it.

import { loop, fitCanvas, held, ease, onHoldChange } from '../lib.js';
import { note } from '../tone.js';

export function startWord(root) {
  const canvas = root.querySelector('canvas'), btn = root.querySelector('button'), say = root.querySelector('[data-say]');
  const g = canvas.getContext('2d');
  const low = document.createElement('canvas'), lg = low.getContext('2d', { willReadFrequently: true });
  const word = canvas.dataset.word;
  let gw = 0, gh = 0, mask = null, a = null, b = null, frame = null, shift = 0, frozen = false;

  function make(w, h) {
    const cell = w < 700 ? 2.5 : 4;                     // small enough to read as texture, not as flashing
    gw = Math.ceil(w / cell); gh = Math.ceil(h / cell);
    low.width = gw; low.height = gh;
    lg.clearRect(0, 0, gw, gh);
    lg.fillStyle = '#000'; lg.textAlign = 'center'; lg.textBaseline = 'alphabetic';
    if ('fontStretch' in lg) lg.fontStretch = 'expanded';
    const size = 200;
    lg.font = `900 ${size}px Anybody, Impact, sans-serif`;
    const m = lg.measureText(word), wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    lg.save();
    lg.translate(gw / 2, gh / 2);
    lg.scale((gw * 0.965) / wide, (gh * 0.8) / tall);
    lg.fillText(word, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    lg.restore();
    const px = lg.getImageData(0, 0, gw, gh).data;
    mask = new Uint8Array(gw * gh); a = new Uint8Array(gw * gh); b = new Uint8Array(gw * gh);
    for (let i = 0; i < mask.length; i++) { mask[i] = px[i * 4 + 3] > 127 ? 1 : 0; a[i] = Math.random() < 0.5 ? 1 : 0; b[i] = Math.random() < 0.5 ? 1 : 0; }
    frame = lg.createImageData(gw, gh);
  }

  function draw(dt) {
    if (!frame) return;
    const plain = held();                               // no motion allowed: just print the word
    if (!frozen) shift += dt * 15;
    const s = Math.floor(shift), d = frame.data;
    for (let y = 0, i = 0; y < gh; y++) {
      const row = y * gw;
      for (let x = 0; x < gw; x++, i++) {
        const on = mask[i] ? (plain ? 1 : a[row + ((x - s) % gw + gw) % gw]) : b[row + (x + s) % gw];
        d[i * 4 + 3] = on ? (plain && !mask[i] ? 90 : 255) : 0;
      }
    }
    lg.putImageData(frame, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(low, 0, 0, canvas.width, canvas.height);
  }

  const run = loop(canvas, draw);
  const ready = document.fonts?.load ? document.fonts.load('900 100px Anybody', word) : Promise.resolve();
  ready.finally(() => fitCanvas(canvas, (w, h) => { make(w, h); run.paint(); }, 1));

  const moving = say.textContent, plainly = 'With motion off, here’s the word. Normally you can only see it because it moves.';
  let idle = moving;
  const caption = () => { idle = held() ? plainly : moving; say.textContent = idle; btn.hidden = held(); };
  onHoldChange(caption);
  caption();
  const freeze = (v) => { if (frozen === v) return; frozen = v; btn.setAttribute('aria-pressed', String(v)); say.textContent = v ? 'Gone. All I did was stop it moving.' : idle; };
  btn.addEventListener('pointerdown', (e) => { btn.setPointerCapture?.(e.pointerId); freeze(true); });
  for (const t of ['pointerup', 'pointercancel', 'blur']) btn.addEventListener(t, () => freeze(false));
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); freeze(true); } });
  btn.addEventListener('keyup', () => freeze(false));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

const N = 24, CUT = 0.4044;                             // |r| that gives p < .05 with 24 points
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

function trial() {
  const x = Array.from({ length: N }, normal), y = Array.from({ length: N }, normal);
  const mx = x.reduce((p, c) => p + c) / N, my = y.reduce((p, c) => p + c) / N;
  let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < N; i++) { xy += (x[i] - mx) * (y[i] - my); xx += (x[i] - mx) ** 2; yy += (y[i] - my) ** 2; }
  const r = xy / Math.sqrt(xx * yy);
  return { x, y, mx, my, slope: xy / xx, r, hit: Math.abs(r) > CUT };
}

export function startTrials(root) {
  const canvas = root.querySelector('canvas'), btn = root.querySelector('button');
  const out = { run: root.querySelector('[data-run]'), hit: root.querySelector('[data-hit]') };
  const g = canvas.getContext('2d');
  let W = 0, H = 0, R = 1, now = null, was = null, k = 1, total = 0, hits = 0, sounded = 0;

  function go() {
    was = now; now = Array.from({ length: 20 }, trial); k = held() ? 1 : 0; sounded = 0;
    total += 20; hits += now.filter((t) => t.hit).length;
    out.run.textContent = total; out.hit.textContent = hits;
    view.poke();
  }

  function draw(dt) {
    if (!now || !W) return;
    k = held() ? 1 : Math.min(1, k + dt / 1.5);
    const cols = W < 700 ? 4 : 10, rows = 20 / cols, gap = W < 700 ? 6 : 10;
    const cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows;
    g.setTransform(R, 0, 0, R, 0, 0);
    g.clearRect(0, 0, W, H);
    const dot = Math.max(4, cw / 19);
    now.forEach((t, i) => {
      const x0 = (i % cols) * (cw + gap), y0 = Math.floor(i / cols) * (ch + gap);
      const mine = Math.min(1, Math.max(0, k * 2.2 - i * 0.03)), m = ease(Math.min(1, mine)), told = k > 0.55 + i * 0.02;
      const flag = t.hit && told;
      if (flag && sounded <= i) { sounded = i + 1; note(520 + i * 12, 0.25, 0.1); }
      g.fillStyle = flag ? '#0a0a0b' : '#e7e7e4';
      g.fillRect(x0, y0, cw, ch);
      const X = (v) => x0 + cw / 2 + (Math.max(-2.4, Math.min(2.4, v)) / 2.4) * cw * 0.42, Y = (v) => y0 + ch / 2 - (Math.max(-2.4, Math.min(2.4, v)) / 2.4) * ch * 0.4;
      g.fillStyle = flag ? '#fff' : '#0a0a0b';
      const old = was?.[i];
      for (let j = 0; j < N; j++) {
        const ax = old ? X(old.x[j]) : x0 + cw / 2, ay = old ? Y(old.y[j]) : y0 + ch / 2;
        g.fillRect(ax + (X(t.x[j]) - ax) * m - dot / 2, ay + (Y(t.y[j]) - ay) * m - dot / 2, dot, dot);
      }
      if (flag) {
        g.strokeStyle = '#ffd60a'; g.lineWidth = Math.max(2.5, cw / 46);
        g.beginPath(); g.moveTo(X(-2.1), Y(t.my + t.slope * (-2.1 - t.mx))); g.lineTo(X(2.1), Y(t.my + t.slope * (2.1 - t.mx))); g.stroke();
      }
    });
  }
  const view = loop(canvas, draw);
  fitCanvas(canvas, (w, h, r) => { W = w; H = h; R = r; view.paint(); });
  btn.addEventListener('click', () => { go(); root.querySelector('[data-heard]').textContent = `${total} experiments on noise so far, ${hits} looked like discoveries, none were real.`; });
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '0px 0px -30% 0px' }).observe(canvas);
}
