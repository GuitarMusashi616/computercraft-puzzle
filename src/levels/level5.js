import { blockDrop } from "../game/blocks.js";
import { ITEMS } from "../game/items.js";
import { turtleProps } from "../game/turtle.js";

const LOG = "minecraft:oak_log", PLANKS = "minecraft:oak_planks";

export default {
  id: 5,
  title: "Running on Empty",
  goal: "Mine the diamond ore",
  won: "Four planks, sixteen moves, one diamond.",
  hints: [
    "The turtle is out of fuel, but digging doesn't use any. turtle.refuel() burns the item in the selected slot.",
    "The diamond is 16 moves away. A log burns for 4 moves, and so does a plank.",
    "One log makes four planks, but only a turtle with a crafting table can craft. Look closely at what this one is sitting on.",
    "turtle.digDown() picks up the crafting table. Select its slot and use turtle.equipRight(). The pickaxe is on the left: keep it!",
    "Now turtle.craft() works. Only the log may be in the turtle. Then burn all four planks: turtle.refuel()",
    "There is no fuel to spare. Go forward 6, turn right, go forward 7, go up 3, then turtle.digUp()",
  ],
  camera: { target: [0, 1.8, 0], yaw: -28, pitch: 30, distance: 18, near: 5 },
  goalMet: w => w.find("turtle").some(t => t.slots.some(s => s?.name === "minecraft:diamond")),
  // Is the diamond out of reach, even if everything left is put to its best use?
  stuck: w => {
    const [t] = w.find("turtle"), [ore] = w.find("diamond_ore");
    if (!ore) return false;
    const best = { ...Object.fromEntries(Object.entries(ITEMS).map(([name, i]) => [name, i.fuel ?? 0])), [LOG]: ITEMS[PLANKS].fuel * 4 };
    const things = [...t.slots, ...w.items, ...[t.left, t.right, ...[...w.blocks.values()].map(blockDrop)].filter(Boolean).map(name => ({ name, count: 1 }))];
    const fuel = things.reduce((n, s) => n + (s ? (best[s.name] ?? 0) * s.count : 0), t.fuel);
    return fuel < Math.abs(ore.x - t.x) + Math.abs(ore.y - t.y) + Math.abs(ore.z - t.z) - 1;
  },

  build(w) {
    w.fill([-6, 0, -5], [5, 0, 5], "grass");
    w.fill([-6, -1, -5], [5, -1, 5], "dirt");
    w.fill([-5, -2, -4], [4, -2, 4], "dirt");
    w.fill([-4, -3, -3], [3, -3, 3], "stone");
    w.fill([-2, -4, -1], [1, -4, 1], "stone");
    for (const [x, z] of [[-6, -5], [-6, 5], [5, 5], [4, 5], [-6, 4]]) for (const y of [0, -1]) w.set(x, y, z);

    // The turtle hides the crafting table, set flush into the ground beneath it. Its edges can just be made out.
    for (const [x, z] of [[-5, 4], [-4, 4], [-3, 4], [-5, 3], [-3, 3], [-5, 2], [-4, 2], [-3, 2], [-4, 1], [-2, 3], [-3, 5], [-4, 0], [-4, -1], [-3, -1]]) w.set(x, 0, z, "dirt");
    w.set(-4, 0, 3, "crafting_table");
    w.set(-4, 1, 3, "turtle", turtleProps({ facing: "north", left: "minecraft:diamond_pickaxe" }));
    w.set(-4, 1, 2, "log");

    // Rocks for the turtle to bump into where it has to turn, and an overhang that holds the diamond.
    // Whichever way it goes, the ore is 17 blocks away: 16 moves, and then it is next to it.
    w.fill([-5, 1, -4], [-3, 1, -4], "stone"); w.set(-4, 2, -4, "stone"); w.set(-5, 1, -3, "stone");
    w.fill([4, 0, -5], [5, 0, -2], "stone");
    w.fill([4, 1, -4], [5, 5, -3], "stone"); w.fill([4, 1, -2], [5, 2, -2], "stone"); w.fill([4, 1, -5], [5, 3, -5], "stone");
    w.set(5, 6, -4, "stone"); w.set(4, 6, -3, "stone"); w.set(3, 6, -3, "stone"); w.set(3, 5, -4, "stone"); w.set(4, 6, -4, "stone");
    w.set(3, 5, -3, "diamond_ore");

    const plants = { grass_tuft: [[-2, 2], [1, 3], [3, 1], [-1, -4], [-5, -1], [2, 4], [0, 0]], poppy: [[2, 2], [-1, 4]], dandelion: [[0, 2], [4, 3]], cornflower: [[1, -1], [-5, 1]] };
    for (const [type, spots] of Object.entries(plants)) for (const [x, z] of spots) w.set(x, 1, z, type);
  },
};
