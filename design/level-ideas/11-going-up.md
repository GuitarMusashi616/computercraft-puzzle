# 11 · Going Up

**Goal:** Send the diamond to the chest at the top of the tower.

**Combines:** A turtle that can't move, with kelp, bone meal and soul sand.

**The catch:** Soul sand only makes bubbles in source blocks, and this water is falling.

**Builds on:** 10 for source and flowing water.

## The scene

A tall glass tube with soul sand at the bottom. One water source at the top falls all the way down. A turtle is wedged into the wall at the foot of the tube, facing the water. It has no fuel, and it is the only thing keeping the water in. At the top, anything that floats up washes into a hopper above the goal chest.

~~~text
  y8   S ──► hopper and chest     S  the only source block
  y7   ↓
   :   ↓                          falling water
  y1   ↓ ◄ turtle
  y0   soul sand
~~~

| Turtle slot | Contents |
|---|---|
| 1 | 1 diamond |
| 2 | 1 kelp |
| 3 | 6 bone meal |

It also has a diamond pickaxe.

## Why it is a puzzle

Soul sand under water should lift items, and the player will probably recognise it. Nothing happens here because a bubble column only passes through source blocks. There is one source and no bucket.

Kelp is the way round it. It can be planted in falling water, and each block of kelp turns the water it occupies into a source. The source stays when the kelp is gone.

- Planting fills y1. Each bone meal adds one block, so six more fill y2 to y7.
- The tube is now source blocks from top to bottom, but full of kelp. Breaking the lowest piece breaks all of it.

## Solution

~~~lua
turtle.select(2) turtle.place()                   -- plant the kelp
turtle.select(3) for i = 1, 6 do turtle.place() end  -- grow it to the top
turtle.dig()                                      -- break the whole stalk
sleep(2)                                          -- let the bubbles start
turtle.select(1) turtle.drop()
~~~

## Hints

1. Soul sand makes bubbles that push things up. So why are there no bubbles?
2. Bubbles only rise through water source blocks. Falling water doesn't count.
3. Is there a plant that turns the water around it into a source?
4. Plant the kelp, then use `turtle.place()` with bone meal selected. Each one adds a block.
5. Kelp breaks all the way up when you dig the bottom.

## As built

Items float up through still water even without bubbles, as they do in Minecraft, so clearing the kelp is faster but not required.

## Winning and getting stuck

- **Won** when the goal chest holds the diamond. Loose kelp will float up as well, and that is fine.
- Dropping the diamond too early leaves it at the foot of the tube. `turtle.suck()` gets it back.
- **Stuck** when there is falling water left in the tube, and too little kelp and bone meal to replace it. Digging the kelp early returns one piece, but the bone meal is gone.

## Engine work

- Source and falling water, from level 10.
- Kelp that can be planted, grown with bone meal, and broken from below. Turn off natural growth so the count stays exact.
- Bubble columns, dropped items that float, and a hopper.

## Test cases

- With no kelp, or with one bone meal too few, the diamond doesn't reach the top.
- After the kelp is broken, y1 to y8 are all source blocks.
- The turtle finishes with no fuel used.

**Reference:** [Kelp](https://minecraft.wiki/w/Kelp) · [Bubble column](https://minecraft.wiki/w/Bubble_Column)
