import { pressPlate, openChest } from "../game/goals.js";
import { countItem } from "../game/inventory.js";
import { turtleProps } from "../game/turtle.js";
import { MODEM } from "../game/devices.js";
import { island, plants, RADIO } from "./parts.js";

// The maze from above. North is at the top, G is glass and # is stone. T is the turtle, P the plate, and E the way out over the trapdoor.
const MAZE = [
  "GGGGGGG",
  "EP....G",
  "G####.G",
  "G.....G",
  "G.####G",
  "G.####G",
  "GT####G",
  "GGGGGGG",
];
const X = -3, Z = -7;

export default {
  id: 8,
  title: "Radio Silence",
  goal: "Get the turtle to drop its apple on the pressure plate, then open the chest",
  steps: [pressPlate("Drop the apple on the plate"), openChest],
  won: "Over and out.",
  hints: [
    "The turtle is behind glass, so you can't click it. The computer has a wireless modem on top, and the turtle has one too.",
    'rednet.open("top") switches the modem on. "help rednet" shows what else it can do.',
    'The turtle is running a program. There is a copy on the computer: type "edit turtle.txt". What does it do with a message, and what does it send back?',
    'local id = rednet.lookup("crane", "dock") finds the turtle. Then rednet.send(id, "forward", "crane") moves it one step.',
    "If you send five orders in a row, it only follows the first. A turtle can't hear anything while it is moving.",
    'Wait for its answer after every order: rednet.send(id, "forward", "crane") rednet.receive("crane")',
    "forward 3, turnRight, forward 4, turnLeft, forward 2, turnLeft, forward 3, drop. Then open the chest under the trapdoor.",
  ],
  camera: { target: [0, 0.8, -0.5], yaw: -24, pitch: 40, distance: 21 },
  stuckText: "The apple is gone. Press Reset to try again.",
  stuck: w => countItem(w, "minecraft:apple") === 0,

  build(w) {
    island(w, -6, -9, 5, 1);
    island(w, -4, 4, 4, 9);
    w.fill([X, 0, Z], [X + 6, 0, Z + 7], "smooth_stone");
    MAZE.forEach((row, j) => [...row].forEach((c, i) => {
      const x = X + i, z = Z + j;
      if (c === "G") w.set(x, 1, z, "glass");
      if (c === "#") w.set(x, 1, z, "stone_bricks");
      if (c !== "E") w.set(x, 2, z, "glass");
      if (c === "T") w.set(x, 1, z, "turtle", turtleProps({ facing: "north", fuel: 200, left: MODEM, id: 1, slots: { 1: ["minecraft:apple", 1] }, running: true, files: { "startup.lua": RADIO } }));
      if (c === "P") { w.set(x, 0, z, "stone_bricks"); w.set(x, 1, z, "pressure_plate", { unbreakable: true }); }
      if (c === "E") { w.set(x, 0, z, "iron_trapdoor", { facing: "west", open: false }); w.set(x, -1, z, "chest", { facing: "south", goal: true, rise: 1.9 }); }
    }));

    w.fill([-1, 0, 5], [1, 0, 7], "smooth_stone");
    w.set(0, 1, 6, "computer", { facing: "south", id: 0, files: { "turtle.txt": RADIO } });
    w.set(0, 2, 6, "wireless_modem");

    plants(w, { grass_tuft: [[-5, -4], [4, -7], [-5, 0], [3, 5], [-3, 8], [4, 0], [-3, 5]], poppy: [[3, 8], [-5, -8]], dandelion: [[-2, 7], [4, -3]], cornflower: [[2, 7], [-4, -2]] });
  },
};
