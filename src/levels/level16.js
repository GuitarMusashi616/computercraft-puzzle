import { countItem, slotsOf } from "../game/inventory.js";
import { ITEMS } from "../game/items.js";
import { cooking, isSource, SMELTING } from "../game/sim.js";
import { turtleProps } from "../game/turtle.js";
import { plants } from "./parts.js";

const BRICKS = "minecraft:stone_bricks", STONE = "minecraft:stone", COBBLE = "minecraft:cobblestone", FURNACE = "minecraft:furnace";
const LAVA = "minecraft:lava_bucket", WATER = "minecraft:water_bucket", BUCKET = "minecraft:bucket";
const WANTED = 4;

const shop = w => w.find("chest").find(b => b.display);
const delivered = w => shop(w).slots.reduce((n, s) => n + (s?.name === BRICKS ? s.count : 0), 0);
const cobble = w => countItem(w, COBBLE) + w.find("cobble").length + w.find("stone").length; // Mined stone is cobblestone.
const furnaces = w => countItem(w, FURNACE) + w.find("furnace").length;
const done = w => countItem(w, BRICKS) + w.find("stone_bricks").length;

export default {
  id: 16,
  title: "Skyblock",
  goal: "Deliver four stone bricks to the chest on the other island",
  won: "A tree, two buckets and a turtle. That's all anyone needs.",
  steps: [
    { text: "Make some cobblestone", once: true, done: w => cobble(w) > 0 },
    { text: "Craft a furnace", once: true, done: w => furnaces(w) > 0 },
    { text: "Smelt cobblestone into stone", once: true, done: w => countItem(w, STONE) > 0 },
    { text: "Put stone bricks in the far chest", count: delivered, of: WANTED, target: shop },
  ],
  hints: [
    "Start with fuel. turtle.dig() takes a log from the tree, and turtle.craft() makes planks of it. Burn those, then fetch the rest of the tree.",
    "The chest beside the turtle holds a bucket of water and a bucket of lava: turn to face it and use turtle.suck(). Don't burn the lava yet. It is all the stone you will ever have.",
    "Build a cobblestone generator: dig a trench four long, and make its second space two deep. Pour the water in at that end first, so that it runs down the hole. Then pour the lava in at the other.",
    "Cobblestone forms in the third space. Wait above it with turtle.digDown(). You need 12: eight for a furnace, and four to smelt.",
    "Only the ingredients may be in the turtle when it crafts, so leave everything else in the chest. For a furnace, put one cobblestone in each of slots 1, 2, 3, 5, 7, 9, 10 and 11: turtle.transferTo(slot, 1).",
    "Place the furnace. A turtle above it puts in what is to be smelted, with turtle.dropDown(). A turtle beside it puts in fuel, with turtle.drop(). Three planks smelt four stone.",
    "Take the stone out from below, with turtle.suckUp(), or just dig up the furnace. Then craft the four stone in a square: slots 1, 2, 5 and 6.",
    "Short of fuel? Once you have enough cobblestone, scoop the lava up again and burn it: 1000 moves.",
  ],
  camera: { target: [-0.9, 3.2, 0], yaw: 14, pitch: 34, distance: 28, near: 5 },
  goalMet: w => delivered(w) >= WANTED,
  stuckText: "You can't finish with what is left. Press Reset to try again.",
  stuck: w => {
    const [t] = w.find("turtle"), stone = countItem(w, STONE), smelted = done(w) + stone;
    const lava = countItem(w, LAVA) + w.find("lava").filter(isSource).length, water = countItem(w, WATER) + w.find("water").filter(isSource).length;
    // Is there too little cobblestone, and no way to make more?
    if ((!lava || !water) && smelted + cobble(w) < WANTED + (furnaces(w) ? 0 : 8) && smelted < WANTED) return true;
    // Is there nothing left to smelt with?
    const wood = w.find("log").length + w.find("planks").length + w.find("crafting_table").length, burns = s => !!s && !!ITEMS[s.name].burns;
    const heaps = [...[...w.blocks.values()].flatMap(b => b.slots ?? []), ...w.items];
    const fire = w.find("furnace").reduce((n, f) => n + cooking(f).fire + cooking(f).done, 0);
    if (smelted < WANTED && !lava && !wood && !heaps.some(burns) && fire < (WANTED - smelted) * SMELTING) return true;
    // Has the turtle run dry, with nothing to burn in reach?
    const fuel = s => !!s && !!ITEMS[s.name].fuel;
    if (t.fuel > 0 || t.slots.some(fuel) || [t.left, t.right].includes("minecraft:crafting_table")) return false;
    for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const x = t.x + dx, y = t.y + dy, z = t.z + dz, b = w.get(x, y, z);
      if (["log", "planks", "crafting_table"].includes(b?.type) || b?.slots?.some(fuel) || w.items.some(i => fuel(i) && i.x === x && i.y === y && i.z === z)) return false;
      if (b?.type === "lava" && isSource(b) && t.slots.some(s => s?.name === BUCKET)) return false;
      if (b === shop(w) && delivered(w) + t.slots.reduce((n, s) => n + (s?.name === BRICKS ? s.count : 0), 0) >= WANTED) return false;
    }
    return true;
  },

  build(w) {
    // The classic L-shaped island. Nothing on either island gives stone.
    const land = (x1, z1, x2, z2, top) => { w.fill([x1, 0, z1], [x2, 0, z2], top); w.fill([x1, -2, z1], [x2, -1, z2], "dirt"); };
    land(-9, -4, -4, 4, "grass");
    land(-3, 1, 0, 4, "grass");
    w.fill([-8, -3, -3], [-5, -3, 3], "dirt");
    w.fill([-7, -4, -1], [-6, -4, 2], "dirt");
    w.fill([-4, -3, 2], [-1, -3, 3], "dirt");

    // The tree
    w.fill([-9, 4, -3], [-7, 5, -1], "leaves");
    for (const [x, z] of [[-8, -2], [-7, -2], [-9, -2], [-8, -1], [-8, -3]]) w.set(x, 6, z, "leaves");
    w.fill([-8, 1, -2], [-8, 5, -2], "log");

    w.set(-7, 1, -2, "turtle", turtleProps({ facing: "west", left: "minecraft:diamond_pickaxe", right: "minecraft:crafting_table" }));
    w.set(-7, 1, -3, "chest", { facing: "south", unbreakable: true, slots: slotsOf("chest", { 1: [WATER, 1], 2: [LAVA, 1] }) });

    // The other island
    land(5, -3, 9, 1, "sand");
    w.fill([6, -3, -2], [8, -3, 0], "dirt");
    w.set(7, 0, -1, "smooth_stone");
    w.set(7, 1, -1, "chest", { facing: "south", unbreakable: true, display: true, slots: slotsOf("chest") });
    for (const x of [6, 8]) { w.set(x, 0, -2, "smooth_stone"); w.set(x, 1, -2, "smooth_stone"); w.set(x, 2, -2, "torch"); }

    plants(w, { grass_tuft: [[-5, -3], [-9, 1], [-1, 3], [-4, 0], [-8, 4]], poppy: [[-5, -1]], dandelion: [[0, 1]], cornflower: [[-3, 4]] });
  },
};
