import { openDoor, openChest } from "../game/goals.js";
import { island, plants, put, vault } from "./parts.js";

export default {
  id: 13,
  title: "Old Habits",
  goal: "Get both doors open at once, then open the chest",
  steps: [openDoor("Have both doors open at once"), openChest],
  won: "It isn't a bug. It's quasi-connectivity.",
  hints: [
    "The wire from the top of the computer closes the first door. It also runs over a piston, which can push a block of redstone against the second door.",
    "The left wire stops two blocks short of the piston. It isn't connected to anything. Try the top wire, then the left one, and watch the piston.",
    "This is a real quirk of Minecraft. A piston also counts as powered when something powers the empty space above it. But it doesn't notice until something close by changes.",
    "So the left wire isn't there to power the piston. It is there to wake it up.",
    "Once the piston is out, it stays out until something wakes it again, even if the power has gone.",
    'Type lua, then: rs.setOutput("top", true) sleep(0.5) rs.setOutput("left", true) sleep(0.5) rs.setOutput("top", false)',
  ],
  camera: { target: [-1, 1.9, -1], yaw: -24, pitch: 32, distance: 19 },

  build(w) {
    island(w, -9, -8, 6, 5);
    w.fill([-7, 0, -4], [-2, 0, 2], "smooth_stone");
    w.fill([0, 0, 0], [0, 0, 4], "path");
    vault(w);

    // The computer stands on a pillar, so that its main wire can run over the piston and across the roof.
    w.fill([-3, 1, 1], [-3, 2, 1], "stone_bricks");
    w.set(-3, 3, 1, "computer", { facing: "south", id: 0 });
    put(w, "stone_bricks", [[-3, 3, 0], [-3, 3, -1], [-3, 3, -2], [-3, 3, -3], [-2, 3, -2]]);
    put(w, "redstone_dust", [[-3, 4, 1], [-3, 4, 0], [-3, 4, -1], [-3, 4, -2], [-3, 4, -3], [-2, 4, -2], [-1, 5, -2], [0, 5, -2], [1, 5, -2]]);
    // Down the far side, it puts out the torch that keeps the first door open.
    w.fill([2, 1, -2], [2, 3, -2], "stone_bricks");
    w.fill([3, 1, -2], [3, 2, -2], "stone_bricks");
    w.fill([3, 1, -1], [3, 2, -1], "stone_bricks");
    put(w, "redstone_dust", [[2, 4, -2], [3, 3, -2], [3, 3, -1]]);
    w.set(2, 2, -1, "redstone_torch", { facing: "west" });
    w.set(2, 1, -1, "redstone_dust");

    // The piston, and the gap in the wall it pushes through
    w.set(-3, 1, -3, "piston", { facing: "east" });
    w.set(-2, 1, -3, "redstone_block");
    w.set(-1, 1, -3);
    put(w, "glass", [[-2, 1, -2], [-2, 1, -4], [-2, 2, -3]]);

    // The left wire comes down some steps, and stops two blocks behind it.
    w.fill([-4, 1, 1], [-4, 2, 1], "stone_bricks");
    w.set(-5, 1, 1, "stone_bricks");
    w.set(-4, 4, 1, "stone_bricks"); // Keeps the two wires apart: dust joins up with dust one block below it.
    put(w, "redstone_dust", [[-4, 3, 1], [-5, 2, 1], [-5, 1, 0], [-5, 1, -1], [-5, 1, -2], [-5, 1, -3]]);

    plants(w, { grass_tuft: [[-8, 0], [4, 2], [-6, 4], [3, -6], [-4, -6], [5, -3], [2, 4], [-8, -5]], poppy: [[-2, 4], [5, 1]], dandelion: [[-6, -7], [3, 3]], cornflower: [[-8, 3], [4, -5]] });
  },
};
