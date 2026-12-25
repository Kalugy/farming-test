// What trees and rocks do when they are hit: recoil, chips, sparks, leaves, falling and breaking.
import * as THREE from 'three';
import { tween, season } from './world.js';
import * as M from './models.js';

const CHIP = new THREE.BoxGeometry(.17, .05, .09), CHUNK = new THREE.IcosahedronGeometry(.17, 0), LEAF = new THREE.TetrahedronGeometry(.11), SPARK = new THREE.BoxGeometry(.03, .03, .22), STAR = new THREE.OctahedronGeometry(.2, 0);
const lambert = {}, basic = {};
const lit = c => lambert[c] ||= new THREE.MeshLambertMaterial({ color: c, flatShading: true }), glow = c => basic[c] ||= new THREE.MeshBasicMaterial({ color: c });
const rand = (a, b) => a + Math.random() * (b - a), pickOne = l => l[Math.random() * l.length | 0], Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), V = new THREE.Vector3();

// Thrown pieces: they arc, land, lie still for a moment and shrink away. dir is where the spray points.
function spray(sc, at, dir, { geo, mats, n, speed, up, spread = 1.1, size = [.7, 1.3], life = .8, g = 13, floor = .04 }) {
  const base = Math.atan2(dir.x, dir.z);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, pickOne(mats)), a = base + rand(-spread, spread), v = rand(speed * .45, speed), vy = rand(up * .5, up), s = rand(...size), T = life * rand(.75, 1.15), land = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, at.y - floor))) / g, sx = rand(-14, 14), sz = rand(-14, 14);
    m.castShadow = true; m.position.copy(at); m.scale.setScalar(s); sc.add(m);
    tween(T, t => { const e = t * T, f = Math.min(e, land), slide = e > land ? (1 - Math.exp(-(e - land) * 9)) * .05 * v : 0;
      m.position.set(at.x + Math.sin(a) * (v * f + slide), Math.max(floor, at.y + vy * f - g * f * f / 2), at.z + Math.cos(a) * (v * f + slide)); m.rotation.set(sx * f, a, sz * f); m.scale.setScalar(s * Math.min(1, (1 - t) * 4)); }, () => sc.remove(m)); }
}
function sparks(sc, at, dir, n) { const base = Math.atan2(dir.x, dir.z);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(SPARK, glow(pickOne(['#fff3b0', '#ffc94d']))), v = new THREE.Vector3(Math.sin(base + rand(-1.3, 1.3)), rand(.2, 1.2), Math.cos(base + rand(-1.3, 1.3))).multiplyScalar(rand(2.5, 5)), T = rand(.14, .26); sc.add(m);
    tween(T, t => { m.position.copy(at).addScaledVector(v, t * T); m.lookAt(V.copy(m.position).add(v)); m.scale.set(1 - t, 1 - t, 1.4 - t); }, () => sc.remove(m)); } }
function flash(sc, at, size) { const m = new THREE.Mesh(STAR, glow('#fffbe6')); m.position.copy(at); m.rotation.set(rand(0, 3), rand(0, 3), 0); sc.add(m); tween(.09, t => m.scale.setScalar(size * (.5 + t) * (1 - t * t)), () => sc.remove(m)); }
function dust(sc, x, y, z, n, r, color = '#d9cbb0') {
  for (let i = 0; i < n; i++) { const mt = new THREE.MeshLambertMaterial({ color, transparent: true, depthWrite: false }), m = new THREE.Mesh(CHUNK, mt), a = i / n * 6.28 + rand(-.3, .3), d = r * rand(.6, 1.2); sc.add(m);
    tween(rand(.4, .65), t => { const k = 1 - (1 - t) ** 3; m.position.set(x + Math.cos(a) * d * k, y + .12 + k * .28, z + Math.sin(a) * d * k); m.scale.setScalar(.7 + k * 1.5); mt.opacity = .6 * (1 - t); }, () => { sc.remove(m); mt.dispose(); }); } }

// A soft white puff that rises: steam from the pot, warm water.
export function steam(sc, x, y, z) { const mt = new THREE.MeshLambertMaterial({ color: '#fff', transparent: true, depthWrite: false }), m = new THREE.Mesh(CHUNK, mt), dx = rand(-.12, .12), dz = rand(-.06, .1); sc.add(m);
  tween(rand(.7, 1), t => { m.position.set(x + dx * (1 + t), y + t * .75, z + dz); m.scale.setScalar(.35 + t * .75); mt.opacity = .55 * (1 - t); }, () => { sc.remove(m); mt.dispose(); }); }
// The finished meal pops up out of the pot, hangs there and shrinks away.
export function present(sc, m, x, y, z) { m.position.set(x, y, z); sc.add(m); tween(1.3, t => { const u = Math.min(1, t * 4), o = Math.max(0, (t - .8) * 5); m.position.y = y + (1 - (1 - u) ** 3) * .75; m.rotation.y = t * 3; m.scale.setScalar(Math.max(.001, .55 * u * (1 - o))); }, () => sc.remove(m)); }

// A damped tilt away from the blow. The rest pose is remembered, so quick hits never add up.
function recoil(m, dir, amt, squash = 0) {
  const u = m.userData; u.q0 ||= m.quaternion.clone(); u.s0 ||= m.scale.x; const id = u.recoil = (u.recoil || 0) + 1, axis = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
  tween(.42, t => { if (u.recoil !== id) return; const w = Math.cos(t * 17) * (1 - t) ** 2.2; m.quaternion.copy(Q.setFromAxisAngle(axis, amt * w)).multiply(u.q0); m.scale.set(u.s0 * (1 + squash * w * .6), u.s0 * (1 - squash * w), u.s0 * (1 + squash * w * .6)); },
    () => { if (u.recoil === id) { m.quaternion.copy(u.q0); m.scale.setScalar(u.s0); } });
}
const leafMats = type => (type === 'pine' ? season() === 3 ? ['#e8f1f4', '#357a58'] : ['#2c6b4f', '#357a58'] : M.LEAF[season()]).map(lit);
function leaves(sc, m, type, n) { const s = m.scale.x, mats = leafMats(type);
  for (let i = 0; i < n; i++) { const l = new THREE.Mesh(LEAF, pickOne(mats)), a = rand(0, 6.28), r = rand(.3, 1.05) * s, x = m.position.x + Math.cos(a) * r, z = m.position.z + Math.sin(a) * r, y = rand(1.5, 2.3) * s, T = rand(.8, 1.4), ph = rand(0, 6); sc.add(l);
    tween(T, t => { l.position.set(x + Math.sin(ph + t * 7) * .16, y * (1 - t * t * .5 - t * .5) + .04, z + Math.cos(ph + t * 6) * .16); l.rotation.set(t * 6 + ph, t * 5, ph); l.scale.setScalar(Math.min(1, (1 - t) * 5)); }, () => sc.remove(l)); } }

const back = d => ({ x: -d.x, z: -d.z });
export function chopTree(sc, m, type, dir, young) {
  if (!m) return; const s = m.scale.x, at = new THREE.Vector3(m.position.x - dir.x * .24 * s, young ? .3 : .62, m.position.z - dir.z * .24 * s);
  recoil(m, dir, young ? .3 : .075); flash(sc, at, .8); spray(sc, at, back(dir), { geo: CHIP, mats: ['#e8c48f', '#d9a86c', '#8a5f3e'].map(lit), n: 9, speed: 3.2, up: 4 }); leaves(sc, m, type, young ? 3 : 7);
  if (young) return;
  // The cut: a pale wedge in the bark, on the side you stand, deeper with every hit.
  const u = m.userData; if (!u.cut) { u.cut = new THREE.Mesh(CHUNK, lit('#efd09c')); const d = V.set(-dir.x, 0, -dir.z).applyQuaternion(Q.copy(u.q0).invert()); u.cut.position.set(d.x * .15, .62 / s, d.z * .15); u.cut.rotation.y = Math.atan2(d.x, d.z); u.cutN = 0; m.add(u.cut); }
  u.cutN++; u.cut.scale.set(1.15 + u.cutN * .12, .3 + u.cutN * .17, .75 + u.cutN * .1);
}
export function fellTree(sc, m, type, dir, young, onLand) {
  if (!m) return; const u = m.userData, s = m.scale.x; u.recoil = (u.recoil || 0) + 1; const q0 = u.q0 || m.quaternion.clone(), axis = new THREE.Vector3(dir.z, 0, -dir.x).normalize(), px = m.position.x, pz = m.position.z;
  m.scale.setScalar(s); if (young) return tween(.35, t => { m.quaternion.copy(Q.setFromAxisAngle(axis, 1.4 * t * t)).multiply(q0); m.scale.setScalar(s * (1 - t * t)); }, () => sc.remove(m));
  const w = (type === 'pine' ? .4 : .5) * s, h = .5, stump = M.mesh([['cyl', '#7a5236', [w, h, w], [0, h / 2, 0]], ['cyl', '#e8c48f', [w * .84, .04, w * .84], [0, h + .01, 0]]]); stump.position.set(px, 0, pz); sc.add(stump);
  const pivot = new THREE.Vector3(dir.x * w * .5, h, dir.z * w * .5), arm = new THREE.Vector3(), END = 1.42; let landed = false;
  tween(1.35, t => { const e = t * 1.35, k = Math.min(1, e / .72); let a = END * (.05 * Math.sin(Math.min(1, k * 4) * 1.57) + .95 * k ** 3.4);
    if (e > .72) { const b = Math.min(1, (e - .72) / .3); a -= Math.sin(b * Math.PI) * .09 * (1 - b * .4);
      if (!landed) { landed = true; const l = 1.9 * s; dust(sc, px + dir.x * l, 0, pz + dir.z * l, 9, 1.1); spray(sc, V.set(px + dir.x * l, .5, pz + dir.z * l).clone(), dir, { geo: LEAF, mats: leafMats(type), n: 16, speed: 3, up: 4, spread: 3.14, g: 8 }); onLand?.(); } }
    m.quaternion.copy(Q.setFromAxisAngle(axis, a)).multiply(q0); arm.copy(pivot).negate().applyAxisAngle(axis, a); m.position.set(px + pivot.x + arm.x, pivot.y + arm.y, pz + pivot.z + arm.z);
    const out = Math.max(0, (e - 1.08) / .27); m.scale.setScalar(s * (1 - out * out)); stump.scale.setScalar(Math.max(.001, 1 - out * out)); }, () => { sc.remove(m); sc.remove(stump); });
}

const ORE = { stone: ['#8f959b', '#a7adb1', '#767c83'], iron: ['#8f959b', '#a7adb1', '#d0854f'], gem: ['#8f959b', '#b06cf0', '#c48cff'] };
export function hitRock(sc, m, kind, dir) {
  if (!m) return; const s = m.scale.x, at = new THREE.Vector3(m.position.x - dir.x * .3 * s, .55 * s, m.position.z - dir.z * .3 * s), u = m.userData;
  u.s0 = (u.s0 || s) * .92; recoil(m, dir, .1, .26); flash(sc, at, 1); sparks(sc, at, back(dir), 9); spray(sc, at, back(dir), { geo: CHUNK, mats: ORE[kind].map(lit), n: 6, speed: 2.8, up: 4, size: [.25, .55] }); dust(sc, m.position.x, 0, m.position.z, 4, .55, '#c9c4bd');
}
export function breakRock(sc, m, kind, dir) {
  if (!m) return; const at = new THREE.Vector3(m.position.x, .35, m.position.z); flash(sc, at, 2); sparks(sc, at, dir, 8); dust(sc, at.x, 0, at.z, 9, .95, '#c9c4bd');
  spray(sc, at, dir, { geo: CHUNK, mats: ORE[kind].map(lit), n: 13, speed: 3, up: 5.2, spread: 3.14, size: [.5, 1.35], life: 1, floor: .1 });
}
