// Blocks that hold items. Their `slots` are an array of { name, count } or null, like a turtle's.
import { ITEMS, stackSize } from "./items.js";

export const SIZES = { chest: 27, furnace: 3, dropper: 9, dispenser: 9, hopper: 5 };

/** The slots of a new container. `items` maps slot numbers to [name, count]. */
export const slotsOf = (type, items = {}) => Array.from({ length: SIZES[type] }, (_, i) => items[i + 1] ? { name: items[i + 1][0], count: items[i + 1][1] } : null);

/** Whether a slot takes an item. A furnace smelts anything it is given (or tries to), only burns fuel, and nothing can be put in its result. */
function accepts(b, i, name) {
  if (b.type !== "furnace") return true;
  return i === 0 || i === 1 && (!!ITEMS[name].burns || name === "minecraft:bucket");
}

/** The slots a turtle can use, counted from 0, when the container is `dir` of it. A furnace has a different one for each side: what it smelts at the top, fuel at the sides, and the result underneath. */
export const faceSlots = (b, dir) => b.type !== "furnace" ? b.slots.map((_, i) => i) : dir === "down" ? [0] : dir === "up" ? [2] : [1];

/** Put items in, filling up matching stacks along the way. `only` limits it to one slot, counted from 0. Returns how many went in. */
export function insert(b, name, count, only) {
  const order = only === undefined ? b.slots.map((_, i) => i) : [only];
  let left = count;
  for (const wantEmpty of only === undefined ? [false, true] : [null]) for (const i of order) {
    const s = b.slots[i];
    if (left <= 0 || !accepts(b, i, name) || s && s.name !== name || wantEmpty !== null && wantEmpty === !!s) continue;
    const n = Math.min(left, stackSize(name) - (s?.count ?? 0));
    if (n > 0) { b.slots[i] = { name, count: (s?.count ?? 0) + n }; left -= n; }
  }
  return count - left;
}

export function remove(b, i, count) {
  const s = b.slots[i];
  s.count -= count;
  if (s.count <= 0) b.slots[i] = null;
}

/** What a comparator makes of a container: 0 if it is empty, or 1 to 15 for how full it is. An item that does not stack fills its slot. */
export function fullness(b) {
  if (!b.slots.some(Boolean)) return 0;
  return Math.floor(1 + 14 * b.slots.reduce((n, s) => n + (s ? s.count / stackSize(s.name) : 0), 0) / b.slots.length);
}

/** How many of an item there are, in every container, turtle and heap on the ground. */
export function countItem(w, name) {
  const slots = [...w.blocks.values()].flatMap(b => b.slots ?? []);
  return [...slots, ...w.items].reduce((n, s) => n + (s?.name === name ? s.count : 0), 0);
}

/** Say what is inside, for a player who looks. */
export function contents(b) {
  const totals = new Map();
  for (const s of b.slots) if (s) totals.set(s.name, (totals.get(s.name) ?? 0) + s.count);
  return totals.size ? [...totals].map(([name, n]) => `${n} ${ITEMS[name].title}`).join(", ") : "Empty";
}
