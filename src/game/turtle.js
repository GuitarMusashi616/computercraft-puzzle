// What turtles do in the world. The turtle's Lua program runs in its computer; each command it gives ends up here.
import { BLOCKS, DIRS, OPPOSITE, CLOCKWISE, blockName, blockDrop } from "./blocks.js";
import { ITEMS, stackSize, findRecipe } from "./items.js";
import { insert, remove, faceSlots, slotsOf } from "./inventory.js";
import { isWet, isSource, useBucket, lightPortal } from "./sim.js";

const TICK = 50;
const FUEL_LIMIT = 20000;
// The slots of the 3x3 crafting grid, out of the 4x4 inventory
const GRID = [0, 1, 2, 4, 5, 6, 8, 9, 10];
const CRAFTING_TABLE = "minecraft:crafting_table";

/** The properties of a turtle block. `slots` maps slot numbers to [name, count]. */
export function turtleProps({ facing, fuel = 0, slots = {}, left = null, right = null, id = 0, ...more }) {
  return {
    facing, fuel, left, right, selected: 1, id, ...more,
    slots: Array.from({ length: 16 }, (_, i) => slots[i + 1] ? { name: slots[i + 1][0], count: slots[i + 1][1] } : null),
  };
}

/** What the turtle's own computer knows without asking the world. */
export const turtleState = t => ({ fuel: t.fuel, fuelLimit: FUEL_LIMIT, selected: t.selected, left: t.left, right: t.right, slots: t.slots.map(s => s ? { ...s } : false), limits: t.slots.map(s => s ? stackSize(s.name) : 64) });

/** Put items away, starting at the selected slot. Returns how many did not fit. */
function store(t, name, count) {
  const order = t.slots.map((_, i) => (t.selected - 1 + i) % 16), max = stackSize(name);
  for (const wantEmpty of [false, true]) for (const i of order) {
    if (count === 0) return 0;
    const s = t.slots[i];
    if (wantEmpty ? s : s?.name !== name) continue;
    const n = Math.min(count, max - (s?.count ?? 0));
    if (n > 0) { t.slots[i] = { name, count: (s?.count ?? 0) + n }; count -= n; }
  }
  return count;
}

function take(t, slot, count) {
  const s = t.slots[slot - 1];
  s.count -= count;
  if (s.count <= 0) t.slots[slot - 1] = null;
}

/**
 * Carry out one command. Returns { result, ms, effect }: what the program is told, how long it takes, and
 * what to show for it.
 */
export function runTurtle(world, t, name, args) {
  const ok = (ms, effect) => ({ result: [true], ms, effect });
  const fail = why => ({ result: [false, why], ms: TICK });
  const slot = () => t.slots[t.selected - 1];
  const dirOf = where => where === "up" || where === "down" ? where : t.facing;
  const at = dir => DIRS[dir].map((d, i) => [t.x, t.y, t.z][i] + d);

  const move = dir => {
    const to = at(dir), there = world.get(...to), { min, max } = world.bounds;
    if (to[1] < min[1]) return fail("Too low to move");
    if (to[1] > max[1]) return fail("Too high to move");
    if (to.some((v, i) => v < min[i] || v > max[i])) return fail("Cannot leave the world");
    const wet = there?.type === "water", source = wet && isSource(there);
    if (there && !wet && there.type !== "lava" && there.type !== "grass_tuft") return fail("Movement obstructed");
    if (t.fuel < 1) return fail("Out of fuel");
    t.fuel--;
    const from = [t.x, t.y, t.z], { inSource } = t;
    world.move(t, ...to);
    // Still water closes over again once the turtle has left it.
    if (inSource) world.set(...from, "water", { level: 0 });
    t.inSource = source;
    return ok(8 * TICK, "move");
  };
  const turn = facing => { t.facing = facing; return ok(8 * TICK, "turn"); };
  const equip = side => {
    const item = slot(), old = t[side];
    if (item && !ITEMS[item.name].upgrade) return fail("Not a valid upgrade");
    if (item) take(t, t.selected, 1);
    if (old && store(t, old, 1)) { if (item) store(t, item.name, 1); return fail("Not enough space to remove upgrade"); }
    t[side] = item?.name ?? null;
    return ok(3 * TICK, "equip");
  };

  switch (name) {
    case "forward": return move(t.facing);
    case "back": return move(OPPOSITE[t.facing]);
    case "up": case "down": return move(name);
    case "turnRight": return turn(CLOCKWISE[t.facing]);
    case "turnLeft": return turn(OPPOSITE[CLOCKWISE[t.facing]]);
    case "select": t.selected = args[0]; return ok(0);
    case "equipLeft": return equip("left");
    case "equipRight": return equip("right");

    case "dig": {
      const [where, side] = args, tools = side ? [t[side]] : [t.left, t.right];
      if (!tools.some(x => x && ITEMS[x].digs)) return fail("No tool to dig with");
      const dir = dirOf(where), b = world.get(...at(dir));
      if (!b || b.type === "water" || b.type === "lava") return fail("Nothing to dig here");
      if (b.unbreakable) return fail("Cannot break unbreakable block");
      const drop = blockDrop(b);
      world.break(b);
      // A furnace gives up what is inside it too.
      if (b.type === "furnace") for (const s of b.slots) if (s) { const rest = store(t, s.name, s.count); if (rest) world.dropItem(s.name, rest, b.x, b.y, b.z); }
      if (drop) { const rest = store(t, drop, 1); if (rest) world.dropItem(drop, rest, b.x, b.y, b.z); }
      return ok(8 * TICK, "dig");
    }
    case "place": {
      const item = slot(), pos = at(dirOf(args[0])), there = world.get(...pos);
      if (!item) return fail("No items to place");
      const placed = () => ok(8 * TICK, "place"), wet = isWet(there);
      if (/bucket$/.test(item.name)) {
        const after = useBucket(world, item.name, ...pos);
        if (!after) return fail(item.name === "minecraft:bucket" ? "Cannot place item here" : "Cannot place block here");
        const i = t.selected - 1;
        take(t, t.selected, 1);
        if (!t.slots[i]) t.slots[i] = { name: after, count: 1 }; else if (store(t, after, 1)) world.dropItem(after, 1, ...at(t.facing));
        return { ...placed(), effect: "splash" };
      }
      if (item.name === "minecraft:bone_meal") {
        if (there?.type !== "kelp") return fail("Cannot place item here");
        let y = there.y;
        while (world.get(there.x, y, there.z)?.type === "kelp") y++;
        if (world.get(there.x, y, there.z)?.type !== "water") return fail("Cannot place item here");
        world.set(there.x, y, there.z, "kelp");
        take(t, t.selected, 1);
        return placed();
      }
      if (item.name === "minecraft:kelp") {
        const below = world.get(pos[0], pos[1] - 1, pos[2]);
        if (there?.type !== "water" || !isSource(there) && !there.falling || !below || !BLOCKS[below.type].solid && below.type !== "kelp") return fail("Cannot place block here");
        world.set(...pos, "kelp");
        take(t, t.selected, 1);
        return placed();
      }
      if (item.name === "minecraft:flint_and_steel") return !there && lightPortal(world, ...pos) ? { ...placed(), effect: "portal" } : fail("Cannot place item here");
      if (item.name === "minecraft:torch") {
        const solid = (dx, dy, dz) => { const b = world.get(pos[0] + dx, pos[1] + dy, pos[2] + dz); return !!b && !!BLOCKS[b.type].solid; };
        const wall = Object.keys(CLOCKWISE).find(d => solid(...DIRS[OPPOSITE[d]]));
        if (there && there.type !== "grass_tuft" || !solid(0, -1, 0) && !wall) return fail("Cannot place block here");
        world.set(...pos, "torch", solid(0, -1, 0) ? {} : { facing: wall });
        take(t, t.selected, 1);
        return placed();
      }
      if (there && there.type !== "grass_tuft" && there.type !== "lava" && !(wet && there.type !== "kelp")) return fail("Cannot place block here");
      if (!ITEMS[item.name].places) return fail("Cannot place item here");
      world.set(...pos, ITEMS[item.name].places, item.name === "minecraft:furnace" ? { facing: OPPOSITE[t.facing], slots: slotsOf("furnace"), burn: 0, cook: 0 } : {});
      take(t, t.selected, 1);
      return ok(8 * TICK, "place");
    }
    case "detect": { const b = world.get(...at(dirOf(args[0]))); return { result: [!!b && b.type !== "water" && b.type !== "lava"], ms: TICK }; }
    case "compare": { const b = world.get(...at(dirOf(args[0]))), item = slot(); return { result: [b ? !!item && blockName(b) === item.name : !item], ms: TICK }; }
    case "inspect": {
      const b = world.get(...at(dirOf(args[0])));
      return { result: b ? [true, { name: blockName(b), state: b.type === "water" || b.type === "lava" ? { level: b.falling ? 8 : b.level ?? 0 } : {}, tags: {} }] : [false, "No block to inspect"], ms: TICK };
    }
    case "attack": return fail(t.left && ITEMS[t.left].digs || t.right && ITEMS[t.right].digs ? "Nothing to attack here" : "No tool to attack with");

    case "drop": {
      const item = slot(), pos = at(dirOf(args[0]));
      if (!item) return fail("No items to drop");
      const count = Math.min(args[1], item.count), there = world.get(...pos);
      if (count === 0) return ok(TICK);
      if (there?.slots && there.type !== "turtle") {
        const n = there.type === "furnace" ? insert(there, item.name, count, faceSlots(there, dirOf(args[0]))[0]) : insert(there, item.name, count);
        if (!n) return fail("No space for items");
        take(t, t.selected, n);
        return ok(6 * TICK, "drop");
      }
      if (there && !BLOCKS[there.type].flimsy && !isWet(there) && there.type !== "lava") return fail("No space for items");
      const itemName = item.name;
      take(t, t.selected, count);
      const landed = world.dropItem(itemName, count, ...pos);
      return { ...ok(6 * TICK, landed ? "drop" : "lost"), landed };
    }
    case "suck": {
      const pos = at(dirOf(args[0])), box = world.get(...pos);
      if (box?.slots && box.type !== "turtle") {
        const i = faceSlots(box, dirOf(args[0])).find(i => box.slots[i]);
        if (i === undefined) return fail("No items to take");
        const { name: found, count } = box.slots[i], n = Math.min(args[1], count), moved = n - store(t, found, n);
        if (n > 0 && !moved) return fail("No space for items");
        if (moved) remove(box, i, moved);
        return ok(4 * TICK, "suck");
      }
      const item = world.items.find(i => i.x === pos[0] && i.y === pos[1] && i.z === pos[2]);
      if (!item) return fail("No items to take");
      const want = Math.min(args[1], item.count), rest = store(t, item.name, want);
      if (want > 0 && rest === want) return fail("No space for items");
      item.count -= want - rest;
      if (item.count <= 0) world.items.splice(world.items.indexOf(item), 1);
      return ok(4 * TICK, "suck");
    }

    case "refuel": {
      const item = slot();
      if (!item) return fail("No items to combust");
      const each = ITEMS[item.name].fuel;
      if (!each) return fail("Items not combustible");
      const count = Math.min(args[0], item.count);
      if (count === 0) return ok(0);
      const lava = item.name === "minecraft:lava_bucket";
      take(t, t.selected, count);
      if (lava) t.slots[t.selected - 1] = { name: "minecraft:bucket", count: 1 };
      t.fuel = Math.min(FUEL_LIMIT, t.fuel + each * count);
      return ok(4 * TICK, "refuel");
    }
    case "transferTo": {
      const [to, limit] = args, item = slot(), other = t.slots[to - 1];
      if (!item || to === t.selected) return ok(0);
      if (other && other.name !== item.name) return fail("No space for items");
      const n = Math.min(limit, item.count, stackSize(item.name) - (other?.count ?? 0));
      if (n <= 0) return limit <= 0 ? ok(0) : fail("No space for items");
      t.slots[to - 1] = { name: item.name, count: (other?.count ?? 0) + n };
      take(t, t.selected, n);
      return ok(TICK);
    }
    case "craft": {
      if (t.left !== CRAFTING_TABLE && t.right !== CRAFTING_TABLE) return fail("No crafting table equipped");
      // Nothing may be left outside the grid.
      const recipe = t.slots.some((s, i) => s && !GRID.includes(i)) ? undefined : findRecipe(GRID.map(i => t.slots[i]?.name));
      if (!recipe) return fail("No matching recipes");
      const times = Math.min(args[0], ...GRID.filter(i => t.slots[i]).map(i => t.slots[i].count));
      if (times === 0) return ok(0);
      for (const i of GRID) if (t.slots[i]) take(t, i + 1, times);
      const rest = store(t, recipe.gives, recipe.count * times);
      if (rest) world.dropItem(recipe.gives, rest, ...at(t.facing));
      return ok(4 * TICK, "craft");
    }
  }
  return fail("Unknown command");
}
