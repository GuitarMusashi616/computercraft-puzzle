# Level ideas · 06 to 16

Eleven levels that follow on from the first five. All of them are now in the game: see `src/levels/`. Where a level differs from its brief, the brief says so under **As built**. The first five each introduce one ComputerCraft mechanic. The last six combine those with Minecraft mechanics the game never explains, in the spirit of skyblock: few items, no spares, and a solution that depends on knowing how the world really works.

| Level | Introduces | Minecraft knowledge it tests |
|---|---|---|
| [06 · Remote Hands](06-remote-hands.md) | Connected inventories: `list`, `pushItems` | Furnace slots, and how long a plank burns |
| [07 · Dead Weight](07-dead-weight.md) | Reading a signal: `redstone.getAnalogInput` | A comparator counts a boat as a full stack |
| [08 · Radio Silence](08-radio-silence.md) | Wireless messages: `rednet` | Little. The catch is in ComputerCraft |
| [09 · Boot Disk](09-boot-disk.md) | Floppy disks and remote computers | Little. The catch is in ComputerCraft |
| [10 · One Bucket of Each](10-one-bucket-of-each.md) | Turtles placing water and lava | Cobblestone keeps the lava. Obsidian spends it |

| Level | Combines | Minecraft knowledge it tests |
|---|---|---|
| [11 · Going Up](11-going-up.md) | Turtle placing, digging, dropping | Kelp turns falling water into source blocks |
| [12 · Nothing Wet Here](12-nothing-wet-here.md) | 06 with redstone output | Drying a sponge fills a bucket in the fuel slot |
| [13 · Old Habits](13-old-habits.md) | Two redstone outputs and timing | Quasi-connectivity |
| [14 · Sandfall](14-sandfall.md) | 08 with redstone output | Falling sand breaks on a torch |
| [15 · The Other Door](15-the-other-door.md) | 10 at full scale | Casting a Nether portal without a pickaxe |
| [16 · Skyblock](16-skyblock.md) | 05, 06 and 10 | A cobblestone generator, and the sides of a furnace |

## Rules the ideas follow

- **Check the world, never the program.** Any code that reaches the end state wins, as with `goalMet` today.
- **Real names and real behaviour.** Peripherals use the mod's names, such as `minecraft:chest_0`. No puzzle-only Lua functions.
- **Mistakes should be visible.** Where a wrong move spends the only copy of something, `stuck` should notice and offer a reset, as level 5 does.
- **Glass means hands off.** Glass already blocks clicks, so a machine behind glass can be seen but not opened.

## Still to confirm in the real mod

I checked the main rules against the documentation linked in each brief, but ran nothing in Minecraft. The game follows these rules as written here. These points matter to a solution and are from memory or inference:

| Level | Check |
|---|---|
| 06 | Planks pushed to a furnace with no slot given land in the smelting slot |
| 09 | A turtle that returns to its dock gets the disk back, and the same network name |
| 11 | A turtle can plant kelp in falling water, and use bone meal on it |
| 12 | A lava bucket used as fuel leaves its empty bucket behind in time to catch the sponge's water |
| 13 | The exact block positions, since quasi-connectivity depends on which blocks get updates |
| 15 | A turtle can light a portal with flint and steel. If not, use a dispenser |

## Left out for now

- **Monitors** (`monitor_touch`), **speakers** and **printers** are good for display, but I had no puzzle where they were the key.
- **`parallel`** would suit a level with two turtles that must act at once. Better after 08.
- **Fluid storage** (`tanks`, `pushFluid`) has the same shape as the inventory API, but is mostly useful with tanks from other mods.
