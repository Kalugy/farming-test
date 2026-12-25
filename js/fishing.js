// Fishing at the lake: cast, wait, and pull the rod in the moment something bites.
import * as THREE from 'three';
import { S, POND } from './state.js';
import { FISH } from './data.js';
import * as W from './world.js';
import * as I from './impact.js';
import * as M from './models.js';
import { sfx } from './audio.js';

const REACH = 2.4, BITE = 1.15, LEVEL = -.17;   // how far from the shore you may stand, seconds to react, height of the water
export let state = null;   // { phase: cast | wait | bite | land, t, for, x, z, kind }
const float = M.mesh([['ball', '#fffaf0', [.2, .2, .2], [0, 0, 0]], ['ball', '#d62f3a', [.21, .16, .21], [0, .06, 0]], ['cyl', '#fffaf0', [.03, .16, .03], [0, .18, 0]]]), N = 14;
const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)), new THREE.LineBasicMaterial({ color: '#f4f7f2', transparent: true, opacity: .85 })); line.frustumCulled = false;
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0f3a4c', transparent: true, opacity: 0, depthWrite: false })); shadow.scale.set(1.3, 1, .5);
const mark = new THREE.Group(); { const red = new THREE.MeshBasicMaterial({ color: '#ff3b55', depthTest: false, transparent: true }), a = new THREE.Mesh(new THREE.BoxGeometry(.16, .46, .05), red), b = new THREE.Mesh(new THREE.BoxGeometry(.16, .15, .05), red); a.position.y = .3; b.position.y = -.08; a.renderOrder = b.renderOrder = 7; mark.add(a, b); }
for (const o of [float, line, shadow, mark]) { o.visible = false; W.scene.add(o); }
const show = on => { for (const o of [float, line]) o.visible = on; if (!on) shadow.visible = mark.visible = false; };
const tip = new THREE.Vector3(), from = new THREE.Vector3();

export const nearLake = P => Math.hypot(P.x - POND.x, P.z - POND.z) < POND.r + REACH;
// What bites today: every fish has its own seasons, and some only come out in the rain.
function pick() { const s = W.season(), pool = Object.entries(FISH).filter(([, f]) => f.seasons.includes(s) && (!f.rain || W.raining())); let r = Math.random() * pool.reduce((a, [, f]) => a + f.chance, 0); for (const [k, f] of pool) if ((r -= f.chance) < 0) return k; return pool[0][0]; }

export function cast(P) {
  const dx = POND.x - P.x, dz = POND.z - P.z, d = Math.hypot(dx, dz), out = Math.max(1.6, d - POND.r + 1.3 + Math.random() * .6), side = (Math.random() - .5) * .3; P.a = Math.atan2(dx, dz);
  state = { phase: 'cast', t: 0, for: .5, x: P.x + Math.sin(P.a + side) * out, z: P.z + Math.cos(P.a + side) * out, kind: pick(), a: Math.random() * 6.3 }; from.set(0, 0, 0); sfx('whoosh');
}
export function stop() { state = null; show(false); }
// Pulling in: a catch if something is biting, otherwise the line just comes back. Returns what happened.
export function pull() {
  const f = state; if (!f || f.phase === 'cast' || f.phase === 'land') return null; if (f.phase !== 'bite') { stop(); sfx('water'); return 'early'; }
  f.phase = 'land'; f.t = 0; f.for = .65; shadow.visible = mark.visible = false; f.fish = M.mesh(M.cached('i' + f.kind, M.ITEMS[f.kind])); f.fish.scale.setScalar(.5); W.scene.add(f.fish); W.burst(W.scene, f.x, .1, f.z, '#cfeef8', 14); sfx('splash'); return 'caught';
}
// tipOf puts the world position of the rod's tip into the vector it gets. done gets the fish, or null if it escaped.
export function update(dt, P, tipOf, done) {
  const f = state; if (!f) return; f.t += dt; tipOf(tip); show(true); const e = f.t / f.for; let y = LEVEL;
  if (f.phase === 'cast') { if (!from.lengthSq()) from.copy(tip); const k = Math.min(1, e); float.position.set(from.x + (f.x - from.x) * k, from.y + (LEVEL - from.y) * k * k + Math.sin(k * Math.PI) * .9, from.z + (f.z - from.z) * k); if (e >= 1) { f.phase = 'wait'; f.t = 0; f.for = (2.2 + Math.random() * 4.5) * (W.raining() ? .6 : 1); W.burst(W.scene, f.x, .05, f.z, '#cfeef8', 6); sfx('plop'); } }
  if (f.phase === 'wait') { const left = f.for - f.t, near = Math.max(0, 1 - left / 1.6); y += Math.sin(f.t * 2.6) * .025 - (left < .8 && Math.sin(f.t * 16) > .6 ? .05 : 0);   // the shadow swims up, then it nibbles
    shadow.visible = near > 0; shadow.material.opacity = near * .45; shadow.position.set(f.x + Math.cos(f.a) * 1.5 * (1 - near), LEVEL - .02, f.z + Math.sin(f.a) * 1.5 * (1 - near)); shadow.rotation.y = -f.a;
    if (left <= 0) { f.phase = 'bite'; f.t = 0; f.for = BITE; W.burst(W.scene, f.x, .05, f.z, '#cfeef8', 9); sfx('bite'); } }
  else if (f.phase === 'bite') { y -= .13 + Math.sin(f.t * 30) * .05; mark.visible = true; mark.position.set(P.x, 2.55 + Math.abs(Math.sin(f.t * 9)) * .14, P.z); mark.rotation.x = -.75; if (e >= 1) { stop(); done(null); return; } }
  else if (f.phase === 'land') { const k = Math.min(1, e); f.fish.position.set(f.x + (P.x - f.x) * k, LEVEL + (1.5 - LEVEL) * k + Math.sin(k * Math.PI) * 1.4, f.z + (P.z - f.z) * k); f.fish.rotation.set(0, f.t * 6, Math.sin(f.t * 26) * .5); float.position.copy(f.fish.position); if (e >= 1) { const m = f.fish, kind = f.kind; stop(); W.scene.remove(m); I.present(W.scene, M.mesh(M.cached('i' + kind, M.ITEMS[kind])), P.x, 1.7, P.z); done(kind); return; } }
  if (f.phase === 'wait' || f.phase === 'bite') float.position.set(f.x, y, f.z);
  const q = line.geometry.attributes.position, slack = f.phase === 'wait' ? .55 : f.phase === 'cast' ? .25 : .04; for (let i = 0; i < N; i++) { const k = i / (N - 1); q.setXYZ(i, tip.x + (float.position.x - tip.x) * k, tip.y + (float.position.y + .15 - tip.y) * k - Math.sin(k * Math.PI) * slack, tip.z + (float.position.z - tip.z) * k); } q.needsUpdate = true;
}
