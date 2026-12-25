// Edit mode for the house: pick a piece up, carry it on the pointer, turn it, put it down or pack it away.
// A piece you carry already counts as packed (S.decor), so closing the game halfway never loses it.
import * as THREE from 'three';
import { S, save } from './state.js';
import { FURNITURE } from './data.js';
import * as R from './home.js';
import * as UI from './ui.js';
import { sfx } from './audio.js';

export let on = false;
let held = null, over = null, say = '';
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at = new THREE.Vector3(), name = k => FURNITURE[k].name.toLowerCase();
const pack = (k, n) => { S.decor ||= {}; S.decor[k] = (S.decor[k] || 0) + n; if (S.decor[k] <= 0) delete S.decor[k]; };
const full = box => Object.values(S[box] || {}).some(n => n > 0);
// Why a piece cannot be moved right now, if there is a reason.
const locked = f => f.k === 'trunk' && full('chest') ? 'Empty the chest first, then you can move it.' : f.k === 'fridge' && full('fridge') ? 'Empty the fridge first, then you can move it.' : f.k === 'stove' && S.oven ? 'There is food on the stove. Take it first, then you can move it.' : '';
const HINT = 'Click a piece to pick it up, or choose one below.';

function draw() { UI.editBar(on && { say, held: held && FURNITURE[held.k].name, kept: Object.entries(S.decor || {}).map(([k, n]) => [k, n - (held?.k === k ? 1 : 0)]).filter(e => e[1] > 0) }); }
function show() { if (held) { held.why = R.misfit(held); R.showHeld(held, !held.why); } else R.showHeld(null); R.outline(held ? null : over); }
export function start() { on = true; held = over = null; say = HINT; document.body.classList.add('editing'); draw(); }
export function stop() { cancel(); on = false; over = null; show(); document.body.classList.remove('editing'); draw(); save(); }

function carry(k, r, from) { held = { k, r, from, ...R.fit(k, r, from || R.middle()) }; over = null; say = `Click where you want the ${name(k)}.`; sfx('pick'); show(); draw(); }
function lift(f) { const why = locked(f); if (why) { say = why; sfx('no'); return draw(); } S.furniture.splice(S.furniture.indexOf(f), 1); pack(f.k, 1); R.build(); carry(f.k, f.r, { x: f.x, z: f.z, r: f.r }); }
function set(p) { S.furniture.push({ k: held.k, x: p.x, z: p.z, r: p.r }); pack(held.k, -1); held = null; R.build(); save(); }
function cancel() { if (held?.from) set(held.from); held = null; }
function drop() { if (held.why) { say = held.why; sfx('no'); return draw(); } const k = held.k; set(held); say = HINT; sfx('build'); show(); draw(); return k; }

function aim(ray) { if (!ray.intersectPlane(floor, at)) return; if (held) Object.assign(held, R.fit(held.k, held.r, at)); else over = R.pieceAt(ray); }
export function move(ray) { aim(ray); show(); }
export function click(ray) { aim(ray); show(); if (held) drop(); else if (over) lift(over); }
export const act = {
  take(k) { if (held) cancel(); if (S.decor?.[k] > 0) carry(k, 0, null); },
  rotate() { if (!held) return; held.r = (held.r + 1) % 4; Object.assign(held, R.fit(held.k, held.r, held)); sfx('sow'); show(); draw(); },
  store() { if (!held) return; say = `The ${name(held.k)} is packed away.`; held = null; sfx('sow'); show(); draw(); save(); },
  clear() { cancel(); const stay = S.furniture.filter(locked); for (const f of S.furniture) if (!stay.includes(f)) pack(f.k, 1); S.furniture = stay; say = stay.length ? `${stay.map(f => FURNITURE[f.k].name).join(' and ')} stayed, because there is something in it.` : 'The room is empty. Bring things back one by one.'; R.build(); over = null; sfx('sow'); show(); draw(); save(); },
  done() { stop(); },
};
export function key(k) { if (k === 'r') act.rotate(); else if (k === 'x' || k === 'delete' || k === 'backspace') act.store(); else if (k === 'escape') { if (held) { cancel(); say = HINT; show(); draw(); } else stop(); } else if (k === 'f') stop(); }
