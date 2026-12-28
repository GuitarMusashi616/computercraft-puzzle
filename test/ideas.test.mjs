// Levels 6 to 16, each played by real programs: the answer it is meant to have, and the ways to get it wrong.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/game/world.js";
import { tick, settleFluids, isSource } from "../src/game/sim.js";
import { fullness, slotsOf, insert } from "../src/game/inventory.js";
import { runTurtle, turtleProps } from "../src/game/turtle.js";
import { play, make } from "./rig.mjs";
import level6 from "../src/levels/level6.js";
import level7 from "../src/levels/level7.js";
import level8 from "../src/levels/level8.js";
import level9 from "../src/levels/level9.js";
import level10 from "../src/levels/level10.js";
import level11 from "../src/levels/level11.js";
import level12 from "../src/levels/level12.js";
import level13 from "../src/levels/level13.js";
import level14 from "../src/levels/level14.js";
import level15, { FRAME } from "../src/levels/level15.js";
import level16 from "../src/levels/level16.js";
import { progress, targetOf } from "../src/game/goals.js";

const LEVELS = [level6, level7, level8, level9, level10, level11, level12, level13, level14, level15, level16];
const SIDES = ["top", "bottom", "left", "right", "front", "back"];
const doorsOpen = w => w.find("iron_door").every(d => d.open);
const ticks = (w, n) => { for (let i = 0; i < n; i++) { tick(w); w.updateRedstone(); } };
/** Play a level with one program after another, and say how it went. */
async function solve(level, ...programs) {
  const g = await play(level), out = [];
  try { for (const p of programs) out.push(await g.run(p)); return { ...g, out: out.join("\n"), result: [g.won(), g.stuck()] }; } finally { g.stop(); }
}
const WON = [true, false], NOT_YET = [false, false], STUCK = [false, true];

/** How many rays from around the level reach a block. */
function visible(w, level, b) {
  const [tx, ty, tz] = level.camera.target, d = level.camera.distance;
  let hits = 0;
  for (let yaw = 0; yaw < 360; yaw += 8) for (let pitch = 2; pitch <= 88; pitch += 6) {
    const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, o = [tx + Math.sin(a) * Math.cos(p) * d, ty + Math.sin(p) * d, tz + Math.cos(a) * Math.cos(p) * d];
    for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.7]) for (const fz of [0.2, 0.8]) {
      const v = [b.x + fx, b.y + fy, b.z + fz].map((x, i) => x - o[i]), n = Math.hypot(...v);
      if (w.raycast(o, v.map(x => x / n)) === b) hits++;
    }
  }
  return hits;
}

test("levels 6 to 16 are described, start unsolved, and stay as they are until someone acts", () => {
  LEVELS.forEach((l, i) => {
    assert.equal(l.id, i + 6);
    for (const text of [l.title, l.goal, l.won, ...l.hints]) assert.ok(text);
    const w = make(l), look = () => JSON.stringify([...w.blocks.values()].map(b => [b.type, b.x, b.y, b.z, b.level, b.falling, b.open, b.extended]));
    const before = look();
    ticks(w, 200);
    assert.equal(look(), before, l.title);
    assert.ok(!l.goalMet?.(w) && !l.stuck?.(w), l.title);
    for (const c of w.find("chest").filter(c => c.goal)) assert.equal(visible(w, l, c), 0, `${l.title}: the prize is out of reach`);
    assert.ok(visible(w, l, w.find("computer")[0] ?? w.find("turtle")[0]) > 50, `${l.title}: something to click`);
  });
  for (const l of [level8, level9, level14]) { const w = make(l); assert.equal(visible(w, l, w.find("turtle")[0]), 0, `${l.title}: the turtle is out of reach`); }
});

// ---- 6 ----
const WRAP = 'local c = peripheral.wrap("minecraft:chest_0") local f = "minecraft:furnace_0" ';
const RESULT = ' peripheral.call(f, "pushItems", "minecraft:chest_1", 3)';

test("level 6: smelt everything on one fire", async () => {
  assert.deepEqual((await solve(level6, WRAP + "c.pushItems(f, 2) c.pushItems(f, 5, 2, 2) sleep(31)" + RESULT)).result, WON);
  const slow = await solve(level6, WRAP + "for i = 1, 2 do c.pushItems(f, 2, 1, 1) c.pushItems(f, 5, 1, 2) sleep(16) end");
  assert.deepEqual(slow.result, STUCK, "one at a time wastes the fire");
});

test("level 6: slots, mistakes and names", async () => {
  const r = await solve(level6, 'print(peripheral.getType("back")) for _, n in ipairs(peripheral.getNames()) do print(n) end',
    WRAP + `print(c.size(), c.getItemDetail(2).displayName, c.getItemDetail(1)) print(c.pushItems(f, 5), peripheral.call(f, "list")[1].name)
    print(c.pushItems(f, 2), c.pullItems(f, 1), c.pushItems(f, 2, 1, 3)) print(pcall(c.pushItems, "nope", 2)) print(pcall(c.pushItems, f, 99)) print(pcall(c.list)) print(peripheral.find("inventory", function(n) return n == f end).size())`);
  assert.match(r.out, /modem\s+peripheral_hub\nback\nminecraft:chest_0\nminecraft:chest_1\nminecraft:furnace_0/);
  assert.match(r.out, /27\s+Raw Iron\s+nil\n2\s+minecraft:oak_planks\n0\s+2\s+0/, "planks land in the smelting slot, and can be taken back");
  assert.match(r.out, /Target 'nope' does not exist/);
  assert.match(r.out, /From slot out of range/);
  assert.match(r.out, /\n3$/);
  assert.deepEqual(r.result, NOT_YET);
});

// ---- 7 ----
test("level 7: of everything in the chest, only the four that fill a slot each give 7", () => {
  const w = make(level7), items = w.find("chest").find(c => c.slots).slots.filter(Boolean), [box] = w.find("dropper"), [c] = w.find("computer");
  for (let bits = 0; bits < 32; bits++) {
    box.slots = slotsOf("dropper");
    items.forEach((s, i) => { if (bits >> i & 1) insert(box, s.name, s.count); });
    w.updateRedstone();
    assert.equal(doorsOpen(w), bits === 0b11110, `${bits.toString(2)}: ${fullness(box)}`);
    assert.equal(c.inputs.back, fullness(box));
  }
  for (const [n, opens] of [[31, true], [32, false]]) {
    box.slots = slotsOf("dropper");
    for (const s of items.slice(1)) insert(box, s.name, s.count);
    insert(box, "minecraft:cobblestone", n);
    w.updateRedstone();
    assert.equal(doorsOpen(w), opens, `${n} cobblestone`);
  }
  box.slots = slotsOf("dropper");
  for (let bits = 0; bits < 64; bits++) { c.outputs = Object.fromEntries(SIDES.map((s, i) => [s, bits >> i & 1 ? 15 : 0])); w.updateRedstone(); assert.equal(doorsOpen(w), false, "the computer's own signals don't help"); }
});

test("level 7: weigh it with a program", async () => {
  const r = await solve(level7, 'local s = peripheral.wrap("minecraft:chest_0") for slot, i in pairs(s.list()) do if i.name ~= "minecraft:cobblestone" then s.pushItems("minecraft:dropper_0", slot) end end sleep(0.3) print(rs.getAnalogInput("back"))');
  assert.equal(r.out, "7");
  assert.deepEqual(r.result, WON);
  assert.ok(visible(r.w, level7, r.w.find("chest").find(c => c.goal)) > 5);
});

// ---- 8 ----
const RADIO = 'sleep(3) rednet.open("top") local id = rednet.lookup("crane", "dock") local function go(o) rednet.send(id, o, "crane") return select(2, rednet.receive("crane")) end ';

test("level 8: wait for each answer, and the turtle gets there", async () => {
  const r = await solve(level8, RADIO + 'for w, n in ("forward3 turnRight1 forward4 turnLeft1 forward2 turnLeft1 forward3 drop1"):gmatch("(%a+)(%d)") do for i = 1, n do assert(go(w)) end end');
  assert.deepEqual(r.result, WON, r.out);
  assert.ok(visible(r.w, level8, r.w.find("chest")[0]) > 5);
});

test("level 8: a turtle on the move hears nothing", async () => {
  const r = await solve(level8, RADIO + 'print(id, go("dance")) for i = 1, 3 do rednet.send(id, "forward", "crane") end sleep(3)');
  assert.match(r.out, /1\s+false/);
  assert.equal(r.turtle.z, -2, "only the first of three orders was followed");
});

// ---- 9 ----
const save = code => `local f = fs.open("disk/startup.lua", "w") f.write([[if turtle then ${code} end]]) f.close() peripheral.call("turtle_0", "reboot") `;

test("level 9: explore, report back on the disk, then deliver", async () => {
  const g = await play(level9);
  try {
    assert.match(await g.run('print(peripheral.call("turtle_0", "isOn")) peripheral.call("turtle_0", "turnOn") sleep(2) print(peripheral.call("turtle_0", "isOn"))'), /false\nfalse/, "the disk's own program shuts it down");
    const log = await g.run(save(`local n, seen = 0 while turtle.forward() do n = n + 1 end seen = fs.exists("disk") local _, b = turtle.inspect()
      for i = 1, n do turtle.back() end sleep(1) local f = fs.open("disk/log.txt", "w") f.writeLine(n .. " " .. b.name .. " " .. tostring(seen)) f.close()`) + 'sleep(1) print(peripheral.isPresent("turtle_0")) sleep(6) print(peripheral.isPresent("turtle_0")) print(fs.open("disk/log.txt", "r").readAll())');
    assert.match(log, /false\ntrue\n3 minecraft:stone_bricks false/, "away from its dock, it has no disk, and can't be reached");
    await g.run(save("local function f(n) for i = 1, n do turtle.forward() end end f(3) turtle.turnLeft() f(3) turtle.turnRight() f(4) turtle.drop()") + "sleep(12)");
    assert.equal(g.won(), true);
    assert.ok(visible(g.w, level9, g.w.find("chest")[0]) > 5);
  } finally { g.stop(); }
});

test("level 9: a file left open is lost with the disk, and the computer ignores the disk's startup", async () => {
  const g = await play(level9, { disk: { "startup.lua": 'if not turtle then os.shutdown() end local f = fs.open("disk/a", "w") turtle.forward() local ok, e = pcall(f.close) turtle.back() f = fs.open("disk/b", "w") f.write(tostring(ok) .. tostring(e)) f.close()' } });
  try {
    assert.match(await g.run('peripheral.call("turtle_0", "turnOn") sleep(5) print(fs.open("disk/b", "r").readAll()) print(pcall(fs.delete, "disk"))'), /false.*closed file[^]*Access denied/);
  } finally { g.stop(); }
});

// ---- 10 ----
const POUR = "turtle.forward() turtle.forward() turtle.placeDown() for i = 1, 3 do turtle.forward() end turtle.select(2) turtle.placeDown() turtle.back() turtle.select(3) ";
const COBBLE = "local n = 0 while n < 4 do if turtle.digDown() then n = n + 1 end sleep(0.5) end ";
const HARDEN = "turtle.back() turtle.back() turtle.select(1) turtle.placeDown() turtle.forward() turtle.forward() turtle.select(4) turtle.digDown() turtle.select(1) turtle.placeDown() sleep(0.3) turtle.forward() turtle.digDown() ";
const DELIVER = "turtle.forward() for i = 1, 16 do turtle.select(i) turtle.drop() end";

test("level 10: cobblestone first, then obsidian", async () => {
  const r = await solve(level10, POUR + COBBLE + 'print(#"ok")', HARDEN + DELIVER);
  assert.deepEqual(r.result, WON);
});

test("level 10: obsidian first leaves no lava for the rest", async () => {
  const r = await solve(level10, POUR + "sleep(2) " + HARDEN + DELIVER);
  assert.deepEqual(r.result, STUCK);
  assert.deepEqual((await solve(level10, "turtle.select(2) print(turtle.refuel()) print(turtle.getItemDetail().name)")).result, STUCK, "so does burning it");
});

// ---- 11 ----
const GROW = n => `turtle.select(2) print(turtle.place()) turtle.select(3) for i = 1, ${n} do turtle.place() end turtle.dig() sleep(1) turtle.select(1) turtle.drop() sleep(4)`;

test("level 11: kelp all the way up makes the water still, and the diamond floats", async () => {
  const r = await solve(level11, GROW(6));
  assert.deepEqual(r.result, WON);
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8].every(y => isSource(r.w.get(0, y, 0))));
});

test("level 11: one block short is not enough, and a diamond dropped too soon can be picked up", async () => {
  assert.deepEqual((await solve(level11, GROW(5))).result, STUCK);
  const early = await solve(level11, "turtle.drop() sleep(3) print(turtle.suck()) print(turtle.getItemDetail(1).name) print(turtle.up())");
  assert.match(early.out, /true\nminecraft:diamond\nfalse/);
  assert.deepEqual(early.result, NOT_YET);
});

// ---- 12 ----
const LOAD = 'local c = peripheral.wrap("minecraft:chest_0") local f = "minecraft:furnace_0" c.pushItems(f, 4, 1, 1) c.pushItems(f, 9, 1, 2) ';
const FIRE = ' peripheral.call(f, "pushItems", "minecraft:dispenser_0", 2) rs.setOutput("right", true) sleep(1) rs.setOutput("right", false) ';

test("level 12: burn the lava, keep the bucket, wring out the sponge", async () => {
  assert.deepEqual((await solve(level12, LOAD + "sleep(11)" + FIRE)).result, WON);
});

test("level 12: the wrong ways to do it", async () => {
  assert.deepEqual((await solve(level12, LOAD + 'sleep(5) c.pullItems(f, 2) sleep(7)')).result, STUCK, "the bucket was taken away too soon");
  const lava = 'local c = peripheral.wrap("minecraft:chest_0") c.pushItems("minecraft:dispenser_0", 9) for i = 1, 2 do rs.setOutput("right", true) sleep(0.5) rs.setOutput("right", false) sleep(0.5) end print(peripheral.call("minecraft:dispenser_0", "list")[1].name)';
  const r = await solve(level12, lava);
  assert.equal(r.out, "minecraft:lava_bucket", "lava poured out can be scooped up again");
  assert.deepEqual(r.result, NOT_YET);
  assert.deepEqual((await solve(level12, LOAD.replace("9, 1, 2", "14, 1, 2") + "sleep(12)")).result, NOT_YET, "a stick doesn't burn for long enough");
});

// ---- 13 ----
test("level 13: no way of simply switching the sides opens both doors", () => {
  for (let bits = 0; bits < 64; bits++) {
    const w = make(level13), [c] = w.find("computer");
    c.outputs = Object.fromEntries(SIDES.map((s, i) => [s, bits >> i & 1 ? 15 : 0]));
    w.updateRedstone(); ticks(w, 5);
    assert.equal(doorsOpen(w), false, JSON.stringify(c.outputs));
  }
});

test("level 13: the piston keeps its old state until it is woken", () => {
  const w = make(level13), [c] = w.find("computer"), [p] = w.find("piston"), doors = () => w.find("iron_door").filter(d => d.half === "bottom").sort((a, b) => b.z - a.z).map(d => d.open);
  const set = (top, left) => { c.outputs = { top, left }; w.updateRedstone(); return [!!p.extended, ...doors()]; };
  assert.deepEqual(set(0, 0), [false, true, false]);
  assert.deepEqual(set(0, 15), [false, true, false], "the left wire alone has no power to give");
  assert.deepEqual(set(0, 0), [false, true, false]);
  assert.deepEqual(set(15, 0), [false, false, false], "powered, but it hasn't noticed");
  assert.deepEqual(set(15, 15), [true, false, true]);
  assert.deepEqual(set(0, 15), [true, true, true]);
  assert.ok(visible(w, level13, w.find("chest")[0]) > 5);
  assert.deepEqual(set(0, 0), [false, true, false]);
});

test("level 13: solved from the prompt", async () => {
  assert.deepEqual((await solve(level13, 'rs.setOutput("top", true) sleep(0.5) rs.setOutput("left", true) sleep(0.5) rs.setOutput("top", false) sleep(0.3)')).result, WON);
});

// ---- 14 ----
test("level 14: the torch breaks all the sand", async () => {
  const r = await solve(level14, RADIO + 'assert(go("forward") and go("placeDown") and go("back")) rs.setOutput("back", true) sleep(8) assert(go("forward")) for i = 1, 14 do assert(go("up")) end go("select 2") go("drop") sleep(0.5)');
  assert.deepEqual(r.result, WON, r.out);
  assert.equal(r.w.find("sand").length, 0);
  assert.equal(r.w.items.find(i => i.name === "minecraft:sand").count, 10);
  assert.ok(visible(r.w, level14, r.w.find("chest")[0]) > 5);
});

test("level 14: without the torch, or with the turtle in the way, the shaft fills up", async () => {
  const none = await solve(level14, 'rs.setOutput("back", true) sleep(8)');
  assert.deepEqual(none.result, STUCK);
  assert.deepEqual(none.w.find("sand").map(b => b.y).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual((await solve(level14, RADIO + 'go("forward") go("placeDown") rs.setOutput("back", true) sleep(8)')).result, STUCK);
  assert.deepEqual((await solve(level14, RADIO + 'print(go("place"))')).result, STUCK, "a torch on the wall is in the turtle's way");
});

// ---- 15 ----
const BUILD = burn => `
local function find(n) for i = 1, 16 do local d = turtle.getItemDetail(i) if d and d.name == "minecraft:" .. n then turtle.select(i) return true end end end
local x, y, z = -1, 1, 7
local function f(n) for i = 1, n do assert(turtle.forward()) end end
local function X(t) if t == x then return end local r = t > x if r then turtle.turnRight() else turtle.turnLeft() end f(math.abs(t - x)) if r then turtle.turnLeft() else turtle.turnRight() end x = t end
local function Y(t) while y < t do assert(turtle.up()) y = y + 1 end while y > t do assert(turtle.down()) y = y - 1 end end
local function Z(t) while z > t do f(1) z = z - 1 end while z < t do assert(turtle.back()) z = z + 1 end end
Y(8) Z(-1) find("water_bucket") assert(turtle.placeDown()) X(0) find("water_bucket") assert(turtle.placeDown())
Z(1) X(-1) Y(1)
local pool = { {-1,9}, {0,9}, {-2,9}, {-2,10}, {-1,10}, {0,10}, {1,10}, {1,11}, {0,11}, {-1,11}, {-2,11} }
local function fill(n) for i = 1, n do local p = table.remove(pool, 1) Z(p[2]) X(p[1]) Y(1) find("bucket") assert(turtle.placeDown()) end end
for i = 1, ${burn} do fill(1) find("lava_bucket") turtle.refuel() end
local frame = { ${FRAME.map(c => `{${c}}`)} }
for _, n in ipairs { 4, 4, 2 } do fill(n) Y(2) Z(1) for i = 1, n do local p = table.remove(frame, 1) X(p[1]) Y(p[2]) find("lava_bucket") assert(turtle.place()) end Y(2) end
X(0) find("flint_and_steel") print(turtle.place())`;

test("level 15: pour the curtain, burn one bucket, cast ten blocks, and light it", async () => {
  const r = await solve(level15, BUILD(1));
  assert.deepEqual(r.result, WON, r.out);
  assert.equal(r.w.find("obsidian").length, 10);
  assert.equal(r.w.find("nether_portal").length, 6);
});

test("level 15: burning none runs out of fuel, and burning two leaves too little lava", async () => {
  const none = await solve(level15, BUILD(0));
  assert.equal(none.result[0], false);
  assert.equal(none.turtle.fuel, 0);
  assert.equal((await solve(level15, BUILD(2))).result[1], true);
  // Even the shortest way there and back is too far: ten buckets, four at a time, means five crossings of at least six blocks.
  // It also has to climb to the gutter first, and come down again.
  const w = make(level15), [t] = w.find("turtle"), pool = Math.min(...w.find("lava").map(b => b.z));
  const crossing = pool - 1 - 1, gutter = (t.z - 0) + (7 - t.y), back = pool - 1 + 7 - 2;
  assert.ok(gutter + back + 5 * crossing > t.fuel, `${gutter + back + 5 * crossing} moves, ${t.fuel} fuel`);
});

test("level 15: without water, lava is only lava", () => {
  const w = make(level15), t = w.find("turtle")[0];
  w.move(t, -1, 1, 1);
  t.slots[0] = { name: "minecraft:lava_bucket", count: 1 };
  assert.equal(runTurtle(w, t, "place", ["front"]).result[0], true);
  assert.equal(w.get(-1, 1, 0).type, "lava");
});

// ---- 16 ----
// Water goes in first: lava that gets to the hole ahead of it can plug the hole with cobblestone.
const TIDY = keep => ` for i = 1, 16 do local d = turtle.getItemDetail(i) if d and d.name ~= "minecraft:${keep}" then turtle.select(i) turtle.drop() end end for i = 2, 16 do turtle.select(i) if turtle.getItemCount() > 0 then turtle.transferTo(1) end end turtle.select(1) `;
const go = (n, how = "forward") => ` for i = 1, ${n} do while not turtle.${how}() do turtle.dig() end end `;
const CHOP = "turtle.dig() turtle.craft() turtle.refuel() turtle.forward() for i = 1, 3 do turtle.digUp() turtle.up() end turtle.digUp() turtle.craft() turtle.refuel(13)" + go(3, "down") + "turtle.back() turtle.turnRight() turtle.drop() turtle.suck() turtle.suck() ";
const GENERATOR = "turtle.turnRight() turtle.turnRight()" + go(4) + "turtle.turnLeft()" + go(2) + "turtle.select(3) turtle.digDown() turtle.forward() turtle.digDown() turtle.down() turtle.digDown() turtle.up() turtle.forward() turtle.digDown() turtle.forward() turtle.digDown() " + go(3, "back") + "turtle.select(1) turtle.placeDown()" + go(3) + "turtle.select(2) turtle.placeDown() turtle.back() "
  + "turtle.select(5) local n = 0 while n < 12 do if turtle.digDown() then n = n + 1 end sleep(0.2) end" + go(4, "back") + "turtle.turnLeft()" + go(4);
const FURNACE = TIDY("cobblestone") + "for _, i in ipairs { 2, 3, 5, 7, 9, 10, 11 } do turtle.transferTo(i, 1) end print(turtle.craft(1)) turtle.turnLeft() turtle.select(2) print(turtle.place()) turtle.up() turtle.forward() turtle.select(1) print(turtle.dropDown()) turtle.back() turtle.down() ";
const SMELT = 'turtle.turnRight() while turtle.getItemDetail().name ~= "minecraft:oak_planks" do if turtle.getItemCount(1) > 0 then turtle.select(turtle.getSelectedSlot() % 16 + 1) end turtle.suck() end turtle.turnLeft() print(turtle.drop()) sleep(41) turtle.dig() turtle.turnRight()';
const BRICKS = TIDY("stone") + "for _, i in ipairs { 2, 5, 6 } do turtle.transferTo(i, 1) end print(turtle.craft())";
const SHIP = "turtle.turnRight() turtle.turnRight()" + go(1) + "turtle.turnLeft()" + go(13) + "print(turtle.drop())";

test("level 16: from a tree and two buckets to stone bricks", async () => {
  const g = await play(level16), kept = new Set(), steps = () => progress(level16, g.w, kept).map(s => s.done);
  const run = async (code, want) => { const out = await g.run(code, 60000); assert.deepEqual(steps(), want, out + JSON.stringify(g.turtle.slots)); assert.equal(g.stuck(), false); return out; };
  try {
    assert.deepEqual(steps(), [false, false, false, false]);
    await run(CHOP, [false, false, false, false]);
    await run(GENERATOR, [true, false, false, false]);
    assert.ok(g.w.find("lava").some(isSource), "the lava is still there");
    await run(FURNACE, [true, true, false, false]);
    await run(SMELT.replace("turtle.getItemDetail().name", '(turtle.getItemDetail() or {}).name'), [true, true, true, false]);
    await run(BRICKS, [true, true, true, false]);
    await run(SHIP, [true, true, true, true]);
    assert.equal(g.won(), true);
    assert.ok(g.turtle.fuel > 0, "the tree is enough");
  } finally { g.stop(); }
});

test("level 16: spending the lava too soon, or running dry", async () => {
  const burnt = await solve(level16, "turtle.turnRight() turtle.suck() turtle.suck() turtle.select(2) print(turtle.refuel())");
  assert.deepEqual(burnt.result, STUCK, "no more stone can be made");
  assert.deepEqual((await solve(level16, "turtle.dig() print(turtle.refuel()) turtle.forward() for i = 1, 3 do turtle.digUp() turtle.up() end")).result, NOT_YET, "the crafting table and the tree are left");
  const w = make(level16), t = w.find("turtle")[0];
  t.right = null; w.move(t, 3, 5, 3);
  assert.equal(level16.stuck(w), true);
  t.fuel = 1;
  assert.equal(level16.stuck(w), false);
});

test("a turtle works each side of a furnace, and gets back what is inside", () => {
  const w = floor(), t = w.set(0, 3, 0, "turtle", turtleProps({ facing: "east", fuel: 9, left: "minecraft:diamond_pickaxe", slots: { 1: ["minecraft:cobblestone", 2], 2: ["minecraft:oak_planks", 1], 3: ["minecraft:furnace", 1] } }));
  const act = (name, ...args) => runTurtle(w, t, name, args).result[0];
  t.selected = 3; assert.ok(act("place", "down"));
  const f = w.find("furnace")[0];
  t.selected = 1; assert.ok(act("drop", "down", 64));
  t.selected = 2; assert.equal(act("drop", "down", 64), false, "planks don't go in with the cobblestone");
  w.move(t, -1, 2, 0); assert.ok(act("drop", "front", 64));
  assert.deepEqual(f.slots.map(s => s?.name), ["minecraft:cobblestone", "minecraft:oak_planks", undefined]);
  ticks(w, 201);
  assert.equal(act("suck", "front", 64), false, "the fuel is burning, and the result is not at the side");
  w.set(0, 1, 0); w.move(t, 0, 1, 0);
  assert.ok(act("suck", "up", 64));
  assert.equal(t.slots[1].name, "minecraft:stone");
  assert.ok(act("dig", "up"));
  assert.deepEqual(t.slots.filter(Boolean).map(s => s.name).sort(), ["minecraft:cobblestone", "minecraft:furnace", "minecraft:stone"]);
});

test("every level says what to do, points at something, and starts with its last step undone", async () => {
  for (let i = 1; i <= 16; i++) {
    const l = (await import(`../src/levels/level${i}.js`)).default, w = make(l), steps = progress(l, w, new Set()), at = targetOf(l, w, new Set());
    assert.ok(steps.length && steps.every(s => s.text && !s.done), `${l.title}: ${JSON.stringify(steps)}`);
    assert.ok([at?.x, at?.y, at?.z].every(Number.isFinite), `${l.title}: a target`);
    for (const c of w.find("chest").filter(c => c.goal)) { c.opened = true; assert.equal(progress(l, w, new Set()).at(-1).done, true, l.title); }
  }
});

// ---- The world's own rules ----
const floor = () => { const w = new World(); w.fill([-12, 0, -12], [12, 0, 12], "stone"); return w; };

test("water reaches 7 blocks and lava 3, and both dry up", () => {
  for (const [fluid, far] of [["water", 7], ["lava", 3]]) {
    const w = floor();
    w.set(0, 1, 0, fluid, { level: 0 });
    settleFluids(w);
    assert.equal(Math.max(...w.find(fluid).map(b => b.x)), far);
    assert.ok(w.find(fluid).every(b => Math.abs(b.x) + Math.abs(b.z) <= far));
    w.set(0, 1, 0);
    settleFluids(w);
    assert.equal(w.find(fluid).length, 0);
  }
});

test("water heads for the nearest drop, and two sources make a third", () => {
  const w = floor();
  w.set(3, 0, 0);
  w.set(0, 1, 0, "water", { level: 0 });
  settleFluids(w);
  assert.ok(w.get(1, 1, 0) && !w.get(-1, 1, 0) && !w.get(0, 1, 1));
  const v = floor();
  for (const x of [-1, 1]) v.set(x, 1, 0, "water", { level: 0 });
  settleFluids(v);
  assert.ok(isSource(v.get(0, 1, 0)));
});

test("lava and water make obsidian, cobblestone or stone", () => {
  const at = (lava, water) => { const w = floor(); w.fill([-3, 1, -3], [3, 3, 3], "stone"); w.fill([0, 1, 0], [0, 3, 0], null); w.set(1, 2, 0); w.set(...lava, "lava", { level: 0 }); w.set(...water, "water", { level: 0 }); settleFluids(w); return (...c) => w.get(...c)?.type; };
  assert.equal(at([1, 2, 0], [0, 2, 0])(1, 2, 0), "obsidian");
  assert.equal(at([0, 1, 0], [0, 2, 0])(0, 1, 0), "obsidian", "from above");
  assert.equal(at([0, 3, 0], [0, 1, 0])(0, 1, 0), "stone", "lava falling into water");
});

test("sand falls, and breaks on a torch", () => {
  for (const [thing, left] of [[null, 3], ["torch", 0], ["grass_tuft", 3]]) {
    const w = floor();
    if (thing) w.set(0, 1, 0, thing);
    w.fill([0, 4, 0], [0, 6, 0], "sand");
    ticks(w, 40);
    assert.equal(w.find("sand").length, left, String(thing));
  }
});

test("pistons push up to 12 blocks, and never obsidian or chests", () => {
  for (const [n, extra, moves] of [[12, null, true], [13, null, false], [2, "obsidian", false], [2, "chest", false]]) {
    const w = new World();
    w.set(0, 0, 0, "piston", { facing: "east" });
    for (let i = 1; i <= n; i++) w.set(i, 0, 0, "stone");
    if (extra) w.set(n + 1, 0, 0, extra, extra === "chest" ? { slots: slotsOf("chest") } : {});
    w.updateRedstone();
    w.set(-1, 0, 0, "redstone_block");
    w.updateRedstone();
    assert.equal(!!w.find("piston")[0].extended, moves, `${n} ${extra}`);
    if (!moves) continue;
    w.set(-1, 0, 0); w.updateRedstone();
    assert.equal(w.get(1, 0, 0).type, "stone", "a sticky piston pulls back");
    assert.equal(w.get(2, 0, 0), undefined);
  }
});

test("turtles pass items to and from chests, and through water", () => {
  const w = floor();
  const t = w.set(0, 1, 0, "turtle", turtleProps({ facing: "east", fuel: 9, slots: { 1: ["minecraft:stick", 5] } })), chest = w.set(1, 1, 0, "chest", { slots: slotsOf("chest") });
  assert.equal(runTurtle(w, t, "drop", ["front", 3]).result[0], true);
  assert.deepEqual(chest.slots[0], { name: "minecraft:stick", count: 3 });
  assert.equal(runTurtle(w, t, "suck", ["front", 64]).result[0], true);
  assert.equal(t.slots[0].count, 5);
  w.set(0, 2, 0, "water", { level: 0 });
  assert.equal(runTurtle(w, t, "detect", ["up"]).result[0], false);
  runTurtle(w, t, "up", []); runTurtle(w, t, "up", []);
  assert.ok(isSource(w.get(0, 2, 0)), "still water closes behind it");
});
