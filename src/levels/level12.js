import { countItem, slotsOf } from "../game/inventory.js";
import { isSource, settleFluids } from "../game/sim.js";
import { island, plants, put } from "./parts.js";

const VENT = [3, 2, -1], BESIDE = [2, 2, -1];

export default {
  id: 12,
  title: "Nothing Wet Here",
  goal: "Turn the lava in the volcano to obsidian",
  target: w => w.get(...VENT),
  won: "Every drop counts.",
  hints: [
    "Water would do it, and the dispenser is pointing at the right spot. It pours out a bucket when it gets a redstone signal. But there is no water.",
    'Type "peripherals", and look in the chest. Is there anything with water in it?',
    "A furnace dries a wet sponge. If there is an empty bucket where the fuel goes, the water ends up in it.",
    "You don't have an empty bucket. But what does a furnace leave behind when it burns a bucket of lava?",
    'With the chest wrapped as c: c.pushItems("minecraft:furnace_0", 4, 1, 1) c.pushItems("minecraft:furnace_0", 9, 1, 2)',
    'Ten seconds later: peripheral.call("minecraft:furnace_0", "pushItems", "minecraft:dispenser_0", 2)',
    'Then redstone.setOutput("right", true)',
  ],
  camera: { target: [0.5, 1.8, -0.8], yaw: 12, pitch: 38, distance: 16 },
  goalMet: w => w.get(...VENT)?.type === "obsidian",
  stuckText: "There is no way left to make water. Press Reset to try again.",
  stuck: w => {
    const has = name => countItem(w, "minecraft:" + name) > 0, beside = w.get(...BESIDE), poured = !!beside && isSource(beside);
    if (w.get(...VENT)?.type === "obsidian" || has("water_bucket") || poured && beside.type === "water") return false;
    const lava = has("lava_bucket") || poured && has("bucket"), burning = has("bucket") && w.find("furnace")[0].burn > 0;
    return !has("wet_sponge") || !lava && !burning;
  },

  build(w) {
    island(w, -6, -6, 7, 5);
    // Scorched ground, and a small volcano with one source of lava in it
    w.fill([-5, 0, -5], [6, 0, 2], "stone");
    w.fill([-4, 1, -4], [5, 1, 0], "smooth_stone");
    w.fill([1, 1, -4], [6, 1, 1], "stone");
    w.fill([2, 2, -3], [5, 2, 0], "stone");
    w.fill([3, 3, -3], [5, 3, -2], "stone"); w.set(4, 3, -1, "stone"); w.set(5, 3, -1, "stone"); w.set(4, 4, -2, "stone"); w.set(4, 3, 0, "stone");
    put(w, "obsidian", [[6, 1, -2], [5, 2, -3], [2, 1, 1]]);
    w.set(...BESIDE);
    w.set(...VENT, "lava", { level: 0 });
    w.set(3, 3, -1);

    w.set(1, 2, -1, "dispenser", { facing: "east", slots: slotsOf("dispenser") });
    w.set(0, 2, -1, "computer", { facing: "south", id: 0 });
    put(w, "wired_modem", [[1, 2, -2], [0, 2, -2], [-2, 2, -2]]);
    w.set(-1, 2, -2, "furnace", { facing: "south", slots: slotsOf("furnace"), burn: 0, cook: 0 });
    w.set(-3, 2, -2, "chest", { facing: "south", slots: slotsOf("chest", { 4: ["minecraft:wet_sponge", 1], 9: ["minecraft:lava_bucket", 1], 14: ["minecraft:stick", 1], 21: ["minecraft:cobblestone", 5] }) });
    put(w, "cable", [[-2, 2, -3], [-1, 2, -3], [0, 2, -3]]);
    settleFluids(w);

    plants(w, { grass_tuft: [[-4, 4], [0, 3], [4, 4], [-5, 3]], dandelion: [[2, 4]], poppy: [[-2, 3]] });
  },
};
