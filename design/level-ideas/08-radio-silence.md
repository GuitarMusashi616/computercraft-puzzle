# 08 · Radio Silence

**Goal:** Guide the turtle to the pressure plate, then open the chest.

**Introduces:** Wireless messages with `rednet`.

**The catch:** A turtle that is busy moving isn't listening.

**Builds on:** 04 for moving a turtle and dropping an item on a plate.

## The scene

Two islands. On the near one stands a computer with a wireless modem on top. On the far one a turtle waits inside a glass maze, carrying an apple. The glass stops the player clicking it, so radio is the only way in. The maze needs a few turns, and ends at a pressure plate that opens the iron trapdoor over the chest.

The turtle is already running this program. A copy is on the computer as `turtle.txt`, so the player can work out the rules by reading it.

~~~lua
rednet.open("left")
rednet.host("crane", "dock")
while true do
  local sender, command = rednet.receive("crane")
  local action = turtle[command]
  local ok = action ~= nil and action()
  rednet.send(sender, ok, "crane")
end
~~~

## Why it is a puzzle

The obvious program sends every step in one go:

~~~lua
for i = 1, 5 do rednet.send(id, "forward", "crane") end
~~~

The turtle takes one step and ignores the rest. While `turtle.forward()` waits for the move to finish, it throws away every other event, and that includes incoming messages. This is how the real mod behaves, and it catches out most people who write their first remote control.

The turtle replies after each command. Waiting for the reply solves it.

## Solution

~~~lua
rednet.open("top")
local id = rednet.lookup("crane", "dock")
local function go(command)
  rednet.send(id, command, "crane")
  local _, ok = rednet.receive("crane")
  return ok
end
for i = 1, 5 do go("forward") end
go("turnRight")
-- and so on through the maze, then:
go("drop")
~~~

## Hints

1. The computer has a modem on top. `rednet.open("top")` switches it on.
2. Read `turtle.txt`. What does the turtle do with a message, and what does it send back?
3. `rednet.lookup("crane", "dock")` finds the turtle's ID.
4. Did it only take one step? A turtle can't hear while it is moving.
5. Call `rednet.receive("crane")` after every send. The answer tells you when it is ready, and whether it worked.

## As built

The inner walls of the maze are stone, so that the way through is easy to see. The radio program also takes a number, as in `select 2`, so that level 14 can share it.

## Winning and getting stuck

- **Won** by opening the chest marked `goal`.
- Give plenty of fuel. This level is about messages, and level 5 already covers fuel.
- **Stuck** if the apple is dropped where the turtle can't pick it up again. `suck` works by radio too, so most mistakes can be undone.

## Engine work

- Separate IDs and files for each computer. All of them share ID 0 today.
- A wireless modem peripheral with `open`, `close`, `isOpen` and `transmit`, and `modem_message` events passed between machines.
- The mod's `rednet` API and its background task, which answers `lookup`.
- A turtle that starts switched on.

## Test cases

- Five sends in a row move the turtle fewer than five steps.
- Five sends that each wait for a reply move it exactly five.
- An unknown command gets `false` back, and the turtle keeps running.

**Reference:** [Rednet](https://tweaked.cc/module/rednet.html) · [Modems](https://tweaked.cc/peripheral/modem.html)
