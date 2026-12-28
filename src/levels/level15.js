import { countItem } from "../game/inventory.js";
import { isSource } from "../game/sim.js";
import { turtleProps } from "../game/turtle.js";
import { island, plants } from "./parts.js";

const LAVA = "minecraft:lava_bucket", BUCKET = "minecraft:bucket";
/** The frame, without its corners. */
export const FRAME = [[-1, 1], [0, 1], [-2, 2], [-2, 3], [-2, 4], [1, 2], [1, 3], [1, 4], [-1, 5], [0, 5]];
const INSIDE = [[-1, 2], [-1, 3], [-1, 4], [0, 2], [0, 3], [0, 4]];

export default {
  id: 15,
  title: "The Other Door",
  goal: "Build a Nether portal between the pillars, and light it",
  steps: [
    { text: "Obsidian in the frame", count: w => FRAME.filter(([x, y]) => w.get(x, y, 0)?.type === "obsidian").length, of: FRAME.length, target: () => ({ x: -0.5, y: 5, z: 0 }) },
    { text: "Light the portal", done: w => w.find("nether_portal").length > 0, target: () => ({ x: -0.5, y: 5, z: 0 }) },
  ],
  won: "You came for a chest in a house. Look at you now.",
  hints: [
    "A portal is a frame of obsidian around a space two wide and three high. This turtle can't mine obsidian, so it has to be made on the spot.",
    "Lava that is poured right beside water turns to obsidian at once. Pour the water into the gutter behind the pillars, and it falls in a curtain just behind the frame.",
    "The gutter is four wide. A bucket of water reaches one block to each side, so pour one in at each of the middle two.",
    "There are eleven lots of lava. A portal doesn't need its corners: that makes ten blocks.",
    "The eleventh is for the turtle. turtle.refuel() burns a bucket of lava, and gives you back the bucket.",
    "Fly along the front of the frame, facing it, and use turtle.place() with a lava bucket at each space. With four buckets, it takes three trips.",
    "When all ten are in place, select the flint and steel, face the space inside the frame, and use turtle.place().",
  ],
  camera: { target: [-0.5, 2.6, 4], yaw: 32, pitch: 27, distance: 23, near: 6 },
  goalMet: w => w.find("nether_portal").length > 0,
  stuckText: "The portal can't be finished any more. Press Reset to try again.",
  stuck: w => {
    const [t] = w.find("turtle"), frame = FRAME.map(([x, y]) => w.get(x, y, 0)?.type);
    const lava = w.find("lava").filter(isSource).length + countItem(w, LAVA);
    if (lava < frame.filter(b => b !== "obsidian").length) return true;
    if (frame.some(b => b === "cobble") || INSIDE.some(([x, y]) => ["obsidian", "cobble", "stone"].includes(w.get(x, y, 0)?.type))) return true;
    if (t.fuel > 0 || t.slots.some(s => s?.name === LAVA)) return false;
    const { x, y, z } = t, reach = [[x, y - 1, z], [x, y + 1, z], [x + 1, y, z], [x - 1, y, z], [x, y, z + 1], [x, y, z - 1]];
    if (t.slots.some(s => s?.name === BUCKET) && reach.some(c => { const b = w.get(...c); return b?.type === "lava" && isSource(b); })) return false;
    return frame.some(b => b !== "obsidian");
  },

  build(w) {
    // The island stops dead behind the portal, so that the water falls clear of it.
    w.fill([-7, 0, 0], [6, 0, 13], "grass");
    w.fill([-7, -1, 0], [6, -1, 13], "dirt");
    w.fill([-6, -2, 1], [5, -2, 12], "dirt");
    w.fill([-4, -3, 2], [3, -3, 10], "stone");
    for (const [x, z] of [[-7, 0], [6, 0], [-7, 13], [6, 13], [-6, 13], [6, 12]]) for (const y of [0, -1]) w.set(x, y, z);

    // Pillars, and a gutter with no floor
    w.fill([-3, 0, 0], [2, 0, 0], "stone_bricks");
    for (const x of [-3, 2]) { w.fill([x, 1, 0], [x, 7, 0], "stone_bricks"); w.set(x, 7, -1, "stone_bricks"); }
    w.fill([-3, 7, 0], [2, 7, 0], "stone_bricks");
    w.fill([-3, 7, -2], [2, 7, -2], "stone_bricks");
    w.set(-3, 8, 0, "torch"); w.set(2, 8, 0, "torch");
    w.fill([-2, 0, 1], [1, 0, 1], "smooth_stone");
    w.fill([-1, 0, 2], [0, 0, 8], "path");

    // Eleven sources of lava
    w.fill([-3, 0, 9], [2, 0, 12], "stone");
    w.fill([-2, 0, 9], [1, 0, 11], "lava", { level: 0 });
    w.set(1, 0, 9, "stone");

    w.set(-1, 1, 7, "turtle", turtleProps({
      facing: "north", fuel: 40,
      slots: { 1: ["minecraft:water_bucket", 1], 2: ["minecraft:water_bucket", 1], 3: [BUCKET, 2], 4: ["minecraft:flint_and_steel", 1] },
    }));

    plants(w, { grass_tuft: [[-5, 2], [4, 3], [-6, 8], [5, 9], [3, 6], [-4, 5], [-5, 11]], poppy: [[4, 11], [-6, 4]], dandelion: [[5, 5], [-3, 7]], cornflower: [[3, 2], [-4, 9]] });
  },
};
