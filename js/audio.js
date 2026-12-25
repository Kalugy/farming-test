// Tiny synth: soft effects and a slow pentatonic tune. No audio files.
let ctx, out, on = true, timer;
export const audio = {
  start() { if (ctx) return; try { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = on ? .5 : 0; out.connect(ctx.destination); tune(); } catch {} },
  toggle() { on = !on; if (out) out.gain.value = on ? .5 : 0; return on; },
};
function note(f, t, d, v, type = 'sine', slide = 1) {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * slide, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .012); g.gain.exponentialRampToValueAtTime(.0001, s + d);
  o.connect(g).connect(out); o.start(s); o.stop(s + d + .02);
}
let hiss; const vary = () => .92 + Math.random() * .16;
// Filtered noise: the wood crack, stone crunch and air in the swings.
function noise(f, t, d, v, type = 'bandpass', q = 1, slide = 1) {
  if (!ctx) return; if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const a = hiss.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + t; n.buffer = hiss; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(f * slide, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .006); g.gain.exponentialRampToValueAtTime(.0001, s + d); n.connect(b).connect(g).connect(out); n.start(s, Math.random() * .5); n.stop(s + d + .02);
}
const FX = {
  sizzle: () => { noise(5200, 0, 1.1, .12, 'highpass', .7); noise(5200, 1, 1.2, .1, 'highpass', .7); [.2, .55, .9, 1.4, 1.8].forEach(t => note(300 * vary(), t, .07, .1, 'sine', 1.7)); },
  bubble: () => note(240 * vary(), 0, .08, .07, 'sine', 1.8), wash: () => noise(1300, 0, 1.6, .22, 'bandpass', .7, 1.3), meal: () => [523, 659, 784].forEach((f, i) => note(f, i * .09, .3, .18, 'triangle')),
  plop: () => note(420, 0, .12, .25, 'sine', .45), bite: () => { note(880, 0, .09, .22, 'square', 1.2); note(1175, .1, .12, .22, 'square', 1.1); }, splash: () => { noise(1100, 0, .4, .4, 'bandpass', .7, .5); note(300, 0, .15, .2, 'sine', .5); },
  door: () => { note(150, 0, .12, .3, 'triangle', .6); noise(700, .02, .16, .12, 'bandpass', 4, 1.6); },
  whoosh: () => noise(500, 0, .13, .16, 'bandpass', 1.2, 2.6),
  chop: () => { const k = vary(); noise(1500 * k, 0, .06, .5, 'bandpass', .9, .6); note(420 * k, 0, .07, .2, 'triangle', .6); note(150 * k, 0, .15, .45, 'triangle', .45); },
  mine: () => { const k = vary(); noise(3200, 0, .04, .3, 'highpass'); note(2150 * k, 0, .22, .07, 'sine', .98); note(3240 * k, 0, .14, .04, 'sine', .98); note(190 * k, 0, .11, .35, 'triangle', .5); },
  creak: () => { [0, .11, .2, .27, .33].forEach((t, i) => noise(900 + i * 160, .05 + t, .05, .22, 'bandpass', 5, .7)); note(140, .05, .5, .08, 'sawtooth', .6); },
  thud: () => { noise(260, 0, .35, .7, 'lowpass', 1, .3); note(85, 0, .3, .5, 'sine', .45); noise(2600, .02, .4, .1, 'bandpass', .6, .5); },
  crumble: () => { noise(700, 0, .28, .5, 'lowpass', 1, .3); [.05, .11, .19].forEach(t => note(260 * vary(), t, .06, .16, 'triangle', .6)); },
  hoe: () => note(110, 0, .16, .4, 'triangle', .5), water: () => [0, .05, .1].forEach((t, i) => note(700 + i * 180, t, .09, .1, 'sine', .6)),
  sow: () => note(520, 0, .08, .15, 'sine', 1.3), pick: () => { note(620, 0, .1, .2); note(930, .07, .16, .2); }, coin: () => { note(990, 0, .08, .14, 'square'); note(1320, .07, .2, .12, 'square'); },
  swing: () => note(380, 0, .12, .12, 'sawtooth', .35), hit: () => note(230, 0, .14, .3, 'square', .4), hurt: () => note(190, 0, .28, .3, 'sawtooth', .5),
  build: () => [392, 494, 587, 784].forEach((f, i) => note(f, i * .1, .35, .2, 'triangle')), no: () => note(160, 0, .12, .15, 'triangle', .8), sleep: () => [523, 392, 330, 262].forEach((f, i) => note(f, i * .22, .6, .15)),
};
export const sfx = n => FX[n]?.();
let step = 0; const SCALE = [262, 294, 330, 392, 440, 523, 587, 659], ROOT = [131, 110, 147, 98];
function tune() { clearInterval(timer); timer = setInterval(() => { if (!on || document.hidden) return; step++;
  if (step % 8 === 1) { const r = ROOT[(step >> 3) % 4]; note(r, 0, 3.6, .09, 'triangle'); note(r * 1.5, .05, 3.4, .05); }
  if (Math.random() < .42) note(SCALE[Math.random() * 8 | 0], 0, 1.3, .065, 'triangle'); }, 480); }
