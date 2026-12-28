import { openDoor, openChest } from "../game/goals.js";

export default {
  id: 1,
  title: "The Iron Door",
  goal: "Open the chest inside the house",
  steps: [openDoor("Open the iron door"), openChest],
  won: "You found the diamonds.",
  hints: [
    "Iron doors can't be opened by hand. They need a redstone signal.",
    "Click the computer beside the door. Computers can send redstone signals from any of their six sides.",
    'Type "help redstone" to see the redstone functions. Type "lua" to try out Lua code, or "edit door" to write a program.',
    "Look at the computer from the front. Which side of it is touching the door?",
    'Type lua, press Enter, then type redstone.setOutput("left", true)',
  ],
  // Where the camera starts: angles in degrees, distance in metres.
  camera: { target: [0.5, 2.4, 0.5], yaw: 24, pitch: 19, distance: 19 },

  build(w) {
    // The island
    w.fill([-8, 0, -7], [8, 0, 8], "grass");
    w.fill([-8, -1, -7], [8, -1, 8], "dirt");
    w.fill([-7, -2, -6], [7, -2, 7], "dirt");
    w.fill([-6, -3, -5], [6, -3, 5], "stone");
    w.fill([-3, -4, -3], [4, -4, 3], "stone");
    for (const [x, z] of [[-8, -7], [8, -7], [-8, 8], [8, 8], [7, 8], [-8, 7]]) for (const y of [0, -1]) w.set(x, y, z);
    for (const [x, z] of [[0, 3], [0, 4], [0, 5], [1, 5], [1, 6], [0, 6], [1, 7], [1, 8], [0, 8], [0, 7]]) w.set(x, 0, z, "path");

    // The house: outside walls at x = -3 and 3, z = -2 and 2
    w.fill([-3, 0, -2], [3, 0, 2], "cobble");
    w.fill([-2, 0, -1], [2, 0, 1], "planks");
    w.fill([-3, 1, -2], [3, 1, 2], "cobble");
    w.fill([-3, 2, -2], [3, 3, 2], "planks");
    w.fill([-2, 1, -1], [2, 3, 1], null);
    for (const x of [-3, 3]) for (const z of [-2, 2]) w.fill([x, 1, z], [x, 3, z], "log");

    // The roof. The ceiling seals the attic off from the room below.
    w.fill([-2, 4, -2], [2, 4, 2], "planks");
    w.fill([-1, 5, -2], [1, 5, 2], "planks");
    w.fill([0, 6, -2], [0, 6, 2], "planks");
    for (let z = -3; z <= 3; z++) {
      for (let i = 0; i < 4; i++) {
        w.set(-4 + i, 3 + i, z, "planks_stairs", { facing: "east" });
        w.set(4 - i, 3 + i, z, "planks_stairs", { facing: "west" });
      }
      w.set(0, 7, z, "planks_slab");
    }
    w.set(0, 5, 2, "log"); w.set(0, 5, -2, "log");

    // The door, and the computer to the right of its top half
    w.door(0, 1, 2, "iron_door", "south");
    w.set(1, 2, 2, "computer", { facing: "south", id: 0 });

    // Windows
    w.set(-2, 2, 2, "glass_pane", { facing: "south" });
    w.set(-3, 2, 0, "glass_pane", { facing: "west" });
    w.set(3, 2, 0, "glass_pane", { facing: "east" });
    w.set(0, 2, -2, "glass_pane", { facing: "north" });

    // Inside
    w.set(0, 1, -1, "chest", { facing: "south", goal: true });
    w.set(-2, 1, -1, "bed", { facing: "north", part: "head" });
    w.set(-2, 1, 0, "bed", { facing: "north", part: "foot" });
    w.set(2, 1, -1, "books"); w.set(2, 2, -1, "books");
    w.set(2, 1, 1, "crafting_table");
    w.set(-1, 3, -1, "torch", { facing: "south" });

    // Outside
    w.set(-1, 3, 3, "torch", { facing: "south" });
    w.set(2, 3, 3, "torch", { facing: "south" });
    w.fill([-6, 1, -5], [-6, 4, -5], "log");
    w.fill([-7, 4, -6], [-5, 5, -4], "leaves"); w.set(-6, 4, -5, "log"); w.set(-6, 6, -5, "leaves");
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(-6 + dx, 6, -5 + dz, "leaves");
    const plants = { grass_tuft: [[-5, 3], [-6, 5], [5, 4], [6, -2], [-4, 6], [4, 7], [-7, 1], [3, 5], [6, 5], [-5, -1], [5, -5], [1, -5], [-2, -5]], poppy: [[-3, 4], [6, 2], [-6, 2]], dandelion: [[3, 4], [-5, 5], [5, -3], [-3, -5]], cornflower: [[4, 5], [-2, 6], [6, 6]] };
    for (const [type, spots] of Object.entries(plants)) for (const [x, z] of spots) w.set(x, 1, z, type);
  },
};
