import { openDoor, openChest } from "../game/goals.js";

export default {
  id: 2,
  title: "Crossed Wires",
  goal: "Unlock the vault and open the chest",
  steps: [openDoor("Open the vault door"), openChest],
  won: "Every wire where it should be.",
  hints: [
    "The computer turns some of its sides on when it starts. Click the wires to see which ones carry a signal.",
    "The redstone torch by the vault opens it, but a torch goes out when the block it hangs from gets power.",
    "So nothing may reach the last block. The right and back wires run straight to it. What about the left one?",
    "The left wire puts out a torch of its own, and that torch feeds the same block. This wire has to be on.",
    'Type lua, then: rs.setOutput("left", true) rs.setOutput("right", false) rs.setOutput("back", false)',
  ],
  camera: { target: [0.7, 1.6, -2], yaw: 27, pitch: 38, distance: 20 },

  build(w) {
    w.fill([-7, 0, -11], [7, 0, 6], "grass");
    w.fill([-7, -1, -11], [7, -1, 6], "dirt");
    w.fill([-6, -2, -10], [6, -2, 5], "dirt");
    w.fill([-4, -3, -8], [4, -3, 3], "stone");
    for (const [x, z] of [[-7, -11], [7, -11], [-7, 6], [7, 6], [6, 6], [-7, 5]]) for (const y of [0, -1]) w.set(x, y, z);
    w.fill([-5, 0, -4], [5, 0, 3], "smooth_stone");

    // The vault: a room behind an iron door at x = 1
    w.fill([-2, 0, -9], [4, 0, -5], "stone_bricks");
    w.fill([-2, 1, -9], [4, 4, -5], "stone_bricks");
    w.fill([-1, 1, -8], [3, 3, -6], null);
    for (const x of [-2, 0, 2, 4]) for (const z of [-9, -5]) w.set(x, 5, z, "stone_bricks");
    w.door(1, 1, -5, "iron_door", "south");
    w.set(1, 1, -7, "chest", { facing: "south", goal: true });
    w.set(-1, 3, -8, "torch", { facing: "south" });
    w.set(3, 3, -8, "torch", { facing: "south" });

    // It starts with every wire the wrong way round.
    w.set(0, 1, 2, "computer", {
      facing: "south", id: 0, running: true,
      files: {
        "startup.lua": [
          "-- Vault lock. DO NOT TOUCH!",
          'redstone.setOutput("left", false)',
          'redstone.setOutput("right", true)',
          'redstone.setOutput("back", true)',
          'print("Vault locked.")',
        ].join("\n") + "\n",
      },
    });
    const dust = (...cells) => { for (const [x, z] of cells) w.set(x, 1, z, "redstone_dust"); };

    // The block everything leads to. Its torch opens the door, unless something powers the block.
    w.set(2, 1, -2, "stone_bricks");
    w.set(3, 1, -2, "redstone_torch", { facing: "east" });
    dust([3, -3], [2, -3], [2, -4]);
    // Right: straight there
    dust([1, 2], [2, 2], [2, 1], [2, 0], [2, -1]);
    // Back: straight there too
    dust([0, 1], [0, 0], [0, -1], [0, -2], [1, -2]);
    // Left: puts out a torch that would otherwise power the block
    dust([-1, 2], [-2, 2], [-3, 2], [-4, 2], [-4, 1], [-4, 0]);
    w.set(-4, 1, -1, "stone_bricks");
    w.set(-3, 1, -1, "redstone_torch", { facing: "east" });
    dust([-3, -2], [-2, -2], [-1, -2]);

    const plants = { grass_tuft: [[-6, 0], [6, 3], [-5, -7], [6, -6], [-3, 5], [3, 5], [-6, 4], [-4, -10], [6, -1]], poppy: [[-6, -3], [5, 5]], dandelion: [[6, 1], [-5, -9]], cornflower: [[-5, 4], [6, -9]] };
    for (const [type, spots] of Object.entries(plants)) for (const [x, z] of spots) w.set(x, 1, z, type);
  },
};
