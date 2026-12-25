// Inside the house: a room that grows with each upgrade, and the furniture standing in it.
// Furniture lives in the save as a plain list, S.furniture = [{ k, x, z, r }], so pieces can be added or moved later.
// x and z are measured from the back left corner, r is the number of quarter turns.
import * as THREE from 'three';
import { S } from './state.js';
import { ROOMS, FURNITURE } from './data.js';
import * as M from './models.js';

export const scene = new THREE.Scene(); scene.background = new THREE.Color('#1d1512');
const hemi = new THREE.HemisphereLight('#fff3dc', '#8a6a4a', 1.5), sun = new THREE.DirectionalLight('#fff0d0', 1.7), lamp = new THREE.PointLight('#ffb45c', 0, 14, 1.2);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .03; sun.shadow.bias = -.0006; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); scene.add(hemi, sun, sun.target, lamp);
const glass = new THREE.MeshBasicMaterial({ color: '#a9dcec' }), ember = new THREE.MeshBasicMaterial({ color: '#ff9a3c' }), shade = new THREE.MeshBasicMaterial({ color: '#ffe2a0' }), DAY = new THREE.Color('#a9dcec'), DUSK = new THREE.Color('#1d2f5c');
let shell = null, shellFor = -1, group = null, clock = 0, lids = [], lidOpen = false, stove = null, pieces = [];
export const openLid = on => { lidOpen = on; };

const room = () => ROOMS[S.house];
export const door = () => ({ x: room().w / 2, z: room().d - .35 });
const size = f => { const t = FURNITURE[f.k]; return f.r % 2 ? [t.d, t.w] : [t.w, t.d]; };
// How far a point is from the edge of a piece. Zero means it is on top of it.
const gap = (f, x, z) => { const [w, d] = size(f); return Math.hypot(Math.max(0, Math.abs(x - f.x) - w / 2), Math.max(0, Math.abs(z - f.z) - d / 2)); };

// Each upgrade brings its own pieces. Older saves get theirs the first time they step in.
export function furnish() {
  if (!S.furniture) { S.furniture = []; S.furnished = -1; }
  if (S.furnished >= S.house) return; const first = S.furnished < 0, adds = [];
  while (S.furnished < S.house) adds.push(...ROOMS[++S.furnished].adds.map(([k, x, z, r = 0]) => ({ k, x, z, r }))); if (first) return void S.furniture.push(...adds);
  // The room grew: the door moved and new pieces arrive. Whatever is in the way finds a free spot, or gets packed.
  const all = [...S.furniture, ...adds]; S.furniture = []; for (const f of all) { const p = misfit(f) ? freeSpot(f) : f; if (p) S.furniture.push({ ...f, ...p }); else (S.decor ||= {})[f.k] = (S.decor[f.k] || 0) + 1; }
}
// ---------- placing furniture
const EDGE = .04;
export const middle = () => ({ x: room().w / 2, z: room().d / 2 });
// The closest spot to p on a quarter-tile grid, kept inside the walls.
export function fit(k, r, p) { const [w, d] = size({ k, r }), R = room(), put = (v, s, max) => Math.min(max - s / 2 - EDGE, Math.max(s / 2 + EDGE, Math.round(v * 4) / 4)); return { x: put(p.x, w, R.w), z: put(p.z, d, R.d) }; }
// Says what is wrong with a spot, or nothing if the piece can stand there. Rugs go under everything.
export function misfit(f) {
  const [w, d] = size(f), R = room(), e = .03; if (f.x - w / 2 < -e || f.z - d / 2 < -e || f.x + w / 2 > R.w + e || f.z + d / 2 > R.d + e) return 'It does not fit there.'; if (FURNITURE[f.k].flat) return '';
  if (Math.abs(f.x - R.w / 2) < w / 2 + .55 && f.z + d / 2 > R.d - 1.05) return 'Keep the door free.';
  const hit = S.furniture.find(q => { if (q === f || FURNITURE[q.k].flat) return false; const [a, b] = size(q); return Math.abs(q.x - f.x) < (a + w) / 2 - e && Math.abs(q.z - f.z) < (b + d) / 2 - e; }); return hit ? `The ${FURNITURE[hit.k].name.toLowerCase()} is in the way.` : '';
}
function freeSpot(f) { let best = null, bd = 1e9; for (let x = 0; x <= room().w; x += .25) for (let z = 0; z <= room().d; z += .25) { const p = fit(f.k, f.r, { x, z }), d = Math.hypot(p.x - f.x, p.z - f.z); if (d < bd && !misfit({ ...f, ...p })) { bd = d; best = p; } } return best; }
// A piece of furniture with its moving and glowing parts.
function piece(k, live) {
  const m = M.mesh(M.cached('f_' + k, M.FURNISH[k])), { fire, glow: g } = FURNITURE[k], add = (geo, mt, x, y, z) => { const e = new THREE.Mesh(geo, mt); e.userData.own = true; e.position.set(x, y, z); m.add(e); };
  if (k === 'trunk') { const l = M.mesh(M.cached('f_lid', M.FURNISH.trunk_lid)); l.position.set(0, .4, -.3); m.add(l); if (live) lids.push(l); }
  if (k === 'stove') { const l = M.mesh(M.cached('f_potlid', M.FURNISH.pot_lid)); l.position.set(.22, 1.09, .08); m.add(l); m.userData.lid = l; }
  if (fire) add(new THREE.PlaneGeometry(fire[0], fire[1]), ember, 0, fire[2], fire[3]); if (g) add(new THREE.CylinderGeometry(.14, .25, .34, 9), shade, 0, g, 0); return m;
}
export const sample = k => piece(k, false);
const tile = c => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .55, depthWrite: false })); m.visible = false; scene.add(m); return m; };
const mark = tile('#6fdc6f'), ring = tile('#ffe08a'); let ghost = null, ghostK = '';
const spread = (m, f) => { const [w, d] = size(f); m.position.set(f.x, .06, f.z); m.scale.set(w + .08, 1, d + .08); m.visible = true; };
export function showHeld(f, ok) {
  if ((f?.k || '') !== ghostK) { if (ghost) scene.remove(ghost); ghostK = f?.k || ''; ghost = f && piece(f.k, false); if (ghost) scene.add(ghost); } mark.visible = false; if (!f) return;
  ghost.position.set(f.x, .18, f.z); ghost.rotation.y = -f.r * Math.PI / 2; spread(mark, f); mark.material.color.set(ok ? '#5fe07a' : '#ff4a4a');
}
export function outline(f) { ring.visible = false; if (f) spread(ring, f); }
export function pieceAt(ray) { const caster = new THREE.Raycaster(ray.origin, ray.direction), h = caster.intersectObjects(pieces, true)[0]; let o = h?.object; while (o && !o.userData.f) o = o.parent; if (o) return o.userData.f; const p = ray.intersectPlane(FLOOR, new THREE.Vector3()), under = p && S.furniture.filter(f => gap(f, p.x, p.z) === 0); return under?.find(f => !FURNITURE[f.k].flat) || under?.[0] || null; }
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
// In edit mode the room sits a little higher on the screen, above the bar with the packed pieces.
export const editFocus = () => ({ x: room().w / 2, z: room().d / 2 + .7 + room().d * .16 });
export const blocked = P => solid(P.x, P.z, .22);
// How far back the camera must go to show the whole room while you edit it.
export const editScale = aspect => { const { w, d } = room(); return Math.max(.7, (d * .95 + 5.4) / 12.9, (w + 1.6) * 1.12 / (12.9 * aspect)); };
const clear = g => { if (g) { scene.remove(g); g.traverse(o => o.userData.own && o.geometry.dispose()); } };
// Floor, walls and windows. Built once per house level: every build picks new wood shades, so it must not run while you move furniture.
function buildShell() {
  if (shellFor === S.house) return; clear(shell); shellFor = S.house; shell = new THREE.Group(); scene.add(shell); const { w, d, windows } = room(), H = 2.3, c = w / 2, p = [], own = (g, sh) => { const m = M.mesh(g, sh); m.userData.own = true; shell.add(m); return m; };
  const planks = []; for (let i = 0; i < d * 2; i++) { const cut = 1 + (i * 1.7) % (w - 2), z = .25 + i * .5; planks.push(['box', i % 2 ? '#b98553' : '#b07b4b', [cut - .03, .1, .47], [cut / 2, -.05, z]], ['box', i % 3 ? '#b58050' : '#bf8b58', [w - cut - .03, .1, .47], [cut + (w - cut) / 2, -.05, z]]); }
  planks.push(['box', '#6b452c', [w, .06, d], [c, -.11, d / 2]]); own(planks, false);
  // Log walls. The front one stays low so you can see in.
  for (let i = 0; i < 6; i++) { const y = H / 12 + i * H / 6, t = i % 2 ? '#9b6a42' : '#a5734a', h = H / 6 - .02;
    p.push(['box', t, [w + .4, h, .2], [c, y, -.1]], ['box', t, [.2, h, d + .1], [-.1, y, d / 2 + .05]], ['box', t, [.2, h, d + .1], [w + .1, y, d / 2 + .05]]); }
  p.push(['box', '#5b3a26', [w + .5, .12, .3], [c, H + .05, -.1]], ['box', '#5b3a26', [.3, .12, d + .3], [-.1, H + .05, d / 2]], ['box', '#5b3a26', [.3, .12, d + .3], [w + .1, H + .05, d / 2]], ['box', '#5b3a26', [w, .14, .05], [c, .07, .02]]);
  for (const s of [-1, 1]) p.push(['box', '#9b6a42', [c - .6, .3, .2], [c + s * (c + .6) / 2, .15, d + .1]], ['box', '#5b3a26', [.14, .55, .26], [c + s * .62, .27, d + .1]]);
  p.push(['box', '#a5403a', [1.05, .03, .6], [c, .015, d - .38]], ['box', '#e0a24c', [.85, .035, .42], [c, .017, d - .38]]);
  for (const x of windows) { p.push(['box', '#5b3a26', [1.02, .92, .06], [x, 1.4, .02]], ['box', '#e8d3ac', [1.1, .07, .18], [x, .93, .07]], ['box', '#c4503a', [.2, .84, .05], [x - .44, 1.42, .08]], ['box', '#c4503a', [.2, .84, .05], [x + .44, 1.42, .08]]);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(.86, .76), glass); g.userData.own = true; g.position.set(x, 1.4, .06); shell.add(g); p.push(['box', '#5b3a26', [.05, .76, .04], [x, 1.4, .07]], ['box', '#5b3a26', [.86, .05, .04], [x, 1.4, .07]]); }
  own(p);
  sun.position.set(c + 4, 13, d / 2 + 7); sun.target.position.set(c, 0, d / 2); lamp.position.set(c, 2.4, d / 2);
}
export function build() {
  furnish(); buildShell(); clear(group); lids = []; stove = null; group = new THREE.Group(); scene.add(group);
  pieces = []; S.furniture.forEach((f, i) => { const m = piece(f.k, true); m.position.set(f.x, FURNITURE[f.k].flat ? i * .0015 : 0, f.z); m.rotation.y = -f.r * Math.PI / 2; m.userData.f = f; group.add(m); pieces.push(m); if (f.k === 'stove') { const at = overTop(f); stove = { lid: m.userData.lid, at }; bar.position.set(at.x, 1.95, at.z); } });
}
const solid = (x, z, r) => { const { w, d } = room(); return x < r || z < r + .02 || x > w - r || z > d - r || S.furniture.some(f => !FURNITURE[f.k].flat && gap(f, x, z) < r); };
export function move(o, dx, dz, r = .24) { const stuck = solid(o.x, o.z, r); if (stuck || !solid(o.x + dx, o.z, r)) o.x += dx; if (stuck || !solid(o.x, o.z + dz, r)) o.z += dz; const { w, d } = room(); o.x = Math.min(w - r, Math.max(r, o.x)); o.z = Math.min(d - r, Math.max(r + .02, o.z)); }
// The nearest piece you can use from here, if any.
export function usable(x, z) { let best = null, bd = .62; for (const f of S.furniture) { const g = FURNITURE[f.k].use ? gap(f, x, z) : 9; if (g < bd) { bd = g; best = f; } } return best; }
// A point next to a piece, in the piece's own directions: along its width and out from its middle.
const beside = (f, along, out) => { const a = -f.r * Math.PI / 2; return { x: f.x + Math.cos(a) * along + Math.sin(a) * out, z: f.z - Math.sin(a) * along + Math.cos(a) * out }; };
export const standAt = f => { const t = FURNITURE[f.k]; return { ...beside(f, t.spot || 0, t.d / 2 + .3), a: -f.r * Math.PI / 2 + Math.PI }; };
export const overTop = f => ({ ...beside(f, f.k === 'stove' ? .22 : FURNITURE[f.k].spot || 0, .08), y: 1 });
// Where and which way you sit. A seat next to a table faces the table.
export function seat(f) { const [y, out] = FURNITURE[f.k].seat, t = f.k === 'stool' && S.furniture.find(q => FURNITURE[q.k].use === 'eat' && Math.hypot(q.x - f.x, q.z - f.z) < 1.4), a = t ? Math.atan2(t.x - f.x, t.z - f.z) : -f.r * Math.PI / 2; return { x: f.x + Math.sin(a) * out, z: f.z + Math.cos(a) * out, y, a }; }
export function bedside(from) { const beds = S.furniture.filter(f => FURNITURE[f.k].use === 'sleep'), f = from && beds.sort((a, b) => gap(a, from.x, from.z) - gap(b, from.x, from.z))[0] || beds[0]; if (!f) return door(); const { w, d } = FURNITURE[f.k]; return [[w / 2 + .35, .2], [-w / 2 - .35, .2], [0, d / 2 + .35]].map(([a, o]) => beside(f, a, o)).find(p => !solid(p.x, p.z, .24)) || door(); }
// Over the stove: a progress bar while something cooks, then the finished meal, floating until you take it.
const plane = (w, h, c, z) => { const g = new THREE.PlaneGeometry(w, h); g.translate(w / 2, 0, z); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); };
const bar = new THREE.Group(), back = plane(1.06, .2, '#16352c', 0), fill = plane(1, .13, '#ffe08a', .01); back.position.x = -.53; fill.position.x = -.5; back.renderOrder = 5; fill.renderOrder = 6; bar.add(back, fill); bar.rotation.x = -.8; bar.visible = false; scene.add(bar);
let meal = null, mealId = '';
function showOven() {
  const o = S.oven, done = o && o.t >= o.total; bar.visible = !!o && !done && !!stove; if (o) fill.scale.x = Math.max(.001, Math.min(1, o.t / o.total));
  if (stove) { const busy = o && !done; stove.lid.position.y = 1.09 + (busy ? Math.abs(Math.sin(clock * 13)) * .035 * (1 + Math.sin(clock * 3)) : 0); stove.lid.rotation.z = busy ? Math.sin(clock * 13) * .07 : 0; }
  const id = done ? o.id : ''; if (id !== mealId) { if (meal) scene.remove(meal); meal = id ? M.mesh(M.cached('i' + id, M.ITEMS[id])) : null; if (meal) { meal.scale.setScalar(.5); scene.add(meal); } mealId = id; }
  if (meal && stove) { meal.position.set(stove.at.x, 1.55 + Math.sin(clock * 2.5) * .06, stove.at.z); meal.rotation.y = clock * 1.2; }
}
export function update(dt) { showOven(); clock += dt; for (const l of lids) l.rotation.x += ((lidOpen ? -1.75 : 0) - l.rotation.x) * Math.min(1, dt * 10); const t = S.time, night = Math.max(0, Math.min(1, t > 720 ? (t - 1050) / 130 : (390 - t) / 60)); hemi.intensity = 1.5 - night * .85; sun.intensity = 1.7 - night * 1.35; lamp.intensity = 2 + night * 8; glass.color.copy(DAY).lerp(DUSK, night); ember.color.setHSL(.07 + Math.sin(clock * 7) * .012, 1, .6 + Math.sin(clock * 11) * .05); }
// The room is small, so the camera hangs back instead of sticking to the farmer.
export const focus = P => { const { w, d } = room(); return { x: w / 2 + (P.x - w / 2) * .45, z: d / 2 + (P.z - d / 2) * .4 }; };
export const cameraScale = () => Math.max(.66, Math.min(.92, .4 + room().d * .052));
