import { held, setHold } from './lib.js';
import { startInk } from './ink.js';
import { startStretch } from './stretch.js';
import { setTone, bar as barNote } from './tone.js';
import { startGate } from './idents/gate.js';
import { startFilm } from './idents/film.js';
import { startFace } from './idents/face.js';
import { startWire } from './idents/wire.js';
import { startWord, startTrials } from './idents/static.js';
import { startMerge } from './idents/merge.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];

// One broken picture should never take the words down with it.
const safely = (fn) => { try { fn(); } catch (err) { console.error(err); } };

const set = $('.set'), bars = $$('.bar');
const ink = startInk(set, $('.ink'), bars).catch(console.error);
let pull = () => {};
if (!held()) safely(() => { pull = startStretch($('.name'), $('.hero')); });

// Once the picture has tuned in, one wave runs through the bars and the name
// together: a hint that both answer to the pointer. Any real input cancels it.
ink.then((nudge) => {
  if (!nudge || held() || scrollY > 40) return;
  let t0 = 0, live = true;
  const stop = () => { if (live) { live = false; nudge(-1); pull(-1); } };
  for (const t of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(t, stop, { once: true, passive: true });
  const step = (now) => {
    if (!live) return;
    t0 ||= now;
    const x = (now - t0 - 1000) / 1300;
    if (x > 1) return stop();
    if (x > 0) { nudge(x); pull(x); }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});
const pieces = { gate: startGate, film: startFilm, face: startFace, wire: startWire, word: startWord, trials: startTrials, merge: startMerge };
for (const el of $$('[data-ident]')) safely(() => pieces[el.dataset.ident](el));

// --- the strip: appears once the big bars have scrolled away
const strip = $('.strip'), links = $$('a', strip);
strip.hidden = false;
new IntersectionObserver(([e]) => strip.classList.toggle('is-on', !e.isIntersecting), { rootMargin: '-36px 0px 0px' }).observe(set);
const spy = new IntersectionObserver((seen) => {
  for (const e of seen) {
    const a = links.find((l) => l.hash === `#${e.target.id}`);
    if (e.isIntersecting) { links.forEach((l) => l.removeAttribute('aria-current')); a?.setAttribute('aria-current', 'true'); }
  }
}, { rootMargin: '-40% 0px -59% 0px' });
$$('.ch').forEach((s) => spy.observe(s));

// --- changing channel: the bar you pressed grows until it is the page
function tune(link, e) {
  const to = document.getElementById(link.hash.slice(1));
  if (!to || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
  e.preventDefault();
  let landed = false;
  const land = () => {
    landed = true;
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    window.scrollTo({ top: to.getBoundingClientRect().top + scrollY, behavior: 'instant' });
    $('h2', to)?.focus({ preventScroll: true });
  };
  if (held()) return land();
  const from = link.getBoundingClientRect(), w = document.createElement('div');
  w.className = 'wipe';
  w.style.cssText = `left:0;top:0;width:100vw;height:100vh;background:${getComputedStyle(to).backgroundColor}`;
  document.body.append(w);
  const box = `inset(${Math.max(0, from.top)}px ${Math.max(0, innerWidth - from.right)}px ${Math.max(0, innerHeight - from.bottom)}px ${Math.max(0, from.left)}px)`;
  const grow = w.animate([{ clipPath: box }, { clipPath: 'inset(0px)' }], { duration: 380, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' });
  const done = () => { if (landed) return; land(); w.animate([{ clipPath: 'inset(0px)' }, { clipPath: 'inset(0px 0px 100% 0px)' }], { duration: 300, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished.finally(() => w.remove()); setTimeout(() => w.remove(), 600); };
  grow.finished.then(done, done);
  setTimeout(done, 700);
}
[...bars, ...links, ...$$('.plug a[href^="#"]')].forEach((a) => a.addEventListener('click', (e) => tune(a, e)));

// --- hold (pause everything), sound, and the off switch
const holds = $$('button[data-hold]');
for (const b of holds) b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; holds.forEach((h) => h.setAttribute('aria-pressed', String(on))); setHold(on); });
for (const b of $$('[data-print]')) b.addEventListener('click', () => print());
for (const b of $$('button[data-tone]')) b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); $('span', b).textContent = on ? 'on' : 'off'; setTone(on); if (on) [0, 2, 4, 5].forEach((n, i) => setTimeout(() => barNote(n, 0.5), i * 90)); });
bars.forEach((b, i) => { b.addEventListener('pointerenter', () => barNote(i, 0.45)); b.addEventListener('focus', () => barNote(i, 0.45)); });

const dark = $('.dark'), off = $('[data-off]');
off.addEventListener('click', () => { dark.hidden = false; dark.classList.add('is-off'); dark.focus({ preventScroll: true }); });
dark.addEventListener('click', () => { dark.hidden = true; dark.classList.remove('is-off'); window.scrollTo({ top: 0, behavior: 'instant' }); $('.bar').focus({ preventScroll: true }); });
dark.addEventListener('keydown', (e) => { if (e.key === 'Escape') dark.click(); });

// --- for anyone who opens the back of the set
console.log(['#e7e7e4', '#ffd60a', '#12c8dc', '#1dbb54', '#ea2ba2', '#f4401f', '#1c30dc'].map(() => '%c        ').join('') + '\n%cYou took the back off. Everything here is plain HTML, CSS and JavaScript, no build step.\nhttps://github.com/d-robertson/d-robertson.github.io', ...['#e7e7e4', '#ffd60a', '#12c8dc', '#1dbb54', '#ea2ba2', '#f4401f', '#1c30dc'].map((c) => `background:${c};font-size:28px`), 'font-size:13px');
