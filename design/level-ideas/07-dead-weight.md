# 07 · Dead Weight

**Goal:** Get both vault doors open at once, then open the chest.

**Introduces:** Reading a signal's strength with `redstone.getAnalogInput`.

**The catch:** A comparator measures how full a container is, not how many items it holds.

**Builds on:** 03 for signal strength, 06 for moving items.

## The scene

A dropper sits on a stone plinth like a weighing scale. A comparator reads it and feeds a line of redstone dust to a vault with two iron doors, one behind the other. A branch of dust brings the same signal to the back of the computer. The dropper and a supply chest are on the computer's wired network.

The doors work as they do in level 3. The outer door needs a strength of 7 or more. The inner door closes at 8. Only exactly 7 opens both.

| Supply | Count | Stacks to | Counts as |
|---|---|---|---|
| Cobblestone | 40 | 64 | 0.625 of a slot |
| Ender pearls | 16 | 16 | 1 slot |
| Oak boat | 1 | 1 | 1 slot |
| Saddle | 1 | 1 | 1 slot |
| Minecart | 1 | 1 | 1 slot |

## Why it is a puzzle

The signal from a container that isn't empty is `floor(1 + 14 × full slots ÷ total slots)`. A dropper has 9 slots, so a strength of 7 needs between 3.86 and 4.5 full slots.

| In the dropper | Full slots | Strength |
|---|---|---|
| All the cobblestone | 0.625 | 1 |
| Cobblestone and any three others | 3.625 | 6 |
| **Pearls, boat, saddle and minecart** | **4** | **7** |
| Everything | 4.625 | 8 |

The biggest pile barely moves the needle, while a single boat moves it a long way. Tipping everything in overshoots, so the player can't win without choosing.

## Solution

~~~lua
local supply = peripheral.wrap("minecraft:chest_0")
for slot, item in pairs(supply.list()) do
  if item.name ~= "minecraft:cobblestone" then
    supply.pushItems("minecraft:dropper_0", slot)
  end
end
print(redstone.getAnalogInput("back"))  -- 7
~~~

Adding up to 31 cobblestone also works, and should count.

## Hints

1. The comparator watches the dropper. Move something in and see what the dust does.
2. `redstone.getAnalogInput("back")` reads the strength as a number.
3. Try the cobblestone alone, then the boat alone. Which one weighs more?
4. A boat doesn't stack, so one boat fills a slot completely. So do 16 ender pearls.
5. You need four full slots.

## As built

A second comparator feeds the back of the computer, in place of a branch of dust. With dust, the computer could have opened the doors by itself.

## Winning and getting stuck

- **Won** by opening the chest marked `goal`.
- Nothing is used up, so the player can't get stuck.

## Engine work

- A comparator that reads the container behind it.
- A dropper with 9 slots. Keep redstone away from it, so that it never fires.
- Item stack sizes for the new items.

## Test cases

- Check the strength of every combination of the five stacks. Only the four heavy ones reach 7.
- Check the edges: 31 cobblestone on top of the heavy four gives 7, and 32 gives 8.

**Reference:** [Redstone comparator](https://minecraft.wiki/w/Redstone_Comparator) · [Redstone API](https://tweaked.cc/module/redstone.html)
