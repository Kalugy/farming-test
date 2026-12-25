// The Hollow: a new random floor each time. Rooms joined by corridors on a tile grid.
import * as THREE from 'three';
import { S } from './state.js';
import { MONSTERS, SWORDS } from './data.js';
import * as M from './models.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0b14'); scene.fog = new THREE.Fog('#0d0b14', 17, 27);
const hemi = new THREE.HemisphereLight('#9a8fd0', '#2c2338', 1.1), lantern = new THREE.PointLight('#ffc67a', 30, 13, 1.4); lantern.castShadow = false; scene.add(hemi, lantern);
export const D = { floor: 1, n: 36, grid: null, rooms: [], mobs: [], nodes: [], chest: null, up: null, down: null };
let group; const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const open = (x, z) => D.grid[Math.floor(x) + Math.floor(z) * D.n] === 1;

export function build(floor) {
  if (group) { scene.remove(group); group.traverse(o => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); }
  group = new THREE.Group(); scene.add(group); const n = D.n, grid = D.grid = new Uint8Array(n * n); D.floor = floor; D.mobs = []; D.nodes = []; D.rooms = [];
  for (let t = 0; t < 200 && D.rooms.length < 6 + Math.min(3, floor / 2 | 0); t++) { const w = ri(5, 8), h = ri(5, 7), x = ri(2, n - w - 3), z = ri(2, n - h - 3); if (D.rooms.some(r => x < r.x + r.w + 2 && r.x < x + w + 2 && z < r.z + r.h + 2 && r.z < z + h + 2)) continue; D.rooms.push({ x, z, w, h, cx: x + w / 2, cz: z + h / 2 }); }
  const dig = (x, z, w, h) => { for (let i = x; i < x + w; i++) for (let j = z; j < z + h; j++) grid[i + j * n] = 1; };
  D.rooms.forEach((r, i) => { dig(r.x, r.z, r.w, r.h); if (!i) return; const p = D.rooms[i - 1], [ax, az, bx, bz] = [p.cx, p.cz, r.cx, r.cz].map(Math.floor); dig(Math.min(ax, bx), az, Math.abs(ax - bx) + 2, 2); dig(bx, Math.min(az, bz), 2, Math.abs(az - bz) + 2); });
  const hue = [.72, .6, .45, .95, .08][(floor - 1) / 3 % 5 | 0], cells = [], walls = [];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { if (grid[x + z * n]) cells.push([x, z]); else { let edge = false; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (grid[x + i + (z + j) * n] && x + i >= 0 && x + i < n) edge = true; if (edge) walls.push([x, z]); } }
  const inst = (geo, list, y, s, l, vary) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, z], i) => { const r = Math.random(); o.position.set(x + .5, y + r * vary, z + .5); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(hue, s, l + ((x + z) % 2) * .018 + r * .035)); }); m.frustumCulled = false; group.add(m); };
  inst(new THREE.BoxGeometry(.97, .2, .97), cells, -.12, .16, .36, .02); inst(new THREE.BoxGeometry(1, 1.5, 1), walls, .45, .24, .27, .3);
  const a = D.rooms[0], z = D.rooms.at(-1), put = (m, x, zz) => (m.position.x = x, m.position.z = zz, group.add(m), m);
  D.up = { x: a.cx, z: a.z + .7 }; put(M.ladder(true), D.up.x, D.up.z); D.down = { x: z.cx, z: z.cz }; put(M.ladder(false), D.down.x, D.down.z);
  const sword = SWORDS.findIndex((s, i) => s && floor >= s.floor && i > S.sword), sw = sword < 0 ? 0 : S.sword + 1;
  const at = sw && floor === 1 ? { x: a.x + a.w - 1, z: a.cz } : { x: z.x + 1, z: z.z + .8 };
  D.chest = { ...at, sword: sw, open: false, m: put(M.chest(), at.x, at.z) };
  D.rooms.forEach((r, i) => { for (const [x, zz] of [[r.x + .25, r.z + .3], [r.x + r.w - .25, r.z + .3]]) put(M.mesh([['cone', '#ffb03a', [.28, .6, .28], [0, 1.15, 0]], ['cone', '#fff0a0', [.14, .34, .14], [0, 1.1, .08]], ['cyl', '#6b452c', [.12, .9, .12], [0, .45, 0]]], false), x, zz);
    if (i < 5) { const l = new THREE.PointLight('#ff9d45', 9, 7, 1.5); l.position.set(r.cx, 1.8, r.z + 1); group.add(l); }
    const spot = () => [r.x + 1 + Math.random() * (r.w - 2), r.z + 1.2 + Math.random() * (r.h - 2.2)];
    for (let k = ri(1, 3); k--;) { const [x, zz] = spot(); if ([D.up, D.down, D.chest].some(p => Math.hypot(p.x - x, p.z - zz) < 1.6) || D.nodes.some(p => Math.hypot(p.x - x, p.z - zz) < 1.1)) continue; const q = Math.random(), kind = q < .06 + floor * .025 ? 'gem' : q < .4 + floor * .03 ? 'iron' : 'stone', m = put(M.mesh(M.rockGeo(kind)), x, zz); m.rotation.y = Math.random() * 6; D.nodes.push({ x, z: zz, kind, hp: 3, m }); }
    if (i) for (let k = ri(1, 2 + Math.min(2, floor / 3 | 0)); k--;) { const kinds = Object.keys(MONSTERS).filter(t => MONSTERS[t].from <= floor), type = kinds[Math.random() * kinds.length | 0], [x, zz] = spot(); D.mobs.push({ type, x, z: zz, hp: MONSTERS[type].hp + (floor / 3 | 0), t: Math.random() * 3, a: Math.random() * 6, hurt: 0, kx: 0, kz: 0, m: put(M.mesh(M.cached('m' + type, M.MON[type])), x, zz) }); } });
}
export function move(o, dx, dz, r) { const ok = (x, z) => open(x - r, z - r) && open(x + r, z - r) && open(x - r, z + r) && open(x + r, z + r); if (ok(o.x + dx, o.z)) o.x += dx; if (ok(o.x, o.z + dz)) o.z += dz; }
export function removeMesh(m) { group.remove(m); }

export function update(dt, P, onTouch) {
  lantern.position.set(P.x, 2.2, P.z + .4);
  for (const b of D.mobs) { const T = MONSTERS[b.type], dx = P.x - b.x, dz = P.z - b.z, dist = Math.hypot(dx, dz) || 1, sees = dist < 6.5; b.t += dt; b.hurt = Math.max(0, b.hurt - dt);
    if (sees) b.a = Math.atan2(dx, dz); else if (Math.random() < dt * .5) b.a = Math.random() * 6.3;
    let v = T.speed * (sees ? 1 : .35), y = 0, s = 1;
    if (b.type === 'slime') { const h = b.t % 1.05; v *= h < .5 ? 1.35 : 0; y = h < .5 ? Math.sin(h / .5 * Math.PI) * .55 : 0; s = h < .5 ? 1.08 : 1 - Math.sin((h - .5) / .55 * Math.PI) * .16; }
    if (b.type === 'bat') { y = Math.sin(b.t * 7) * .16; v *= .6 + .6 * Math.max(0, Math.sin(b.t * 1.7)); b.m.rotation.z = Math.sin(b.t * 16) * .22; }
    if (b.type === 'beetle') v *= sees && b.t % 3 > 2 ? 3 : .7;
    move(b, (Math.sin(b.a) * v + b.kx) * dt, (Math.cos(b.a) * v + b.kz) * dt, T.r * .8); b.kx *= 1 - 6 * dt; b.kz *= 1 - 6 * dt;
    b.m.position.set(b.x, y, b.z); b.m.rotation.y = b.a; b.m.scale.set(2 - s, s, 2 - s).multiplyScalar(b.hurt > 0 ? 1.18 : 1);
    if (dist < T.r + .38) onTouch(b, T, dx / dist, dz / dist); }
}
