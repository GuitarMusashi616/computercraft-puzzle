import { cooking, SMELTING } from "../game/sim.js";
import { countItem, slotsOf } from "../game/inventory.js";
import { island, plants, put } from "./parts.js";

const RAW = "minecraft:raw_iron", IRON = "minecraft:iron_ingot", PLANKS = "minecraft:oak_planks";

const ingots = w => w.find("chest").find(b => b.display)?.slots.reduce((n, s) => n + (s?.name === IRON ? s.count : 0), 0) ?? 0;

export default {
  id: 6,
  title: "Remote Hands",
  goal: "Get three iron ingots into the right-hand chest",
  steps: [{ text: "Iron ingots in the right-hand chest", count: w => ingots(w), of: 3, target: w => w.find("chest").find(b => b.display) }],
  won: "Two planks, three ingots, no hands.",
  hints: [
    'The computer can\'t walk in there, but a cable joins it to everything in the room. Type "peripherals".',
    'local chest = peripheral.wrap("minecraft:chest_0") gives you a chest to work with. chest.list() says what is in it, and in which slots.',
    'chest.pushItems("minecraft:furnace_0", 2) sends whatever is in slot 2 along the cable. "help inventory" lists the rest.',
    "A furnace has three slots: 1 is for smelting, 2 is for fuel and 3 is for the result. Pushing planks into an empty furnace puts them in slot 1.",
    "One plank smelts one and a half things. The fire doesn't wait, so put in all the iron before you light it.",
    'chest.pushItems("minecraft:furnace_0", 2) chest.pushItems("minecraft:furnace_0", 5, 2, 2)',
    'Half a minute later: peripheral.call("minecraft:furnace_0", "pushItems", "minecraft:chest_1", 3)',
  ],
  camera: { target: [0.5, 1.5, 0], yaw: 16, pitch: 22, distance: 17 },
  goalMet: w => ingots(w) >= 3,
  stuckText: "There isn't enough fuel left for the rest of the iron. Press Reset to try again.",
  stuck: w => {
    const [f] = w.find("furnace"), raw = countItem(w, RAW), { done, fire } = cooking(f);
    return raw * SMELTING - done > fire + countItem(w, PLANKS) * 300;
  },

  build(w) {
    island(w, -7, -6, 7, 5);
    // A workshop with glass on three sides
    w.fill([-4, 0, -3], [4, 0, 0], "smooth_stone");
    w.fill([-4, 1, -3], [4, 3, -3], "stone_bricks");
    for (const x of [-4, 4]) w.fill([x, 1, -2], [x, 3, 0], "glass");
    w.fill([-3, 1, 0], [3, 3, 0], "glass");
    for (const x of [-4, 4]) for (const z of [-3, 0]) w.fill([x, 1, z], [x, 3, z], "log");
    w.fill([-4, 4, -3], [4, 4, 0], "glass");
    w.set(-2, 3, -2, "torch", { facing: "south" }); w.set(2, 3, -2, "torch", { facing: "south" });

    w.set(-3, 1, -1, "chest", { facing: "south", slots: slotsOf("chest", { 2: [RAW, 3], 5: [PLANKS, 2], 11: ["minecraft:poppy", 1] }) });
    w.set(0, 1, -1, "furnace", { facing: "south", slots: slotsOf("furnace"), burn: 0, cook: 0 });
    w.set(3, 1, -1, "chest", { facing: "south", slots: slotsOf("chest"), display: true });
    put(w, "wired_modem", [[-3, 1, -2], [0, 1, -2], [3, 1, -2]]);
    put(w, "cable", [[-2, 1, -2], [-1, 1, -2], [1, 1, -2], [2, 1, -2], [4, 1, -2], [5, 1, -2], [5, 1, -1], [5, 1, 0], [5, 1, 1]]);
    w.set(5, 1, 2, "wired_modem");
    w.set(5, 1, 3, "computer", { facing: "south", id: 0 });

    plants(w, { grass_tuft: [[-6, 2], [-2, 3], [2, 4], [6, -4], [-5, -5], [6, 1], [0, 2], [-4, 4]], poppy: [[-6, -2], [3, 2]], dandelion: [[-3, 2], [2, -5]], cornflower: [[-6, 4], [1, 4]] });
  },
};
