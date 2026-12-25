// Game data: tune prices, growth times and costs here.
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 7;
export const WAKE = 6 * 60, MIDNIGHT = 24 * 60;
export const MINUTES_PER_SECOND = 2.4;

// seasons: when it grows. regrow: days until the next harvest from the same plant.
export const CROPS = {
  turnip:     { name: 'Turnip',     seasons: [0],    days: 3, cost: 20, sell: 45,  food: 15, tint: '#b04a8f' },
  strawberry: { name: 'Strawberry', seasons: [0],    days: 4, regrow: 2, cost: 60, sell: 50, food: 20, tint: '#d8304a' },
  tomato:     { name: 'Tomato',     seasons: [1],    days: 4, regrow: 2, cost: 50, sell: 45, food: 20, tint: '#e0482e' },
  corn:       { name: 'Corn',       seasons: [1, 2], days: 5, cost: 40, sell: 100, food: 30, tint: '#e9b52c' },
  pumpkin:    { name: 'Pumpkin',    seasons: [2],    days: 5, cost: 55, sell: 140, food: 40, tint: '#e57a1f' },
  leek:       { name: 'Leek',       seasons: [3],    days: 4, cost: 30, sell: 75,  food: 25, tint: '#5b9f63' },
};
export const SAPLINGS = {
  oak:   { name: 'Oak sapling',   days: 4, cost: 10, tint: '#5a8f3c' },
  apple: { name: 'Apple sapling', days: 5, cost: 80, fruitEvery: 2, tint: '#c83c36' },
};
export const TREES = { oak: { days: 4, hp: 4, wood: 6 }, pine: { days: 4, hp: 4, wood: 7 }, apple: { days: 5, hp: 5, wood: 5 } };
export const GOODS = {
  wood:  { name: 'Wood', sell: 4 },
  stone: { name: 'Stone', sell: 4 },
  iron:  { name: 'Iron ore', sell: 25 },
  gem:   { name: 'Hollow gem', sell: 80 },
  jelly: { name: 'Slime jelly', sell: 14 },
  apple: { name: 'Apple', sell: 35, food: 25 },
  mushroom: { name: 'Mushroom', sell: 15, food: 12 },
  dead:  { name: 'Dead plant', sell: 0, rubbish: true },   // what is left of a crop when its season ends
};
// What the market sells under Tools. Each one is bought once and gets its own place in the tool bar.
export const TOOLS = { rod: { name: 'Fishing rod', cost: 120, note: 'Catch fish at the lake, west of your farm' } };
// Fish in the lake. chance: how often it bites compared to the others. rain: only on rainy days.
export const FISH = {
  perch:   { name: 'Perch',       seasons: [0, 1, 2, 3], chance: 40, sell: 22,  food: 10 },
  carp:    { name: 'Carp',        seasons: [0, 1, 2],    chance: 24, sell: 32,  food: 14 },
  sunfish: { name: 'Sunfish',     seasons: [1],          chance: 18, sell: 45,  food: 14 },
  trout:   { name: 'Trout',       seasons: [0, 2, 3],    chance: 16, sell: 52,  food: 18 },
  eel:     { name: 'Eel',         seasons: [0, 1, 2],    chance: 20, sell: 70,  food: 18, rain: true },
  pike:    { name: 'Pike',        seasons: [2, 3],       chance: 9,  sell: 95,  food: 24 },
  golden_carp: { name: 'Golden carp', seasons: [0, 1, 2, 3], chance: 2, sell: 400, food: 40 },
  boot:    { name: 'Old boot',    seasons: [0, 1, 2, 3], chance: 8,  sell: 0,   rubbish: true },
};
for (const k in FISH) GOODS[k] = { name: FISH[k].name, sell: FISH[k].sell, food: FISH[k].food, rubbish: FISH[k].rubbish, fish: !FISH[k].rubbish };
// Things that "Sell all food" takes along. Meals, wood, ore and the like stay in the bag.
export const isProduce = k => !!CROPS[k] || !!GOODS[k]?.fish || ['apple', 'mushroom', 'jelly'].includes(k);
// What you can cook at the stove. needs: the ingredients. learn: how many meals you must have cooked to know it (0 = from the start).
// food: energy it gives. tint and top: colours of the meal in its bowl. Every combination of needs must be different.
export const RECIPES = {
  roast_turnip:  { name: 'Roasted turnip',   needs: { turnip: 1 },                       learn: 0,  food: 30,  sell: 55,  tint: '#c98a5a', top: '#b04a8f' },
  turnip_soup:   { name: 'Turnip soup',      needs: { turnip: 2 },                       learn: 0,  food: 55,  sell: 110, tint: '#ead9c0', top: '#b04a8f' },
  baked_apple:   { name: 'Baked apple',      needs: { apple: 1 },                        learn: 0,  food: 40,  sell: 45,  tint: '#e0a24c', top: '#c83c36' },
  grilled_mushrooms: { name: 'Grilled mushrooms', needs: { mushroom: 1 },                learn: 0,  food: 28,  sell: 32,  tint: '#c98a5a', top: '#f3e3c8' },
  mushroom_soup: { name: 'Mushroom soup',    needs: { mushroom: 2 },                     learn: 3,  food: 55,  sell: 65,  tint: '#e6d3b0', top: '#a5634a' },
  forest_stew:   { name: 'Forest stew',      needs: { mushroom: 2, turnip: 1 },          learn: 6,  food: 85,  sell: 130, tint: '#8a5a38', top: '#e9b5c8' },
  grilled_perch: { name: 'Grilled perch',    needs: { perch: 1 },                        learn: 0,  food: 32,  sell: 45,  tint: '#c98a5a', top: '#8fa86a' },
  fish_soup:     { name: 'Fish soup',        needs: { carp: 1, mushroom: 1 },            learn: 5,  food: 65,  sell: 90,  tint: '#e6c9a0', top: '#d98a5f' },
  trout_dinner:  { name: 'Trout with corn',  needs: { trout: 1, corn: 1 },               learn: 10, food: 95,  sell: 230, tint: '#e9b52c', top: '#c9a0a8' },
  berry_jam:     { name: 'Strawberry jam',   needs: { strawberry: 2 },                   learn: 2,  food: 60,  sell: 120, tint: '#c4203c', top: '#e8506a' },
  spring_salad:  { name: 'Spring salad',     needs: { turnip: 1, strawberry: 1 },        learn: 4,  food: 55,  sell: 115, tint: '#7fbf5a', top: '#d8304a' },
  tomato_soup:   { name: 'Tomato soup',      needs: { tomato: 2 },                       learn: 5,  food: 60,  sell: 110, tint: '#e0482e', top: '#7fbf5a' },
  roast_corn:    { name: 'Buttered corn',    needs: { corn: 1 },                         learn: 7,  food: 50,  sell: 120, tint: '#e9b52c', top: '#fff0a0' },
  farm_stew:     { name: 'Farmhouse stew',   needs: { tomato: 1, corn: 1, turnip: 1 },   learn: 9,  food: 100, sell: 230, tint: '#b5652f', top: '#e9b52c' },
  pumpkin_soup:  { name: 'Pumpkin soup',     needs: { pumpkin: 1 },                      learn: 11, food: 70,  sell: 165, tint: '#e57a1f', top: '#fff3dc' },
  apple_pie:     { name: 'Apple pie',        needs: { apple: 2, corn: 1 },               learn: 14, food: 100, sell: 210, tint: '#d9a35c', top: '#c83c36' },
  leek_broth:    { name: 'Winter leek broth', needs: { leek: 2 },                        learn: 16, food: 80,  sell: 180, tint: '#cfdca0', top: '#5b9f63' },
  harvest_feast: { name: 'Harvest feast',    needs: { pumpkin: 1, corn: 1, apple: 1 },   learn: 20, food: 125, sell: 340, tint: '#c9702c', top: '#e9b52c' },
};
for (const k in RECIPES) GOODS[k] = { name: RECIPES[k].name, sell: RECIPES[k].sell, food: RECIPES[k].food, meal: true };
GOODS.mush = { name: 'Burnt mush', sell: 1, food: 2, meal: true };   // what any other mix turns into
export const POT_SIZE = 3, COOK_SECONDS = 60;   // every meal also burns one wood
// You know a recipe after cooking enough meals, or once you have found it by mixing.
export const knows = (S, id) => RECIPES[id].learn <= (S.stat.cooked || 0) || !!S.recipes?.[id];
// Mushrooms: the chance that a felled tree leaves some behind, and how many patches grow wild in the woods at most.
export const SHROOMS = { fromTree: .3, wild: 8 };
export const HOUSES = [
  { name: 'Small cabin', w: 3, d: 2.8 },
  { name: 'Cottage',     w: 4, d: 3.4, cost: { wood: 50, stone: 25, coins: 300 } },
  { name: 'Farmhouse',   w: 5, d: 4,   cost: { wood: 120, stone: 70, iron: 8, coins: 1200 } },
  { name: 'Homestead',   w: 6, d: 4.6, cost: { wood: 220, stone: 140, iron: 20, gem: 6, coins: 3500 } },
];
// The inside of the house, one entry per house level. w and d are the floor size.
// adds: furniture that arrives with that level, as [kind, x, z, quarter turns] from the back left corner.
export const ROOMS = [
  { w: 6,  d: 5, windows: [2.55], adds: [['bed', .95, 1.3], ['counter', 4, .42], ['stove', 5.35, .45], ['trunk', .4, 3.3, 3], ['rug', 2.7, 2.5], ['table', 4.75, 2.75], ['stool', 3.85, 2.75]] },
  { w: 8,  d: 6, windows: [2.55, 6.35], adds: [['shelf', 7.35, .3], ['plant', 7.55, 5.5]] },
  { w: 10, d: 7, windows: [2.55, 6.35], adds: [['dresser', 8.8, .35], ['armchair', 8.9, 3.6, 1]] },
  { w: 12, d: 8, windows: [2.55, 6.35], adds: [['hearth', 10.8, .4], ['rug', 10.6, 2.4], ['plant', 11.5, 7.4]] },
];
// w and d: the space it takes up. flat: you can walk on it. use: what E does. spot: where along the front you stand to use it.
// seat: how high you sit and how far forward. fire: glowing part [w, h, y, z].
export const FURNITURE = {
  bed:      { name: 'Bed',            w: 1.3,  d: 2.2, use: 'sleep' },
  counter:  { name: 'Kitchen counter', w: 1.7, d: .75, use: 'wash', spot: -.4 },
  stove:    { name: 'Stove',          w: .95,  d: .8, use: 'cook', spot: .1, fire: [.42, .2, .32, .391] },
  trunk:    { name: 'Chest',          w: .95,  d: .6, use: 'store' },
  rug:      { name: 'Rug',            w: 1.9,  d: 1.4, flat: true },
  table:    { name: 'Table',          w: 1.15, d: .85, use: 'eat' },
  stool:    { name: 'Stool',          w: .42,  d: .42, use: 'sit', seat: [.06, 0] },
  shelf:    { name: 'Bookshelf',      w: 1.1,  d: .45 },
  plant:    { name: 'House plant',    w: .5,   d: .5 },
  dresser:  { name: 'Dresser',        w: 1.3,  d: .55 },
  armchair: { name: 'Armchair',       w: .95,  d: .9, use: 'sit', seat: [.19, .12] },
  hearth:   { name: 'Fireplace',      w: 1.7,  d: .7, fire: [.7, .42, .34, .3] },
  // From here on: only from the market.
  fridge:   { name: 'Fridge',         w: .95,  d: .8, use: 'fridge' },
  round_table: { name: 'Round table', w: 1.2,  d: 1.2, use: 'eat' },
  chair:    { name: 'Wooden chair',   w: .5,   d: .52, use: 'sit', seat: [.09, .02] },
  red_chair: { name: 'Red chair',     w: .5,   d: .52, use: 'sit', seat: [.09, .02] },
  sofa:     { name: 'Sofa',           w: 1.9,  d: .9, use: 'sit', seat: [.19, .12] },
  rose_bed: { name: 'Rose bed',       w: 1.3,  d: 2.2, use: 'sleep' },
  big_bed:  { name: 'Double bed',     w: 2.1,  d: 2.3, use: 'sleep' },
  flowers:  { name: 'Flower pot',     w: .45,  d: .45 },
  palm:     { name: 'Tall palm',      w: .6,   d: .6 },
  cactus:   { name: 'Cactus',         w: .4,   d: .4 },
  wardrobe: { name: 'Wardrobe',       w: 1.25, d: .65 },
  blue_rug: { name: 'Blue rug',       w: 1.9,  d: 1.4, flat: true },
  round_rug: { name: 'Round rug',     w: 1.7,  d: 1.7, flat: true },
  lamp:     { name: 'Floor lamp',     w: .45,  d: .45, glow: 1.5 },
  aquarium: { name: 'Fish tank',      w: 1.2,  d: .55 },
};
// What the market sells for the house, by shelf, with the price of each piece. once: you can only own one.
export const DECOR = {
  Kitchen: { fridge: 350, counter: 150 }, Tables: { table: 90, round_table: 140 }, Seats: { stool: 30, chair: 60, red_chair: 75, armchair: 180, sofa: 280 },
  Beds: { rose_bed: 220, big_bed: 550 }, Plants: { cactus: 35, flowers: 40, plant: 45, palm: 90 }, 'Rugs and lights': { rug: 80, blue_rug: 80, round_rug: 120, lamp: 110 }, 'More furniture': { shelf: 150, dresser: 160, wardrobe: 190, aquarium: 320, hearth: 500 },
};
FURNITURE.fridge.once = true;
// What the market pays for a packed piece: half its price. The stove and the chest cannot be bought again, so they are not for sale.
export const resale = k => ['stove', 'trunk'].includes(k) ? 0 : k === 'bed' ? 50 : Math.floor((Object.values(DECOR).find(l => l[k])?.[k] || 0) / 2);
// Half width and half depth of the fenced property.
export const LANDS = [
  { name: 'First plot', w: 7, d: 6 },
  { name: 'Wide plot',  w: 10, d: 9,  cost: { wood: 30, coins: 250 } },
  { name: 'Big field',  w: 14, d: 12, cost: { wood: 80, coins: 1000 } },
  { name: 'Full estate', w: 18, d: 15, cost: { wood: 150, coins: 3000 } },
];
export const SWORDS = [null,
  { name: 'Rusty sword', dmg: 1, floor: 1 },
  { name: 'Iron sword',  dmg: 2, floor: 3 },
  { name: 'Moon sword',  dmg: 4, floor: 6 }];
export const MONSTERS = {
  slime:  { hp: 3, speed: 2.6, dmg: 1, r: .45, from: 1 },
  bat:    { hp: 2, speed: 3.1, dmg: 1, r: .35, from: 2 },
  beetle: { hp: 8, speed: 1.5, dmg: 2, r: .55, from: 3 },
};
export const maxEnergy = S => 100 + 25 * S.house;
export const maxHp = S => 6 + 2 * S.house;

export const GOALS = [
  { text: 'Plant your turnip seeds: hoe a tile, then sow', done: S => S.stat.sown >= 3 },
  { text: 'Water what you planted',                        done: S => S.stat.watered >= 3 },
  { text: 'Chop trees until you have 12 wood',             done: S => S.stat.wood >= 12 },
  { text: 'Go inside and sleep in your bed',                     done: S => S.day >= 2 },
  { text: 'Water daily and harvest a crop',                done: S => S.stat.harvested >= 1 },
  { text: 'Sell something at the market, east of the farm', done: S => S.stat.sold >= 1 },
  { text: 'Follow the north path to the Hollow and find a sword', done: S => S.sword >= 1 },
  { text: 'Upgrade your house at the notice board',        done: S => S.house >= 1 },
  { text: 'Buy more land at the notice board',             done: S => S.land >= 1 },
  { text: 'Reach floor 5 of the Hollow',                   done: S => S.maxFloor >= 5 },
  { text: 'Build the Homestead',                           done: S => S.house >= 3 },
];
