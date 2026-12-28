<img src="assets/icon.svg" width="64" height="64" alt="">

# Computercraft puzzle

A voxel puzzle game for the browser. Orbit around a small Minecraft-style world, and solve its puzzles by programming [ComputerCraft](https://tweaked.cc) computers and turtles in Lua.

Created in [T3 Code](https://t3.codes).

## Play

**[Play in your browser](https://guitarmusashi616.github.io/computercraft-puzzle/)**

You can also download this repository and open `index.html`. There is nothing to install and no server to run.

- **Desktop:** right-click and drag to look around, scroll to zoom, left-click to use computers, turtles, wooden doors and chests. Click redstone dust to read its signal strength.
- **Phone or tablet:** drag to look around, pinch to zoom, tap to use. The computer has extra buttons for Ctrl, Tab and the arrow keys.
- The panel in the corner says what the goal is, and ticks off each step. **Show me** points an arrow at it.
- In the computer, `lua` starts a Lua prompt, `edit <name>` writes a program, and `<name>` runs it. `help` lists more.
- **Ctrl** opens the menu in `edit`. Hold **Ctrl+T** to stop a program, **Ctrl+R** to reboot or **Ctrl+S** to shut down. Browsers keep some of these for themselves, so there are buttons beside the screen too.
- Turtles are computers that move, dig, carry things and craft. `help turtle` lists what they can do.
- Finish a level to unlock the next. To skip around, tick **Creative mode** in the level menu.
- Programs and finished levels are saved in your browser.

| Level | Introduces |
| --- | --- |
| 1. The Iron Door | Computers and `redstone.setOutput` |
| 2. Crossed Wires | Using several sides, and torches that invert a signal |
| 3. Not Too Strong | Signal strength and `redstone.setAnalogOutput` |
| 4. Special Delivery | Turtles: moving and dropping items |
| 5. Running on Empty | Digging, fuel, equipping tools and crafting |
| 6. Remote Hands | Moving items between connected inventories |
| 7. Dead Weight | Comparators and `redstone.getAnalogInput` |
| 8. Radio Silence | Wireless modems and `rednet` |
| 9. Boot Disk | Floppy disks, startup programs and remote computers |
| 10. One Bucket of Each | Turtles pouring water and lava |
| 11. Going Up | Kelp, still water and bubble columns |
| 12. Nothing Wet Here | Furnaces, sponges and dispensers |
| 13. Old Habits | Pistons and quasi-connectivity |
| 14. Sandfall | Falling sand, by radio |
| 15. The Other Door | Casting and lighting a Nether portal |
| 16. Skyblock | Everything from nothing: a cobblestone generator, a furnace and stone bricks |

## Publish on GitHub Pages

Push this repository to GitHub, then choose **Settings > Pages > Deploy from a branch**, with your main branch and the `/ (root)` folder. Only `index.html`, `style.css`, `game.js` and `assets/` are needed to play.

## Develop

`game.js` is built from `src/`, so rebuild it and commit it after making changes.

```sh
npm install
npm run dev     # http://localhost:8000, rebuilds as you edit
npm run build   # writes game.js
npx playwright install chromium
npm test        # tests the computer, the levels and the whole game in a browser
```

- `src/levels/`: one file per level. Add new ones to `LEVELS` in `src/main.js`. A level is won by opening a chest marked `goal`, or when its `goalMet(world)` returns true. Its `steps` (see `src/game/goals.js`) are what the goal panel ticks off.
- `src/game/`: blocks, items, textures, lighting, redstone, turtles and drawing. `sim.js` is what moves by itself (fluids, sand, furnaces, pistons), and `devices.js` is what computers can reach (cables, radio, disks).
- `src/computer/`: the Lua machine, which runs in a web worker, and its screen.
- `src/rom/`: the programs and APIs on the computer, written in Lua.

`index.html?level=3` goes straight to a level, if it is unlocked or creative mode is on, and `index.html?level=sandbox` opens a test area with a wooden door.

See [THIRD_PARTY.md](THIRD_PARTY.md) for credits and licences.
