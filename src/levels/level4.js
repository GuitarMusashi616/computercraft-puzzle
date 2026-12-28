import { openChest } from "../game/goals.js";
import { turtleProps } from "../game/turtle.js";

export default {
  id: 4,
  title: "Special Delivery",
  goal: "Open the chest under the iron trapdoor",
  steps: [
    { text: "Open the iron trapdoor", done: w => w.find("iron_trapdoor")[0].open, target: w => w.find("iron_trapdoor")[0] },
    openChest,
  ],
  won: "The turtle made its first delivery.",
  hints: [
    "Iron trapdoors can't be opened by hand. The pressure plate opens this one, once something lands on it.",
    "Click the turtle. It is carrying an apple. It is a computer that can move, and it runs the same kinds of programs.",
    'Type "help turtle" to see what turtles can do. Moving takes fuel, but this one has plenty.',
    "Type lua, then turtle.forward(). Turtles float, so the gap is no trouble.",
    "The turtle has to stop just before the plate. turtle.drop() throws the selected item in front of it.",
    "Seven steps: for i = 1, 7 do turtle.forward() end turtle.drop()",
    "The turtle ends up over the trapdoor. Move it out of the way with turtle.back(), then look down from above.",
  ],
  camera: { target: [0.5, 0.8, 1], yaw: 38, pitch: 34, distance: 17, near: 5 },

  build(w) {
    // Two islands with a gap between them
    const island = (z1, z2) => {
      w.fill([-3, 0, z1], [3, 0, z2], "grass");
      w.fill([-3, -1, z1], [3, -1, z2], "dirt");
      w.fill([-2, -2, z1 + 1], [2, -2, z2 - 1], "stone");
      w.fill([-1, -3, z1 + 2], [1, -3, z2 - 2], "stone");
      for (const x of [-3, 3]) for (const z of [z1, z2]) for (const y of [0, -1]) w.set(x, y, z);
    };
    island(3, 8);
    island(-6, 0);
    w.fill([0, 0, 3], [0, 0, 7], "path");
    w.fill([0, 0, -2], [0, 0, 0], "path");

    w.set(0, 1, 6, "turtle", turtleProps({ facing: "north", fuel: 100, slots: { 1: ["minecraft:apple", 1] } }));

    // The delivery point: a gateway with lamps on either side of the plate
    w.fill([-1, 0, -4], [1, 0, -2], "stone_bricks");
    w.set(0, 1, -2, "pressure_plate", { unbreakable: true });
    // The plate powers the block below it, and that opens the trapdoor beside the block. The chest's diamonds rise clear of the hole.
    for (const x of [-1, 1]) w.set(x, 0, -1, "stone_bricks");
    w.set(0, 0, -1, "iron_trapdoor", { facing: "west", open: false });
    w.set(0, -1, -1, "chest", { facing: "south", goal: true, rise: 1.9 });
    for (const x of [-1, 1]) { w.set(x, 1, -2, "redstone_lamp"); w.fill([x * 2, 1, -2], [x * 2, 3, -2], "stone_bricks"); }
    w.fill([-2, 4, -2], [2, 4, -2], "stone_bricks");
    w.set(-2, 5, -2, "stone_bricks"); w.set(2, 5, -2, "stone_bricks");

    const plants = { grass_tuft: [[-2, 4], [2, 5], [-2, 7], [2, -4], [-2, -5], [1, 8]], poppy: [[2, 7], [-2, -1]], dandelion: [[-1, 5], [1, -5]], cornflower: [[1, 4], [2, -1]] };
    for (const [type, spots] of Object.entries(plants)) for (const [x, z] of spots) w.set(x, 1, z, type);
  },
};
