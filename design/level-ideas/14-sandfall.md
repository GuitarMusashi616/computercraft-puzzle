# 14 · Sandfall

**Goal:** Get the turtle up the shaft, then open the chest.

**Combines:** Radio control and a piston, with falling sand.

**The catch:** Ten blocks of sand hang over the only way out, and the turtle has nothing to dig with. It does have a torch.

**Builds on:** 08 for radio control.

## The scene

A cutaway cliff with a narrow shaft. Ten blocks of sand sit in the shaft on one stone block, held there by a sticky piston. The computer outside controls the piston. Below the stone, a turtle waits in an alcove beside the shaft, sealed behind glass and running the same radio program as in level 08. At the top is a pressure plate that opens the iron trapdoor over the goal chest.

~~~text
  y16  ledge with the pressure plate
  y6 to y15  sand
  y5   stone ◄ sticky piston
  y3, y4  empty
  y2   empty ◄ turtle in its alcove
  y1   empty
  y0   stone floor
~~~

| Turtle slot | Contents |
|---|---|
| 1 | 1 torch |
| 2 | 1 apple |

No tools. Enough fuel for the climb, plus a few spare moves.

## Why it is a puzzle

The stone has to move, because it blocks the shaft. But pulling it away drops the sand, which fills the shaft from the floor to y10 and buries the way out.

Falling sand turns back into a block when it lands, unless something that isn't a full block is already in that space. Then it breaks and drops as an item. A single torch on the floor destroys the whole column, one block after another.

The torch has to be at y1, below the turtle's own level, so that the sand falls past the alcove. If the turtle put it at y2, it couldn't move through it, and it has no tool to remove it.

## Solution

Using the `go` function from level 08:

~~~lua
go("forward")                     -- into the shaft at y2
go("placeDown")                   -- torch on the floor at y1
go("back")                        -- out of the way
redstone.setOutput("left", true)  -- the piston pulls the stone aside
sleep(8)                          -- let all the sand fall
go("forward")
for i = 1, 14 do go("up") end     -- y2 to y16
~~~

Then step off the shaft and drop the apple on the plate. The radio program only passes on a command name, with no slot number, so `turtle.txt` for this level should accept `select2` as well.

## Hints

1. What happens to the sand if you pull the stone away now?
2. The turtle can't dig sand. Could something else break it?
3. Sand breaks if it lands where there is already something small, like a torch.
4. The torch belongs on the floor of the shaft. The turtle can reach it with `placeDown` from one block above.
5. Get the turtle back into the alcove before you move the piston.

## As built

The back of the computer works the piston. `select 2` picks the apple.

## Winning and getting stuck

- **Won** by opening the chest marked `goal`.
- **Stuck** when any sand has settled as blocks in the shaft, or the torch is somewhere it can't help.
- Leaving the turtle in the shaft makes the sand pile up on top of it. That counts as stuck too.

## Engine work

- Radio control from level 08 and a sticky piston from level 13. Here power should pull the stone back, so invert the signal with a torch.
- Falling blocks that settle, or break on torches. Dropped sand should gather into stacks, not lie as ten separate items.
- `turtle.place` for torches.

## Test cases

- Without the torch, the sand fills y1 to y10.
- With it, no sand blocks remain and ten sand items lie at the bottom.
- The torch survives all ten.

**Reference:** [Sand](https://minecraft.wiki/w/Sand) · [Falling blocks](https://minecraft.wiki/w/Falling_Block) · [Rednet](https://tweaked.cc/module/rednet.html)
