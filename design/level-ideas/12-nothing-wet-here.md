# 12 · Nothing Wet Here

**Goal:** Turn the lava in the vent to obsidian.

**Combines:** Connected inventories and redstone output, with a furnace, a sponge and a dispenser.

**The catch:** There is no water anywhere. There is a wet sponge.

**Builds on:** 06 for furnace slots, 10 for obsidian.

## The scene

A scorched island with a small volcano. One lava source glows in the vent. A dispenser faces the empty cell beside it. The computer touches the dispenser, and a wired network joins the computer to the dispenser, a furnace and a supply chest.

| Supply chest | Why it is there |
|---|---|
| 1 wet sponge | Holds the only water |
| 1 lava bucket | The only useful fuel, and the only bucket |
| 1 stick | A decoy. It burns for half of one item |
| 5 cobblestone | A decoy |

## Why it is a puzzle

The solution is two pieces of furnace trivia, one after the other:

1. When a wet sponge dries in a furnace, an empty bucket in the fuel slot fills with water.
2. A lava bucket used as fuel leaves its empty bucket in that same slot.

So one lava bucket and one wet sponge make one water bucket. The player has to see the lava as a bucket first and as lava second. The tempting move is to load it straight into the dispenser, because every earlier level has used lava as lava.

## Solution

~~~lua
local supply = peripheral.wrap("minecraft:chest_0")
local furnace = peripheral.wrap("minecraft:furnace_0")
-- Use list() to find these two slots.
supply.pushItems("minecraft:furnace_0", spongeSlot, 1, 1)
supply.pushItems("minecraft:furnace_0", lavaSlot, 1, 2)
sleep(11)
furnace.pushItems("minecraft:dispenser_0", 2)  -- now a water bucket
redstone.setOutput("left", true)
~~~

The dispenser places water beside the vent. It touches the side of the lava source, which turns to obsidian.

## Hints

1. Water would do it. What on this island has water in it?
2. A furnace dries a wet sponge. Where does the water go?
3. If an empty bucket is in the fuel slot when the sponge dries, it fills up.
4. You don't have an empty bucket. What is left when a furnace burns a bucket of lava?
5. Sponge in slot 1, lava bucket in slot 2. Wait ten seconds, then look in slot 2 again.

## As built

The dispenser is on the computer's right, not its left.

## Winning and getting stuck

- **Won** when the vent's lava source is obsidian.
- Putting the lava bucket in the dispenser can be undone. It places a second source beside the first, and another pulse picks it up.
- **Stuck** when the sponge is dry and there is no water bucket, for example because the empty bucket was taken out too soon.

## Engine work

- The furnace from level 06, with the sponge and bucket behaviour.
- A dispenser that places and collects fluids on a rising signal, and can be reached over the network.
- Fluid mixing from level 10.

## Test cases

- The solution leaves a dry sponge in slot 3 and a water bucket in slot 2.
- Taking the bucket out after five seconds leaves it empty, and `stuck` reports it.
- The stick alone never finishes drying the sponge.

**Reference:** [Sponge](https://minecraft.wiki/w/Sponge) · [Dispenser](https://minecraft.wiki/w/Dispenser) · [Inventory API](https://tweaked.cc/generic_peripheral/inventory.html)
