// Axe, pickaxe and hoe swings: keyframed poses for the farmer, plus the streak the tool head leaves.
import * as THREE from 'three';
import { tween } from './world.js';

// Pose: ax/ay = right arm pitch and yaw, hx = wrist, lean/twist = body, step = front foot, off = left arm yaw, y = crouch,
// grip = turn of the tool in the hand. DOWN has the edge facing the ground; ACROSS has it leading a sideways chop.
const DOWN = -Math.PI / 2, ACROSS = -Math.PI;
const REST = { grip: DOWN, ax: -.35, ay: 0, hx: 1.5, lean: 0, twist: 0, step: 0, off: 0, y: 0 };
const outCubic = t => 1 - (1 - t) ** 3, inCubic = t => t * t * t, smooth = t => t * t * (3 - 2 * t);
// Times are in seconds. `hit` is the moment the head lands.
export const HOLD = { axe: DOWN, pick: DOWN, hoe: DOWN };   // how each tool sits in the hand while carried
export const SWINGS = {
  axe: { dur: .48, hit: .23, reach: 1.1, keys: [
    [0, REST],
    [.17, { grip: ACROSS, ax: -1.95, ay: 1.35, hx: 2.1, lean: -.1, twist: .8, step: -.25, off: 1, y: .03 }, outCubic],
    [.23, { grip: ACROSS, ax: -1.2, ay: .22, hx: 2.95, lean: .16, twist: -.18, step: .5, off: -.5, y: -.05 }, inCubic],
    [.3, { grip: ACROSS, ax: -1.16, ay: .18, hx: 2.95, lean: .19, twist: -.2, step: .5, off: -.5, y: -.06 }, outCubic],
    [.48, REST, smooth]] },
  pick: { dur: .54, hit: .27, reach: 1.05, keys: [
    [0, REST],
    [.2, { grip: DOWN, ax: -2.95, ay: -.12, hx: 1.75, lean: -.26, twist: .16, step: -.25, off: -.3, y: .09 }, outCubic],
    [.27, { grip: DOWN, ax: -.95, ay: -.22, hx: 2.35, lean: .4, twist: -.08, step: .5, off: -.45, y: -.09 }, inCubic],
    [.35, { grip: DOWN, ax: -.9, ay: -.22, hx: 2.3, lean: .42, twist: -.08, step: .5, off: -.45, y: -.1 }, outCubic],
    [.54, REST, smooth]] },
  hoe: { dur: .46, hit: .22, reach: 1, keys: [
    [0, REST],
    [.16, { grip: DOWN, ax: -2.6, ay: -.12, hx: 1.6, lean: -.16, twist: .12, step: -.2, off: -.3, y: .05 }, outCubic],
    [.22, { grip: DOWN, ax: -.7, ay: -.2, hx: 2.5, lean: .42, twist: -.06, step: .45, off: -.4, y: -.1 }, inCubic],
    [.31, { grip: DOWN, ax: -.45, ay: -.2, hx: 2.35, lean: .36, twist: -.06, step: .4, off: -.4, y: -.1 }, outCubic],
    [.46, REST, smooth]] },
};

function poseAt(keys, t) {
  let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++;
  const [t0, a] = keys[i - 1], [t1, b, ease] = keys[i], k = ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))), p = {};
  for (const n in REST) p[n] = a[n] + (b[n] - a[n]) * k; return p;
}
// Puts the farmer in the swing pose. `slide` moves the body towards the target so the head really touches it.
export function applySwing(u, act) {
  const s = SWINGS[act.tool], p = poseAt(s.keys, act.t);
  u.body.rotation.order = u.armR.rotation.order = u.armL.rotation.order = 'YXZ';
  u.body.rotation.set(p.lean, p.twist, 0); u.body.position.set(0, p.y, act.slide * Math.sin(Math.min(1, act.t / s.dur) * Math.PI));
  u.armR.rotation.set(p.ax, p.ay, 0); u.armL.rotation.set(p.ax * .92, p.off, 0); u.hand.rotation.x = p.hx; if (u.hand.children[0]) u.hand.children[0].rotation.y = p.grip;
  u.legR.rotation.x = -p.step; u.legL.rotation.x = p.step * .8;
}
export function clearSwing(u) { u.body.rotation.set(0, 0, 0); u.body.position.set(0, 0, 0); u.armR.rotation.y = u.armL.rotation.y = 0; u.hand.rotation.x = 1.5; if (u.hand.children[0]) u.hand.children[0].rotation.y = DOWN; }

// A pale ribbon along the path of the tool head, sampled from the pose so it is smooth at any frame rate.
export function streak(scene, me, act) {
  const u = me.userData, s = SWINGS[act.tool], from = s.keys[1][0] + .012, n = 14, pos = [], shade = [], idx = [], v = new THREE.Vector3(), was = act.t;
  for (let i = 0; i <= n; i++) { act.t = from + (s.hit - from) * i / n; applySwing(u, act); me.updateMatrixWorld(true);
    for (const y of [.72, 1.12]) { v.set(0, y, 0).applyMatrix4(u.hand.matrixWorld); pos.push(v.x, v.y, v.z); const f = (i / n) ** 1.6 * (y > 1 ? 1 : .25); shade.push(1, 1, 1, f); }
    if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); } }
  act.t = was; applySwing(u, act);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; scene.add(m);
  tween(.17, t => m.material.opacity = .6 * (1 - t), () => { scene.remove(m); g.dispose(); m.material.dispose(); });
}
