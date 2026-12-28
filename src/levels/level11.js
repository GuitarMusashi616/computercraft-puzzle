import { countItem, slotsOf } from "../game/inventory.js";
import { isSource, isWet, settleFluids } from "../game/sim.js";
import { turtleProps } from "../game/turtle.js";
import { island, plants } from "./parts.js";

const TOP = 8;

export default {
  id: 11,
  title: "Going Up",
  goal: "Send the diamond to the chest at the top of the tower",
  target: w => w.find("chest")[0],
  won: "Who needs fuel?",
  hints: [
    "The turtle can't move: it has no fuel. But things float. Items rise through still water, and soul sand fills it with bubbles that lift them fast.",
    "The water in the tower is falling, and falling water pushes things down. Only the block at the very top is still.",
    "There is a plant that turns the water around it still, and it can be planted in falling water.",
    "Select the kelp and use turtle.place(). Then select the bone meal: each turtle.place() makes the kelp one block taller.",
    "Once the kelp reaches the top, turtle.dig() clears the whole stalk, and leaves the still water behind. Then drop the diamond in.",
    "select(2) place(), select(3) place() six times, dig(), then select(1) drop()",
  ],
  camera: { target: [0, 4.2, 0], yaw: -32, pitch: 14, distance: 19, near: 6 },
  goalMet: w => w.find("chest")[0].slots.some(s => s?.name === "minecraft:diamond"),
  stuckText: "There isn't enough kelp or bone meal left to reach the top. Press Reset to try again.",
  stuck: w => {
    const column = Array.from({ length: TOP }, (_, i) => w.get(0, i + 1, 0));
    if (column.every(b => isWet(b) && isSource(b))) return false;
    const stalk = column.findIndex(b => b?.type !== "kelp"), grown = Math.max(1, stalk);
    return !stalk && !countItem(w, "minecraft:kelp") || countItem(w, "minecraft:bone_meal") < TOP - 1 - grown;
  },

  build(w) {
    island(w, -5, -5, 6, 5);
    w.fill([-2, 0, -2], [2, 0, 2], "stone_bricks");
    // The tower: glass round a single column of water, which has soul sand under it.
    for (const [x, z] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) w.fill([x, 1, z], [x, TOP, z], "glass");
    w.set(0, 0, 0, "soul_sand");
    w.fill([0, 1, 0], [0, TOP - 1, 0], "water", { level: 0, falling: true });
    w.set(0, TOP, 0, "water", { level: 0 });
    // At the top it washes over a hopper, on top of the chest.
    w.fill([1, 1, 0], [1, TOP - 3, 0], "stone_bricks");
    w.set(1, TOP - 2, 0, "chest", { facing: "east", slots: slotsOf("chest"), unbreakable: true });
    w.set(1, TOP - 1, 0, "hopper", { slots: slotsOf("hopper"), unbreakable: true });
    w.set(1, TOP, 0);
    w.fill([1, TOP, -1], [1, TOP, 1], "glass"); w.set(1, TOP, 0); w.set(2, TOP, 0, "glass");

    // The turtle, wedged in at the bottom
    w.set(-1, 1, 0, "turtle", turtleProps({ facing: "east", left: "minecraft:diamond_pickaxe", slots: { 1: ["minecraft:diamond", 1], 2: ["minecraft:kelp", 1], 3: ["minecraft:bone_meal", 6] } }));
    w.fill([-1, 1, -1], [-1, 2, -1], "stone_bricks");
    w.set(-1, 2, 0, "stone_bricks");
    settleFluids(w);

    plants(w, { grass_tuft: [[-4, 2], [3, 3], [4, -2], [-3, -4], [0, 4], [5, 1]], poppy: [[-4, -1], [4, 3]], dandelion: [[-2, 4], [2, -4]], cornflower: [[3, -3], [-4, 4]] });
  },
};
