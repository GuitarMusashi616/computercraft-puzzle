<img src="assets/icon.svg" width="64" height="64" alt="">

# Computercraft puzzle

A voxel puzzle game for the browser. Orbit around a small Minecraft-style world, and open its doors by programming a [ComputerCraft](https://tweaked.cc) computer in Lua.

Created in [T3 Code](https://t3.codes).

## Play

**[Play in your browser](https://guitarmusashi616.github.io/computercraft-puzzle/)**

You can also download this repository and open `index.html`. There is nothing to install and no server to run.

- **Desktop:** right-click and drag to look around, scroll to zoom, left-click to use computers, wooden doors and chests.
- **Phone or tablet:** drag to look around, pinch to zoom, tap to use. The computer has extra buttons for Ctrl, Tab and the arrow keys.
- In the computer, `lua` starts a Lua prompt, `edit <name>` writes a program, and `<name>` runs it. `help` lists more.
- **Ctrl** opens the menu in `edit`. Hold **Ctrl+T** to stop a program, **Ctrl+R** to reboot or **Ctrl+S** to shut down. Browsers keep some of these for themselves, so there are buttons beside the screen too.
- Programs are saved in your browser.

## Publish on GitHub Pages

Push this repository to GitHub, then choose **Settings > Pages > Deploy from a branch**, with your main branch and the `/ (root)` folder. Only `index.html`, `style.css`, `game.js` and `assets/` are needed to play.

## Develop

`game.js` is built from `src/`, so rebuild it and commit it after making changes.

```sh
npm install
npm run dev     # http://localhost:8000, rebuilds as you edit
npm run build   # writes game.js
npx playwright install chromium
npm test        # tests the computer, the level and the whole game in a browser
```

- `src/levels/`: one file per level. Add new ones to `LEVELS` in `src/main.js`.
- `src/game/`: blocks, textures, lighting, redstone and drawing.
- `src/computer/`: the Lua machine, which runs in a web worker, and its screen.
- `src/rom/`: the programs and APIs on the computer, written in Lua.

`index.html?level=sandbox` opens a test area with a wooden door.

See [THIRD_PARTY.md](THIRD_PARTY.md) for credits and licences.
