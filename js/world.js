// The farm scene: ground, plants, buildings, light and weather. Reads S, never changes it.
import * as THREE from 'three';
import { S, unkey, key, onPath, POND, STALL, CAVE, BIN } from './state.js';
import { CROPS, HOUSES, LANDS, TREES, SAPLINGS, DAYS_PER_SEASON } from './data.js';
import * as M from './models.js';

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#bfe3ee', 34, 70); scene.background = new THREE.Color('#bfe3ee');
const hemi = new THREE.HemisphereLight('#dff2ff', '#7a8f52', 1.5), sun = new THREE.DirectionalLight('#fff1cf', 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
scene.add(hemi, sun, sun.target);
const lamp = new THREE.PointLight('#ffb85c', 0, 11, 1.4), lantern = new THREE.PointLight('#ffca7a', 0, 9, 1.3); scene.add(lamp, lantern);
export const tweens = [];
// The first frame is set at once, so nothing new is ever drawn at the scene's zero point before it moves into place.
export const tween = (d, fn, end) => { tweens.push({ t: 0, d, fn, end }); fn(0); };

export const season = () => Math.floor((S.day - 1) / DAYS_PER_SEASON) % 4;
export const raining = (d = S.day) => d > 2 && (Math.sin(d * 127.1) * 43758.5453 % 1 + 1) % 1 < .24;

// ---------- ground
const hash = (x, z) => ((Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1 + 1) % 1;
function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = t => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
  return l(l(hash(i, j), hash(i + 1, j), s(u)), l(hash(i, j + 1), hash(i + 1, j + 1), s(u)), s(v)); }
const GRASS = [['#7dbb4b', '#94cb58', '#5fa345'], ['#5da544', '#7ab84c', '#478f3f'], ['#b99a45', '#cfae52', '#a07c3a'], ['#e6eef2', '#f6fafc', '#d2dfe6']];
const PATH = ['#d9b98a', '#dbb884', '#c9a272', '#cfc7bd'];
const gGeo = new THREE.PlaneGeometry(150, 150, 200, 200).rotateX(-Math.PI / 2), gPos = gGeo.attributes.position;
for (let i = 0; i < gPos.count; i++) { const x = gPos.getX(i), z = gPos.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)) - 41, pd = Math.hypot(x - POND.x, z - POND.z);
  gPos.setY(i, e > 0 ? Math.min(9, e * .5) * (.5 + noise(x * .12, z * .12)) : pd < POND.r + .6 ? -Math.min(.9, (POND.r + .6 - pd) * .7) : 0); }
gGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gPos.count * 3), 3)); gGeo.computeVertexNormals();
const ground = new THREE.Mesh(gGeo, new THREE.MeshLambertMaterial({ vertexColors: true })); ground.receiveShadow = true; scene.add(ground);
const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + .5, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4aa7c9', transparent: true, opacity: .85 })); water.position.set(POND.x, -.22, POND.z); scene.add(water);
const pads = M.mesh([[-2, 1], [1.5, 2.4], [2.6, -1.4], [-1, -2.8]].flatMap(([x, z], i) => [['cyl', '#4f9a4a', [1, .05, 1], [x, 0, z]], ...(i % 2 ? [['cone', '#ff9cc0', [.35, .3, .35], [x, .15, z], [Math.PI, 0, 0]]] : [])]), false); pads.position.set(POND.x, -.18, POND.z); scene.add(pads);

const col = new THREE.Color(), col2 = new THREE.Color();
function paintGround() { const s = season(), g = GRASS[s], a = gGeo.attributes.color;
  for (let i = 0; i < gPos.count; i++) { const x = gPos.getX(i), z = gPos.getZ(i), n = noise(x * .16, z * .16), f = noise(x * .9 + 9, z * .9);
    col.set(g[0]).lerp(col2.set(n > .5 ? g[1] : g[2]), Math.abs(n - .5) * 1.7).offsetHSL(0, 0, (f - .5) * .05);
    if (onPath(x, z) || Math.hypot(x - STALL.x, z - STALL.z - 1) < 3.2 || Math.hypot(x - CAVE.x, z - CAVE.z - 2) < 3) col.lerp(col2.set(PATH[s]), .85);
    if (Math.abs(Math.hypot(x - POND.x, z - POND.z) - POND.r - .5) < .9) col.lerp(col2.set('#e3cf9b'), .75);
    a.setXYZ(i, col.r, col.g, col.b); } a.needsUpdate = true; }

// grass blades and flowers; hidden on tilled tiles
const N = 5200, blade = new THREE.ConeGeometry(.07, .34, 3); blade.translate(0, .15, 0);
const tufts = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial(), N), FN = 420;
const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.1, 0).translate(0, .24, 0), new THREE.MeshLambertMaterial(), FN);
const spots = Array.from({ length: N }, (_, i) => { const c = i - i % 4; return [(hash(c, 1) - .5) * 80 + (hash(i, 5) - .5) * .7, (hash(c, 2) - .5) * 80 + (hash(i, 6) - .5) * .7]; });
tufts.receiveShadow = true; tufts.frustumCulled = flowers.frustumCulled = false; scene.add(tufts, flowers);
const d = new THREE.Object3D();
const bare = (x, z) => S.plots[key(Math.floor(x), Math.floor(z))] || onPath(x, z) || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1 || (x > -7 && x < -.2 && z > -6 && z < 0);
export function plantGrass() { const s = season(), g = GRASS[s];
  spots.forEach(([x, z], i) => { d.position.set(x, 0, z); d.rotation.set((hash(i, 3) - .5) * .7, i, (hash(i, 4) - .5) * .7); d.scale.setScalar(bare(x, z) || (s === 3 && i % 3) ? 0 : .7 + hash(i, 7) * .8); d.updateMatrix(); tufts.setMatrixAt(i, d.matrix); tufts.setColorAt(i, col.set(g[i % 2 ? 1 : 2])); });
  const fc = [['#ffffff', '#ffd23f', '#f78fb3'], ['#ffd23f', '#ff7a59', '#b06cf0'], ['#d6336c', '#ffd23f', '#e8742a'], ['#fff', '#fff', '#fff']][s];
  for (let i = 0; i < FN; i++) { const c = i - i % 5, x = (hash(c, 11) - .5) * 78 + (hash(i, 12) - .5) * 2, z = (hash(c, 13) - .5) * 78 + (hash(i, 14) - .5) * 2; d.position.set(x, 0, z); d.rotation.set(0, i, 0); d.scale.setScalar(s === 3 || bare(x, z) ? 0 : 1 + hash(i, 15) * .6); d.updateMatrix(); flowers.setMatrixAt(i, d.matrix); flowers.setColorAt(i, col.set(fc[(c / 5) % 3])); }
  for (const m of [tufts, flowers]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }

// ---------- things that follow S
const things = { trees: {}, rocks: {}, plots: {}, shrooms: {} };
const drop = (kind, k) => { const m = things[kind][k]; if (m) { scene.remove(m); delete things[kind][k]; } return m; };
const place = (kind, k, m) => { const [x, z] = unkey(k); m.position.x = x + .5; m.position.z = z + .5; things[kind][k] = m; scene.add(m); return m; };
export function syncTree(k) { drop('trees', k); const t = S.trees[k]; if (!t) return;
  const need = TREES[t.t].days, r = t.g / need, m = M.mesh(r < .3 ? M.saplingGeo(t.t) : M.treeGeo(t.t, season(), t.f >= SAPLINGS.apple.fruitEvery)); const [x, z] = unkey(k);
  m.scale.setScalar(r < .3 ? 1 : .35 + .65 * r + (hash(x, z) - .5) * .3 * r); m.rotation.y = t.t === 'apple' ? 0 : hash(z, x) * 6; place('trees', k, m); }
export function syncRock(k) { drop('rocks', k); if (!S.rocks[k]) return; const [x, z] = unkey(k), m = M.mesh(M.rockGeo('stone')); m.rotation.y = hash(x, z) * 6; m.scale.setScalar(.9 + hash(z, x) * .4); place('rocks', k, m); }
export function syncShroom(k, grow) { drop('shrooms', k); if (!S.shrooms?.[k]) return; const [x, z] = unkey(k), m = M.mesh(M.shroomGeo()), s = 1.25; m.rotation.y = hash(z, x) * 6; m.scale.setScalar(grow ? .01 : s); place('shrooms', k, m); if (grow) tween(.45, t => m.scale.setScalar(s * (1 - (1 - t) ** 3 + Math.sin(t * 3.14) * .25))); }
export const isRipe = p => p?.c && !p.dead && p.g >= CROPS[p.c].days;
export function syncPlot(k) { drop('plots', k); const p = S.plots[k]; if (!p) return; const g = new THREE.Group(); g.add(M.mesh(M.soilGeo(!!p.w), false));
  if (p.c) { const n = CROPS[p.c].days, m = M.mesh(p.dead ? M.deadGeo(p.g / n < .5) : M.cropGeo(p.c, isRipe(p) ? 3 : p.g === 0 ? 0 : p.g / n < .5 ? 1 : 2)); m.position.y = .08; m.rotation.y = (hash(...unkey(k)) - .5) * .6; g.add(m); g.userData.crop = m; } place('plots', k, g); }
export const thing = (kind, k) => things[kind][k];
export const forget = (kind, k) => { delete things[kind][k]; };   // the mesh stays in the scene for its last animation

let home, fence; const board = M.board(); board.position.set(1.4, 0, -4.6); scene.add(board);
const stall = M.stall(); stall.position.set(STALL.x, 0, STALL.z); scene.add(stall);
const cave = M.cave(); cave.position.set(CAVE.x, 0, CAVE.z); scene.add(cave);
const bin = M.bin(); bin.position.set(BIN.x, 0, BIN.z); scene.add(bin);
export const rects = [];
export function syncBuildings() {
  if (home) scene.remove(home); if (fence) scene.remove(fence);
  const h = HOUSES[S.house]; home = M.house(S.house, h.w, h.d); home.position.set(-3.5, 0, -1 - h.d / 2); scene.add(home); lamp.position.set(-3.5, 2, 1);
  rects.length = 0; const R = (x, z, w, dd) => rects.push([x - w / 2, z - dd / 2, x + w / 2, z + dd / 2]);
  R(-3.5, -1 - h.d / 2, h.w, h.d); R(1.4, -4.6, 1.5, .3); R(BIN.x, BIN.z, .5, .5); R(STALL.x, STALL.z - .1, 3.2, 1.5); R(CAVE.x - 3, CAVE.z - 1.6, 3.4, 4.4); R(CAVE.x + 3, CAVE.z - 1.6, 3.4, 4.4); R(CAVE.x, CAVE.z - 2.4, 4, 3);
  const { w, d: dp } = LANDS[S.land], p = [], gate = { n: [2, 5], s: [2, 5], e: [0, 3], w: [1, 4] };
  const side = (len, at, g) => { for (let i = -len; i <= len; i++) { const [x, z] = at(i); if (i > g[0] && i < g[1]) continue;
    p.push(['box', '#c79a66', [.16, .9, .16], [x, .45, z]], ['prism', '#a87c4c', [.2, .12, .2], [x, .9, z]]);
    if (i < len && !(i >= g[0] && i < g[1])) { const [x2, z2] = at(i + 1), v = x === x2; for (const y of [.35, .68]) p.push(['box', '#d8b07c', v ? [.07, .11, 1] : [1, .11, .07], [(x + x2) / 2, y, (z + z2) / 2]]); R((x + x2) / 2, (z + z2) / 2, v ? .16 : 1, v ? 1 : .16); } } };
  side(w, i => [i, -dp], gate.n); side(w, i => [i, dp], gate.s); side(dp, i => [w, i], gate.e); side(dp, i => [-w, i], gate.w);
  fence = M.mesh(p); scene.add(fence);
}
export function rebuild() { paintGround(); plantGrass(); for (const kind in things) for (const k in things[kind]) drop(kind, k);
  for (const k in S.trees) syncTree(k); for (const k in S.rocks) syncRock(k); for (const k in S.plots) syncPlot(k); for (const k in S.shrooms) syncShroom(k); syncBuildings(); }

// ---------- particles
const PN = 700, pp = new Float32Array(PN * 3).map((_, i) => Math.random() * (i % 3 === 1 ? 14 : 34)), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
const drops = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 6), 3)), new THREE.LineBasicMaterial({ color: '#cfe8f7', transparent: true, opacity: .5 }));
const dots = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#fff', size: .13, transparent: true })); drops.frustumCulled = dots.frustumCulled = false; scene.add(drops, dots);
const flies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3)), new THREE.PointsMaterial({ color: '#f6ff9a', size: .16, transparent: true, fog: false })); flies.frustumCulled = false; scene.add(flies);
const puffs = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 0), new THREE.MeshLambertMaterial({ color: '#fff', transparent: true })); scene.add(m); return m; });
export function burst(sc, x, y, z, color, n = 7) { const mt = new THREE.MeshLambertMaterial({ color }); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(SHARD, mt), a = Math.random() * 6.3, v = 1 + Math.random() * 1.6; m.position.set(x, y, z); sc.add(m);
  tween(.55, t => { m.position.set(x + Math.cos(a) * v * t, Math.max(.05, y + 2.4 * t - 4.4 * t * t), z + Math.sin(a) * v * t); m.rotation.set(t * 9, t * 7, 0); m.scale.setScalar(1 - t * .8); }, () => sc.remove(m)); } }
const SHARD = new THREE.TetrahedronGeometry(.12);

// ---------- light through the day: [minute, sun colour, sun strength, sky, sky light]
const KEYS = [[0, '#6f8fd8', .5, '#152347', .75], [300, '#6f8fd8', .5, '#1d2f5c', .8], [355, '#ffc58f', 2.2, '#f3d3b4', 1.35], [450, '#fff0cf', 2.6, '#bfe3ee', 1.5], [960, '#fff0cf', 2.6, '#bfe3ee', 1.5], [1110, '#ff9d5c', 2.1, '#f5b88a', 1.15], [1200, '#7a83d0', .7, '#4a4a86', .85], [1290, '#6f8fd8', .5, '#152347', .75], [1441, '#6f8fd8', .5, '#152347', .75]];
export let night = 0; let clock = 0;
export function update(dt, px, pz, reduced) {
  clock += dt; const t = S.time; let i = 0; while (KEYS[i + 1][0] <= t) i++; const a = KEYS[i], b = KEYS[i + 1], f = (t - a[0]) / (b[0] - a[0]), mix = (x, y) => x + (y - x) * f;
  const rain = raining(), snow = season() === 3, dim = rain ? .55 : 1;
  sun.color.set(a[1]).lerp(col.set(b[1]), f); sun.intensity = mix(a[2], b[2]) * dim; hemi.intensity = mix(a[4], b[4]);
  scene.background.set(a[3]).lerp(col.set(b[3]), f); if (rain) scene.background.lerp(col.set('#77909c'), .5); scene.fog.color.copy(scene.background);
  const ang = (Math.min(Math.max(t, 360), 1200) - 360) / 840 * 2 - 1; sun.position.set(px + ang * 18, 24 - Math.abs(ang) * 9, pz + 12); sun.target.position.set(px, 0, pz);
  night = Math.max(0, Math.min(1, t > 720 ? (t - 1090) / 110 : (355 - t) / 60)); home.userData.glass.color.set('#8fc4d8').lerp(col.set('#ffd576'), night); lamp.intensity = night * 14; lantern.intensity = night * 7; lantern.position.set(px, 1.6, pz + .3);
  const wrap = (v, c) => ((v - c + 17) % 34 + 34) % 34 + c - 17; drops.visible = rain && !snow; dots.visible = snow || (season() === 2 || season() === 0) && !rain;
  if (drops.visible) { const q = drops.geometry.attributes.position; for (let j = 0; j < PN; j++) { let y = pp[j * 3 + 1] -= dt * 16; if (y < 0) y = pp[j * 3 + 1] += 14; const x = wrap(pp[j * 3], px), z = wrap(pp[j * 3 + 2], pz); q.setXYZ(j * 2, x, y, z); q.setXYZ(j * 2 + 1, x + .05, y + .45, z); } q.needsUpdate = true; }
  if (dots.visible) { const leafy = !snow; dots.material.color.set(snow ? '#fff' : season() ? '#e8842c' : '#ffc4d8'); dots.material.size = leafy ? .15 : .12; const n = leafy ? 60 : 500, q = pg.attributes.position; pg.setDrawRange(0, n);
    for (let j = 0; j < n; j++) { let y = pp[j * 3 + 1] - dt * (reduced ? .3 : 1); if (y < 0) y += 14; q.setXYZ(j, wrap(pp[j * 3] + dt * Math.sin(clock + j) * .8, px), y, wrap(pp[j * 3 + 2] + dt * .3, pz)); } q.needsUpdate = true; }
  flies.visible = night > .4 && !snow && !rain; if (flies.visible) { const q = flies.geometry.attributes.position; for (let j = 0; j < 60; j++) q.setXYZ(j, wrap(hash(j, 1) * 34 + Math.sin(clock * .4 + j) * 1.5, px), .6 + hash(j, 2) + Math.sin(clock + j * 2) * .3, wrap(hash(j, 3) * 34 + Math.cos(clock * .3 + j) * 1.5, pz)); q.needsUpdate = true; flies.material.opacity = .55 + Math.sin(clock * 2) * .35; }
  puffs.forEach((m, j) => { const u = (clock * .22 + j / 6) % 1, c = home.userData.chimney; m.position.set(home.position.x + c.x + u * .8, c.y + u * 2, home.position.z + c.z); m.scale.setScalar(.5 + u * 1.3); m.material.opacity = .65 * (1 - u); });
  water.position.y = -.22 + Math.sin(clock) * .02; pads.position.y = -.18 + Math.sin(clock) * .02;
}
export function runTweens(dt) { for (let i = tweens.length; i--;) { const w = tweens[i]; w.t += dt / w.d; w.fn(Math.min(1, w.t)); if (w.t >= 1) { tweens.splice(i, 1); w.end?.(); } } }
