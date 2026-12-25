// Channel 5. How a small app stays in step without a cloud. Each device keeps an
// append-only list of what happened. Offline, the lists drift apart. Back online,
// each takes the union by event id and sorts by time, so both end up with the
// same list and there is nothing to resolve.

import { loop, fitCanvas, held } from '../lib.js';
import { note } from '../tone.js';

const INK = '#0a0a0b';

export function startMerge(root) {
  const canvas = root.querySelector('canvas'), net = root.querySelector('[data-net]'), say = root.querySelector('[data-say]');
  const adders = [...root.querySelectorAll('[data-add]')];
  const g = canvas.getContext('2d');
  let W = 0, H = 0, R = 1, clock = 0, online = false, mine = false, wait = 0.6, script = -1, pulse = 0, plug = 0, snap = false;
  const logs = [[], []];                // two copies of the log: phone, laptop
  const count = [0, 0];
  const sprites = new Map();            // `${row}:${id}` -> where that copy of the event is drawn

  const merge = (p, q) => [...new Map([...p, ...q].map((e) => [e.id, e])).values()].sort((x, y) => x.t - y.t || (x.id < y.id ? -1 : 1));

  function sync() {
    const all = merge(logs[0], logs[1]).slice(-60);
    logs[0] = all; logs[1] = all.slice();
  }
  function add(who) {
    count[who]++;
    logs[who].push({ id: `${'AB'[who]}${count[who]}`, who, t: clock });
    note(who ? 392 : 523, 0.14, 0.09);
    if (online) sync();
    tell();
    view.poke();
  }
  function setNet(on) {
    online = on;
    net.setAttribute('aria-checked', String(on));
    if (on) { sync(); pulse = 1; note(659, 0.5, 0.1); }
    tell();
    view.poke();
  }
  function tell() {
    if (!mine) return;                  // while it runs itself, the caption just says what it is
    const only = (p, q) => p.filter((e) => !q.some((o) => o.id === e.id)).length;
    const phone = only(logs[0], logs[1]), laptop = only(logs[1], logs[0]);
    say.textContent = online
      ? 'Online. Both hold the same list in the same order, and nobody had to pick a winner.'
      : phone + laptop === 0
        ? 'Offline. Add something on either side and watch the lists drift apart.'
        : `Offline. The phone knows ${phone} thing${phone === 1 ? '' : 's'} the laptop doesn’t. The laptop knows ${laptop} the phone doesn’t.`;
  }

  const takeOver = () => { mine = true; say.parentElement.setAttribute('aria-live', 'polite'); };
  root.addEventListener('focusin', takeOver);
  net.addEventListener('click', () => { takeOver(); setNet(!online); });
  adders.forEach((b) => b.addEventListener('click', () => { takeOver(); add(Number(b.dataset.add)); }));
  canvas.addEventListener('click', (e) => { takeOver(); const r = canvas.getBoundingClientRect(); add(e.clientY - r.top < r.height / 2 ? 0 : 1); });

  // Until someone takes over it runs itself: drift apart, reconnect, drift apart.
  function auto(dt) {
    if (mine || (wait -= dt) > 0) return;
    script = (script + 1) % 14;
    if (script < 9) { if (online) setNet(false); add([0, 1, 0, 0, 1, 1, 0, 1, 0][script]); wait = 0.62; }
    else if (script === 9) { setNet(true); wait = 1.6; }
    else wait = 0.7;
  }

  function draw(dt) {
    const still = held();
    clock += dt || 0.01;
    if (dt) auto(dt);
    if (!W) return;
    pulse = still ? 0 : Math.max(0, pulse - dt * 1.1);
    const small = W < 700, r = small ? 17 : Math.min(52, H / 7.4), step = r * 2.5, rows = [H * 0.27, H * 0.73];
    const room = Math.floor((W - r * 2.6) / step);
    g.setTransform(R, 0, 0, R, 0, 0);
    g.clearRect(0, 0, W, H);

    // The strings the beads sit on. Online they reach the switch; offline they stop short.
    plug = still ? Number(online) : plug + (Number(online) - plug) * Math.min(1, dt * 9);
    const stop = W - (1 - plug) * r * 2.6;
    g.strokeStyle = g.fillStyle = INK; g.lineWidth = small ? 4 : 10; g.lineCap = 'butt';
    const dot = (x, y, q) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); };
    for (const y of rows) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(stop, y); g.stroke();
      if (plug < 0.98) { dot(stop, y, r * 0.3); dot(W - r * 0.3, y, r * 0.3); }
    }
    if (pulse > 0) { g.fillStyle = '#fff'; for (const y of rows) dot(W * pulse, y, r * 0.34); g.fillStyle = INK; }   // a blip runs home behind the beads

    const seen = new Set(), beads = [];
    logs.forEach((log, row) => {
      const from = Math.max(0, log.length - room + 1);
      log.forEach((e, i) => {
        if (i < from - 1) return;
        const key = `${row}:${e.id}`, tx = r * 1.4 + (i - from) * step, ty = rows[row];
        seen.add(key);
        let s = sprites.get(key);
        if (!s) {
          const twin = sprites.get(`${1 - row}:${e.id}`);         // a copy arriving from the other device
          s = twin ? { x: twin.x, y: twin.y, vx: 0, vy: 0, z: 1 } : { x: tx + r * 3, y: ty, vx: 0, vy: 0, z: 0 };
          sprites.set(key, s);
        }
        if (still || snap) { s.x = tx; s.y = ty; s.z = 1; }
        else {
          const h = Math.min(dt, 0.033);
          s.vx = (s.vx + (tx - s.x) * 120 * h) * Math.exp(-15 * h); s.vy = (s.vy + (ty - s.y) * 90 * h) * Math.exp(-12 * h);
          s.x += s.vx * h; s.y += s.vy * h; s.z += (1 - s.z) * Math.min(1, h * 12);
        }
        beads.push([s, e]);
      });
    });
    for (const key of sprites.keys()) if (!seen.has(key)) sprites.delete(key);
    snap = false;

    // A rung for every event both devices hold. Offline the ladder stops growing; online it zips shut.
    for (const e of logs[0]) {
      const p = sprites.get(`0:${e.id}`), q = sprites.get(`1:${e.id}`);
      if (p && q) { g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [s, e] of beads) {
      const q = r * s.z;
      g.lineWidth = small ? 3 : 7;
      g.fillStyle = e.who ? '#fff' : INK;
      g.beginPath();
      if (e.who) g.rect(s.x - q * 0.92, s.y - q * 0.92, q * 1.84, q * 1.84); else g.arc(s.x, s.y, q, 0, 7);
      g.fill(); g.stroke();
      if (q < 6) continue;
      g.fillStyle = e.who ? INK : '#fff';
      g.font = `700 ${q * (e.id.length > 3 ? 0.62 : 0.78)}px "Hyperlegible Mono", monospace`;
      g.fillText(e.id, s.x, s.y + q * 0.05);
    }
  }

  const view = loop(canvas, draw);
  fitCanvas(canvas, (w, h, q) => { W = w; H = h; R = q; snap = true; view.paint(); });
  if (held()) [0, 1, 0, 1, 1].forEach((w) => { clock += 1; add(w); });
}
