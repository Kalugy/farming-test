// The whole save game is the plain object S. Keep it JSON-friendly.
import { WAKE, LANDS, TREES } from './data.js';
const KEY = 'clover-hollow-v1';
export const S = {};
export const key = (x, z) => x + ',' + z;
export const unkey = k => k.split(',').map(Number);

export const POND = { x: -27, z: 14, r: 5.5 }, STALL = { x: 23, z: 1 }, CAVE = { x: 3.5, z: -36 };
export const BIN = { x: -.35, z: -.55 };
export const inLand = (x, z, l = LANDS[S.land]) => x >= -l.w && x < l.w && z >= -l.d && z < l.d;
export const houseZone = (x, z) => x >= -7 && x < 0 && z >= -6 && z < 0;
export const onPath = (x, z) =>
  (Math.abs(x - 3.5 - Math.sin(z * .25) * (z < -8 ? 1.2 : 0)) < 1.3 && z < -5 && z > -36) ||
  (Math.abs(z - 1.5 - Math.sin(x * .3) * .5) < 1.2 && x > 6 && x < 24);
const near = (x, z, p, r) => Math.hypot(x - p.x, z - p.z) < r;
export const free = (x, z) =>
  Math.abs(x) < 38 && Math.abs(z) < 38 && !onPath(x + .5, z + .5) && !houseZone(x, z) &&
  !near(x, z, POND, POND.r + 1.5) && !near(x, z, STALL, 4) && !near(x, z, CAVE, 5) && !(x >= 0 && x < 3 && z < -3 && z > -7);

export function clearAround(x, z) {
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
    const k = key(x + i, z + j);
    if (S.trees[k] || S.rocks[k]) return false;
  }
  return true;
}
export function freshState() {
  for (const k in S) delete S[k];
  Object.assign(S, { v: 1, day: 1, time: WAKE, coins: 60, energy: 100, hp: 6, house: 0, land: 0, sword: 0, maxFloor: 1, goal: 0,
    inv: {}, seeds: { turnip: 6, oak: 1 }, pick: 'turnip', slot: 0, plots: {}, trees: {}, rocks: {},
    stat: { sown: 0, watered: 0, wood: 0, harvested: 0, sold: 0 } });
  for (let x = -38; x < 38; x++) for (let z = -38; z < 38; z++) {
    if (!free(x, z) || !clearAround(x, z)) continue;
    const home = inLand(x, z), dense = .05 + .07 * (Math.sin(x * .21) * Math.cos(z * .17) + Math.min(1, Math.hypot(x, z) / 45));
    if (!home && Math.random() < dense) S.trees[key(x, z)] = newTree(z < -14 || Math.random() < .25 ? 'pine' : 'oak', true);
    else if (!home && Math.random() < .022) S.rocks[key(x, z)] = 3;
  }
  S.trees['5,-5'] = newTree('oak', true); S.trees['-6,4'] = newTree('oak', true); S.rocks['-3,5'] = 3;
}
export const newTree = (t, grown) => ({ t, g: grown ? TREES[t].days : 0, hp: TREES[t].hp, f: 0 });

export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
export function load(data) {
  try {
    const d = data?.v ? data : JSON.parse(localStorage.getItem(KEY));
    if (!d?.v) return false;
    for (const k in S) delete S[k];
    Object.assign(S, d);
    return true;
  } catch { return false; }
}
