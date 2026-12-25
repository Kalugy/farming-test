# Clover Hollow

A chill 3D farming game made with [Three.js](https://threejs.org). No build step and no asset files: every model, icon and sound is made in code.

## Run it

```bash
npm start
```

Or just open `play.html`: a ready-made single file copy that needs no server. It does not update by itself when the code changes.

Then open http://localhost:5173. The game uses ES modules, so opening `index.html` by double click will not work. Three.js and the font load from a CDN, so you need to be online.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Use tool | Space, or click |
| Interact | E |
| Choose tool | 1 to 6, 7 for the fishing rod (5 again for the next seed) |
| Edit house (indoors) | F. Then click to pick up and place, R or right click to turn, X to pack away |
| Look at a plant | Click it, or right click with any tool |
| Bag | B |
| Calendar | C, or click the date |
| Menu | Esc |

Touch screens get a joystick and a Use button.

## Files

| File | What it holds |
| --- | --- |
| `js/data.js` | Prices, growth times, upgrade costs, recipes, fish, furniture, monsters, goals. Start here to balance the game |
| `js/state.js` | The save game, map layout, saving and loading |
| `js/models.js` | All 3D models |
| `js/world.js` | Farm scene, seasons, weather, day and night |
| `js/dungeon.js` | Random dungeon floors and monster behaviour |
| `js/home.js` | Inside of the house: the room, its furniture and what you can use |
| `js/chores.js` | Poses for sitting, washing hands and cooking |
| `js/edit.js` | Edit mode: moving, turning and packing furniture |
| `js/fishing.js` | Fishing at the lake: cast, bite, catch |
| `js/swing.js` | Axe, pickaxe and hoe swing poses, and how they are held |
| `js/impact.js` | How trees and rocks react: chips, sparks, falling, breaking |
| `js/ui.js` | HUD, shop, notice board, bag |
| `js/main.js` | Input, tools, rules, game loop |
| `js/audio.js` | Sound effects and music |

Progress is saved in the browser's local storage.
