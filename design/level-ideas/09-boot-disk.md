# 09 · Boot Disk

**Goal:** Send the turtle through the tunnel to the pressure plate, then open the chest.

**Introduces:** Floppy disks, `startup` programs, and switching on other computers.

**The catch:** The turtle can only use the disk and the network while it is in its dock. Once it moves, it is on its own.

**Builds on:** 04 for moving and dropping, 06 for wired networks.

## The scene

A switched-off turtle sits in a dock behind glass, carrying an apple. It touches a disk drive with a floppy disk inside, and a wired modem. The computer outside is on the same network. Beyond the dock, a stone tunnel leads to a pressure plate. The tunnel has a roof, so its bends can't be seen from any angle.

~~~text
        glass
 ┌───────────────────┐
 │ drive ─ turtle ►  │ tunnel, roofed over ... plate
 │   │       │       │
 └───┼─────modem─────┘
     └───────┴──── cable ──── computer
~~~

The disk already holds a `startup.lua`:

~~~lua
if turtle then
  print("Locked out.")
  os.shutdown()
end
~~~

## Why it is a puzzle

- **A computer runs the disk's startup program before its own.** Whatever the player saves as `disk/startup.lua` runs when the turtle boots.
- **The disk appears on both machines.** The computer can edit the same file the turtle will run. Rebooting the computer runs it there too, which is why the original begins with `if turtle then`.
- **Leaving the dock cuts the turtle off.** One step away it no longer touches the drive or the modem, so its `disk` folder disappears and the computer can't reboot it. The program keeps running, because it is already in memory. It has to remember what it finds, come home, and write its report there.

The intended path is at least two trips. The first explores and returns with a report. The last uses that map to deliver the apple.

## Solution

~~~lua
-- disk/startup.lua, first trip
if turtle then
  local steps = 0
  while turtle.forward() do steps = steps + 1 end
  local _, block = turtle.inspect()
  for i = 1, steps do turtle.back() end
  sleep(1)  -- back in the dock: wait for the disk to appear again
  local log = fs.open("disk/log.txt", "w")
  log.writeLine(steps .. " steps, then " .. (block.name or "nothing"))
  log.close()
end
~~~

~~~lua
-- on the computer
peripheral.call("turtle_0", "turnOn")
~~~

Read the log, add the next turn to the program, then use `peripheral.call("turtle_0", "reboot")` to send it out again. The final trip doesn't need to come back.

## Hints

1. Type `peripherals`. The turtle and the disk drive are both on the network.
2. Look in the `disk` folder. What does a computer do with a file called `startup.lua`?
3. Edit `disk/startup.lua`, then use `peripheral.call("turtle_0", "turnOn")`.
4. You can't see the turtle's screen. Could it leave you a note on the disk?
5. The turtle can only reach the disk from its dock. Count the steps out, come back, and then write the note.

## As built

The computer has `shell.allow_disk_startup` turned off, so a bad startup program can't lock the player out of it. Changes to the disk survive a reset. The game only says the player is stuck if the apple is lost: it can't tell when a turtle's program has ended away from the dock.

## Winning and getting stuck

- **Won** by opening the chest marked `goal`, under an iron trapdoor as in level 4.
- Give enough fuel for several exploring trips.
- **Stuck** when the turtle's program has ended away from the dock with the plate still up, because nothing can restart it. Expect this to happen to most players once, so make the reset quick and keep the files on the disk.

## Engine work

- A disk drive peripheral, and a disk folder shared by the machines touching it or wired to it.
- Drives and turtles that join and leave the network as the turtle moves.
- Startup from disk in the ROM.
- Computers and turtles as peripherals, with `turnOn`, `shutdown`, `reboot`, `isOn` and `getID`.
- A roof that hides the tunnel from the free camera.

## Test cases

- With the original disk, switching the turtle on makes it shut down again.
- One step from the dock, `fs.exists("disk")` is false on the turtle and `turtle_0` is gone from the network. Both return when it does.
- A file saved by the docked turtle can be read on the computer straight away.
- Rebooting the computer does no harm if the disk's program checks `if turtle`.

**Reference:** [Disk drives](https://tweaked.cc/peripheral/drive.html) · [Computers as peripherals](https://tweaked.cc/peripheral/computer.html) · [Startup](https://tweaked.cc/guide/startup.html)
