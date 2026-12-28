# 10 · One Bucket of Each

**Goal:** Deliver four cobblestone and one obsidian to the chest.

**Introduces:** Turtles placing and collecting water and lava.

**The catch:** There is one bucket of lava. Making obsidian uses it up, so the order matters.

**Builds on:** 05 for digging and slots.

## The scene

The classic skyblock start: a tiny island, a chest, and a mining turtle carrying one water bucket and one lava bucket. A stone trench four blocks long is cut into the island, with a deeper hole in its second cell. There is no loose stone, and the island itself is made of blocks that don't drop cobblestone.

~~~text
 Side view of the trench

        turtle moves along here
     ┌────┬────┬────┬────┐
     │ A  │ B  │ C  │ D  │
     └────┤    ├────┴────┘
          └────┘
~~~

Water in A runs into B and drops down the hole. Lava in D flows into C, where it meets the water.

## Why it is a puzzle

| What touches water | What it becomes | Is the lava spent? |
|---|---|---|
| Flowing lava | Cobblestone | No. The source flows again |
| A lava source, from the top or side | Obsidian | Yes |
| Lava flowing down into water | Stone | No |

The player needs both products from one bucket. Cobblestone can be made for ever while the source survives, and obsidian ends it. Pouring water straight onto the lava looks like progress, and gives the obsidian, but leaves no way to make the cobblestone.

## Solution

1. Stand over A and place the water. Stand over D and place the lava.
2. Wait over C. Each time cobblestone forms, call `turtle.digDown()`. Do this four times.
3. Collect the water from A with the empty bucket, and place it in C against the lava source. The source turns to obsidian.
4. Dig the obsidian and deliver everything.

~~~lua
-- over C, once both fluids are flowing
local made = 0
while made < 4 do
  if turtle.digDown() then made = made + 1 end
  sleep(0.5)
end
~~~

## Hints

1. `turtle.placeDown()` empties a bucket. With an empty bucket selected, it fills it again.
2. The hole in the trench keeps the water from reaching the lava source.
3. Flowing lava that meets water becomes cobblestone. What becomes of the source?
4. Make the cobblestone first.
5. When water touches a lava source, the source itself turns to obsidian. A diamond pickaxe can mine it.

## As built

Matches the brief. The third space usually holds a fifth cobblestone by the time the water is back in its bucket, so dig that out first.

## Winning and getting stuck

- **Won** when the chest holds at least four cobblestone and one obsidian.
- **Stuck** when no lava is left, in the world or in a bucket, and something is still missing.
- The turtle can burn a lava bucket with `turtle.refuel()`. Allow it, and let `stuck` catch it.

## Engine work

- Water and lava that spread, mix and drain. Lava should travel three blocks and move much more slowly than water.
- `turtle.place` with full and empty buckets.
- Obsidian, buckets, and turtles that drop items into a chest.

## Test cases

- The generator keeps producing cobblestone, and the lava source is still there afterwards.
- Water placed on the source at the start gives obsidian, and `stuck` reports the problem.
- Collecting a source with an empty bucket gives back a full one.

**Reference:** [Fluid mixing](https://minecraft.wiki/w/Fluid) · [Lava](https://minecraft.wiki/w/Lava) · [Turtle API](https://tweaked.cc/module/turtle.html)
