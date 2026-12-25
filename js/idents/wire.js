// Channel 3. A small bathroom fan unit, wired up and simulated the way the real
// project does it: power spreads from the source through closed switches, and
// everything on screen is worked out from that. A yellow glow means the wire is
// live. Moving dots mean current is flowing. Those are not the same thing.

import { loop, held } from '../lib.js';

const NS = 'http://www.w3.org/2000/svg';
const LOADS = ['light', 'fan', 'heat'];
const INK = '#0a0a0b', RED = '#f4401f', BLUE = '#1c30dc', WHITE = '#fff', COPPER = '#b8622b';
// Each switched wire changes color where the house wiring meets the unit.
const HOUSE = { light: RED, fan: BLUE, heat: INK }, UNIT = { light: BLUE, fan: INK, heat: RED };

const WIDE = {
  size: [1600, 612], src: [0, 172, 196, 136], label: 22,
  hot: { trunk: [[196, 240], [360, 240]], light: [[360, 240], [360, 100], [460, 100]], fan: [[360, 240], [460, 240]], heat: [[360, 240], [360, 380], [460, 380]] },
  sw: { light: [460, 100, 120], fan: [460, 240, 120], heat: [460, 380, 120] },
  house: { light: [[580, 100], [880, 100]], fan: [[580, 240], [880, 240]], heat: [[580, 380], [880, 380]] },
  unit: { light: [[880, 100], [1216, 100]], fan: [[880, 240], [1200, 240]], heat: [[880, 380], [1180, 380]] },
  load: { light: [1264, 100, 44], fan: [1264, 240, 62], heat: [1264, 380, 55] },
  back: { light: [[1312, 100], [1500, 100], [1500, 240]], fan: [[1330, 240], [1500, 240]], fanDown: [[1500, 240], [1500, 380]], heat: [[1350, 380], [1500, 380]], trunk: [[1500, 380], [1500, 556], [104, 556], [104, 308]] },
  ground: [[40, 308], [40, 600], [1060, 600], [1060, 462]],
  box: [880, 14, 717.5, 448],
};
const TALL = {
  size: [400, 610], src: [12, 14, 128, 74], label: 13.5,
  hot: { trunk: [[44, 88], [44, 160]], light: [[44, 160], [84, 160]], fanDown: [[44, 160], [44, 296]], fan: [[44, 296], [84, 296]], heat: [[44, 296], [44, 432], [84, 432]] },
  sw: { light: [84, 160, 66], fan: [84, 296, 66], heat: [84, 432, 66] },
  house: { light: [[150, 160], [206, 160]], fan: [[150, 296], [206, 296]], heat: [[150, 432], [206, 432]] },
  unit: { light: [[206, 160], [252, 160]], fan: [[206, 296], [244, 296]], heat: [[206, 432], [240, 432]] },
  load: { light: [290, 160, 36], fan: [290, 296, 44], heat: [290, 432, 38] },
  back: { light: [[328, 160], [368, 160], [368, 296]], fan: [[336, 296], [368, 296]], fanDown: [[368, 296], [368, 432]], heat: [[344, 432], [368, 432]], trunk: [[368, 432], [368, 560], [18, 560], [18, 88]] },
  ground: [[120, 88], [120, 116], [206, 116]],
  box: [206, 96, 182, 410],
};

const el = (tag, attrs, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  parent?.append(n);
  return n;
};
function route(p, r = 18) {              // a polyline with rounded corners
  let d = `M${p[0]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const cut = (from) => { const L = Math.hypot(from[0] - b[0], from[1] - b[1]), k = Math.min(r, L / 2) / L; return [b[0] + (from[0] - b[0]) * k, b[1] + (from[1] - b[1]) * k]; };
    d += `L${cut(a)}Q${b} ${cut(c)}`;
  }
  return d + `L${p[p.length - 1]}`;
}

export function startWire(root) {
  const mount = root.querySelector('[data-board]'), say = root.querySelector('[data-say]');
  const on = { power: true, light: false, fan: false, heat: false };
  const intro = say.textContent;
  let touched = false, spin = 0, speed = 0, parts = null, tall = null;

  // --- the model: what is live, what carries current
  const live = () => {
    const nets = { hot: on.power };
    for (const l of LOADS) nets[l] = nets.hot && on[l];
    return nets;
  };

  function build() {
    const P = tall ? TALL : WIDE, thick = tall ? 0.62 : 1;
    mount.innerHTML = '';
    const svg = el('svg', { viewBox: `0 0 ${P.size}`.replace(',', ' '), role: 'group', 'aria-label': 'Wiring for a bathroom fan unit with a light, a fan and a heater' }, mount);
    const glow = el('g', { class: 'glow' }, svg), wires = el('g', { fill: 'none', 'stroke-linejoin': 'round' }, svg);
    parts = { wires: [], loads: {}, sw: {} };

    const [bx, by, bw, bh] = P.box;
    el('rect', { x: bx, y: by, width: bw, height: bh, rx: 4, fill: '#fff', 'fill-opacity': 0.17, stroke: INK, 'stroke-width': 5 * thick, 'stroke-dasharray': `${16 * thick} ${11 * thick}` }, wires);

    // net: which net must be live to glow; flow: which loads push current through this piece
    const casing = (d) => el('path', { d, stroke: INK, 'stroke-width': 17 * thick, class: 'draw', pathLength: 1 }, wires);
    const wire = (pts, color, net, flow, cased) => {
      const d = route(pts, tall ? 12 : 22), w = { net, flow };
      if (net) w.glow = el('path', { d, fill: 'none', stroke: 'var(--yellow)', 'stroke-width': 40 * thick, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, glow);
      if (!cased) casing(d);
      if (color !== INK) el('path', { d, stroke: color, 'stroke-width': 9.5 * thick, class: 'draw', pathLength: 1 }, wires);
      if (flow) w.dots = el('path', { d, class: 'dots', stroke: color === WHITE ? INK : '#fff', 'stroke-width': 6.5 * thick, 'stroke-linecap': 'round', 'stroke-dasharray': '0 26' }, wires);
      parts.wires.push(w);
    };
    wire(P.ground, COPPER, null, null);
    for (const p of Object.values(P.back)) casing(route(p, tall ? 12 : 22));    // all casings first, so the joints stay open
    wire(P.back.trunk, WHITE, null, LOADS, true);
    wire(P.back.light, WHITE, null, ['light'], true);
    wire(P.back.fan, WHITE, null, ['fan'], true);
    wire(P.back.fanDown, WHITE, null, ['light', 'fan'], true);
    wire(P.back.heat, WHITE, null, ['heat'], true);
    wire(P.hot.trunk, INK, 'hot', LOADS);
    if (P.hot.fanDown) wire(P.hot.fanDown, INK, 'hot', ['fan', 'heat']);
    for (const l of LOADS) {
      wire(P.hot[l], INK, 'hot', [l]);
      wire(P.house[l], HOUSE[l], l, [l]);
      wire(P.unit[l], UNIT[l], l, [l]);
      const at = P.unit[l][0];
      el('circle', { cx: at[0], cy: at[1], r: 15 * thick, fill: '#fff', stroke: INK, 'stroke-width': 7 * thick }, wires);
    }

    const tag = (x, y, text, anchor = 'start') => {
      const g = el('g', { 'pointer-events': 'none' }, svg), w = (text.length * 0.632 + 0.92) * P.label, h = P.label * 1.55;
      const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
      el('rect', { x: left, y, width: w, height: h, fill: INK }, g);
      el('text', { x: left + P.label * 0.45, y: y + h * 0.69, fill: '#fff', 'font-size': P.label, class: 'mono' }, g).textContent = text;
    };
    if (tall) tag(bx - 2.5 * thick, by + bh - P.label * 1.55 + 2.5 * thick, 'The unit'); else tag(bx - 2.5, by - 2.5, 'Inside the unit');
    if (!tall) tag(bx - 12, by - 2.5, 'House side', 'end');

    // loads
    for (const l of LOADS) {
      const [x, y, r] = P.load[l], g = el('g', { class: `load ${l}` }, svg), sw = 9 * thick;
      if (l === 'light') {
        parts.halo = el('circle', { cx: x, cy: y, r: r * (tall ? 1.95 : 2.3), fill: '#fff6c2', class: 'halo' }, glow);
        for (let i = 0; i < 12; i++) { if (i % 6 === 0) continue; const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); el('line', { x1: x + c * r * 1.26, y1: y + s * r * 1.26, x2: x + c * r * 1.5, y2: y + s * r * 1.5, stroke: INK, 'stroke-width': sw * 0.8, 'stroke-linecap': 'round', class: 'ray' }, g); }
        el('circle', { cx: x, cy: y, r, stroke: INK, 'stroke-width': sw, class: 'glass' }, g);
        const k = r * 0.68; el('path', { d: `M${x - k},${y - k}L${x + k},${y + k}M${x + k},${y - k}L${x - k},${y + k}`, stroke: INK, 'stroke-width': sw * 0.8 }, g);
      } else if (l === 'fan') {
        el('circle', { cx: x, cy: y, r, fill: '#fff', stroke: INK, 'stroke-width': sw }, g);
        const blades = el('g', {}, g);
        for (let i = 0; i < 5; i++) el('path', { d: `M0,0C${r * 0.1},${-r * 0.5} ${r * 0.62},${-r * 0.78} ${r * 0.5},${-r * 0.42}C${r * 0.44},${-r * 0.16} ${r * 0.16},${-r * 0.06} 0,0`, fill: INK, transform: `rotate(${i * 72}) scale(1.28)` }, blades);
        el('circle', { cx: x, cy: y, r: r * 0.15, fill: '#fff', stroke: INK, 'stroke-width': sw * 0.6 }, g);
        parts.blades = blades; parts.hub = [x, y];
      } else {
        el('rect', { x: x - r * 1.5, y: y - r * 0.82, width: r * 3, height: r * 1.64, rx: 4, fill: '#fff', stroke: INK, 'stroke-width': sw }, g);
        let d = `M${x - r * 1.18},${y}`; for (let i = 0; i < 7; i++) d += `L${x - r * 1.0 + i * r * 0.333},${y + (i % 2 ? 1 : -1) * r * 0.46}`; d += `L${x + r * 1.18},${y}`;
        el('path', { d, fill: 'none', stroke: INK, 'stroke-width': sw, 'stroke-linejoin': 'round', class: 'coil' }, g);
      }
      parts.loads[l] = g;
    }

    // switches: real controls, usable from the keyboard
    const control = (key, name, x, y, w, h, art) => {
      const g = el('g', { class: 'sw', role: 'switch', tabindex: 0, 'aria-label': name }, svg);
      el('rect', { x, y, width: w, height: h, fill: 'transparent', class: 'hit' }, g);
      art(g);
      const flip = () => { touched = true; say.parentElement.setAttribute('aria-live', 'polite'); on[key] = !on[key]; show(); };
      g.addEventListener('click', flip);
      g.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
      parts.sw[key] = g;
    };
    for (const l of LOADS) {
      const [x, y, w] = P.sw[l];
      control(l, `${l[0].toUpperCase() + l.slice(1)} switch`, x - 14, y - w * 0.62, w + 28, w * 0.62 + (tall ? 16 : 24) + P.label * 1.55, (g) => {
        const blade = el('g', { class: 'blade', style: `transform-origin:${x}px ${y}px` }, g);
        el('line', { x1: x, y1: y, x2: x + w, y2: y, stroke: INK, 'stroke-width': 17 * thick, 'stroke-linecap': 'round' }, blade);
        el('line', { x1: x + w * 0.46, y1: y, x2: x + w * 0.8, y2: y, stroke: '#fff', 'stroke-width': 7 * thick, 'stroke-linecap': 'round' }, blade);
        for (const cx of [x, x + w]) el('circle', { cx, cy: y, r: 13 * thick, fill: '#fff', stroke: INK, 'stroke-width': 7 * thick }, g);
      });
      const nm = l[0].toUpperCase() + l.slice(1);
      tag(x + w * 0.5, y + (tall ? 16 : 24), nm, 'middle');
    }
    const [sx, sy, sw, sh] = P.src;
    control('power', 'House power', sx, sy, sw, sh, (g) => {
      el('rect', { x: sx, y: sy, width: sw, height: sh, fill: INK }, g);
      el('rect', { x: sx + sw * 0.62, y: sy + sh * 0.16, width: sw * 0.26, height: sh * 0.68, fill: '#3a3a3d' }, g);
      el('rect', { x: sx + sw * 0.64, y: sy + sh * 0.18, width: sw * 0.22, height: sh * 0.32, fill: '#fff', class: 'throw', style: `--drop:${sh * 0.32}px` }, g);
      const t = el('text', { x: sx + sw * 0.09, y: sy + sh * 0.43, fill: '#fff', 'font-size': P.label, class: 'mono' }, g);
      t.textContent = 'House'; el('tspan', { x: sx + sw * 0.09, dy: P.label * 1.25 }, t).textContent = 'power';
    });
    show();
  }

  function show() {
    const nets = live(), running = LOADS.filter((l) => nets[l]);
    for (const w of parts.wires) {
      w.glow?.classList.toggle('is-on', Boolean(nets[w.net]));
      w.dots?.classList.toggle('is-on', w.flow.some((l) => nets[l]));
    }
    parts.halo.classList.toggle('is-on', nets.light);
    for (const l of LOADS) { parts.loads[l].classList.toggle('is-on', nets[l]); parts.sw[l].setAttribute('aria-checked', String(on[l])); }
    parts.sw.power.setAttribute('aria-checked', String(on.power));
    say.textContent = !touched ? intro : !on.power
      ? 'Power off. Nothing glows, so nothing is live.'
      : running.length === 0
        ? 'Every switch is off, and the glowing wires are still live. That is the thing a paper diagram never shows you.'
        : `The ${running.join(' and the ').replace(' and the ', running.length > 2 ? ', the ' : ' and the ')} ${running.length > 1 ? 'are' : 'is'} on. Glow means live. Moving dots mean current: out on the colored wire, home on the white one.`;
    run?.poke();
  }

  let run = null;
  const fit = () => { const next = mount.clientWidth < 700; if (next !== tall) { tall = next; build(); } };
  fit();
  new ResizeObserver(fit).observe(mount);

  run = loop(mount, (dt) => {
    const want = live().fan ? 620 : 0;
    speed += (want - speed) * (dt ? 1 - Math.exp(-dt * (want ? 1.9 : 0.9)) : 0);
    spin = (spin + speed * dt) % 360;
    parts.blades.setAttribute('transform', `translate(${parts.hub}) rotate(${spin.toFixed(1)})`);
  });

  // First sight: the wires draw themselves, then each switch gets flipped once.
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    root.classList.add('is-drawn');
    if (held()) { on.light = on.fan = true; show(); return; }
    ['light', 'fan', 'heat'].forEach((l, i) => setTimeout(() => { if (!touched) { on[l] = true; show(); } }, 1700 + i * 750));
    setTimeout(() => { if (!touched) { on.heat = false; show(); } }, 6200);
  }, { rootMargin: '0px 0px -35% 0px' }).observe(mount);
}
