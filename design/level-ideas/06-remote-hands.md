# 06 · Remote Hands

**Goal:** Put three iron ingots in the display chest.

**Introduces:** Moving items between connected inventories.

**The catch:** The furnace has three slots, and there is only just enough fuel.

## The scene

A workshop behind glass, with nobody inside. A supply chest, a furnace and an empty display chest stand in a row. Each has a wired modem, and one cable joins them all to the computer outside. The player can see everything and touch nothing except the computer.

~~~text
 ┌──────────── glass ────────────┐
 │  supply      furnace   display│
 │  chest_0    furnace_0  chest_1│
 └────┬───────────┬──────────┬───┘
      └───────────┴──────────┴──── computer
~~~

| Supply chest slot | Contents |
|---|---|
| 2 | 3 raw iron |
| 5 | 2 oak planks |
| 11 | 1 poppy |

The gaps are deliberate. `list()` skips empty slots, so the player meets slot numbers that don't start at 1.

## Why it is a puzzle

- **Slots matter.** A furnace is an inventory with slot 1 for smelting, 2 for fuel and 3 for the result. Planks sent to an empty furnace without a slot number should land in slot 1 and sit there.
- **Fuel is exact.** An item takes 200 ticks to smelt and a plank burns for 300. Two planks make 600 ticks, which is three ingots with nothing left over. Smelting the iron one piece at a time wastes the end of each plank.

## Solution

~~~lua
local supply = peripheral.wrap("minecraft:chest_0")
supply.pushItems("minecraft:furnace_0", 2)        -- all the iron
supply.pushItems("minecraft:furnace_0", 5, 2, 2)  -- both planks, into slot 2
sleep(31)
local display = peripheral.wrap("minecraft:chest_1")
display.pullItems("minecraft:furnace_0", 3)
~~~

## Hints

1. The computer can't walk in there, but it is wired to everything in the room. Type `peripherals`.
2. `peripheral.wrap(name)` gives you a chest to work with. `list()` shows what is in it, and where.
3. `chest.pushItems(toName, fromSlot, limit, toSlot)` moves items along the cable.
4. A furnace has three slots: smelting, fuel and result.
5. One plank smelts one and a half items. Load all the iron before you light it.

## As built

Matches the brief. The furnace takes a real 30 seconds.

## Winning and getting stuck

- **Won** when the display chest holds three iron ingots.
- **Stuck** when the remaining burn time, planks included, is too short for the iron that is left.
- Items in the wrong place are never lost. They can always be pulled back.

## Engine work

- Wired modem and cable blocks, and real `peripheral` functions in place of the current stubs.
- Chest contents, and `list`, `size`, `getItemDetail`, `pushItems` and `pullItems`.
- A furnace that smelts over time. The wait is 30 seconds, so show the flame and progress.
- Real furnace burn times, kept separate from the shortened turtle fuel in `items.js`.

## Test cases

- Loading everything at once gives three ingots and uses all the fuel.
- Smelting one piece at a time runs out, and `stuck` reports it.
- Pushing to a full slot moves nothing and returns 0.

**Reference:** [Inventory API](https://tweaked.cc/generic_peripheral/inventory.html) · [Furnace](https://minecraft.wiki/w/Furnace)
