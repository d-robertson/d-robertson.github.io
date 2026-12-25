// Channel 0. The approval desk, as a one-lane road. Requests from an AI agent
// roll up to a gate and wait there until a person says yes or sends them back.

import { held } from '../lib.js';
import { note } from '../tone.js';

const ASKS = [
  { ask: 'Can I run the tests?', yes: 'Always.', no: 'Harsh. They were only going to tell you the truth.' },
  { ask: 'Two tests fail. Can I delete them?', yes: 'All green now. Somehow worse.', no: 'Correct. Those two were the useful ones.' },
  { ask: 'Works on my machine. Ship it?', yes: 'Bold. We don’t ship your machine.', no: 'Right. Try it on the real one first.' },
  { ask: 'Can I rewrite it in Rust?', yes: 'See you in March.', no: 'It was forty lines. It’ll live.' },
  { ask: 'I think the answer key is wrong. Check it?', yes: 'Good, because it was. That one really happened. It’s on channel 4.', no: 'Careful. It really was wrong. That story is on channel 4.' },
  { ask: 'Done! I haven’t run it yet.', yes: 'Then it isn’t done.', no: 'There we go. Run it, then say done.' },
];

export function startGate(root) {
  const box = root.querySelector('[data-ask]'), say = root.querySelector('[data-say]'), arm = root.querySelector('.arm');
  let i = 0, busy = false;

  async function decide(ok) {
    if (busy) return;
    busy = true;
    say.textContent = ASKS[i][ok ? 'yes' : 'no'];
    note(ok ? 587 : 262, 0.22, 0.1);
    i = (i + 1) % ASKS.length;
    if (held()) { box.textContent = ASKS[i].ask; busy = false; return; }
    const r = box.getBoundingClientRect(), out = ok ? innerWidth - r.left + 20 : -(r.right + 20);
    arm.classList.toggle('is-up', ok);
    try {
      await box.animate(
        ok ? [{ transform: 'none' }, { transform: `translateX(${out}px)` }]
           : [{ transform: 'none' }, { transform: 'translateX(-26px)', offset: 0.14 }, { transform: 'translateX(-18px)', offset: 0.24 }, { transform: `translateX(${out}px)` }],
        { duration: ok ? 560 : 640, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' },
      ).finished;
      box.textContent = ASKS[i].ask;
      arm.classList.remove('is-up');
      box.getAnimations().forEach((a) => a.cancel());
      await box.animate([{ transform: `translateX(-${innerWidth}px)` }, { transform: 'translateX(0)', offset: 0.8 }, { transform: 'translateX(-9px)', offset: 0.89 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,.2,.3,1)' }).finished;
    } catch { box.textContent = ASKS[i].ask; }
    busy = false;
  }
  root.querySelector('[data-yes]').addEventListener('click', () => decide(true));
  root.querySelector('[data-no]').addEventListener('click', () => decide(false));
}
