// "Bars and tone." Silent until the visitor asks for sound.

let ctx = null, out = null, on = false;
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];

export function setTone(next) {
  on = next;
  if (on && !ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = 0.5;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2600;
    out.connect(soft).connect(ctx.destination);
  }
  if (on) ctx.resume();
}

/** One short note. `freq` in Hz, `len` in seconds. */
export function note(freq, len = 0.35, level = 0.16, type = 'triangle') {
  if (!on || !ctx) return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

export const bar = (i, len) => note(SCALE[i % 7] * (i >= 7 ? 2 : 1), len);
