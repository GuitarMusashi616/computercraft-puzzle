// Everything that happens in the world by itself, 20 times a second: water and lava, falling sand, furnaces,
// hoppers, dispensers, and items adrift in water.
import { BLOCKS, DIRS } from "./blocks.js";
import { ITEMS } from "./items.js";
import { insert, remove } from "./inventory.js";

const SIDEWAYS = ["north", "south", "west", "east"].map(d => DIRS[d]);
// How often each fluid moves in ticks, how much it thins with every block, and how far it looks for a way down.
const FLUIDS = { water: { every: 5, thins: 1, looks: 4 }, lava: { every: 30, thins: 2, looks: 2 } };

// ---- Fluids. `level` is 0 for a source, and counts up to 7 as it thins. Water with water above it is `falling`. ----

/** Kelp always stands in a water source. */
export const isWet = b => b?.type === "water" || b?.type === "kelp";
const holds = (b, fluid) => fluid === "water" ? isWet(b) : b?.type === fluid;
export const isSource = b => b?.type === "kelp" || (b?.type === "water" || b?.type === "lava") && !b.level && !b.falling;
const amount = b => b.falling || isSource(b) ? 8 : 8 - b.level;
const gives = b => !b || !!BLOCKS[b.type].flimsy; // Fluids wash these away.

/** What a cell should hold, going by the cells around it: the properties of a fluid block, or null. */
function wanted(w, fluid, x, y, z) {
  let most = 0, sources = 0;
  for (const [dx, , dz] of SIDEWAYS) {
    const n = w.get(x + dx, y, z + dz);
    if (!holds(n, fluid)) continue;
    if (isSource(n)) sources++;
    most = Math.max(most, amount(n));
  }
  const below = w.get(x, y - 1, z);
  if (fluid === "water" && sources >= 2 && below && (BLOCKS[below.type].solid || isWet(below) && isSource(below))) return { level: 0 };
  if (holds(w.get(x, y + 1, z), fluid)) return { level: 0, falling: true };
  const left = most - FLUIDS[fluid].thins;
  return left > 0 ? { level: 8 - left } : null;
}

function flowInto(w, fluid, x, y, z, props) {
  const there = w.get(x, y, z);
  if (there) w.break(there);
  w.set(x, y, z, fluid, props);
}

/** How many steps from here to the nearest drop. */
function slope(w, fluid, x, y, z, steps, from) {
  const below = w.get(x, y - 1, z);
  if (gives(below) || holds(below, fluid)) return steps;
  let best = Infinity;
  if (steps < FLUIDS[fluid].looks) for (const [dx, , dz] of SIDEWAYS) {
    if (from && dx === -from[0] && dz === -from[2]) continue;
    const n = w.get(x + dx, y, z + dz);
    if (gives(n) || holds(n, fluid) && !isSource(n)) best = Math.min(best, slope(w, fluid, x + dx, y, z + dz, steps + 1, [dx, 0, dz]));
  }
  return best;
}

function spread(w, fluid, b) {
  const { x, y, z } = b, below = w.get(x, y - 1, z);
  if (gives(below)) {
    if (y - 1 < w.bounds.min[1]) return false; // It pours out of the world.
    flowInto(w, fluid, x, y - 1, z, { level: 0, falling: true });
    return true;
  }
  if (fluid === "lava" && below.type === "water") { w.set(x, y - 1, z, "stone"); return true; }
  if (!isSource(b) && holds(below, fluid)) return false;
  const left = amount(b) - FLUIDS[fluid].thins;
  if (left <= 0) return false;
  // It makes for the nearest drop. If there is none in reach, it goes every way it can.
  const ways = SIDEWAYS.map(([dx, , dz]) => ({ at: [x + dx, y, z + dz], n: w.get(x + dx, y, z + dz), d: [dx, 0, dz] }))
    .filter(({ n }) => gives(n) || holds(n, fluid) && !isSource(n))
    .map(o => ({ ...o, steps: slope(w, fluid, ...o.at, 0, o.d) }));
  const nearest = Math.min(...ways.map(o => o.steps));
  let changed = false;
  for (const { at, n, steps } of ways) if (steps === nearest && gives(n)) {
    flowInto(w, fluid, ...at, wanted(w, fluid, ...at) ?? { level: 8 - left });
    changed = true;
  }
  return changed;
}

/** Move a fluid on by one step. */
function flow(w, fluid) {
  let changed = false;
  const cells = [...w.blocks.values()].filter(b => holds(b, fluid));
  const updates = cells.filter(b => !isSource(b)).map(b => [b, wanted(w, fluid, b.x, b.y, b.z)]);
  for (const [b, to] of updates) {
    if (!to) w.set(b.x, b.y, b.z);
    else if (to.level === b.level && !!to.falling === !!b.falling) continue;
    else { b.level = to.level; b.falling = !!to.falling; }
    changed = true;
  }
  for (const b of cells) if (w.get(b.x, b.y, b.z) === b && spread(w, fluid, b)) changed = true;
  return changed;
}

/** Lava with water against its top or sides hardens: a source to obsidian, and anything thinner to cobblestone. */
export function harden(w) {
  let changed = false;
  for (const b of w.find("lava")) {
    if (!Object.entries(DIRS).some(([d, [dx, dy, dz]]) => d !== "down" && isWet(w.get(b.x + dx, b.y + dy, b.z + dz)))) continue;
    w.set(b.x, b.y, b.z, isSource(b) ? "obsidian" : "cobble");
    changed = true;
  }
  return changed;
}

/** Let the fluids in a new level come to rest. */
export function settleFluids(w) {
  for (let i = 0; i < 100; i++) if (![flow(w, "water"), flow(w, "lava"), harden(w)].some(Boolean)) return;
}

/** Whether soul sand is sending bubbles up through this block. */
export function bubbles(w, b) {
  if (b.type !== "water") return false;
  for (let y = b.y; ; y--) {
    const n = w.get(b.x, y, b.z);
    if (n?.type === "soul_sand") return true;
    if (n?.type !== "water" || !isSource(n)) return false;
  }
}

// ---- Falling blocks ----

/** Drop unsupported sand by a block. It breaks if something small, like a torch, is in the space where it lands. */
function fall(w) {
  let changed = false;
  for (const b of w.find("sand").sort((a, b) => a.y - b.y)) {
    const open = n => gives(n) || n.type === "water" || n.type === "lava";
    let y = b.y - 1, there = w.get(b.x, y, b.z);
    if (!open(there)) continue;
    changed = true;
    // Pass through anything small on the way down.
    while (there && gives(there) && !BLOCKS[there.type].replaceable && open(w.get(b.x, y - 1, b.z)) && y > w.bounds.min[1]) there = w.get(b.x, --y, b.z);
    if (y < w.bounds.min[1]) w.set(b.x, b.y, b.z);
    else if (there && gives(there) && !BLOCKS[there.type].replaceable) { w.set(b.x, b.y, b.z); w.dropItem("minecraft:sand", 1, b.x, y, b.z); }
    else w.move(b, b.x, y, b.z);
  }
  return changed;
}

// ---- Machines ----

const SMELT_TIME = 200;

function smelt(b) {
  const [input, , output] = b.slots, makes = input && ITEMS[input.name].smelts, wasLit = b.burn > 0;
  const ready = !!makes && (!output || output.name === makes && output.count < 64);
  if (b.burn > 0) b.burn--;
  const fuel = b.slots[1];
  if (!b.burn && ready && fuel && ITEMS[fuel.name].burns) {
    b.burn = ITEMS[fuel.name].burns;
    remove(b, 1, 1);
    if (fuel.name === "minecraft:lava_bucket") b.slots[1] = { name: "minecraft:bucket", count: 1 };
  }
  if (b.burn > 0 && ready) {
    if (++b.cook === SMELT_TIME) {
      b.cook = 0;
      // A drying sponge wrings itself out into a bucket, if there is one where the fuel goes.
      if (input.name === "minecraft:wet_sponge" && b.slots[1]?.name === "minecraft:bucket") b.slots[1] = { name: "minecraft:water_bucket", count: 1 };
      remove(b, 0, 1);
      b.slots[2] = { name: makes, count: (output?.count ?? 0) + 1 };
    }
  } else b.cook = ready && b.cook > 0 ? Math.max(0, b.cook - 2) : 0;
  b.lit = b.burn > 0;
  return b.lit !== wasLit;
}

/** Ticks of smelting left to do for the item in a furnace, and ticks of fire left to do it with. */
export const cooking = b => ({ done: b.cook, fire: Math.max(0, b.burn - 1) });
export const SMELTING = SMELT_TIME;

/** Empty a bucket into a space, or fill it from a source. Returns the bucket afterwards, or undefined if nothing happened. */
export function useBucket(w, name, x, y, z) {
  const there = w.get(x, y, z);
  if (name === "minecraft:bucket") {
    if (!there || there.type === "kelp" || !isSource(there)) return;
    w.set(x, y, z);
    return `minecraft:${there.type}_bucket`;
  }
  if (there && !BLOCKS[there.type].flimsy && there.type !== "water" && there.type !== "lava") return;
  if (there && BLOCKS[there.type].flimsy) w.break(there);
  w.set(x, y, z, name === "minecraft:water_bucket" ? "water" : "lava", { level: 0 });
  harden(w);
  return "minecraft:bucket";
}

function dispense(w, b) {
  const full = b.slots.flatMap((s, i) => s ? [i] : []);
  if (!full.length) return false;
  const i = full[Math.random() * full.length | 0], { name } = b.slots[i], [dx, dy, dz] = DIRS[b.facing], at = [b.x + dx, b.y + dy, b.z + dz];
  if (/bucket$/.test(name)) {
    const after = useBucket(w, name, ...at);
    if (after) { remove(b, i, 1); if (!insert(b, after, 1)) w.dropItem(after, 1, ...at); }
    return !!after;
  }
  const there = w.get(...at);
  if (there && BLOCKS[there.type].solid) return false;
  remove(b, i, 1);
  w.dropItem(name, 1, ...at);
  return true;
}

/** A hopper takes in what lies on top of it, and passes it to the container below. */
function hop(w, b) {
  let changed = false;
  const below = w.get(b.x, b.y - 1, b.z), i = b.slots.findIndex(Boolean);
  if (below?.slots && i >= 0 && insert(below, b.slots[i].name, 1)) { remove(b, i, 1); changed = true; }
  for (const item of w.items.filter(i => i.x === b.x && i.y === b.y + 1 && i.z === b.z)) {
    item.count -= insert(b, item.name, item.count);
    if (item.count <= 0) w.items.splice(w.items.indexOf(item), 1);
    changed = true;
  }
  return changed;
}

/** Items drift with flowing water, sink in falling water, and float up through still water. */
function drift(w) {
  let changed = false;
  for (const i of [...w.items]) {
    const b = w.get(i.x, i.y, i.z), at = dirs => dirs.map(([dx, dy, dz]) => [i.x + dx, i.y + dy, i.z + dz]);
    const gone = () => { w.items.splice(w.items.indexOf(i), 1); changed = true; };
    if (b?.type === "lava") { gone(); continue; }
    const go = ([x, y, z]) => { Object.assign(i, { x, y, z, dropped: undefined }); changed = true; };
    if (isWet(b) && !b.falling) {
      const lower = at(SIDEWAYS).find(p => { const n = w.get(...p); return n?.type === "water" && !isSource(n) && (n.falling || amount(n) < amount(b)); });
      const [up] = at([DIRS.up]), above = w.get(...up);
      if (lower) go(lower); else if (isWet(above) && !above.falling) go(up);
      continue;
    }
    const [down] = at([DIRS.down]), below = w.get(...down);
    if (!below || BLOCKS[below.type].flimsy || isWet(below) || below.type === "lava") { if (down[1] < w.bounds.min[1]) gone(); else go(down); }
  }
  return changed;
}

/** One twentieth of a second. Returns whether there is anything new to see. */
export function tick(w) {
  const t = w.time = (w.time ?? 0) + 1;
  let blocks = false, other = false;
  for (const [fluid, { every }] of Object.entries(FLUIDS)) if (t % every === 0 && flow(w, fluid)) blocks = true;
  if (harden(w)) blocks = true;
  if (t % 2 === 0 && fall(w)) blocks = true;
  if (t % 3 === 0 && w.items.length && drift(w)) other = true;
  for (const b of w.find("furnace")) if (smelt(b)) other = true;
  for (const b of w.find("dispenser")) if (b.fires === t) { b.fires = undefined; if (dispense(w, b)) blocks = true; }
  if (t % 8 === 0) for (const b of w.find("hopper")) if (hop(w, b)) other = true;
  if (blocks) w.dirty = true;
  return blocks || other;
}

// ---- Pistons ----

const PUSH_LIMIT = 12;
const fixed = b => !!b.slots || !BLOCKS[b.type].solid && b.type !== "glass" || ["obsidian", "computer", "drive", "wired_modem", "piston_head"].includes(b.type) || b.type === "piston" && b.extended;

/** Push out or pull back. Returns false if something is in the way. */
export function movePiston(w, b, extend) {
  const [dx, dy, dz] = DIRS[b.facing], at = n => [b.x + dx * n, b.y + dy * n, b.z + dz * n];
  if (extend) {
    const row = [];
    let n = 1, next;
    for (; (next = w.get(...at(n))) && !BLOCKS[next.type].flimsy && next.type !== "water" && next.type !== "lava"; n++) {
      if (fixed(next) || row.length === PUSH_LIMIT) return false;
      row.push(next);
    }
    if (next && BLOCKS[next.type].flimsy) w.break(next);
    for (const r of row.reverse()) w.move(r, r.x + dx, r.y + dy, r.z + dz);
    w.set(...at(1), "piston_head", { facing: b.facing });
  } else {
    w.set(...at(1));
    const held = w.get(...at(2));
    if (held && !BLOCKS[held.type].flimsy && held.type !== "water" && held.type !== "lava" && !fixed(held)) w.move(held, ...at(1));
  }
  b.extended = extend;
  w.dirty = true;
  return true;
}

// ---- Nether portals ----

/** Light the obsidian frame around a space, if there is one. The corners do not matter. */
export function lightPortal(w, x, y, z) {
  const stone = (...p) => w.get(...p)?.type === "obsidian", open = (...p) => { const b = w.get(...p); return !b || !!BLOCKS[b.type].flimsy; };
  for (const [dx, dz, facing] of [[1, 0, "south"], [0, 1, "east"]]) {
    let low = y, left = 0, width = 0, height = 0;
    while (open(x, low - 1, z) && y - low < 21) low--;
    while (open(x + dx * (left - 1), low, z + dz * (left - 1)) && left > -21) left--;
    const at = (i, j) => [x + dx * (left + i), low + j, z + dz * (left + i)];
    while (width < 22 && open(...at(width, 0))) width++;
    while (height < 22 && open(...at(0, height))) height++;
    if (width < 2 || width > 21 || height < 3 || height > 21) continue;
    const across = Array.from({ length: width }, (_, i) => i), up = Array.from({ length: height }, (_, j) => j);
    if (!across.every(i => stone(...at(i, -1)) && stone(...at(i, height)) && up.every(j => open(...at(i, j))))) continue;
    if (!up.every(j => stone(...at(-1, j)) && stone(...at(width, j)))) continue;
    for (const i of across) for (const j of up) w.set(...at(i, j), "nether_portal", { facing });
    return true;
  }
  return false;
}

