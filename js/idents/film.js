// Channel 1. A real data drawing: the ball's position on screen through one full
// recorded game, as the tracker saw it. 1,288 strokes, 58 KB, no people in it.
//
// File format: a run of zigzag varints. Stroke count, then per stroke: point
// count, frames since the last stroke, x, y, and (frames, dx, dy) for each
// further point. Coordinates are pixels in a 1920 x 1080 picture at 25 fps.

import { loop, fitCanvas, clamp, held } from '../lib.js';

const FPS = 25;

function decode(buf) {
  const b = new Uint8Array(buf);
  let i = 0;
  const next = () => {
    let v = 0, s = 0, c;
    do { c = b[i++]; v |= (c & 127) << s; s += 7; } while (c & 128);
    return (v >>> 1) ^ -(v & 1);
  };
  const strokes = [];
  let f = 0;
  for (let n = next(); n > 0; n--) {
    const len = next(), pts = new Float32Array(len * 3);
    let x = 0, y = 0;
    for (let k = 0; k < len; k++) {
      f += next(); x += next(); y += next();
      pts[k * 3] = f; pts[k * 3 + 1] = x; pts[k * 3 + 2] = y;
    }
    strokes.push(pts);
  }
  return strokes;
}

export function startFilm(root) {
  const canvas = root.querySelector('canvas');
  const slider = root.querySelector('input[type=range]');
  const clock = root.querySelector('[data-clock]');
  const g = canvas.getContext('2d');
  const sheet = document.createElement('canvas'), sg = sheet.getContext('2d');  // finished ink
  let strokes = null, W = 0, H = 0, R = 1, end = 1;
  let view = { k: 1, x: 0, y: 0 };
  let inked = 0, intro = 0, head = 0, grabbed = false, touched = false, sinceGrab = 99;

  const px = (x) => x * view.k + view.x, py = (y) => y * view.k + view.y;

  function lay(ctx, from, to) {            // ink every stroke that starts in [from, to)
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = Math.max(0.7, W / 1750);
    ctx.globalAlpha = 0.5;                 // one stroke at a time, so crossings get darker
    for (const s of strokes) {
      if (s[0] < from || s[0] >= to) continue;
      ctx.beginPath();
      ctx.moveTo(px(s[1]), py(s[2]));
      for (let k = 3; k < s.length; k += 3) ctx.lineTo(px(s[k + 1]), py(s[k + 2]));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function reink() {
    if (!strokes || !W) return;
    sheet.width = canvas.width; sheet.height = canvas.height;
    sg.setTransform(R, 0, 0, R, 0, 0);
    lay(sg, 0, inked);
  }

  // Where is the ball at frame f? Also returns the stroke it belongs to.
  function find(f) {
    let lo = 0, hi = strokes.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (strokes[m][0] <= f) lo = m; else hi = m - 1; }
    return lo;
  }
  function trail(f, back, color, extra) {
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = color;
    let ball = null;
    for (let i = find(f); i >= 0; i--) {
      const s = strokes[i];
      if (s[s.length - 3] < f - back) break;
      for (let k = 3; k < s.length; k += 3) {
        const f0 = s[k - 3], f1 = s[k];
        if (f0 > f) break;
        if (f1 < f - back) continue;
        const m = f1 > f ? (f - f0) / (f1 - f0) : 1;
        const ax = px(s[k - 2]), ay = py(s[k - 1]), bx = px(s[k - 2] + (s[k + 1] - s[k - 2]) * m), by = py(s[k - 1] + (s[k + 2] - s[k - 1]) * m);
        const age = clamp(1 - (f - f1) / back, 0.05, 1);
        g.lineWidth = Math.max(3, W / 230) * age + extra;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        if (f1 >= f || (i === find(f) && k === s.length - 3)) ball = ball || [bx, by];
      }
    }
    return ball;
  }

  function draw(dt) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (!strokes) return;
    const still = held();
    // The whole game inks itself in once, about seven seconds, slow then fast.
    if (inked < end) {
      intro = still ? 1 : Math.min(1, intro + dt / 7);
      const to = Math.ceil(end * intro * intro * (3 - 2 * intro)) + 1;
      sg.setTransform(R, 0, 0, R, 0, 0);
      lay(sg, inked, to);
      inked = to;
      if (!touched) head = to < end ? to : end * 0.43;    // then pick up mid-game
    }
    g.drawImage(sheet, 0, 0);
    g.setTransform(R, 0, 0, R, 0, 0);
    sinceGrab += dt;
    // Then a ball keeps running over the drawing, skipping the parts nobody could see.
    if (inked >= end && !still && !grabbed && sinceGrab > 1.2 && !slider.matches(':focus-visible')) {
      head += dt * FPS * 1.8;
      const i = find(head), s = strokes[i];
      if (head > s[s.length - 3] + 12) head = strokes[i + 1] ? strokes[i + 1][0] + 1 : 0;
    }
    trail(head, 40, '#000', 5);
    const at = trail(head, 40, '#fff', 0);
    if (at) {
      g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = Math.max(3, W / 420);
      g.beginPath(); g.arc(at[0], at[1], Math.max(8, W / 110), 0, 7); g.fill(); g.stroke();
    }
    if (!grabbed) slider.value = String(Math.round((head / end) * 1000));
    const s = Math.floor(head / FPS), label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (clock.textContent !== label) { clock.textContent = label; slider.setAttribute('aria-valuetext', label); }
  }

  const run = loop(canvas, draw);
  slider.addEventListener('input', () => {
    grabbed = touched = true; sinceGrab = 0;
    head = (slider.value / 1000) * (end - 1);
    run.poke();
  });
  const drop = () => { grabbed = false; sinceGrab = 0; };
  slider.addEventListener('change', drop);
  slider.addEventListener('pointerup', drop);

  fitCanvas(canvas, (w, h, r) => {
    W = w; H = h; R = r;
    // Run off both sides and the top on wide screens; on phones, crop to the busy middle.
    const k = Math.max(w / 1840, h / 1010);
    view = { k, x: (w - 1920 * k) / 2, y: h - 1020 * k };
    reink();
    run.paint();
  });

  new IntersectionObserver(async ([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      strokes = decode(await (await fetch(canvas.dataset.src)).arrayBuffer());
      const last = strokes[strokes.length - 1];
      end = last[last.length - 3];
      if (held()) intro = 1;
      reink();
      run.poke();
    } catch { root.classList.add('is-missing'); }
  }, { rootMargin: '600px' }).observe(canvas);
}
