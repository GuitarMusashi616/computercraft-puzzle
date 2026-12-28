import { pressPlate, openChest } from "../game/goals.js";
import { countItem } from "../game/inventory.js";
import { turtleProps } from "../game/turtle.js";
import { island, plants, put } from "./parts.js";

const LOCKED = ["if turtle then", '  print("Locked out.")', "  os.shutdown()", "end"].join("\n") + "\n";

export default {
  id: 9,
  title: "Boot Disk",
  goal: "Get the turtle's apple onto the plate at the far end of the tunnel, then open the chest",
  steps: [pressPlate("Drop the apple on the plate"), openChest],
  won: "Remote control, one floppy disk at a time.",
  hints: [
    'You can\'t reach the turtle, and it is switched off. Type "peripherals": it is on the network, and so is a disk drive.',
    "The disk is a folder on this computer. Look at disk/startup.lua. A computer that turns on runs that program first.",
    'Change it with "edit disk/startup.lua". Then type lua, and peripheral.call("turtle_0", "reboot")',
    "You can't see its screen, or into the tunnel. Could the turtle leave you a note on the disk?",
    "Once it leaves its dock, the turtle can't reach the disk, and you can't reach it. Have it count its steps, come all the way back, sleep(1), and then write to disk/log.txt.",
    'local f = fs.open("disk/log.txt", "w") f.writeLine(steps) f.close()',
    "The tunnel goes forward 3, left, forward 3, right, and then forward 4 to the plate. When it is there, turtle.drop()",
  ],
  camera: { target: [0.5, 1, -0.5], yaw: 16, pitch: 33, distance: 20 },
  stuckText: "The turtle can't deliver the apple any more. Press Reset to try again.",
  stuck: w => countItem(w, "minecraft:apple") === 0,

  build(w) {
    island(w, -8, -8, 9, 7);
    // The tunnel. A plate at the end powers the block below it, and dust under the wall carries that on to the block by the trapdoor.
    w.fill([-3, 0, -4], [5, 0, 1], "stone_bricks");
    w.fill([-3, 1, -4], [5, 2, 1], "stone_bricks");
    const way = [[-3, 0], [-2, 0], [-1, 0], [-1, -1], [-1, -2], [-1, -3], [0, -3], [1, -3], [2, -3], [3, -3], [4, -3]];
    for (const [x, z] of way) w.set(x, 1, z);
    w.set(4, 1, -3, "pressure_plate", { unbreakable: true });
    w.set(5, 0, -3, "redstone_dust");
    w.set(6, 0, -3, "stone_bricks");
    w.set(7, 0, -3, "iron_trapdoor", { facing: "east", open: false });
    w.set(7, -1, -3, "chest", { facing: "south", goal: true, rise: 1.9 });

    // The dock
    w.fill([-6, 0, -2], [-4, 0, 1], "smooth_stone");
    w.set(-4, 1, 0, "turtle", turtleProps({ facing: "east", fuel: 400, id: 1, slots: { 1: ["minecraft:apple", 1] } }));
    w.set(-4, 1, -1, "drive", { facing: "south", disk: { id: 0, files: { "startup.lua": LOCKED } } });
    put(w, "wired_modem", [[-5, 1, 0], [-5, 1, -1]]);
    put(w, "glass", [[-4, 1, 1], [-4, 1, -2], [-5, 1, 1], [-5, 1, -2], [-4, 2, -1], [-4, 2, 0], [-5, 2, 0], [-5, 2, -1]]);
    put(w, "cable", [[-6, 1, 0], [-6, 1, 1], [-6, 1, 2], [-6, 1, 3]]);
    w.set(-6, 1, 4, "wired_modem");
    // It leaves the disk's startup program alone, or a bad one could lock the player out.
    w.set(-6, 1, 5, "computer", { facing: "south", id: 0, files: { ".settings": '{ ["shell.allow_disk_startup"] = false }' } });

    plants(w, { grass_tuft: [[-3, 4], [2, 5], [6, 3], [-7, -4], [0, 3], [8, 0], [-2, -6], [5, -7], [4, 4]], poppy: [[7, 5], [-5, -6]], dandelion: [[1, 3], [8, -5]], cornflower: [[-1, 6], [2, -6]] });
  },
};
