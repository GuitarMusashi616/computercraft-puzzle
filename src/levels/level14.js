import { pressPlate, openChest } from "../game/goals.js";
import { countItem } from "../game/inventory.js";
import { BLOCKS } from "../game/blocks.js";
import { turtleProps } from "../game/turtle.js";
import { MODEM } from "../game/devices.js";
import { island, plants, RADIO } from "./parts.js";

const PLUG = 5, SAND = 10, LEDGE = 16;

export default {
  id: 14,
  title: "Sandfall",
  goal: "Get the turtle's apple onto the plate at the top of the shaft, then open the chest",
  steps: [pressPlate("Drop the apple on the plate"), openChest],
  won: "Ten blocks of sand, one torch.",
  hints: [
    'The turtle takes orders by radio, as before: the computer has "turtle.txt" to remind you. The back of the computer works the piston.',
    "If you pull the stone away now, the sand comes down and fills the shaft. This turtle has nothing to dig with.",
    "Falling sand turns back into a block where it lands. But if something small is already in that space, the sand breaks.",
    'The turtle has a torch. It belongs on the floor of the shaft: move forward, then "placeDown".',
    'Send "back", so the turtle is out of the way, and only then use redstone.setOutput("back", true).',
    'When the sand has gone: "forward", then "up" 14 times. "select 2", then "drop".',
  ],
  camera: { target: [-0.5, 8.2, 0], yaw: 20, pitch: 16, distance: 32 },
  stuckText: "The way up is blocked for good. Press Reset to try again.",
  stuck: w => {
    if (!countItem(w, "minecraft:apple")) return true;
    // A torch in the turtle's way, or sand that has come to rest
    for (let y = 2; y <= LEDGE; y++) if (w.get(0, y, 0)?.type === "torch") return true;
    if (w.get(0, PLUG, 0)?.type === "stone") return false;
    return w.find("sand").some(b => { const below = w.get(b.x, b.y - 1, b.z); return below && !BLOCKS[below.type].flimsy && below.type !== "sand"; });
  },

  build(w) {
    island(w, -7, -5, 5, 5);
    // The cliff, cut away at the front to show the shaft
    w.fill([-2, 0, -2], [2, LEDGE - 1, 0], "stone");
    w.fill([-4, 0, -2], [-3, PLUG - 1, 1], "stone");
    w.fill([3, 0, -2], [3, 9, 0], "stone"); w.fill([-3, PLUG, -2], [-3, 11, -1], "stone");
    w.fill([0, 1, 0], [0, LEDGE - 1, 0], null);
    w.fill([0, 1, 1], [0, LEDGE - 1, 1], "glass");
    w.fill([0, PLUG + 1, 0], [0, PLUG + SAND, 0], "sand");
    w.fill([-1, LEDGE - 1, -2], [2, LEDGE - 1, -1], "grass");

    // A piston holds up the stone under the sand, for as long as the torch behind it is lit.
    w.set(-2, PLUG, 0, "piston", { facing: "east" });
    w.set(-1, PLUG, 0, "stone");
    w.set(-3, PLUG, 0, "redstone_torch", { facing: "east" });
    w.set(-4, PLUG, 0, "stone");
    w.set(-4, PLUG, 1, "computer", { facing: "south", id: 0, files: { "turtle.txt": RADIO } });
    w.set(-4, PLUG + 1, 1, "wireless_modem");

    // The turtle's alcove
    w.set(1, 2, 0, "turtle", turtleProps({ facing: "west", fuel: 60, left: MODEM, id: 1, slots: { 1: ["minecraft:torch", 1], 2: ["minecraft:apple", 1] }, running: true, files: { "startup.lua": RADIO } }));
    w.set(1, 2, 1, "glass");

    // At the top: the plate, and the trapdoor beside the block that it powers
    w.set(-1, LEDGE - 1, 0, "stone_bricks");
    w.set(-1, LEDGE, 0, "pressure_plate", { unbreakable: true });
    w.set(-1, LEDGE - 1, -1, "iron_trapdoor", { facing: "north", open: false });
    w.set(-1, LEDGE - 2, -1, "chest", { facing: "south", goal: true, rise: 1.9 });

    plants(w, { grass_tuft: [[-6, 3], [2, 3], [4, -3], [-3, 4], [4, 3], [-6, -3]], poppy: [[3, 4], [-5, 4]], dandelion: [[-1, 3], [4, 1]], cornflower: [[1, 4], [-6, 1]] });
  },
};
