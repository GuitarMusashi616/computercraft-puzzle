// The puzzles themselves: each has the answer it is meant to have, and no easier one.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/game/world.js";
import { DIRS } from "../src/game/blocks.js";
import { ITEMS } from "../src/game/items.js";
import { runTurtle, turtleState } from "../src/game/turtle.js";
import { Machine } from "./.out/machine.mjs";
import level1 from "../src/levels/level1.js";
import level2 from "../src/levels/level2.js";
import level3 from "../src/levels/level3.js";
import level4 from "../src/levels/level4.js";
import level5 from "../src/levels/level5.js";

const make = level => { const w = new World(); level.build(w); w.updateRedstone(); return w; };
const doorsOpen = w => w.find("iron_door").every(d => d.open);
const SIDES = ["top", "bottom", "left", "right", "front", "back"];

function chestVisible(w, level) {
  const [b] = w.find("chest"), [tx, ty, tz] = level.camera.target;
  let hits = 0;
  for (let yaw = 0; yaw < 360; yaw += 5) for (let pitch = 2; pitch <= 88; pitch += 5) {
    const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, d = level.camera.distance;
    const o = [tx + Math.sin(a) * Math.cos(p) * d, ty + Math.sin(p) * d, tz + Math.cos(a) * Math.cos(p) * d];
    for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.8]) for (const fz of [0.1, 0.9]) {
      const v = [b.x + fx, b.y + fy, b.z + fz].map((x, i) => x - o[i]), n = Math.hypot(...v);
      if (w.raycast(o, v.map(x => x / n)) === b) hits++;
    }
  }
  return hits;
}

test("level 2: of every way to switch the sides, only left on with right and back off works", () => {
  const w = make(level2), [c] = w.find("computer");
  assert.equal(doorsOpen(w), false, "locked before the computer does anything");
  for (let bits = 0; bits < 64; bits++) {
    c.outputs = Object.fromEntries(SIDES.map((s, i) => [s, bits >> i & 1 ? 15 : 0]));
    w.updateRedstone();
    assert.equal(doorsOpen(w), !!c.outputs.left && !c.outputs.right && !c.outputs.back, JSON.stringify(c.outputs));
  }
});

test("level 3: of every strength on every side, only 9 on the right opens both doors", () => {
  const w = make(level3), [c] = w.find("computer");
  for (const side of SIDES) for (let level = 0; level <= 15; level++) {
    c.outputs = { [side]: level };
    w.updateRedstone();
    assert.equal(doorsOpen(w), side === "right" && level === 9, `${side} ${level}`);
  }
  // Switching other sides on as well never makes up for full strength.
  for (let bits = 0; bits < 64; bits++) {
    c.outputs = Object.fromEntries(SIDES.map((s, i) => [s, bits >> i & 1 ? 15 : 0]));
    w.updateRedstone();
    assert.equal(doorsOpen(w), false);
  }
});

test("levels 2 and 3: the chest can only be reached once it is unlocked", () => {
  for (const [level, wrong, right] of [[level2, [{}, { right: 15, back: 15 }], { left: 15 }], [level3, [{}, { right: 15 }, { right: 8 }, { right: 10 }], { right: 9 }]]) {
    const w = make(level), [c] = w.find("computer");
    for (const outputs of wrong) { c.outputs = outputs; w.updateRedstone(); assert.equal(chestVisible(w, level), 0, `${level.title} ${JSON.stringify(outputs)}`); }
    c.outputs = right; w.updateRedstone();
    assert.ok(chestVisible(w, level) > 20, `${level.title}: ${chestVisible(w, level)}`);
  }
});

test("level 4: the chest can only be reached while something is on the plate", () => {
  const w = make(level4), [plate] = w.find("pressure_plate"), [t] = w.find("turtle"), [trapdoor] = w.find("iron_trapdoor");
  assert.equal(chestVisible(w, level4), 0);
  w.dropItem("minecraft:apple", 1, plate.x, plate.y, plate.z);
  assert.deepEqual(w.updateRedstone(), [trapdoor]);
  assert.ok(chestVisible(w, level4) > 20, `${chestVisible(w, level4)}`);
  w.move(t, trapdoor.x, trapdoor.y + 1, trapdoor.z);
  assert.equal(runTurtle(w, t, "down", []).result[0], false, "the open trapdoor still fills its block");
  w.items.length = 0;
  assert.deepEqual(w.updateRedstone(), [trapdoor]);
  assert.equal(trapdoor.open, false);
});

test("dust loses one level per block, and torches invert", () => {
  const w = new World();
  w.fill([0, 0, 0], [20, 0, 2], "stone");
  const c = w.set(0, 1, 1, "computer", { facing: "south", outputs: { right: 7 } });
  for (let x = 1; x <= 10; x++) w.set(x, 1, 1, "redstone_dust");
  w.updateRedstone();
  assert.deepEqual(w.find("redstone_dust").map(d => d.power), [7, 6, 5, 4, 3, 2, 1, 0, 0, 0]);
  const block = w.set(11, 1, 1, "stone"), torch = w.set(12, 1, 1, "redstone_torch", { facing: "east" }), lamp = w.set(13, 1, 1, "redstone_lamp");
  w.updateRedstone();
  assert.ok(torch.lit && lamp.lit);
  c.outputs = { right: 15 };
  w.updateRedstone();
  assert.ok(!torch.lit && !lamp.lit && block);
  assert.equal(c.inputs.right, 15, "computers can read the wire beside them");
});

// ---- Turtles, run by real programs ----

/** Run a program on a level's turtle, without waiting for animations. */
async function run(level, code, files = {}) {
  const w = make(level), [t] = w.find("turtle");
  const saved = { "t.lua": code, ...files };
  let m, out = () => m.term.lines.map(l => l.t.trimEnd()).join("\n").trimEnd();
  const pending = [];
  m = new Machine({ files: saved, turtle: turtleState(t), onTurtle: (id, name, args) => pending.push([id, name, args]) });
  const idle = async () => {
    let quiet = 0;
    while (quiet < 3) {
      await new Promise(r => setTimeout(r, 4));
      if (pending.length) { const [id, name, args] = pending.shift(); m.turtleResponse(id, runTurtle(w, t, name, args).result, turtleState(t)); w.updateRedstone(); quiet = 0; }
      else quiet = m.pumping ? 0 : quiet + 1;
    }
  };
  const enter = async s => { for (const ch of s) m.queueEvent("char", ch); m.queueEvent("key", 257, false); await idle(); };
  await idle();
  await enter("clear");
  await enter("t");
  return { w, t, m, enter, idle, screen: out, won: level.goalMet ? level.goalMet(w) : w.find("iron_trapdoor").every(t => t.open) };
}

test("level 4: walk to the plate and drop the apple on it", async () => {
  assert.equal((await run(level4, "for i = 1, 7 do turtle.forward() end turtle.drop()")).won, true);
  assert.equal((await run(level4, "while turtle.forward() do end print(turtle.drop())")).won, true);
  const early = await run(level4, "for i = 1, 6 do turtle.forward() end turtle.drop()");
  assert.equal(early.won, false);
  await early.enter("clear"); await early.enter("lua"); await early.enter("turtle.suck()"); await early.enter("turtle.forward()"); await early.enter("turtle.drop()");
  assert.equal(early.w.find("iron_trapdoor")[0].open, true, "a dropped apple can be picked up again");
  const lost = await run(level4, "turtle.forward() turtle.forward() turtle.forward() turtle.drop()");
  assert.equal(lost.w.items.length, 0, "the gap swallows it");
  const dig = await run(level4, "print(turtle.dig()) print(turtle.craft)");
  assert.match(dig.screen(), /false\s+No tool to dig with\nnil/);
});

const CRAFTED = `
turtle.digDown() turtle.dig()
turtle.select(1) turtle.equipRight()
turtle.select(2) turtle.craft() turtle.refuel()
print(turtle.getFuelLevel())
`;
const TABLE = `
turtle.equipRight() turtle.refuel()
print(turtle.getFuelLevel())
`;
const JOURNEY = `
for i = 1, 8 do turtle.forward() end turtle.turnRight()
for i = 1, 7 do turtle.forward() end
for i = 1, 5 do turtle.up() end
print(turtle.getFuelLevel()) print(turtle.digUp())`;

test("level 5: burn the planks and then the crafting table, and there is exactly enough fuel", async () => {
  const { won, screen, t } = await run(level5, CRAFTED + TABLE + JOURNEY);
  assert.equal(won, true, screen());
  assert.match(screen(), /\n16\n20\n0\ntrue/);
  assert.equal(t.fuel, 0);
  assert.equal(level5.stuck((await run(level5, CRAFTED)).w), false);
  assert.equal(level5.stuck((await run(level5, "turtle.dig() turtle.digDown()")).w), false);
});

test("level 5: the planks alone fall short, but the crafting table can still be burned on the way", async () => {
  const planks = await run(level5, CRAFTED + JOURNEY);
  assert.equal(planks.won, false);
  assert.match(planks.screen(), /\n16\n0\nfalse/);
  assert.equal(level5.stuck(planks.w), false);
  await planks.enter("clear"); await planks.enter("lua");
  await planks.enter("turtle.equipRight() turtle.refuel() for i = 1, 4 do turtle.up() end turtle.digUp()");
  assert.equal(level5.goalMet(planks.w), true, planks.screen());
});

test("level 5: burning the log, or the log and the crafting table, falls short", async () => {
  const log = await run(level5, "turtle.dig() turtle.refuel() print(turtle.getFuelLevel())" + JOURNEY);
  assert.equal(log.won, false);
  assert.match(log.screen(), /\n4\n0\nfalse/);
  assert.equal(level5.stuck(log.w), true, "the player is told");
  const both = await run(level5, "turtle.dig() turtle.digDown() turtle.refuel() turtle.select(2) turtle.refuel() print(turtle.getFuelLevel())" + JOURNEY);
  assert.equal(both.won, false);
  assert.match(both.screen(), /\n8\n0\nfalse/);
  assert.equal(level5.stuck(both.w), true);
});

test("level 5: there is no other fuel, and no shorter way", () => {
  const w = make(level5), [t] = w.find("turtle"), [ore] = w.find("diamond_ore");
  const wooden = [...w.blocks.values()].filter(b => /log|plank|craft|book|chest|door|bed/.test(b.type));
  assert.deepEqual(wooden.map(b => b.type).sort(), ["crafting_table", "log"]);
  // A turtle can dig through anything, so distance is all that counts. It mines from the block beside the ore.
  const moves = Math.abs(ore.x - t.x) + Math.abs(ore.y - t.y) + Math.abs(ore.z - t.z) - 1;
  const { fuel } = ITEMS["minecraft:oak_log"], plank = ITEMS["minecraft:oak_planks"].fuel, table = ITEMS["minecraft:crafting_table"].fuel;
  assert.equal(moves, 20);
  assert.ok(plank * 4 < moves);
  assert.equal(plank * 4 + table, moves);
  assert.ok(fuel + table < moves);
  // Nothing touches the ground's hidden table except from above, where the turtle sits.
  const [craft] = w.find("crafting_table");
  assert.deepEqual([craft.x, craft.y + 1, craft.z], [t.x, t.y, t.z]);
  for (const [dx, dy, dz] of Object.values(DIRS)) if (dy !== 1) assert.ok(w.get(craft.x + dx, craft.y + dy, craft.z + dz));
});

test("level 5: swapping out the pickaxe by mistake can be undone", async () => {
  const r = await run(level5, `
turtle.digDown() turtle.dig() turtle.select(1) turtle.equipLeft() turtle.select(2)
print(turtle.craft()) print(turtle.dig())
turtle.select(1) turtle.equipRight()
turtle.select(2) print(turtle.craft())`);
  assert.match(r.screen(), /false\s+No matching recipes\nfalse\s+No tool to dig with\ntrue/);
});

test("the turtle's programs and mistakes", async () => {
  const r = await run(level4, 'print(turtle.getFuelLevel(), turtle.getItemDetail().name) print(pcall(turtle.select, 17)) print(turtle.refuel()) print(turtle.inspect())');
  assert.match(r.screen(), /100\s+minecraft:apple/);
  assert.match(r.screen(), /Slot number 17 out of range/);
  assert.match(r.screen(), /Items not combustible/);
  assert.match(r.screen(), /No block to inspect/);
  await r.enter("clear");
  for (const cmd of ["go forward 2", "go sideways"]) await r.enter(cmd);
  assert.match(r.screen(), /No such direction: sideways/);
  await r.enter("clear");
  for (const cmd of ["turn left", "turn right", "refuel", "equip 1 left", "unequip left", "craft all", "id"]) await r.enter(cmd);
  assert.deepEqual([r.t.z, r.t.facing], [4, "north"]);
  assert.match(r.screen(), /Not a valid upgrade/);
  assert.match(r.screen(), /Requires a Crafty Turtle/);
  assert.match(r.screen(), /This is turtle #0/);
  await r.enter("clear"); await r.enter("programs");
  assert.match(r.screen(), /refuel/);
  await r.enter("clear"); await r.enter("help turtle");
  assert.match(r.screen(), /turtle\.forward/);
});

test("programs can be stopped, or do other things, while the turtle works", async () => {
  const r = await run(level4, 'local n = 0 parallel.waitForAny(function() while turtle.forward() do end end, function() while true do os.pullEvent() n = n + 1 end end) print("moved", n > 5)');
  assert.match(r.screen(), /moved\s+true/);
});

test("every level is described, and starts unsolved", () => {
  [level1, level2, level3, level4, level5].forEach((l, i) => {
    assert.equal(l.id, i + 1);
    for (const text of [l.title, l.goal, l.won, ...l.hints]) assert.ok(text);
    const w = make(l);
    assert.ok(!l.goalMet?.(w) && !l.stuck?.(w));
    if (w.find("iron_door").length) assert.ok(!doorsOpen(w));
  });
});
