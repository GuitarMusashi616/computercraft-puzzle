# Credits and licences

This is a fan project. It is not affiliated with Mojang, Microsoft or CC: Tweaked.

| What | Licence | Where |
| --- | --- | --- |
| Lua modules from [CC: Tweaked](https://github.com/cc-tweaked/CC-Tweaked), unmodified. Each has an MPL-2.0 header, except `motd.txt`, which is also MPL-2.0. | [MPL-2.0](LICENSES/MPL-2.0.txt) | `src/rom/rom/` |
| [Fengari](https://fengari.io), a Lua VM, patched when `game.js` is built | [MIT](LICENSES/fengari-MIT.txt) | `tools/fengari-patches.mjs` |
| [three.js](https://threejs.org) | [MIT](LICENSES/three-MIT.txt) | in `game.js` |

`game.js` also contains [sprintf-js](LICENSES/sprintf-js-BSD.txt) (BSD-3-Clause), which Fengari uses.

## What is not from ComputerCraft or Minecraft

The older parts of CC: Tweaked, including its textures, font, BIOS, shell and `edit` program, use the ComputerCraft Public License. That licence does not allow them in other games. The versions here were written and drawn for this project to look and behave alike. The Minecraft-style textures are original too.
