// HUD and panels. Icons are rendered from the game's own 3D models.
import * as THREE from 'three';
import { S } from './state.js';
import { CROPS, SAPLINGS, GOODS, HOUSES, LANDS, SWORDS, SEASONS, DAYS_PER_SEASON, GOALS, FURNITURE, DECOR, resale, TOOLS, isProduce, RECIPES, POT_SIZE, knows, maxEnergy, maxHp } from './data.js';
import * as M from './models.js';
import { season } from './world.js';

const $ = id => document.getElementById(id), ICON = {};
export const SLOTS = [['axe', 'Axe'], ['pick', 'Pickaxe'], ['hoe', 'Hoe'], ['can', 'Watering can'], ['seed', 'Seeds'], ['sword', 'Sword'], ['rod', 'Fishing rod']];
export const hasSlot = i => i < 6 || !!S.tools?.[SLOTS[i]?.[0]];
export function makeIcons(renderer, pieces) {
  M.addSeedItems(CROPS, SAPLINGS);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 20), l = new THREE.DirectionalLight('#fff', 3); l.position.set(2, 4, 5); sc.add(new THREE.HemisphereLight('#fff', '#b0a080', 2), l);
  renderer.setPixelRatio(1); renderer.setSize(96, 96, false); renderer.setClearColor(0, 0);
  for (const k of [...Object.keys(M.ITEMS), ...Object.keys(FURNITURE).map(k => 'f_' + k)]) { const m = k.startsWith('f_') ? pieces(k.slice(2)) : M.mesh(M.cached('i' + k, M.ITEMS[k]), false); m.rotation.set(.35, -.45, /^(axe|pick|hoe|sword|rod)/.test(k) ? -.6 : 0); const b = new THREE.Box3().setFromObject(m, true), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()); m.position.sub(c); sc.add(m); cam.position.set(0, 0, Math.max(r.x, r.y) * 2.15 + r.z / 2); renderer.render(sc, cam); ICON[k] = renderer.domElement.toDataURL(); sc.remove(m); }
}
export const icon = (k, n = 28) => `<img src="${ICON[k]}" width="${n}" height="${n}" alt="">`;
const itemName = k => (CROPS[k] || GOODS[k])?.name || k;

let last = {};
const put = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).innerHTML = v; } };
export function hud(floor) {
  const m = Math.floor(S.time / 10) * 10, h = Math.floor(m / 60) % 24;
  put('date', `<b>Day ${(S.day - 1) % DAYS_PER_SEASON + 1} of ${DAYS_PER_SEASON}</b> ${SEASONS[season()]}, year ${Math.floor((S.day - 1) / (DAYS_PER_SEASON * 4)) + 1}`);
  put('clock', `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`); put('coins', icon('coin', 24) + `<b>${S.coins}</b>`);
  put('hearts', Array.from({ length: maxHp(S) / 2 }, (_, i) => `<svg viewBox="0 0 24 22" width="20" height="18"><path d="M12 21 2 11C-2 5 5-2 12 5c7-7 14 0 10 6z" fill="#16352c"/><path d="M12 21 2 11C-2 5 5-2 12 5${S.hp >= i * 2 + 2 ? 'c7-7 14 0 10 6z' : 'z'}" fill="${S.hp > i * 2 ? '#ff5470' : 'none'}"/></svg>`).join(''));
  $('en').style.width = S.energy / maxEnergy(S) * 100 + '%'; put('entext', `Energy ${Math.ceil(S.energy)}`);
  put('goal', floor ? `The Hollow, floor ${floor}` : GOALS[S.goal]?.text || 'The valley is yours. Farm as you like.');
  const n = S.seeds[S.pick] || 0;
  put('bar', SLOTS.map(([k, label], i) => !hasSlot(i) ? '' : `<button data-slot="${i}" aria-label="${label}" title="${label}" aria-pressed="${S.slot === i}">${icon(k === 'seed' ? 'seed_' + S.pick : k === 'sword' ? 'sword' + S.sword : k, 40)}<i>${i + 1}</i>${k === 'seed' ? `<b>${n}</b>` : ''}</button>`).join(''));
  put('seeds', S.slot === 4 && !floor ? Object.entries(S.seeds).filter(e => e[1] > 0).map(([k, c]) => `<button data-seed="${k}" aria-pressed="${S.pick === k}">${icon('seed_' + k, 30)}<span>${(CROPS[k] || SAPLINGS[k]).name} ${c}</span></button>`).join('') || '<span>No seeds left. The market sells more.</span>' : '');
}
export function toast(text, ic) { const e = document.createElement('div'); e.innerHTML = (ic ? icon(ic, 26) : '') + `<span>${text}</span>`; $('toasts').append(e); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), 2600); }
export function prompt(text) { put('prompt', text ? `<i>E</i>${text}` : ''); $('prompt').hidden = !text; }

export let panel = null; let actions, tab = 'buy';
export const setActions = a => actions = a;
export function close() { panel = null; $('panel').hidden = true; document.activeElement?.blur(); }
export function openPanel(p) { panel = p; resetPot(); resetBin(); draw(); $('panel').hidden = false; $('panel').querySelector('button')?.focus({ preventScroll: true }); }
const cost = c => Object.entries(c).map(([k, n]) => { const have = k === 'coins' ? S.coins : S.inv[k] || 0; return `<span class="${have >= n ? '' : 'short'}">${icon(k === 'coins' ? 'coin' : k, 22)}${k === 'coins' ? n : `${Math.min(have, n)} / ${n}`}</span>`; }).join('');
export const seedPrice = k => Math.floor((CROPS[k] || SAPLINGS[k]).cost / 2);   // the market buys seeds back at half price
export const canPay = c => Object.entries(c).every(([k, n]) => (k === 'coins' ? S.coins : S.inv[k] || 0) >= n);
const row = (ic, title, sub, btn) => `<li>${icon(ic, 44)}<div><b>${title}</b><small>${sub}</small></div>${btn}</li>`;
// ---------- cooking: what lies in the slots is only a plan, nothing leaves the bag until you press Cook
let fire, food, want, slot, note;   // slot: the one you are choosing for, 'fire' or a number. want: what a picked recipe still misses
function resetPot() { fire = false; food = Array(POT_SIZE).fill(null); want = Array(POT_SIZE).fill(null); slot = null; note = ''; }
resetPot();
const spare = k => (S.inv[k] || 0) - food.filter(q => q === k).length, cookable = k => k === 'jelly' || !!CROPS[k] || !!GOODS[k]?.food && !GOODS[k].meal;
const match = () => { const f = food.filter(Boolean); return Object.keys(RECIPES).find(id => { const n = RECIPES[id].needs; return Object.values(n).reduce((a, b) => a + b) === f.length && Object.keys(n).every(k => f.filter(q => q === k).length === n[k]); }); };
const listed = o => Object.entries(o).map(([k, n]) => `${n} ${itemName(k).toLowerCase()}`).join(' and ');
const cooking = {
  slot(i) { note = ''; if (i === 'fire') { if (fire) fire = false; else slot = i; } else if (food[i]) food[i] = null; else slot = +i; },
  choose(k) { if (slot === 'fire') fire = true; else if (slot !== null && spare(k) > 0) { food[slot] = k; want[slot] = null; } slot = null; },
  back() { slot = null; },
  // Puts in everything you have for a recipe and shows the rest as pale outlines.
  recipe(id) { resetPot(); const miss = {}; let i = 0; fire = S.inv.wood > 0; if (!fire) miss.wood = 1; for (const k in RECIPES[id].needs) for (let n = RECIPES[id].needs[k]; n--; i++) if (spare(k) > 0) food[i] = k; else { want[i] = k; miss[k] = (miss[k] || 0) + 1; }
    note = Object.keys(miss).length ? `${RECIPES[id].name}: you still need ${listed(miss)}` : ''; },
  light() { const f = food.filter(Boolean); if (!f.length) note = 'Put some food in first. Click an empty slot.'; else if (!fire) note = S.inv.wood > 0 ? 'The stove needs wood. Click the wood slot.' : 'The stove needs wood. Chop a tree to get some.'; else { actions.cook(match() || 'mush', f); resetPot(); } },
};
const clockText = s => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`, ovenLeft = () => Math.max(0, Math.ceil(S.oven.total - S.oven.t));
let ovenWas = '';
// Called every frame: moves the bar in the open stove panel, and redraws it when the meal is done or taken.
export function tickOven() { const now = !S.oven ? 'none' : S.oven.t >= S.oven.total ? 'done' : 'busy'; if (panel === 'cook') { if (now !== ovenWas) draw(); else if (now === 'busy') { $('ovenbar').style.width = S.oven.t / S.oven.total * 100 + '%'; const s = clockText(ovenLeft()); if ($('oventime').textContent !== s) $('oventime').textContent = s; } } ovenWas = now; }

// The chest and the fridge work the same way. ok says what may go in.
function store(title, box, ok) {
    const name = id => id.startsWith('seed_') ? CROPS[id.slice(5)] ? CROPS[id.slice(5)].name + ' seeds' : SAPLINGS[id.slice(5)].name : itemName(id), head = (t, sub) => `<li class="head"><div><b>${t}</b><small>${sub}</small></div></li>`;
    const list = (all, a, one) => all.map(([id, n]) => row(id, `${name(id)}, ${n}`, '', `<button data-a="${a}:${id}:1">${one} 1</button><button data-a="${a}:${id}:${n}">${one} all</button>`)).join('');
    const bag = [...Object.entries(S.inv), ...Object.entries(S.seeds).map(([k, n]) => ['seed_' + k, n])].filter(e => e[1] > 0 && ok(e[0])), kept = Object.entries(S[box] || {}).filter(e => e[1] > 0);
    return [title, '<ul>' + head(`In the ${box}`, kept.length ? 'Take things out before you sell or build with them' : 'Empty. Store something from your bag below') + list(kept, 'take', 'Take') + head('In your bag', bag.length ? box === 'fridge' ? 'Crops, mushrooms and meals you carry' : 'Food, meals, goods and seeds you carry' : 'Nothing to store') + list(bag, 'store', 'Store') + '</ul>'];
}
// ---------- the bin: choose one thing and how many, and nothing is gone until you press Accept
let junk, junkN, junkPick, junkNote;
function resetBin() { junk = null; junkN = 1; junkPick = false; junkNote = ''; }
resetBin();
const isSeed = id => id.startsWith('seed_'), fullName = id => isSeed(id) ? CROPS[id.slice(5)] ? CROPS[id.slice(5)].name + ' seeds' : SAPLINGS[id.slice(5)].name : itemName(id), carried = id => (isSeed(id) ? S.seeds[id.slice(5)] : S.inv[id]) || 0;
const binning = {
  junkslot() { junkNote = ''; junkPick = true; }, junkback() { junkPick = false; },
  junktake(id) { junk = id; junkN = 1; junkPick = false; }, junkqty(n) { junkN = Math.max(1, Math.min(carried(junk), junkN + +n)); }, junkall() { junkN = carried(junk); },
  accept() { if (!junk) { junkNote = 'Click the slot and choose something first.'; return; } const id = junk, n = junkN; actions.discard(id, n); resetBin(); junkNote = `Thrown away: ${n} ${fullName(id).toLowerCase()}`; },
};
// Furniture you packed away at home, ready to sell. What stands in the house is not listed.
function packed() {
  const all = Object.entries(S.decor || {}).filter(e => e[1] > 0); if (!all.length) return '';
  return '<li class="head"><div><b>Packed furniture</b><small>Pieces you are not using at home</small></div></li>' + all.map(([k, n]) => { const p = resale(k); return row('f_' + k, `${FURNITURE[k].name}, ${n}`, p ? `${p} coins each` : 'You need this one at home', p ? `<button data-a="selldecor:${k}:1">Sell 1</button>${n > 1 ? `<button data-a="selldecor:${k}:${n}">Sell all for ${n * p}</button>` : ''}` : '<button disabled>Not for sale</button>'); }).join('');
}
const owned = k => (S.decor?.[k] || 0) + (S.furniture || []).filter(f => f.k === k).length;
const EXTRA = { fridge: 'Keeps your food in the kitchen', sleep: 'Sleep in it', sit: 'Sit down and rest', eat: 'Eat here', wash: 'With a sink to wash your hands' };
// ---------- the card about one planted tile. p.d is the day it was sown, p.n the days it was watered before today.
const seasonOf = d => Math.floor((d - 1) / DAYS_PER_SEASON) % 4, dateOf = d => `Day ${(d - 1) % DAYS_PER_SEASON + 1} of ${SEASONS[seasonOf(d)].toLowerCase()}`, some = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// Steps from the front door, as you see them on the screen.
const placeOf = k => { const [x, z] = k.split(',').map(Number), a = x + 4, b = z + 1, l = []; if (b) l.push(`${Math.abs(b)} ${b > 0 ? 'down' : 'up'}`); if (a) l.push(`${Math.abs(a)} ${a > 0 ? 'right' : 'left'}`); return l.length ? `${l.join(', ')} from your door` : 'At your door'; };
export function plantInfo(k) {
  const p = S.plots[k], c = CROPS[p.c], left = Math.max(0, c.days - p.g), ripe = !p.dead && !left, ready = S.day + left; let last = S.day; while (last < S.day + DAYS_PER_SEASON * 4 && c.seasons.includes(seasonOf(last + 1))) last++;
  const late = !p.dead && !ripe && ready > last, n = (p.n ?? p.g) + (p.w ? 1 : 0), rows = [];
  if (!p.dead) rows.push(['Water today', p.w ? 'Done' : ripe ? 'Not needed' : 'Dry. Water it, or it will not grow tonight', !p.w && !ripe]);
  rows.push(['Watered', p.d ? some(n, 'day') : `At least ${some(n, 'day')}`]);
  rows.push(['Planted', p.d ? `${dateOf(p.d)}, ${p.d === S.day ? 'today' : some(S.day - p.d, 'day') + ' ago'}` : 'Before the farm kept notes']);
  if (!p.dead) { rows.push(['Ready', ripe ? 'Now' : late ? 'Too late. The season ends first' : `${dateOf(ready)}, in ${some(left, 'day')}, if you water it every day`, late]); rows.push(['Lives until', dateOf(last)]); if (c.regrow) rows.push(['After harvest', `Grows back in ${some(c.regrow, 'day')}`]); rows.push(['Sells for', `${c.sell} coins`]); }
  rows.push(['Place', placeOf(k)]);
  return { name: c.name, state: p.dead ? 'Dead. Pull it out and put it in the bin' : ripe ? 'Ready to harvest' : `Growing, ${p.g} of ${some(c.days, 'day')}`, part: p.dead ? 0 : p.g / c.days, icon: p.dead ? 'dead' : p.c, rows };
}
// Shows the card at the left edge, where it does not cover the neighbours. Pass nothing to hide it.
export function plantCard(k) {
  const el = $('plant'); el.hidden = !k; if (!k) return; const i = plantInfo(k);
  put('plant', `<header>${icon(i.icon, 44)}<div><b>${i.name}</b><small>${i.state}</small></div><button aria-label="Close">&times;</button></header><div class="grow" role="img" aria-label="${i.state}"><i style="width:${Math.round(i.part * 100)}%"></i></div><dl>${i.rows.map(([a, b, bad]) => `<dt>${a}</dt><dd${bad ? ' class="bad"' : ''}>${b}</dd>`).join('')}</dl>`);
}
// The bar at the bottom in edit mode. Pass nothing to hide it.
export function editBar(e) {
  $('edit').hidden = !e; if (!e) return; const y = $('edit').querySelector('.kept')?.scrollLeft || 0;
  $('edit').innerHTML = `<p aria-live="polite">${e.say}</p><div class="tools">${e.held ? '<button data-e="rotate">Turn it<i>R</i></button><button data-e="store">Pack away<i>X</i></button>' : '<button data-e="clear">Pack everything</button>'}<button data-e="done" class="done">Done</button></div><div class="kept">${e.kept.map(([k, n]) => `<button data-e="take:${k}" aria-label="Place ${FURNITURE[k].name}" title="${FURNITURE[k].name}">${icon('f_' + k, 56)}<small>${FURNITURE[k].name}</small>${n > 1 ? `<b>${n}</b>` : ''}</button>`).join('') || '<span>Nothing packed. The market sells more decorations.</span>'}</div>`; $('edit').querySelector('.kept').scrollLeft = y;
}

const V = {
  cook() {
    const o = S.oven, title = 'Stove';
    if (o && o.t >= o.total) return [title, `<div class="oven">${icon(o.id, 110)}<b>${itemName(o.id)}</b><small>${o.id === 'mush' ? 'That was not a recipe. Try another mix.' : `Ready. Gives ${GOODS[o.id].food} energy`}</small><button class="go" data-a="collect">Take it</button></div>`];
    if (o) return [title, `<div class="oven"><div class="bubbling">${o.food.map(k => icon(k, 56)).join('')}</div><b>Cooking</b><div class="bar" role="progressbar" aria-label="Cooking"><i id="ovenbar" style="width:${o.t / o.total * 100}%"></i></div><span id="oventime">${clockText(ovenLeft())}</span><small>You can close this and do something else. It keeps cooking.</small></div>`];
    if (slot !== null) { const wood = slot === 'fire', items = wood ? S.inv.wood > 0 ? [['wood', S.inv.wood]] : [] : Object.keys(S.inv).filter(k => cookable(k) && spare(k) > 0).map(k => [k, spare(k)]);
      const stored = ['chest', 'fridge'].find(b => Object.entries(S[b] || {}).some(([k, n]) => n > 0 && (wood ? k === 'wood' : cookable(k))));
      return [wood ? 'Choose wood' : 'Choose food', `<div class="choose">${items.map(([k, n]) => `<button data-a="choose:${k}">${icon(k, 60)}<b>${itemName(k)}</b><small>You have ${n}</small></button>`).join('') || `<p><b>${wood ? 'No wood in your bag' : 'No food in your bag'}</b>${stored ? `There is some in your ${stored}.` : wood ? 'Chop a tree with the axe to get some.' : 'Grow and harvest a crop, then come back.'}</p>`}</div><div class="floors"><button data-a="back">Back to the stove</button></div>`]; }
    const cell = (i, k, ghost, label) => `<button class="slot${k ? ' full' : ''}" data-a="slot:${i}" aria-label="${k ? `Take ${itemName(k)} out` : `Choose ${label.toLowerCase()}`}">${k || ghost ? icon(k || ghost, 54) : '<em>+</em>'}<small>${k || ghost ? itemName(k || ghost) : label}</small></button>`;
    const id = match(), some = food.some(Boolean), say = note || (!some ? 'Click a slot and choose something from your bag.' : id && knows(S, id) ? `This makes ${RECIPES[id].name.toLowerCase()}. Gives ${RECIPES[id].food} energy.` : 'You have not tried this mix before. It could be something new, or garbage.');
    const book = Object.entries(RECIPES).filter(([k]) => knows(S, k)).map(([k, q]) => `<li>${icon(k, 44)}<div><b>${q.name}</b><small>Gives ${q.food} energy</small><p>${Object.entries({ ...q.needs, wood: 1 }).map(([i, n]) => { const have = S.inv[i] || 0; return `<span class="${have >= n ? '' : 'short'}">${icon(i, 24)}${itemName(i)} ${Math.min(have, n)} / ${n}</span>`; }).join('')}</p></div><button data-a="recipe:${k}">Use recipe</button></li>`).join('');
    const left = Object.keys(RECIPES).filter(k => !knows(S, k)).length;
    return [title, `<div class="stove"><div class="slots">${food.map((k, i) => cell(i, k, want[i], 'Food')).join('')}<i class="plus"></i>${cell('fire', fire ? 'wood' : null, 'wood', 'Wood')}</div><button class="go" data-a="light">Cook</button><p class="say${note ? ' warn' : ''}" aria-live="polite">${say}</p></div><ul><li class="head"><div><b>Recipes you know</b></div></li>${book}${left ? `<li class="next"><div><b>${left} more to find</b><small>Cook more meals to learn them, or try your own mixes</small></div></li>` : ''}</ul>`];
  },
  shop() {
    const sell = Object.entries(S.inv).filter(([k, n]) => n > 0 && (CROPS[k] || GOODS[k])?.sell), now = season();
    const total = sell.filter(([k]) => isProduce(k)).reduce((a, [k, n]) => a + n * (CROPS[k] || GOODS[k]).sell, 0);
    const buy = [...Object.entries(CROPS).sort((a, b) => b[1].seasons.includes(now) - a[1].seasons.includes(now)), ...Object.entries(SAPLINGS)];
    return ['Market', `<nav><button data-a="tab:buy" aria-pressed="${tab === 'buy'}">Buy seeds</button><button data-a="tab:sell" aria-pressed="${tab === 'sell'}">Sell goods</button><button data-a="tab:decor" aria-pressed="${tab === 'decor'}">Decorations</button><button data-a="tab:tools" aria-pressed="${tab === 'tools'}">Tools</button><span>${icon('coin', 24)}${S.coins}</span></nav><ul>` + (tab === 'tools' ? Object.entries(TOOLS).map(([k, t]) => row(k, t.name, t.note, S.tools?.[k] ? '<button disabled>Owned</button>' : `<button data-a="tool:${k}" ${S.coins < t.cost ? 'disabled' : ''}>Buy for ${t.cost}</button>`)).join('') : tab === 'decor' ? Object.entries(DECOR).map(([shelf, list]) => `<li class="head"><div><b>${shelf}</b></div></li>` + Object.entries(list).map(([k, c]) => { const own = owned(k), full = FURNITURE[k].once && own; return row('f_' + k, FURNITURE[k].name, full ? 'You already have one' : own ? `You have ${own}` : EXTRA[FURNITURE[k].use] || 'For your house', full ? '<button disabled>Owned</button>' : `<button data-a="decor:${k}" ${S.coins < c ? 'disabled' : ''}>Buy for ${c}</button>`); }).join('')).join('') : tab === 'buy'
      ? buy.map(([k, c]) => row('seed_' + k, c.name, CROPS[k] ? `Grows in ${c.seasons.map(s => SEASONS[s].toLowerCase()).join(' and ')}. ${c.days} days, sells for ${c.sell}${c.regrow ? ', keeps fruiting' : ''}` : k === 'oak' ? 'Full grown in 4 days. Chop it for wood' : 'Full grown in 5 days, then apples every 2 days', CROPS[k] && !c.seasons.includes(now) ? `<button disabled>Sold in ${c.seasons.map(s => SEASONS[s].toLowerCase()).join(' and ')}</button>` : `<button data-a="buy:${k}:1" ${S.coins < c.cost ? 'disabled' : ''}>Buy for ${c.cost}</button><button data-a="buy:${k}:5" ${S.coins < c.cost * 5 ? 'disabled' : ''}>Buy 5</button>`)).join('')
      : (total ? `<li class="all"><div><b>Sell all food, fish and jelly</b><small>Keeps your wood, stone, iron and gems for building</small></div><button data-a="sellall">Sell for ${total}</button></li>` : '') + (sell.map(([k, n]) => { const p = (CROPS[k] || GOODS[k]).sell; return row(k, `${itemName(k)}, ${n}`, `${p} coins each`, `<button data-a="sell:${k}:1">Sell 1</button><button data-a="sell:${k}:${n}">Sell all for ${n * p}</button>`); }).join('') + Object.entries(S.seeds).filter(e => e[1] > 0).map(([k, n]) => { const p = seedPrice(k); return row('seed_' + k, `${CROPS[k] ? CROPS[k].name + ' seeds' : SAPLINGS[k].name}, ${n}`, `${p} coins each`, `<button data-a="sellseed:${k}:1">Sell 1</button><button data-a="sellseed:${k}:${n}">Sell all for ${n * p}</button>`); }).join('') + packed() || '<li><div><b>Your bag is empty</b><small>Bring crops, wood, or finds from the Hollow.</small></div></li>')) + '</ul>'];
  },
  build() {
    const opt = (list, lv, a, what, ic) => { const n = list[lv + 1]; return n ? `<li class="plan">${icon(ic, 56)}<div><b>${n.name}</b><small>${what(n)}</small><p>${cost(n.cost)}</p></div><button data-a="${a}" ${canPay(n.cost) ? '' : 'disabled'}>Build</button></li>` : `<li class="plan">${icon(ic, 56)}<div><b>${list[lv].name}</b><small>Finished. Nothing bigger to build.</small></div></li>`; };
    return ['Notice board', '<ul>' + opt(HOUSES, S.house, 'house', () => 'A bigger home. You get 25 more energy and one more heart.', 'wood') + opt(LANDS, S.land, 'land', n => `Moves the fence out to ${n.w * 2} by ${n.d * 2} tiles.`, 'hoe') + '</ul>'];
  },
  bag() { const it = Object.entries(S.inv).filter(e => e[1] > 0);
    return ['Bag', '<ul>' + (S.sword ? row('sword' + S.sword, SWORDS[S.sword].name, `Hits for ${SWORDS[S.sword].dmg}`, '') : '') + (it.map(([k, n]) => { const f = (CROPS[k] || GOODS[k]).food; return row(k, `${itemName(k)}, ${n}`, f ? `Gives ${f} energy and a heart` : GOODS[k]?.rubbish ? 'Useless. Throw it away in the bin by your house' : 'For building or selling', f ? `<button data-a="eat:${k}">Eat</button>` : ''); }).join('') || '<li><div><b>Nothing here yet</b><small>Chop a tree or harvest a crop to fill it.</small></div></li>') + '</ul>']; },
  chest() { return store('Chest', 'chest', () => true); },
  bin() {
    if (junkPick) { const all = [...Object.keys(S.inv), ...Object.keys(S.seeds).map(k => 'seed_' + k)].filter(id => carried(id) > 0).sort((a, b) => !!GOODS[b]?.rubbish - !!GOODS[a]?.rubbish);
      return ['Choose what to throw away', `<div class="choose">${all.map(id => `<button data-a="junktake:${id}">${icon(id, 60)}<b>${fullName(id)}</b><small>You have ${carried(id)}</small></button>`).join('') || '<p><b>Your bag is empty</b>There is nothing to throw away.</p>'}</div><div class="floors"><button data-a="junkback">Back to the bin</button></div>`]; }
    return ['Bin', `<div class="stove"><div class="slots"><button class="slot${junk ? ' full' : ''}" data-a="junkslot" aria-label="${junk ? `Change ${fullName(junk)}` : 'Choose an item'}">${junk ? icon(junk, 54) : '<em>+</em>'}<small>${junk ? fullName(junk) : 'Item'}</small></button>${junk ? `<div class="count"><button data-a="junkqty:-1" aria-label="One less" ${junkN > 1 ? '' : 'disabled'}>&minus;</button><b>${junkN}</b><button data-a="junkqty:1" aria-label="One more" ${junkN < carried(junk) ? '' : 'disabled'}>+</button><button data-a="junkall" ${junkN < carried(junk) ? '' : 'disabled'}>All ${carried(junk)}</button></div>` : ''}</div><button class="go" data-a="accept">Accept</button><p class="say" aria-live="polite">${junkNote || (junk ? 'Press Accept to throw it away. You cannot get it back.' : 'Click the slot and choose something from your bag.')}</p></div>`];
  },
  fridge() { return store('Fridge', 'fridge', id => !id.startsWith('seed_') && !!(CROPS[id] || GOODS[id]).food); },
  calendar() {
    const L = DAYS_PER_SEASON, day = (S.day - 1) % (L * 4), now = season(), year = Math.floor((S.day - 1) / (L * 4)) + 1, days = n => `${n} ${n === 1 ? 'day' : 'days'}`, left = L - day % L, end = L * 4 - day;
    const card = (name, i) => `<section class="s${i}${i === now ? ' now' : ''}" aria-label="${name}"><h3>${name}<small>${i === now ? 'Now' : i < now ? 'Over' : `In ${days(i * L - day)}`}</small></h3><ol>${Array.from({ length: L }, (_, j) => { const d = i * L + j; return `<li class="${d < day ? 'past' : d === day ? 'today' : ''}"${d === day ? ' aria-current="date"' : ''}>${j + 1}</li>`; }).join('')}</ol><p>${Object.entries(CROPS).filter(([, c]) => c.seasons.includes(i)).map(([k, c]) => `<span>${icon(k, 24)}${c.name}</span>`).join('')}</p></section>`;
    return [`Year ${year}`, `<div class="ends"><div><b>${days(left)}</b><small>until ${now === 3 ? 'spring, and a new year' : SEASONS[now + 1].toLowerCase()}</small></div><div><b>${days(end)}</b><small>until year ${year + 1}</small></div></div><div class="year">${SEASONS.map(card).join('')}</div>`];
  },
  cave() { return ['The Hollow', `<p>Slimes near the top, worse things below. The last floors hold iron, gems and better swords.</p><div class="floors">${Array.from({ length: S.maxFloor }, (_, i) => `<button data-a="floor:${i + 1}">Floor ${i + 1}</button>`).reverse().slice(0, 12).join('')}</div>`]; },
  menu() { return ['Paused', `<dl><dt>Move</dt><dd>WASD or arrow keys</dd><dt>Use tool</dt><dd>Space, or click a tile</dd><dt>Look at a plant</dt><dd>Click it, or right click with any tool</dd><dt>Interact</dt><dd>E</dd><dt>Choose tool</dt><dd>1 to 6, and 7 for the fishing rod. Press 5 again for the next seed</dd><dt>Bag</dt><dd>B</dd><dt>Calendar</dt><dd>C, or click the date</dd></dl><p>The game saves itself in this browser.</p><div class="floors"><button data-a="sound">Sound on or off</button><button data-a="new" class="danger">Start a new farm</button></div>`]; },
  confirm() { return ['Start a new farm?', '<p>This erases your current farm for good.</p><div class="floors"><button data-a="close">Keep my farm</button><button data-a="reset" class="danger">Erase and start again</button></div>']; },
};
export function draw() { if (!panel) return; const y = $('panel').querySelector('ul')?.scrollTop || 0, [t, b] = V[panel](); $('panel').innerHTML = `<div class="sheet ${panel}" role="dialog" aria-label="${t}"><header><h2>${t}</h2><button data-a="close" aria-label="Close">Close</button></header>${b}</div>`; const u = $('panel').querySelector('ul'); if (u) u.scrollTop = y; }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [a, ...r] = b.dataset.a.split(':'); if (a === 'tab') { tab = r[0]; draw(); } else if (a === 'close') close(); else if (a === 'new') openPanel('confirm'); else if (cooking[a] || binning[a]) { (cooking[a] || binning[a])(...r); draw(); } else { actions[a]?.(...r); draw(); } });
export async function fade(text, mid) { const f = $('fade'); f.innerHTML = `<p>${text}</p>`; f.classList.add('on'); await new Promise(r => setTimeout(r, 650)); mid(); await new Promise(r => setTimeout(r, text ? 900 : 150)); f.classList.remove('on'); }
