// Input, rules and the game loop.
import * as THREE from 'three';
import { S, key, unkey, freshState, save, load, newTree, inLand, houseZone, free, clearAround, STALL, CAVE, POND, BIN } from './state.js';
import { DECOR, resale, TOOLS, FISH, isProduce, COOK_SECONDS, SHROOMS, knows, CROPS, SAPLINGS, TREES, GOODS, HOUSES, LANDS, SWORDS, SEASONS, GOALS, WAKE, RECIPES, MIDNIGHT, MINUTES_PER_SECOND, maxEnergy, maxHp, DAYS_PER_SEASON, FURNITURE } from './data.js';
import * as W from './world.js';
import * as H from './dungeon.js';
import * as R from './home.js';
import * as Edit from './edit.js';
import * as F from './fishing.js';
import * as M from './models.js';
import * as UI from './ui.js';
import * as I from './impact.js';
import { CHORES, applyChore } from './chores.js';
import { SWINGS, HOLD, applySwing, clearSwing, streak } from './swing.js';
import { audio, sfx } from './audio.js';

const $ = id => document.getElementById(id), reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true }); UI.makeIcons(renderer, R.sample);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const cam = new THREE.PerspectiveCamera(36, 1, .5, 120); let zoom = 1;
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const P = { x: -3.5, z: .6, a: 0, swing: 0, busy: 0, inv: 0, kx: 0, kz: 0, walk: 0, moving: false, act: null, stop: 0, chore: null }, me = M.farmer(); W.scene.add(me);
const cursor = new THREE.Mesh(new THREE.RingGeometry(.56, .66, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .85, depthWrite: false })); W.scene.add(cursor);
let under = false, inside = false, playing = false, fading = false, look = new THREE.Vector3(1, 0, 2);
const place = () => under ? H.scene : inside ? R.scene : W.scene;
const SPAWN = { x: -3.5, z: .6 };

// ---------- helpers
const give = (k, n, quiet) => { S.inv[k] = (S.inv[k] || 0) + n; if (!quiet) UI.toast(`${n} ${(CROPS[k] || GOODS[k]).name}`, k); };
const pay = c => { for (const k in c) k === 'coins' ? S.coins -= c[k] : S.inv[k] -= c[k]; };
const spend = n => { if (S.energy < n) { UI.toast('Too tired. Eat something or go to bed.'); sfx('no'); return false; } S.energy -= n; return true; };
let shakeAmt = 0; const kick = n => { if (!reduced) shakeAmt = Math.max(shakeAmt, n); };   // camera knock
const face = () => ({ x: Math.sin(P.a), z: Math.cos(P.a) });
// The planted tile whose card is open.
let looking = null; const look_ = k => { looking = looking === k ? null : k; };
const caster = new THREE.Raycaster(), glow = new THREE.Mesh(new THREE.RingGeometry(.58, .7, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe08a', depthWrite: false })); glow.visible = false; W.scene.add(glow);
// The planted tile under the pointer. Tests the plant itself first, because tall corn covers the tile behind it.
function plantAt(ray, p) {
  caster.ray.copy(ray); let best = null, bd = 1e9; for (const k in S.plots) { if (!S.plots[k].c) continue; const [x, z] = unkey(k); if (Math.hypot(x - P.x, z - P.z) > 16) continue; const h = caster.intersectObject(W.thing('plots', k), true)[0]; if (h && h.distance < bd) { bd = h.distance; best = k; } }
  const k = key(Math.floor(p.x), Math.floor(p.z)); return best || (S.plots[k]?.c ? k : null);
}
function showCard() {
  if (looking) { const [x, z] = unkey(looking); if (!S.plots[looking]?.c || under || inside || !playing || fading || UI.panel || Math.hypot(x + .5 - P.x, z + .5 - P.z) > 9) looking = null; }
  glow.visible = !!looking; if (!looking) return UI.plantCard(null); const [x, z] = unkey(looking); glow.position.set(x + .5, .17, z + .5); UI.plantCard(looking);
}
let aim = null;   // tile picked with the mouse
const target = () => aim || (f => [Math.floor(P.x + f.x * .95), Math.floor(P.z + f.z * .95)])(face());
function nearest(set, reach = 1.75) { const [tx, tz] = target(), k = key(tx, tz); if (set[k] && Math.hypot(tx + .5 - P.x, tz + .5 - P.z) < 2.6) return k; if (aim) return null; const f = face(); let best = null, bd = reach;
  const cx = Math.floor(P.x), cz = Math.floor(P.z); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const q = key(cx + i, cz + j); if (!set[q]) continue; const dx = cx + i + .5 - P.x, dz = cz + j + .5 - P.z, d = Math.hypot(dx, dz); if (d < bd && (dx * f.x + dz * f.z) / d > .35) { bd = d; best = q; } } return best; }

// ---------- tools
const TOOL = {
  // Axe, pickaxe and hoe return what the swing will do when it lands, or nothing for a swing at thin air.
  axe() { const k = nearest(S.trees); if (!k) return; const [x, z] = unkey(k);
    return { x: x + .5, z: z + .5, cost: 2, land(dir) { const t = S.trees[k]; if (!t || !spend(2)) return false; const m = W.thing('trees', k), young = t.g < TREES[t.t].days; sfx('chop'); I.chopTree(W.scene, m, t.t, dir, young);
      if (--t.hp > 0 && !young) return true; delete S.trees[k]; W.forget('trees', k); if (!young) sfx('creak'); I.fellTree(W.scene, m, t.t, dir, young, () => { sfx('thud'); kick(.22); if (!young && Math.random() < SHROOMS.fromTree && !S.shrooms[k] && !S.trees[k] && !S.plots[k]) { S.shrooms[k] = 1 + (Math.random() < .5); W.syncShroom(k, true); } });
      const n = young ? 1 : TREES[t.t].wood; S.stat.wood += n; give('wood', n); if (!young && Math.random() < .35) { const s = t.t === 'apple' ? 'apple' : 'oak'; S.seeds[s] = (S.seeds[s] || 0) + 1; UI.toast('1 ' + SAPLINGS[s].name, 'seed_' + s); } return true; } }; },
  pick() {
    if (under) { const f = face(), n = H.D.nodes.find(n => Math.hypot(n.x - P.x, n.z - P.z) < 1.7 && ((n.x - P.x) * f.x + (n.z - P.z) * f.z) > 0); if (!n) return;
      return { x: n.x, z: n.z, cost: 2, land(dir) { if (!H.D.nodes.includes(n) || !spend(2)) return false; sfx('mine'); I.hitRock(H.scene, n.m, n.kind, dir); if (--n.hp <= 0) { sfx('crumble'); I.breakRock(H.scene, n.m, n.kind, dir); H.removeMesh(n.m); H.D.nodes.splice(H.D.nodes.indexOf(n), 1); give(n.kind, n.kind === 'stone' ? 3 : n.kind === 'iron' ? 2 : 1); } return true; } }; }
    const k = nearest(S.rocks); if (k) { const [x, z] = unkey(k);
      return { x: x + .5, z: z + .5, cost: 2, land(dir) { if (!S.rocks[k] || !spend(2)) return false; const m = W.thing('rocks', k); sfx('mine'); I.hitRock(W.scene, m, 'stone', dir); if (--S.rocks[k] <= 0) { sfx('crumble'); I.breakRock(W.scene, m, 'stone', dir); delete S.rocks[k]; W.syncRock(k); give('stone', 4); } return true; } }; }
    const [x, z] = target(), q = key(x, z); if (S.plots[q] && !S.plots[q].c) return { x: x + .5, z: z + .5, cost: 0, tile: true, land() { if (!S.plots[q] || S.plots[q].c) return false; delete S.plots[q]; W.syncPlot(q); W.plantGrass(); sfx('hoe'); W.burst(W.scene, x + .5, .1, z + .5, '#8a5a38', 5); return true; } }; },
  hoe() { const [x, z] = target(), k = key(x, z); if (S.plots[k]) return; if (!inLand(x, z)) return UI.toast('You can only farm inside your fence.'); if (houseZone(x, z)) return UI.toast('Keep this spot free for the house.'); if (S.trees[k] || S.rocks[k]) return UI.toast('Clear that tile first.'); if (blocked(x + .5, z + .5, .2)) return;
    return { x: x + .5, z: z + .5, cost: 1, tile: true, land() { if (S.plots[k] || S.trees[k] || S.rocks[k] || !spend(1)) return false; gather(k); S.plots[k] = { w: +(W.raining() && W.season() !== 3), c: null, g: 0 }; W.syncPlot(k); W.plantGrass(); W.burst(W.scene, x + .5, .1, z + .5, '#8a5a38', 9); sfx('hoe'); return true; } }; },
  can() { const [x, z] = target(), p = S.plots[key(x, z)]; if (!p || p.w) { if (Math.hypot(x - POND.x, z - POND.z) < POND.r) sfx('water'); return; } if (!spend(1)) return; p.w = 1; if (p.c) S.stat.watered++; W.syncPlot(key(x, z)); W.burst(W.scene, x + .5, .7, z + .5, '#7fd0ee', 8); sfx('water'); },
  seed() { const [x, z] = target(), k = key(x, z), s = S.pick; if (!(S.seeds[s] > 0)) return UI.toast('No seeds left. The market sells more.');
    if (SAPLINGS[s]) { if (S.plots[k] || S.trees[k] || S.rocks[k] || houseZone(x, z) || !(inLand(x, z) || free(x, z)) || blocked(x + .5, z + .5, .3)) return UI.toast('Saplings need an open grass tile.'); if (!clearAround(x, z)) return UI.toast('Too close to another tree. Leave a tile between.'); S.trees[k] = newTree(s, false); W.syncTree(k); }
    else { const p = S.plots[k]; if (!p) return UI.toast('Hoe the ground first, then sow.'); if (p.c) return; if (!CROPS[s].seasons.includes(W.season())) return UI.toast(`${CROPS[s].name} grows in ${CROPS[s].seasons.map(i => SEASONS[i].toLowerCase()).join(' and ')}.`); p.c = s; p.g = 0; p.d = S.day; p.n = 0; S.stat.sown++; W.syncPlot(k); }
    S.seeds[s]--; sfx('sow'); if (!S.seeds[s]) S.pick = Object.keys(S.seeds).find(q => S.seeds[q] > 0) || s; },
  sword() { if (!S.sword) return UI.toast('You have no sword yet. Look in the Hollow, up the north path.'); sfx('swing'); if (!under) return; const f = face(), dmg = SWORDS[S.sword].dmg;
    for (const b of [...H.D.mobs]) { const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz) || .1; if (d > 2 || (dx * f.x + dz * f.z) / d < .1) continue; b.hp -= dmg; b.hurt = .18; b.kx = dx / d * 9; b.kz = dz / d * 9; sfx('hit'); W.burst(H.scene, b.x, .6, b.z, { slime: '#6fd08a', bat: '#6d5a94', beetle: '#38567d' }[b.type], 6);
      if (b.hp <= 0) { H.D.mobs.splice(H.D.mobs.indexOf(b), 1); H.removeMesh(b.m); if (b.type === 'slime') give('jelly', 1); else if (b.type === 'beetle') give('iron', 2); else { const c = 6 + H.D.floor * 3; S.coins += c; UI.toast(`${c} coins`, 'coin'); } } } },
};
function gather(k) { const n = S.shrooms[k]; if (!n) return; delete S.shrooms[k]; W.syncShroom(k); give('mushroom', n); sfx('pick'); const [x, z] = unkey(k); W.burst(W.scene, x + .5, .3, z + .5, '#c4503a', 4); }
// A few patches come up next to trees outside the fence, never many.
function growWild(tries) { S.shrooms ||= {}; const woods = Object.keys(S.trees); for (let i = 0; i < tries && woods.length && Object.keys(S.shrooms).length < SHROOMS.wild; i++) { const [tx, tz] = unkey(woods[Math.random() * woods.length | 0]), x = tx + (Math.random() * 3 | 0) - 1, z = tz + (Math.random() * 3 | 0) - 1, k = key(x, z); if (!inLand(x, z) && free(x, z) && !S.trees[k] && !S.rocks[k]) S.shrooms[k] = 1 + (Math.random() < .4); } }
// Crops die on the first day of a season they do not grow in, ripe or not. Returns how many.
function wither() { let n = 0; for (const k in S.plots) { const p = S.plots[k]; if (p.c && !p.dead && !CROPS[p.c].seasons.includes(W.season())) { p.dead = true; n++; } } return n; }
function harvest(k) { const p = S.plots[k]; if (p?.dead) { const [x, z] = unkey(k); S.plots[k] = { w: p.w, c: null, g: 0 }; give('dead', 1); sfx('hoe'); W.burst(W.scene, x + .5, .3, z + .5, '#8a6a3f', 6); W.syncPlot(k); return true; } if (!W.isRipe(p)) return false; const c = CROPS[p.c]; give(p.c, 1); S.stat.harvested++; sfx('pick'); const [x, z] = unkey(k); W.burst(W.scene, x + .5, .6, z + .5, c.tint, 5); if (c.regrow) p.g = c.days - c.regrow; else { p.c = null; p.g = 0; delete p.d; delete p.n; } W.syncPlot(k); return true; }
const fruitTree = () => { const k = nearest(S.trees, 2); return k && S.trees[k].f >= SAPLINGS.apple.fruitEvery ? k : null; };
// Axe, pickaxe and hoe wind up first; the tree, rock or soil only reacts when the head lands (see step).
function startSwing(tool) {
  const job = TOOL[tool](); if (job && S.energy < job.cost) { P.busy = .32; return spend(job.cost); }
  const s = SWINGS[tool]; P.busy = s.dur; P.act = { tool, t: 0, job, slide: 0, streaked: false, landed: false };
  if (job && !job.tile) { const dx = job.x - P.x, dz = job.z - P.z, d = Math.hypot(dx, dz); if (d > .05) P.a = Math.atan2(dx, dz); P.act.slide = Math.max(-.15, Math.min(.5, d - s.reach)); }
}
function runSwing(dt) {
  const a = P.act; if (!a) return; if (P.stop > 0) { P.stop -= dt; return; } const s = SWINGS[a.tool], sc = place(); a.t += dt;
  if (!a.streaked && a.t >= s.keys[1][0]) { a.streaked = true; me.position.set(P.x, 0, P.z); me.rotation.y = P.a; streak(sc, me, a); sfx('whoosh'); }
  if (!a.landed && a.t >= s.hit) { a.landed = true; if (a.job?.land(face())) { a.t = s.hit; P.stop = .05; P.busy += .05; kick({ pick: .1, axe: .07, hoe: .04 }[a.tool]); } }
  if (a.t >= s.dur) P.act = null;
}
function useTool() { if (P.busy > 0 || fading || UI.panel || !playing) return; if (inside) return; const t = UI.SLOTS[S.slot][0]; if (t === 'rod' && !under) return fish(); if ((t === 'axe' || t === 'hoe') && !under || t === 'pick') { if (under || !harvest(key(...target()))) return startSwing(t); P.swing = 1; P.busy = .32; return; } P.swing = 1; P.busy = .32; if (under && t !== 'sword' && t !== 'pick') return UI.toast('Use your sword or pickaxe down here.'); if (!under && t !== 'sword' && harvest(key(...target()))) return; TOOL[t](); }
// The rod: the first press casts, the next one pulls in.
function fish() {
  P.busy = .25; if (F.state) return reel(); if (!F.nearLake(P)) return UI.toast('Go to the lake, west of the farm, and cast from the shore.'); if (!spend(2)) return; P.swing = 1; F.cast(P);
}
function reel() { const r = F.pull(); if (r) P.swing = .7; if (r === 'early') UI.toast('Nothing on the hook. Wait until it bites.'); }
function landed(k) {
  if (!k) { sfx('no'); return UI.toast('It got away. Pull as soon as you see the red mark.'); } const first = !S.fish?.[k]; (S.fish ||= {})[k] = (S.fish[k] || 0) + 1; give(k, 1); sfx(FISH[k].rubbish ? 'no' : 'meal'); if (first && !FISH[k].rubbish) UI.toast(`Your first ${FISH[k].name.toLowerCase()}`, k); save();
}
function pickSlot(i) { if (!UI.hasSlot(i)) return; if (i !== 6) F.stop(); if (i === 4 && S.slot === 4) { const l = Object.keys(S.seeds).filter(k => S.seeds[k] > 0); S.pick = l[(l.indexOf(S.pick) + 1) % l.length] || S.pick; } S.slot = i; }

// ---------- interactions
function spots() {
  if (under) { const { up, down, chest } = H.D; return [[up, 'Climb back to the farm', () => leave()], [down, `Go down to floor ${H.D.floor + 1}`, () => descend(H.D.floor + 1)], ...(chest.open ? [] : [[chest, 'Open the chest', openChest]])]; }
  if (F.state) return [[{ x: P.x, z: P.z }, F.state.phase === 'bite' ? 'Pull it in' : 'Bring the line in', reel]];
  if (P.chore && P.chore.kind !== 'cook') return P.chore.kind === 'sit' ? [[{ x: P.x, z: P.z }, 'Stand up', standUp]] : [];
  if (inside) { const at = { x: P.x, z: P.z }, d = R.door(), f = R.usable(P.x, P.z); if (Math.hypot(d.x - P.x, d.z - P.z) < .95) return [[at, 'Go outside', () => { sfx('door'); go('', () => surface(SPAWN.x, SPAWN.z)); }]];
    return f ? [{ sleep: [at, 'Sleep until morning', () => sleep(false)], eat: [at, 'Eat something', () => UI.openPanel('bag')], cook: S.oven && S.oven.t >= S.oven.total ? [at, `Take the ${GOODS[S.oven.id].name.toLowerCase()}`, collect] : [at, S.oven ? 'Check the stove' : 'Cook a meal', () => UI.openPanel('cook')], wash: [at, 'Wash your hands', () => wash(f)], sit: [at, 'Sit down', () => sit(f)], fridge: [at, 'Open the fridge', () => { sfx('door'); UI.openPanel('fridge'); }], store: [at, 'Open the chest', () => { sfx('door'); UI.openPanel('chest'); }] }[FURNITURE[f.k].use]] : []; }
  const l = [[{ x: -3.5, z: -.6 }, 'Enter the house', () => { sfx('door'); go('', () => { enterHome(); const d = R.door(); P.x = d.x; P.z = d.z - .45; P.a = Math.PI; settle(); }); }], [{ x: 1.4, z: -3.9 }, 'Read the notice board', () => UI.openPanel('build')], [{ x: STALL.x, z: STALL.z + 1.2 }, 'Trade at the market', () => UI.openPanel('shop')], [{ x: CAVE.x, z: CAVE.z + .6 }, 'Enter the Hollow', () => S.maxFloor > 1 ? UI.openPanel('cave') : descend(1)]];
  let mk = null, near = 1.3; for (const q in S.shrooms) { const [x, z] = unkey(q), d = Math.hypot(x + .5 - P.x, z + .5 - P.z); if (d < near) { near = d; mk = q; } }
  if (mk) l.unshift([{ x: P.x, z: P.z }, 'Pick the mushrooms', () => gather(mk)]);
  if (S.slot === 6 && F.nearLake(P)) l.unshift([{ x: P.x, z: P.z }, 'Cast the line', fish]);
  const k = key(...target()), f = fruitTree(); if (S.plots[k]?.dead) l.unshift([{ x: P.x, z: P.z }, 'Pull out the dead plant', () => harvest(k)]);
  l.push([{ x: BIN.x, z: BIN.z + .5 }, 'Open the bin', () => { sfx('door'); UI.openPanel('bin'); }]);
  if (W.isRipe(S.plots[k])) l.unshift([{ x: P.x, z: P.z }, `Harvest ${CROPS[S.plots[k].c].name.toLowerCase()}`, () => harvest(k)]); if (f) l.unshift([{ x: P.x, z: P.z }, 'Pick the apples', () => { S.trees[f].f = 0; give('apple', 3); sfx('pick'); W.syncTree(f); }]); const q = S.plots[k]; if (q?.c && !q.dead && !W.isRipe(q)) l.push([{ x: P.x, z: P.z }, looking === k ? 'Close the card' : `Look at the ${CROPS[q.c].name.toLowerCase()}`, () => look_(k)]); return l;
}
const here = () => spots().find(([p]) => Math.hypot(p.x - P.x, p.z - P.z) < 1.55);
function interact() { if (fading || UI.panel || !playing || Edit.on) return; aim = null; here()?.[2](); }
// ---------- at home
function begin(kind, more) { P.chore = { kind, t: 0, puff: 0, ...more }; P.moving = false; }
function sit(f) { const s = R.seat(f), back = { x: P.x, z: P.z }; P.x = s.x; P.z = s.z; P.a = s.a; begin('sit', { y: s.y, back }); }
function standUp() { const b = P.chore?.back; P.chore = null; if (b) { P.x = b.x; P.z = b.z; } }
function wash(f) { Object.assign(P, R.standAt(f)); sfx('wash'); begin('wash', { at: R.overTop(f), end: () => UI.toast('Nice and clean.') }); }
// The food and wood go in at once and S.oven remembers the rest, so you can walk away, sleep or close the game.
function cook(id, food) {
  if (!inside || S.oven || R.usable(P.x, P.z)?.k !== 'stove' || !(S.inv.wood > 0)) return; const n = {}; for (const k of food) n[k] = (n[k] || 0) + 1; if (Object.keys(n).some(k => !(S.inv[k] >= n[k]))) return;
  S.inv.wood--; for (const k in n) S.inv[k] -= n[k]; S.oven = { id, food: [...food], t: 0, total: COOK_SECONDS }; save(); sfx('sizzle'); Object.assign(P, R.standAt(R.usable(P.x, P.z))); begin('cook');
}
function collect() {
  const o = S.oven; if (!o || o.t < o.total) return; const known = Object.keys(RECIPES).filter(k => knows(S, k)); S.oven = P.chore = null; UI.close(); give(o.id, 1);
  const f = S.furniture.find(f => f.k === 'stove'), at = R.overTop(f); I.present(R.scene, M.mesh(M.cached('i' + o.id, M.ITEMS[o.id])), at.x, at.y + .1, at.z);
  if (o.id === 'mush') { sfx('no'); UI.toast('Not a recipe. Try another mix.'); } else { sfx('meal'); if (!known.includes(o.id)) UI.toast(`You discovered ${GOODS[o.id].name.toLowerCase()}`, o.id); (S.recipes ||= {})[o.id] = 1; S.stat.cooked = (S.stat.cooked || 0) + 1; for (const k in RECIPES) if (k !== o.id && knows(S, k) && !known.includes(k)) UI.toast(`New recipe: ${RECIPES[k].name}`, k); }
  save();
}
let puff = 0;
function runOven(dt) {
  const o = S.oven; if (o && o.t < o.total) { o.t += dt; if (o.t >= o.total) { sfx('meal'); if (UI.panel !== 'cook') UI.toast('Your food is ready on the stove', o.id); save(); } else if (inside && (puff -= dt) < 0) { puff = .2; const at = R.overTop(S.furniture.find(f => f.k === 'stove')); I.steam(R.scene, at.x, at.y + .15, at.z); if (Math.random() < .12) sfx('bubble'); } }
  UI.tickOven();
}
function runChore(dt, wantsToMove) {
  const c = P.chore; if (!c) return; c.t += dt; if (c.kind === 'sit') { S.energy = Math.min(Math.max(S.energy, maxEnergy(S)), S.energy + dt * .5); if (wantsToMove) standUp(); return; }
  if (c.kind === 'cook' && wantsToMove) { P.chore = null; return; }
  if ((c.puff -= dt) < 0) { c.puff = .16; if (c.kind === 'wash') W.burst(R.scene, c.at.x, c.at.y - .05, c.at.z, '#9fdcf2', 2); }
  if (c.t >= CHORES[c.kind].dur) { P.chore = null; c.end?.(); }
}
function editOn() { if (!inside || fading || UI.panel || Edit.on) return; if (P.chore) { standUp(); P.chore = null; } Edit.start(); }
function editOff() { Edit.stop(); if (R.blocked(P)) { const d = R.door(); P.x = d.x; P.z = d.z - .3; } }
const pointAt = e => { ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam); return ray.ray; };
function openChest() { const c = H.D.chest; c.open = true; W.tween(.4, t => c.m.userData.lid.rotation.x = -1.9 * t); sfx('build'); W.burst(H.scene, c.x, .8, c.z, '#ffd95e', 12);
  if (c.sword > S.sword) { S.sword = c.sword; S.slot = 5; UI.toast(`You found the ${SWORDS[c.sword].name.toLowerCase()}`, 'sword' + c.sword); } else { const n = 40 + H.D.floor * 20; S.coins += n; UI.toast(`${n} coins`, 'coin'); if (Math.random() < .5) give('gem', 1); } }
async function go(text, fn) { if (fading) return; if (Edit.on) editOff(); fading = true; F.stop(); P.act = P.chore = null; P.stop = 0; await UI.fade(text, fn); fading = false; }
const descend = n => { UI.close(); go(`Floor ${n}`, () => { S.maxFloor = Math.max(S.maxFloor, n); H.build(n); under = true; H.scene.add(me); P.x = H.D.up.x; P.z = H.D.up.z + 1.4; P.a = 0; P.inv = 1.5; look.set(P.x, 0, P.z); }); };
function settle() { me.rotation.y = P.a; const f = inside ? R.focus(P) : P; look.set(f.x, 0, f.z); }
function enterHome() { under = false; inside = true; aim = null; R.build(); R.scene.add(me); }
function wakeAtHome() { const from = inside && { x: P.x, z: P.z }; enterHome(); Object.assign(P, R.bedside(from), { a: Math.PI / 2 }); settle(); }
function surface(x, z) { under = inside = false; W.scene.add(me); P.x = x; P.z = z; P.a = 0; look.set(x, 0, z); }
const leave = () => go('', () => surface(CAVE.x, CAVE.z + 2));
const passOut = () => { sfx('sleep'); go('You black out. Someone kindly carries you home.', () => { wakeAtHome(); newDay(true); }); };
const sleep = late => { sfx('sleep'); go(late ? 'It is past midnight. You doze off on your feet.' : 'Good night', () => { wakeAtHome(); newDay(late); }); };

function newDay(late) {
  const was = W.season(); let grew = 0, ripe = 0;
  for (const k in S.plots) { const p = S.plots[k]; if (p.c && !p.dead && p.w) p.n = (p.n ?? p.g) + 1; if (p.c && !p.dead && p.w && CROPS[p.c].seasons.includes(was) && !W.isRipe(p)) { p.g++; grew++; } p.w = 0; }
  for (const k in S.trees) { const t = S.trees[k]; if (t.g < TREES[t.t].days) t.g++; else if (t.t === 'apple' && was !== 3) t.f++; t.hp = TREES[t.t].hp; }
  if (S.oven) S.oven.t = S.oven.total;   // it had all night
  S.day++; S.time = WAKE; S.energy = maxEnergy(S) * (late ? .65 : 1); S.hp = maxHp(S);
  const died = wither();
  if (W.raining() && W.season() !== 3) for (const k in S.plots) S.plots[k].w = 1;
  for (const k in S.plots) if (W.isRipe(S.plots[k])) ripe++;
  // the wild slowly grows back outside the fence
  for (let i = 0; i < 40; i++) { const x = Math.floor(Math.random() * 76) - 38, z = Math.floor(Math.random() * 76) - 38; if (inLand(x, z, LANDS.at(-1)) || !free(x, z) || !clearAround(x, z)) continue; if (i % 8 === 0) S.rocks[key(x, z)] = 3; else if (i % 8 === 1) S.trees[key(x, z)] = newTree(z < -14 ? 'pine' : 'oak', false); }
  growWild(5); W.rebuild(); save();
  const s = W.season(); if (s !== was) UI.toast(died ? `${SEASONS[s]} has come. ${died} ${died > 1 ? 'plants' : 'plant'} from last season died.` : `${SEASONS[s]} has come.`); else if (W.raining()) UI.toast(s === 3 ? 'Snow is falling.' : 'Rain today. Your crops are watered.'); if (ripe) UI.toast(`${ripe} ${ripe > 1 ? 'crops are' : 'crop is'} ready to harvest.`);
  if (S.day % DAYS_PER_SEASON === 0) { const next = (s + 1) % 4, l = [...new Set(Object.values(S.plots).filter(p => p.c && !p.dead && !CROPS[p.c].seasons.includes(next)).map(p => CROPS[p.c].name.toLowerCase()))]; if (l.length) UI.toast(`Last day of ${SEASONS[s].toLowerCase()}. Your ${l.join(' and ')} will die tonight.`); }
}
// Moves n of an item between the bag and the open chest or fridge. Seeds carry the prefix seed_ and live in S.seeds.
function shift(id, n, out) { const box = S[UI.panel === 'fridge' ? 'fridge' : 'chest'] ||= {}; const seed = id.startsWith('seed_'), bag = seed ? S.seeds : S.inv, k = seed ? id.slice(5) : id, [from, a, to, b] = out ? [box, id, bag, k] : [bag, k, box, id]; n = Math.min(+n, from[a] || 0); if (n <= 0) return;
  from[a] -= n; to[b] = (to[b] || 0) + n; if (seed && !(S.seeds[S.pick] > 0)) S.pick = Object.keys(S.seeds).find(q => S.seeds[q] > 0) || S.pick; sfx('sow'); save(); }
UI.setActions({
  discard(id, n) { const seed = id.startsWith('seed_'), bag = seed ? S.seeds : S.inv, k = seed ? id.slice(5) : id; if (!(bag[k] >= n) || n < 1) return; bag[k] -= n; if (seed && !(S.seeds[S.pick] > 0)) S.pick = Object.keys(S.seeds).find(q => S.seeds[q] > 0) || S.pick; sfx('thud'); save(); },
  cook, collect, store: (id, n) => shift(id, n, false), take: (id, n) => shift(id, n, true),
  buy(k, n) { n = +n; const c = (CROPS[k] || SAPLINGS[k]).cost * n; if (CROPS[k] && !CROPS[k].seasons.includes(W.season()) || S.coins < c) return;   // seeds are only sold in their own season
     S.coins -= c; S.seeds[k] = (S.seeds[k] || 0) + n; S.pick = k; sfx('coin'); },
  sell(k, n) { n = Math.min(+n, S.inv[k] || 0); if (!n) return; S.inv[k] -= n; S.coins += (CROPS[k] || GOODS[k]).sell * n; S.stat.sold += n; sfx('coin'); },
  tool(k) { const t = TOOLS[k]; if (!t || S.tools?.[k] || S.coins < t.cost) return; S.coins -= t.cost; (S.tools ||= {})[k] = 1; sfx('coin'); UI.toast(`${t.name} bought. Press 7 to use it`, k); save(); },
  decor(k) { const c = Object.values(DECOR).find(l => l[k])?.[k]; if (!c || S.coins < c || FURNITURE[k].once && (S.decor?.[k] || S.furniture?.some(f => f.k === k))) return; S.coins -= c; (S.decor ||= {})[k] = (S.decor[k] || 0) + 1; sfx('coin'); UI.toast(`${FURNITURE[k].name} bought. Place it at home`, 'f_' + k); save(); },
  selldecor(k, n) { n = Math.min(+n, S.decor?.[k] || 0); const p = resale(k); if (n < 1 || !p) return; S.decor[k] -= n; if (!S.decor[k]) delete S.decor[k]; S.coins += p * n; sfx('coin'); save(); },
  sellseed(k, n) { n = Math.min(+n, S.seeds[k] || 0); if (!n) return; S.seeds[k] -= n; S.coins += UI.seedPrice(k) * n; if (!(S.seeds[S.pick] > 0)) S.pick = Object.keys(S.seeds).find(q => S.seeds[q] > 0) || S.pick; sfx('coin'); },
  sellall() { for (const k in S.inv) if (isProduce(k)) this.sell(k, S.inv[k]); },
  house() { const n = HOUSES[S.house + 1]; if (!n || !UI.canPay(n.cost)) return; pay(n.cost); S.house++; S.energy += 25; S.hp = maxHp(S); W.syncBuildings(); if (P.z < .3 && P.x < 0 && P.x > -7) { P.x = SPAWN.x; P.z = SPAWN.z; } W.burst(W.scene, -3.5, 2, 0, '#ffd95e', 18); sfx('build'); UI.close(); UI.toast(`Your ${n.name.toLowerCase()} is ready.`); save(); },
  land() { const n = LANDS[S.land + 1]; if (!n || !UI.canPay(n.cost)) return; pay(n.cost); S.land++; W.syncBuildings(); sfx('build'); UI.close(); UI.toast('Your land just got bigger.'); save(); },
  eat(k) { if (!(S.inv[k] > 0)) return; S.inv[k]--; S.energy = Math.min(maxEnergy(S), S.energy + (CROPS[k] || GOODS[k]).food); S.hp = Math.min(maxHp(S), S.hp + 2); sfx('pick'); },
  floor: n => descend(+n), sound: () => UI.toast(audio.toggle() ? 'Sound on' : 'Sound off'),
  reset() { freshState(); growWild(12); surface(SPAWN.x, SPAWN.z); W.rebuild(); save(); UI.close(); },
});

// ---------- movement
function blocked(x, z, r) {
  for (const [a, b, c, d] of W.rects) if (x > a - r && x < c + r && z > b - r && z < d + r) return true;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + r || Math.abs(x) > 39 || Math.abs(z) > 39) return true;
  const cx = Math.floor(x), cz = Math.floor(z); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(cx + i, cz + j), t = S.trees[k]; if ((t && t.g >= 2 || S.rocks[k]) && Math.hypot(cx + i + .5 - x, cz + j + .5 - z) < (t ? .3 : .42) + r) return true; } return false;
}
function walk(dx, dz) { if (under) return H.move(P, dx, dz, .28); if (inside) return R.move(P, dx, dz); const stuck = blocked(P.x, P.z, .27); if (stuck || !blocked(P.x + dx, P.z, .27)) P.x += dx; if (stuck || !blocked(P.x, P.z + dz, .27)) P.z += dz; P.x = Math.max(-39, Math.min(39, P.x)); P.z = Math.max(-39, Math.min(39, P.z)); }
const keys = {}, stick = { x: 0, z: 0 }; let holding = false;
const MOVE = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!playing) return; if (Edit.on) { e.preventDefault(); if (!e.repeat) { Edit.key(k); if (!Edit.on) editOff(); } return; } if (k === 'f' && inside && !UI.panel) return editOn(); if (k === 'escape' && looking) { looking = null; return; } if (k === 'escape') return UI.panel ? UI.close() : UI.openPanel('menu'); if (k === 'b' || k === 'i') return UI.panel === 'bag' ? UI.close() : UI.panel || UI.openPanel('bag'); if (k === 'c') return UI.panel === 'calendar' ? UI.close() : UI.panel || UI.openPanel('calendar'); if (UI.panel) return;
  if (MOVE[k] || k === ' ') e.preventDefault(); if (MOVE[k]) aim = null; keys[k] = true; if (e.repeat) return; if (k === ' ') { aim = null; useTool(); } if (k === 'e' || k === 'enter' && e.target === document.body) interact(); if (k >= '1' && k <= '7') pickSlot(k - 1); });
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; holding = false; });
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
$('view').addEventListener('pointerdown', e => { if (!playing || UI.panel) return; e.preventDefault(); document.activeElement?.blur(); if (Edit.on) { if (e.button === 2) Edit.act.rotate(); else Edit.click(pointAt(e)); return; } if (P.chore) return; ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam); if (!ray.ray.intersectPlane(plane, hit)) return;
  if (!under && !inside) {   // a click on a plant opens its card, unless the click has work to do there
    const k = plantAt(ray.ray, hit), p = S.plots[k]; if (k) { const [x, z] = unkey(k); hit.set(x + .5, 0, z + .5); if (e.button === 2 || Math.hypot(hit.x - P.x, hit.z - P.z) >= 2.4 || !(p.dead || W.isRipe(p) || UI.SLOTS[S.slot][0] === 'can' && !p.w)) return look_(k); }
    if (looking !== k) looking = null; if (e.button === 2) return;
  }
  const dx = hit.x - P.x, dz = hit.z - P.z; P.a = Math.atan2(dx, dz); aim = !under && !inside && Math.hypot(dx, dz) < 2.4 ? [Math.floor(hit.x), Math.floor(hit.z)] : null; useTool(); });
addEventListener('wheel', e => { if (!UI.panel) zoom = Math.max(.65, Math.min(1.5, zoom + Math.sign(e.deltaY) * .08)); }, { passive: true });
$('bar').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (b) { pickSlot(+b.dataset.slot); b.blur(); document.activeElement?.blur(); } }); $('seeds').addEventListener('click', e => { const b = e.target.closest('[data-seed]'); if (b) { S.pick = b.dataset.seed; document.activeElement?.blur(); } });
$('prompt').addEventListener('click', interact); $('view').addEventListener('pointermove', e => { if (Edit.on) Edit.move(pointAt(e)); }); $('view').addEventListener('contextmenu', e => { if (playing) e.preventDefault(); }); $('plant').addEventListener('click', e => { if (e.target.closest('button')) looking = null; });
$('edit').addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (!b) return; const [a, k] = b.dataset.e.split(':'); Edit.act[a](k); if (!Edit.on) editOff(); document.activeElement?.blur(); }); $('editb').onclick = editOn;
$('when').onclick = () => UI.panel || UI.openPanel('calendar'); $('bagb').onclick = () => UI.openPanel('bag'); $('menub').onclick = () => UI.openPanel('menu');
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
{ const j = $('joy'), n = $('knob'); let id = null; const mv = e => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, z = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } stick.x = l < .2 ? 0 : x; stick.z = l < .2 ? 0 : z; aim = null; n.style.transform = `translate(${x * 34}px,${z * 34}px)`; };
  j.onpointerdown = e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = e => e.pointerId === id && mv(e); j.onpointerup = j.onpointercancel = () => { id = null; stick.x = stick.z = 0; n.style.transform = ''; };
  const a = $('act'); a.onpointerdown = e => { e.preventDefault(); holding = true; aim = null; useTool(); }; a.onpointerup = a.onpointercancel = a.onpointerleave = () => holding = false; }

// ---------- loop
let held = '', posed = false, t0 = 0, autosave = 0;
export function step(dt) {
  const paused = !playing || UI.panel || fading || Edit.on; $('editb').hidden = !inside || Edit.on; W.runTweens(dt); if (playing && !fading) runOven(dt);
  if (!paused) {
    let x = stick.x, z = stick.z; for (const k in MOVE) if (keys[k]) { x += MOVE[k][0]; z += MOVE[k][1]; } const l = Math.hypot(x, z); runChore(dt, l > .1); P.moving = l > .1 && !P.chore;
    if (P.moving) { const v = 5.2 * Math.min(1, l) / l * (P.act?.job ? .3 : 1); if (!P.act?.job) P.a = Math.atan2(x, z); walk(x * v * dt, z * v * dt); P.walk += dt * 11; } if (Math.abs(P.kx) + Math.abs(P.kz) > .1) { walk(P.kx * dt, P.kz * dt); P.kx *= 1 - 7 * dt; P.kz *= 1 - 7 * dt; }
    runSwing(dt); P.busy -= dt; P.inv -= dt; if ((keys[' '] || holding) && P.busy <= 0 && UI.SLOTS[S.slot][0] !== 'rod') useTool();
    if (F.state) { if (l > .1) F.stop(); else F.update(dt, P, v => { me.updateMatrixWorld(true); v.set(0, 2.35, 0).applyMatrix4(me.userData.hand.matrixWorld); }, landed); }
    S.time += dt * MINUTES_PER_SECOND * (under ? .6 : 1);
    if (under) H.update(dt, P, (b, T, dx, dz) => { if (P.inv > 0 || fading) return; P.inv = 1; S.hp -= T.dmg; P.kx = dx * 9; P.kz = dz * 9; sfx('hurt'); $('hurt').animate([{ opacity: .55 }, { opacity: 0 }], 350); if (S.hp <= 0) { S.hp = 0; passOut(); } });
    if (S.time >= MIDNIGHT && !fading) { S.time = MIDNIGHT - 1; sleep(true); }
    const g = GOALS[S.goal]; if (g?.done(S)) { S.goal++; S.coins += 15; sfx('coin'); UI.toast('Goal done. 15 coins', 'coin'); }
    if ((autosave += dt) > 8) { autosave = 0; save(); }
  } else P.moving = false;
  // farmer pose
  const u = me.userData, sw = P.moving ? Math.sin(P.walk) * .8 : 0; P.swing = Math.max(0, P.swing - dt * 3.4); me.position.set(P.x, 0, P.z); me.rotation.y += Math.atan2(Math.sin(P.a - me.rotation.y), Math.cos(P.a - me.rotation.y)) * Math.min(1, dt * 16);
  u.legL.rotation.x = sw; u.legR.rotation.x = -sw; u.armL.rotation.x = -sw; u.armR.rotation.x = P.swing > 0 ? -2.6 + (1 - P.swing) * 2.7 : -.35 + sw * .4; u.body.position.y = P.moving ? Math.abs(Math.sin(P.walk)) * .06 : 0; me.visible = !Edit.on && !(P.inv > 0 && P.inv < 1 && Math.floor(P.inv * 12) % 2);
  if (P.act) applySwing(u, P.act); else if (P.chore) applyChore(u, P.chore); else if (posed) clearSwing(u); posed = !!(P.act || P.chore);
  const tool = P.act?.tool || UI.SLOTS[S.slot][0], id = inside ? P.chore?.kind === 'cook' ? 'spoon' : '' : tool === 'seed' ? 'seed_' + S.pick : tool === 'sword' ? S.sword ? 'sword' + S.sword : '' : tool; if (id !== held) { held = id; u.hand.clear(); if (id) { const m = M.mesh(M.cached('i' + id, M.ITEMS[id])); m.rotation.y = HOLD[id] || 0; u.hand.add(m); } }
  const [cx, cz] = target(); cursor.visible = !under && !inside && playing && !['sword', 'axe', 'rod'].includes(tool) && !UI.panel; cursor.position.set(cx + .5, .16, cz + .5);
  // camera
  const title = !playing, k = reduced ? 1 : Math.min(1, dt * 6); const to = Edit.on ? R.editFocus() : inside ? R.focus(P) : P; look.lerp(hit.set(title ? 1.5 : to.x, 0, title ? -1.5 : to.z), k); const portrait = Math.max(1, 1.1 / cam.aspect), q = (title ? 1.05 : under ? .82 : Edit.on ? R.editScale(cam.aspect) / Math.min(1.5, portrait) / zoom : inside ? R.cameraScale() : 1) * zoom * Math.min(1.5, portrait); cam.position.set(look.x, 14.5 * q, look.z + 13.5 * q); cam.lookAt(look.x, .6, look.z - .6);
  if (shakeAmt > .004) { cam.position.x += (Math.random() - .5) * shakeAmt; cam.position.y += (Math.random() - .5) * shakeAmt; shakeAmt *= Math.exp(-dt * 13); } else shakeAmt = 0;
  showCard();
  if (inside) { R.openLid(UI.panel === 'chest'); R.update(dt); } else if (!under) W.update(dt, look.x, look.z, reduced);
}
const render = () => renderer.render(place(), cam);
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - t0) / 1000 || 0); t0 = t; step(dt); if (playing) { UI.hud(under ? H.D.floor : 0); UI.prompt(!fading && !UI.panel && !Edit.on && here()?.[1]); } render(); }

function boot(data) {
  const had = load(data?.save); if (!had) freshState(); if (!S.shrooms) growWild(12); wither(); W.rebuild(); $('start').textContent = had ? `Continue, day ${S.day}` : 'Start farming'; $('start').disabled = false;
  const play = () => { playing = true; document.body.classList.add('play'); $('start').blur(); audio.start(); }; $('start').onclick = play; if (data?.playing) { playing = true; document.body.classList.add('play'); }
  window.game = { F,  toScreen: (x, z) => { const v = new THREE.Vector3(x, 0, z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, Edit, editOn, S, P, W, H, R, UI, step, render, keys, useTool, interact, newDay, descend, play, set zoom(v) { zoom = v; } };
  if (!new URLSearchParams(location.search).has('test')) requestAnimationFrame(frame);
}
addEventListener('visibilitychange', () => { if (document.hidden && playing) save(); }); addEventListener('pagehide', () => playing && save());
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save: JSON.parse(JSON.stringify(S)), playing })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
