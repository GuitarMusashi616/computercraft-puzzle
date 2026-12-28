# 15 · The Other Door

**Goal:** Build and light a Nether portal.

**Combines:** Everything about turtles so far, with fluid mixing. This is the finale.

**The catch:** No obsidian, and nothing to mine it with. It has to be cast in place.

**Builds on:** 05 for fuel, 10 for obsidian.

## The scene

An island with a pool of 11 lava sources at one end. At the other end, on the very edge, four marker blocks in the ground show where the portal goes. Behind the marked spot a stone ledge hangs over the void, with a shallow gutter four blocks wide. Water placed in the gutter pours off it as a curtain just behind the frame, and falls out of the world without flooding the island.

~~~text
 Side view              Front view of the frame

  water ═╗                . O O .
         ║ O              O     O
         ║ O ◄ turtle     O     O
         ║ O              O     O
   void  ║ O              . O O .
~~~

The turtle has no pickaxe. It carries four empty buckets, one water bucket, and a flint and steel. It starts with enough fuel to reach the pool and collect some lava, but not to finish.

## Why it is a puzzle

- **Obsidian can be cast.** Place a lava source where water already touches its side, and it turns to obsidian on the spot. No mining is needed.
- **Corners are optional.** A portal needs 10 blocks of obsidian. A full rectangle would need 14, and the pool can't supply it.
- **The eleventh lava is fuel.** A turtle can burn a lava bucket and keep the empty bucket. Burn none and it stops halfway. Burn two and the frame is one block short.
- **Obsidian can't be undone.** With no pickaxe, a block in the wrong place stays there, and could block the portal.

By now the player knows each of these pieces. The challenge is planning the whole job and writing a program that carries it out.

## Solution

1. Place the water in the gutter and let the curtain form.
2. Fill the four buckets at the pool. Burn one with `turtle.refuel()`, then fill it again.
3. Fly along the front of the frame, placing lava in each of the 10 cells. The water behind turns each one to obsidian.
4. Go back for more lava twice. Four, four and two make ten.
5. Light the inside of the frame with the flint and steel.

~~~lua
local function cast()
  for slot = 1, 16 do
    local item = turtle.getItemDetail(slot)
    if item and item.name == "minecraft:lava_bucket" then
      turtle.select(slot)
      return turtle.place()
    end
  end
  return false
end
~~~

## Hints

1. Nothing here can mine obsidian. Can you make it where you need it?
2. Water from the ledge falls right behind the frame. What happens to lava placed against it?
3. Count the lava, then count the blocks in a portal. Does it need its corners?
4. That leaves one bucket over. What else is lava good for?
5. Do the job in three trips: four, four and two.

## As built

The gutter has no floor and the turtle has **two** water buckets, because falling water doesn't spread and one source only covers three of the four columns. That leaves two empty buckets at first, and four once the water is poured. There is no counter for the frame blocks.

## Winning and getting stuck

- **Won** when the portal lights.
- Show a count of frame blocks placed, out of 10.
- **Stuck** when the lava left is less than the frame still needs, when obsidian blocks the inside, or when the turtle has no fuel and no lava to burn.
- This is the longest program in the game, so saving matters. Resetting must keep the player's files, as it does now.

## Engine work

- Fluids and buckets from level 10, including water that falls out of the world.
- Portal frame detection, lighting and the portal block.
- A fuel value for lava. The mod gives 1,000 moves. Wood is already shortened here, so choose the starting fuel and lava value together, then test that exactly one bucket is needed.

## Test cases

- All 10 frame cells turn to obsidian when lava is placed with the curtain running.
- With no curtain, placed lava stays lava and starts to spread.
- The best route with no lava burned runs out of fuel. With one burned, it finishes.
- A frame without corners lights.

**Reference:** [Nether portal](https://minecraft.wiki/w/Nether_portal) · [Fluid mixing](https://minecraft.wiki/w/Fluid) · [turtle.refuel](https://tweaked.cc/module/turtle.html)
