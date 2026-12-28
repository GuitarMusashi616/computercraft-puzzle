import { openDoor, openChest } from "../game/goals.js";

export default {
  id: 3,
  title: "Not Too Strong",
  goal: "Get both doors open at once, then open the chest",
  steps: [openDoor("Have both doors open at once"), openChest],
  won: "Exactly enough power.",
  hints: [
    "setOutput is all or nothing: full strength or none. Try it, and watch both doors.",
    "A redstone signal loses 1 strength with every piece of dust it travels through. Click the dust to read its strength.",
    "The first door needs power. The second is held open by the torch at the far end of the wire, until power gets that far.",
    "redstone.setAnalogOutput(side, strength) sends a signal of any strength from 0 to 15.",
    "The signal has to reach the last piece of dust but one. How many pieces is that from the computer?",
    'Type lua, then: redstone.setAnalogOutput("right", 9)',
  ],
  camera: { target: [-1, 1.6, -0.5], yaw: 14, pitch: 29, distance: 18.5 },

  build(w) {
    w.fill([-9, 0, -8], [7, 0, 5], "grass");
    w.fill([-9, -1, -8], [7, -1, 5], "dirt");
    w.fill([-8, -2, -7], [6, -2, 4], "dirt");
    w.fill([-6, -3, -5], [4, -3, 2], "stone");
    for (const [x, z] of [[-9, -8], [7, -8], [-9, 5], [7, 5], [-8, 5], [7, 4]]) for (const y of [0, -1]) w.set(x, y, z);
    w.fill([-8, 0, 0], [6, 0, 2], "smooth_stone");
    w.fill([2, 0, -4], [6, 0, -1], "smooth_stone");

    // The vault: two doors, one behind the other
    w.fill([-1, 0, -6], [1, 0, -1], "stone_bricks");
    w.fill([-1, 1, -6], [1, 4, -1], "stone_bricks");
    w.fill([0, 1, -5], [0, 2, -1], null);
    for (const x of [-1, 1]) for (const z of [-6, -4, -1]) w.set(x, 5, z, "stone_bricks");
    w.door(0, 1, -1, "iron_door", "south");
    w.door(0, 1, -3, "iron_door", "south");
    w.set(0, 1, -4, "chest", { facing: "south", goal: true });
    w.set(-1, 3, 0, "torch", { facing: "south" });

    w.set(-7, 1, 1, "computer", { facing: "south", id: 0 });
    const dust = (...cells) => { for (const [x, z] of cells) w.set(x, 1, z, "redstone_dust"); };
    // Ten pieces of dust. The eighth has a branch to the first door, one piece long, so that door needs a strength of 9.
    for (let x = -6; x <= 3; x++) dust([x, 1]);
    dust([1, 0]);
    // The tenth powers this block, which puts out the torch that holds the second door open. That happens at 10.
    w.set(4, 1, 1, "stone_bricks");
    w.set(5, 1, 1, "redstone_torch", { facing: "east" });
    dust([5, 0], [5, -1], [5, -2], [5, -3], [4, -3], [3, -3], [2, -3]);

    const plants = { grass_tuft: [[-7, -3], [-4, -5], [6, -5], [-3, 4], [3, 4], [7, 1], [-6, 4], [-3, -2], [4, -6]], poppy: [[-5, -2], [5, 4]], dandelion: [[-7, -6], [0, 4]], cornflower: [[-8, 3], [7, -2], [-3, -6]] };
    for (const [type, spots] of Object.entries(plants)) for (const [x, z] of spots) w.set(x, 1, z, type);
  },
};
