import { countItem, slotsOf } from "../game/inventory.js";
import { isSource } from "../game/sim.js";
import { turtleProps } from "../game/turtle.js";
import { island, plants } from "./parts.js";

const COBBLE = "minecraft:cobblestone", OBSIDIAN = "minecraft:obsidian";
const inChest = (w, name) => w.find("chest")[0].slots.reduce((n, s) => n + (s?.name === name ? s.count : 0), 0);

export default {
  id: 10,
  title: "One Bucket of Each",
  goal: "Put four cobblestone and one obsidian in the chest",
  steps: [
    { text: "Cobblestone in the chest", count: w => inChest(w, COBBLE), of: 4, target: w => w.find("chest")[0] },
    { text: "Obsidian in the chest", count: w => inChest(w, OBSIDIAN), of: 1, target: w => w.find("chest")[0] },
  ],
  won: "Something from almost nothing.",
  hints: [
    "The turtle has a bucket of water and a bucket of lava. turtle.placeDown() pours one out, and with an empty bucket it scoops one up.",
    "Water flows down the hole in the trench. Pour it in at the near end, and the lava at the far end.",
    "Where flowing lava touches water, it turns to cobblestone. The lava you poured stays, so digging the stone out makes more. Give it a moment.",
    "Obsidian needs the lava you poured itself to touch water. Then it is gone for good, so make the cobblestone first.",
    "When you have four, scoop the water up again. Dig out the third space of the trench, and pour the water in there, right beside the lava.",
    "The chest is at the turtle's height, at the end of the trench: go up to it and use turtle.drop(). Select each slot first.",
  ],
  camera: { target: [0, 1.4, 0], yaw: 22, pitch: 38, distance: 19, near: 5 },
  goalMet: w => inChest(w, COBBLE) >= 4 && inChest(w, OBSIDIAN) >= 1,
  stuckText: "There is no lava left to finish with. Press Reset to try again.",
  stuck: w => {
    if (w.find("lava").some(isSource) || countItem(w, "minecraft:lava_bucket")) return false;
    return countItem(w, OBSIDIAN) + w.find("obsidian").length < 1 || countItem(w, COBBLE) + w.find("cobble").length < 4;
  },

  build(w) {
    island(w, -6, -4, 5, 4, "dirt");
    // The trench: four spaces, with a hole under the second.
    w.fill([-2, 0, 0], [1, 0, 0], null);
    w.set(-1, -1, 0);
    for (let x = -3; x <= 2; x++) for (const z of [-1, 1]) w.set(x, 0, z, "path");
    w.set(3, 1, 0, "chest", { facing: "west", slots: slotsOf("chest"), unbreakable: true });
    w.set(-4, 1, 0, "turtle", turtleProps({ facing: "east", fuel: 200, left: "minecraft:diamond_pickaxe", slots: { 1: ["minecraft:water_bucket", 1], 2: ["minecraft:lava_bucket", 1] } }));

    w.fill([-4, 1, -3], [-4, 4, -3], "log");
    w.fill([-5, 4, -4], [-3, 5, -2], "leaves"); w.set(-4, 4, -3, "log");
    for (const [x, z] of [[-4, -3], [-3, -3], [-5, -3], [-4, -2], [-4, -4]]) w.set(x, 6, z, "leaves");
    plants(w, { grass_tuft: [[3, 3], [-5, 2], [0, -3], [4, -2], [-2, 3]], poppy: [[1, 3]], dandelion: [[-4, 3], [2, -3]], cornflower: [[4, 2]] });
  },
};
