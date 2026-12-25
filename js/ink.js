// The hero. Seven plain CSS color bars sit underneath; this canvas lays one
// black ink over all of them, and each bar prints the same photograph through a
// different screen. The pointer behaves like a magnet held against the glass.

import { loop, fitCanvas, clamp, held } from './lib.js';

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const FRAG = `precision highp float;
uniform vec2 uSize;            // canvas, device px
uniform float uR, uT, uTune, uP;
uniform float uEdge[8];        // bar edges, device px
uniform sampler2D uPhoto;
uniform vec4 uFit;             // photograph x, y, w, h in device px
uniform vec3 uMag;             // magnet x, y, strength

float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
vec2 rot(vec2 p, float a){ float s=sin(a), c=cos(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }

// Ink from a ruled screen: the line at x thickens as the tone c gets darker.
float ruled(float x, float P, float c){
  float d = abs(fract(x/P)-.5)*2., a = 1.4/P;
  return 1.-smoothstep(c-a, c+a, d);
}
// Ink from a dot screen.
float dots(vec2 p, float P, float c){
  float d = length(fract(p/P)-.5)*1.4142, a = 1.5/P, r = pow(c,.55)*1.05;
  return (1.-smoothstep(r-a, r+a, d))*step(.004, c);
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uSize.y-gl_FragCoord.y);

  // Not tuned in yet: rows slip sideways until the picture locks.
  float un = 1.-uTune;
  float slip = (hash(floor(p.y/(3.*uR))+floor(uT*24.))-.5)*un*un*460.
             + (hash(floor(p.y/(44.*uR))+floor(uT*11.))-.5)*un*280.;
  vec2 q = p-uMag.xy;
  float reach = 150.*uR, g = uMag.z*exp(-dot(q,q)/(reach*reach));
  vec2 s = uMag.xy + rot(q, g*1.5)*(1.-.42*g);        // bends the screens hard
  vec2 f = uMag.xy + rot(q, g*.3)*(1.-.14*g);         // bends the photograph a little
  f.x += slip*uR;

  vec2 uv = (f-uFit.xy)/uFit.zw;
  float tone = 1.;
  if(uv.x>0. && uv.x<1. && uv.y>0. && uv.y<1.) tone = texture2D(uPhoto, uv).r;
  float dark = 1.-tone;
  float thin = .055;
  float c = mix(thin, 1.14, dark);
  float P = uP*uR;
  vec2 pupil = uFit.xy+uFit.zw*vec2(.6796,.4614);     // the rings in bar 5 start here

  float bar = 0.;
  for(int i=1;i<7;i++) bar += step(uEdge[i], p.x);

  float ink;
  if(bar<.5)       ink = ruled(s.x, P, c);
  else if(bar<1.5) ink = dots(rot(s,.785), P*1.12, max(dark, .018));
  else if(bar<2.5) ink = ruled(s.y+uT*2.*uR, P, c);
  else if(bar<3.5) ink = ruled((s.x+s.y)*.7071, P, c);
  else if(bar<4.5) ink = ruled(length(s-pupil)-uT*3.*uR, P, c);
  else if(bar<5.5) ink = dots(s, P*1.12, max(dark, .018));
  else             ink = max(ruled((s.x-s.y)*.7071, P, c), ruled((s.x+s.y)*.7071, P, mix(-.3,1.,dark)));

  gl_FragColor = vec4(0.,0.,0., ink);
}`;

export async function startInk(box, canvas, bars) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  const photo = new Image();
  photo.src = canvas.dataset.photo;
  if (!gl) return fallback(canvas);
  try { await photo.decode(); } catch { return fallback(canvas); }

  const u = {};
  let fit = null, W = 0, H = 0, R = 1;

  function build() {
    const make = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uSize', 'uR', 'uT', 'uTune', 'uP', 'uEdge', 'uPhoto', 'uFit', 'uMag']) u[n] = gl.getUniformLocation(prog, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  try { build(); } catch { return fallback(canvas); }
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { build(); run.poke(); });

  // Bars widen on springs; the shader and the page share the same numbers.
  const grow = bars.map(() => 1), vel = bars.map(() => 0);
  const ptr = { x: 0, y: 0, on: 0, want: 0, last: -9 };
  const cast = [...box.parentElement.querySelectorAll('.cast i')];   // the row of blocks underneath
  let hot = -1, nudge = -1, tune = held() ? 1 : 0;
  const heat = (i) => { if (i === hot) return; hot = i; if (held()) run.poke(); };

  const point = (e) => {
    const r = box.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.want = 1;
    ptr.last = performance.now();
    heat(e.pointerType === 'mouse' ? bars.indexOf(e.target.closest?.('.bar')) : -1);
  };
  box.addEventListener('pointermove', point);
  box.addEventListener('pointerdown', point);
  box.addEventListener('pointerleave', () => { ptr.want = 0; heat(-1); });
  bars.forEach((b, i) => {
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) heat(i); });
    b.addEventListener('blur', () => heat(-1));
  });

  function draw(dt, t) {
    if (!fit) return;
    const still = held();
    let sum = 0;
    const up = hot >= 0 ? hot : nudge;
    for (let i = 0; i < 7; i++) {
      const want = up < 0 || W < 700 ? 1 : i === up ? (hot < 0 ? 1.7 : 2.15) : (hot < 0 ? 0.89 : 0.81);
      if (still) grow[i] = want;
      else {
        vel[i] = (vel[i] + (want - grow[i]) * 170 * dt) * Math.exp(-17 * dt);
        grow[i] += vel[i] * dt;
      }
      sum += grow[i];
    }
    const edge = [0];
    let x = 0;
    for (let i = 0; i < 7; i++) {
      bars[i].style.flexGrow = cast[i].style.flexGrow = grow[i].toFixed(4);
      x += (grow[i] / sum) * W * R;
      edge.push(x);
    }
    // Nobody touching it for a while: let the magnet drift across the glasses by itself.
    let mx = ptr.x, my = ptr.y, want = ptr.want;
    if (!still && !ptr.want && performance.now() - ptr.last > 3500 && t > 3) {
      mx = W * (0.5 + 0.3 * Math.sin(t * 0.37)); my = H * (0.5 + 0.34 * Math.sin(t * 0.53 + 1));
      ptr.x += (mx - ptr.x) * 0.02; ptr.y += (my - ptr.y) * 0.02; mx = ptr.x; my = ptr.y; want = 0.55;
    }
    ptr.on += (want - ptr.on) * (still ? 1 : Math.min(1, dt * 5));
    tune = still ? 1 : Math.min(1, tune + dt / 1.05);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uSize, canvas.width, canvas.height);
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uT, t % 600);
    gl.uniform1f(u.uTune, 1 - (1 - tune) ** 2);
    gl.uniform1f(u.uP, clamp(W / 262, 4.6, 8.5));
    gl.uniform1fv(u.uEdge, edge);
    gl.uniform4f(u.uFit, fit.x * R, fit.y * R, fit.w * R, fit.h * R);
    gl.uniform3f(u.uMag, mx * R, my * R, still ? 0 : ptr.on);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const run = loop(box, draw);
  fitCanvas(canvas, (w, h, r) => {
    W = w; H = h; R = r;
    // Just the glasses and eyes: as wide as the bars allow, but never taller than them.
    // The frames fill 87.5% of the picture's width and are 2.77 times as wide as they are tall.
    const phone = w < 700, frames = Math.min(w * (phone ? 0.93 : w < 1100 ? 0.8 : 0.74), h * 2.3);
    const pw = frames / 0.875, ph = pw * (photo.height / photo.width);
    // On phones the labels stand up along the bottom, so center the glasses in what is left.
    fit = { w: pw, h: ph, x: w * 0.5 - pw * 0.5009, y: (phone ? (h - 110) * 0.5 : h * 0.485) - ph * 0.505 };
    run.paint();
  });
  canvas.classList.add('is-live');
  /** Widen the bar at x (0..1) as if someone were pointing at it; -1 lets go. */
  return (x) => { nudge = x < 0 ? -1 : Math.min(6, Math.floor(x * 7)); };
}

function fallback(canvas) {
  canvas.parentElement.classList.add('no-gl');
}
