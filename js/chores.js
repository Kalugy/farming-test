// Small things to do at home: sit down, wash your hands, cook. Each is a pose for the farmer that runs until it is done.
export const CHORES = { sit: { dur: Infinity }, wash: { dur: 2 }, cook: { dur: 2.6 } };
export function applyChore(u, c) {
  const t = c.t, ease = Math.min(1, t * 5) * Math.min(1, Math.max(0, (CHORES[c.kind].dur - t) * 5)), s = Math.sin(t * 15), b = u.body, L = u.armL.rotation, R = u.armR.rotation;
  b.rotation.order = L.order = R.order = 'YXZ'; u.hand.rotation.x = 1.5;
  if (c.kind === 'sit') { b.position.y = c.y + Math.sin(t * 1.8) * .008; b.rotation.set(-.04, 0, 0); u.legL.rotation.x = -1.45; u.legR.rotation.x = -1.45 + Math.max(0, Math.sin(t * 2.2)) * .12; L.set(-.75, .25, 0); R.set(-.75, -.25, 0); }
  if (c.kind === 'wash') { b.position.y = 0; b.rotation.set(.22 * ease, 0, 0); L.set((-1.15 + s * .13) * ease, .62 * ease, 0); R.set((-1.15 - s * .13) * ease, -.62 * ease, 0); }
  if (c.kind === 'cook') { b.position.y = Math.abs(Math.sin(t * 5)) * .02; b.rotation.set(.12 * ease, 0, 0); L.set(-.5 * ease, .5 * ease, 0); R.set((-1.35 + Math.cos(t * 8) * .1) * ease, (-.1 + Math.sin(t * 8) * .24) * ease, 0); u.hand.rotation.x = 2.5; }
}
