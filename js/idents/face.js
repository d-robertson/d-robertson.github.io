// Channel 2. The assistant's face, redrawn from the Swift original: two eyes and
// a mouth, eased toward a target, with a color for each state. Left alone it
// falls asleep and turns into a desk clock, as the real one does.

import { loop, fitCanvas, lerp, clamp, held } from '../lib.js';
import { note } from '../tone.js';

const MOOD = {
  idle:   { rgb: [89, 219, 255], open: 1.0, wide: 1.0, look: null },
  listen: { rgb: [102, 255, 166], open: 1.12, wide: 1.06, look: [0, 0] },
  think:  { rgb: [179, 158, 255], open: 0.86, wide: 1.0, look: [0.55, -0.75] },
  speak:  { rgb: [89, 219, 255], open: 1.0, wide: 1.0, look: [0, 0.05] },
  asleep: { rgb: [70, 104, 168], open: 0.04, wide: 1.0, look: [0, 0] },
};
const THINK = 2.3;            // seconds. The measured median, so the wait here is the real wait.
const NAP = 28;               // seconds without a visitor before it dozes off

const syllables = (w) => Math.max(1, (w.toLowerCase().replace(/e\b/, '').match(/[aeiouy]+|\d/g) || []).length);

function moonName(d) {
  const age = ((d / 864e5 - 10962.76) % 29.530588 + 29.530588) % 29.530588;
  return ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.round(age / 29.530588 * 8) % 8];
}

export function startFace(root) {
  const canvas = root.querySelector('canvas');
  const g = canvas.getContext('2d');
  const said = root.querySelector('[data-said]');
  const heard = root.querySelector('[data-heard]');    // screen readers get the whole reply, once
  const buttons = [...root.querySelectorAll('[data-ask]')];
  let W = 0, H = 0, R = 1;

  const s = { rgb: [...MOOD.idle.rgb], open: 1, wide: 1, gx: 0, gy: 0, nap: 0, mouth: 0, dots: 0, wink: 0, joy: 0 };
  const ptr = { x: 0, y: 0 };
  let mood = 'idle', blink = 0, nextBlink = 2, double = false, idleFor = 0, glance = [0, 0], nextGlance = 3;
  let talk = null;            // the exchange being acted out

  const show = (who, text) => {
    said.innerHTML = '';
    const line = document.createElement('span');
    line.dataset.who = who;
    line.textContent = text;
    said.append(line);
  };

  function ask(btn) {
    const q = btn.textContent.trim(), a = btn.dataset.ask;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    idleFor = 0;
    if (held()) { talk = null; said.innerHTML = ''; show('you', q); const l = document.createElement('span'); l.dataset.who = 'it'; l.textContent = a; said.append(l); heard.textContent = a; mood = 'idle'; view.poke(); return; }
    const words = a.split(' ');
    let at = 0;
    const beats = words.map((w) => { const n = syllables(w), start = at; at += n * 0.17 + (/[.,!?]$/.test(w) ? 0.26 : 0.03); return { w, n, start }; });
    talk = { q, a, beats, end: at, t: 0, phase: 'listen', shown: 0, syl: 0, wink: btn.hasAttribute('data-wink') };
    mood = 'listen';
    show('you', q);
  }
  buttons.forEach((b) => b.addEventListener('click', () => ask(b)));

  addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.x = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1.2, 1.2);
    ptr.y = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2 + 120), -1.2, 1.2);
    if (e.clientY > r.top - 60 && e.clientY < r.bottom + 160) idleFor = 0;
  }, { passive: true });

  function act(dt) {
    if (!talk) return;
    talk.t += dt;
    if (talk.phase === 'listen' && talk.t > 0.35 + talk.q.length * 0.035) { talk.phase = 'think'; talk.t = 0; mood = 'think'; }
    else if (talk.phase === 'think') {
      if (talk.t >= THINK) { talk.phase = 'speak'; talk.t = 0; mood = 'speak'; heard.textContent = talk.a; }
    } else if (talk.phase === 'speak') {
      const b = talk.beats;
      while (talk.shown < b.length && talk.t >= b[talk.shown].start) { talk.shown++; talk.syl = 0; show('it', b.slice(0, talk.shown).map((x) => x.w).join(' ')); }
      const cur = b[talk.shown - 1];
      if (cur && talk.syl < cur.n && talk.t >= cur.start + talk.syl * 0.17) { talk.syl++; s.mouth = 0.75 + Math.random() * 0.25; note(330 + Math.random() * 170, 0.11, 0.07, 'square'); }
      if (talk.t > talk.end + 0.5) { mood = 'idle'; s.joy = 1; if (talk.wink) s.wink = 1; talk = null; }
    }
  }

  function draw(dt, t) {
    if (!W) return;
    const still = held();
    act(dt);
    idleFor += dt;
    if (!talk) mood = idleFor > NAP && !still ? 'asleep' : 'idle';
    const m = MOOD[mood], k = still ? 1 : 1 - Math.exp(-dt * 9), slow = still ? 1 : 1 - Math.exp(-dt * 3.2);

    if ((nextGlance -= dt) < 0) { glance = [(Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.2]; nextGlance = 1.6 + Math.random() * 3; }
    const look = m.look || (idleFor < 4 && !still ? [ptr.x, ptr.y] : glance);
    s.gx = lerp(s.gx, still ? 0 : look[0], k); s.gy = lerp(s.gy, still ? 0 : look[1], k);
    for (let i = 0; i < 3; i++) s.rgb[i] = lerp(s.rgb[i], m.rgb[i], slow);
    s.open = lerp(s.open, m.open, k); s.wide = lerp(s.wide, m.wide, k);
    s.nap = lerp(s.nap, mood === 'asleep' ? 1 : 0, still ? 1 : 1 - Math.exp(-dt * 2.4));
    s.dots = lerp(s.dots, mood === 'think' ? 1 : 0, k);
    s.mouth *= Math.exp(-dt * 11); s.wink = Math.max(0, s.wink - dt * 0.9); s.joy = Math.max(0, s.joy - dt * 0.55);

    if ((nextBlink -= dt) < 0 && mood !== 'asleep') { blink = 1; double = Math.random() < 0.2; nextBlink = 2.5 + Math.random() * 3.5; }
    if (blink > 0) { blink -= dt * 7.5; if (blink <= 0 && double) { blink = 1; double = false; } }
    const lid = blink > 0 ? Math.abs(blink * 2 - 1) : 1;

    g.setTransform(R, 0, 0, R, 0, 0);
    g.clearRect(0, 0, W, H);
    const color = `rgb(${s.rgb.map(Math.round)})`;
    const u = Math.min(W / 13, H / 5.4), nap = s.nap;    // the canvas runs on behind the caption
    // Awake: centered and huge. Asleep: tucked in the corner, out of the clock's way.
    const small = lerp(1, 0.3, nap);
    const cx = lerp(W / 2, W - u * 2.1, nap) + s.gx * u * 0.62 * (1 - nap);
    const cy = lerp(H * 0.365, H - u * 1.15, nap) + s.gy * u * 0.5 * (1 - nap);
    const ew = u * 1.12 * s.wide * small, eh = u * 1.85 * small, gap = u * 1.95 * small;

    g.shadowColor = color; g.shadowBlur = u * 0.55 * R * (1 - nap * 0.7);
    g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round';
    for (const side of [-1, 1]) {
      const wink = side === 1 ? Math.sin(Math.min(1, s.wink * 1.6) * Math.PI) : 0;
      const o = clamp(s.open * lid * (1 - wink) * (1 - s.joy * 0.18), 0.07, 1.2);
      const h = Math.max(eh * o, ew * 0.16), x = cx + side * gap + s.gx * u * 0.12 * side * -1;
      g.beginPath();
      g.roundRect(x - ew / 2, cy - h / 2, ew, h, Math.min(ew / 2, h / 2));
      g.fill();
    }
    // Mouth: a smile that opens once per syllable.
    const mw = u * (0.95 + s.joy * 0.25) * small * (1 - s.dots * 0.55), my = cy + u * 1.72 * small, sag = u * (0.36 + s.joy * 0.2) * small * (1 - s.dots), gape = s.mouth * u * 0.72;
    g.lineWidth = u * 0.19 * small; g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(cx - mw, my); g.quadraticCurveTo(cx, my + sag * 2, cx + mw, my);
    if (gape > 1) { g.quadraticCurveTo(cx, my + sag * 2 + gape * 2, cx - mw, my); g.closePath(); g.fill(); }
    g.stroke();
    // Thinking: three dots drift up and to the right.
    if (s.dots > 0.02) for (let i = 0; i < 3; i++) {
      const p = (t * 0.7 + i / 3) % 1;
      g.globalAlpha = s.dots * Math.sin(p * Math.PI);
      g.beginPath(); g.arc(cx + u * (3.35 + i * 0.6 + p * 0.3), cy - u * (0.1 + i * 0.42 + p * 0.35), u * (0.13 + i * 0.05), 0, 7); g.fill();
      g.globalAlpha = 1;
    }
    if (nap > 0.02) {
      const now = new Date(), hh = now.getHours() % 12 || 12, mm = String(now.getMinutes()).padStart(2, '0');
      g.globalAlpha = nap; g.shadowBlur = 0; g.fillStyle = '#a9c4ff'; g.textBaseline = 'alphabetic';
      const size = Math.min(H * 0.78, W * 0.3);
      g.font = `900 ${size}px Anybody`; g.textAlign = 'left';
      const time = `${hh}:${mm}`, edge = W * (W < 700 ? 0.04 : 0.015);      // flush with the page margin
      g.fillText(time, edge + g.measureText(time).actualBoundingBoxLeft, H * 0.44 + size * 0.33);
      g.font = `600 ${Math.max(14, u * 0.27)}px Hyperlegible`; g.fillStyle = '#6f8bc8';
      g.fillText(`Dozing. ${moonName(+now)} tonight.`, edge, H - u * 0.62);
      g.globalAlpha = 1;
    }
    g.shadowBlur = 0;
  }

  const view = loop(canvas, draw);
  fitCanvas(canvas, (w, h, r) => { W = w; H = h; R = r; view.paint(); });
}
