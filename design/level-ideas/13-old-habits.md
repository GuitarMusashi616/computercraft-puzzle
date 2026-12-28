# 13 · Old Habits

**Goal:** Get both doors open at once, then open the chest.

**Combines:** Two redstone outputs and their order, with quasi-connectivity.

**The catch:** One wire has to be on for one door and off for the other. The piston can be made to forget which it is.

**Builds on:** 02 for inverted signals, 03 for the two-door vault.

## The scene

A vault with two iron doors, one behind the other. Two wires leave the computer. Glass sides on the machinery let the player follow both of them.

| Output | What it does |
|---|---|
| Top: the main wire | Puts out the torch that holds the outer door open. Also runs over the top of a sticky piston |
| Right: the nudge wire | Passes two blocks from the piston and ends there. It powers nothing |

The sticky piston holds a redstone block. When it extends, the redstone block arrives beside the inner door and opens it.

~~~text
 Side view of the piston

  y4   dust          ◄ main wire
  y3   stone
  y2   (air)
  y1   piston ► redstone block ► inner door
  nudge wire: dust at y1, two blocks behind the piston
~~~

## Why it is a puzzle

| Main wire | Outer door | Inner door, if the piston keeps up |
|---|---|---|
| Off | Open | Closed |
| On | Closed | Open |

By ordinary redstone rules this can't be solved. Two facts about Java Edition pistons make it possible:

- **A piston is also powered by a signal that would reach the block above it.** The main wire powers y3, which reaches the air at y2, so the piston counts as powered.
- **It only notices when a neighbouring block updates.** The dust at y4 is too far away to cause that. The nudge wire is close enough, even though it carries no power to the piston.

So the piston keeps its old state until it is nudged. Switch the main wire on, nudge, and the piston extends. Switch the main wire off, and it stays extended because nothing told it otherwise.

## Solution

~~~lua
redstone.setOutput("top", true)    -- the piston is powered, but hasn't noticed
sleep(0.5)
redstone.setOutput("right", true)  -- the nudge: it extends
sleep(0.5)
redstone.setOutput("top", false)   -- the outer door opens, the piston stays out
~~~

## Hints

1. Try each wire alone, then both. Watch the piston as well as the doors.
2. The right wire isn't connected to anything. So why did the piston move?
3. A piston can be powered through the space above it, but it doesn't notice until something next to it changes.
4. Once it has extended, what would make it notice that the power has gone?
5. Main wire on, nudge, main wire off.

## As built

The nudge wire is on the left, not the right.

## Winning and getting stuck

- **Won** by opening the chest marked `goal`.
- Every state can be reversed by another nudge, so the player can't get stuck.
- The hints should tell the player outright that this is a real quirk. Without that, it can look like a bug in the game.

## Engine work

- Sticky pistons and redstone blocks.
- Block updates. Today `updateRedstone` works everything out again after each change, so nothing can hold an out-of-date state. Pistons need to be checked only when a block near enough to them changes.
- Build and test this layout in Java Edition 1.21.1 first, then copy its exact positions.

## Test cases

- Main wire on, with no nudge: the piston doesn't move.
- Main wire on, nudge, main wire off: both doors are open.
- A second nudge after that: the piston retracts and the inner door closes.
- Both wires switched on in the same tick should end up the same way each time.

**Reference:** [Pistons](https://minecraft.wiki/w/Piston) · [Quasi-connectivity](https://minecraft.wiki/w/Tutorial:Quasi-connectivity)
