import { openDoor, openChest } from "../game/goals.js";
import { slotsOf } from "../game/inventory.js";
import { island, plants, put, vault } from "./parts.js";

export default {
  id: 7,
  title: "Dead Weight",
  goal: "Get both doors open at once, then open the chest",
  steps: [openDoor("Have both doors open at once"), openChest],
  won: "It isn't how many. It's how full.",
  hints: [
    "The box beside the wire is a dropper, and the block next to it is a comparator. It sends a signal that depends on what the dropper holds.",
    'Move things in with pushItems, as before: peripheral.call("minecraft:chest_0", "pushItems", "minecraft:dropper_0", 1)',
    'redstone.getAnalogInput("back") reads the strength of the signal. The first door needs 7. At 8, the second one closes.',
    "Try the cobblestone by itself, then take it out and try the boat. Which one weighs more?",
    "A comparator measures how full the slots are. A boat doesn't stack, so one of them fills a slot. Ender pearls stop at 16.",
    "The dropper has nine slots, and four full ones give 7. Send everything but the cobblestone.",
  ],
  camera: { target: [-2, 1.6, -0.5], yaw: 14, pitch: 31, distance: 20 },

  build(w) {
    island(w, -11, -8, 7, 6);
    w.fill([-10, 0, 0], [6, 0, 3], "smooth_stone");
    w.fill([2, 0, -4], [6, 0, -1], "smooth_stone");
    vault(w);
    for (const x of [-1, 1]) for (const z of [-6, -4, -1]) w.set(x, 5, z, "stone_bricks");
    w.set(-1, 3, 0, "torch", { facing: "south" });

    // The scales: one comparator for the doors, and one for the computer to read.
    w.set(-6, 1, 1, "dropper", { facing: "up", slots: slotsOf("dropper") });
    w.set(-5, 1, 1, "comparator", { facing: "east" });
    w.set(-6, 1, 2, "comparator", { facing: "south" });
    w.set(-6, 1, 3, "computer", { facing: "south", id: 0 });
    put(w, "wired_modem", [[-7, 1, 3], [-7, 1, 1]]);
    w.set(-7, 1, 2, "cable");
    w.set(-8, 1, 1, "chest", { facing: "south", slots: slotsOf("chest", { 3: ["minecraft:cobblestone", 40], 7: ["minecraft:oak_boat", 1], 12: ["minecraft:ender_pearl", 16], 20: ["minecraft:saddle", 1], 26: ["minecraft:minecart", 1] }) });

    // As in level 3: the sixth piece of dust branches to the first door, which so needs 7. The eighth closes the second.
    for (let x = -4; x <= 3; x++) w.set(x, 1, 1, "redstone_dust");
    w.set(1, 1, 0, "redstone_dust");
    w.set(4, 1, 1, "stone_bricks");
    w.set(5, 1, 1, "redstone_torch", { facing: "east" });
    put(w, "redstone_dust", [[5, 1, 0], [5, 1, -1], [5, 1, -2], [5, 1, -3], [4, 1, -3], [3, 1, -3], [2, 1, -3]]);

    plants(w, { grass_tuft: [[-7, -3], [-4, -5], [6, -5], [-3, 5], [3, 5], [-9, 5], [-3, -2], [4, -6], [-10, -4]], poppy: [[-5, -2], [5, 5]], dandelion: [[-8, -6], [0, 5]], cornflower: [[-10, 4], [-3, -6]] });
  },
};
