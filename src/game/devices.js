// What computers can reach beyond their own case: peripherals beside them or along a cable, disks and radio.
// The Lua side is in rom/apis/peripheral.lua.
import { DIRS } from "./blocks.js";
import { ITEMS, stackSize } from "./items.js";
import { SIZES, insert, remove } from "./inventory.js";
import { World } from "./world.js";

const SIDES = ["bottom", "top", "back", "front", "right", "left"];
export const MODEM = "computercraft:wireless_modem_normal";
const INVENTORY = ["size", "list", "getItemDetail", "getItemLimit", "pushItems", "pullItems"];
const KINDS = {
  drive: { types: ["drive"], methods: ["isDiskPresent", "hasData", "getMountPath", "getDiskLabel", "getDiskID"] },
  computer: { types: ["computer"], methods: ["turnOn", "shutdown", "reboot", "isOn", "getID", "getLabel"] },
};
KINDS.turtle = { ...KINDS.computer, types: ["turtle"] };
for (const type of Object.keys(SIZES)) KINDS[type] = { types: ["minecraft:" + type, "inventory"], methods: INVENTORY };

const isWired = b => b?.type === "wired_modem" || b?.type === "cable";
const around = (w, b) => Object.values(DIRS).map(([dx, dy, dz]) => w.get(b.x + dx, b.y + dy, b.z + dz)).filter(Boolean);
const beside = (w, b, side) => w.beside(b, World.sideDirection(side, b.facing, b.type === "turtle"));

/** Everything touching a modem on the same cable, in a fixed order. */
function network(w, modem) {
  const seen = new Set([modem]), devices = new Set();
  for (const b of seen) for (const n of around(w, b)) {
    if (isWired(n)) seen.add(n);
    else if (b.type === "wired_modem" && KINDS[n.type]) devices.add(n);
  }
  return [...devices].sort((a, b) => netName(w, a) < netName(w, b) ? -1 : 1);
}

/** What a block is called on the network. The first chest is minecraft:chest_0. The name stays with it. */
export function netName(w, b) {
  const type = KINDS[b.type].types[0], counts = w.netCounts ??= {};
  return b.netName ??= `${type}_${counts[type] = (counts[type] ?? -1) + 1}`;
}

/** Name everything that is on a network in a new level, in the order it was built. */
export function nameDevices(w) { for (const b of [...w.blocks.values()]) if (KINDS[b.type] && around(w, b).some(n => n.type === "wired_modem")) netName(w, b); }

/** All the peripherals a computer can use: { name, types, methods, via, modem, block }. `via` is the side of the modem that leads to a remote one. */
function reach(w, b) {
  const found = [];
  for (const side of SIDES) {
    if (b.type === "turtle" && b[side] === MODEM) { found.push({ name: side, types: ["modem"], methods: [], modem: "wireless" }); continue; }
    const n = beside(w, b, side);
    if (n?.type === "wireless_modem") found.push({ name: side, types: ["modem"], methods: [], modem: "wireless" });
    else if (n?.type === "wired_modem") found.push({ name: side, types: ["modem", "peripheral_hub"], methods: [], modem: "wired", localName: netName(w, b), block: n });
    else if (KINDS[n?.type]) found.push({ name: side, ...KINDS[n.type], block: n });
  }
  const names = new Set();
  for (const m of found.filter(p => p.modem === "wired")) for (const d of network(w, m.block)) {
    const name = netName(w, d);
    if (d === b || names.has(name)) continue;
    names.add(name);
    found.push({ name, ...KINDS[d.type], via: m.name, block: d });
  }
  return found;
}

/** What to tell a computer about its surroundings: its peripherals, and the disks it can read. */
export function attachments(w, b) {
  const all = reach(w, b), drives = [...new Set(all.filter(p => p.block?.type === "drive" && p.block.disk).map(p => p.block))];
  return {
    peripherals: all.map(({ block, ...p }) => p),
    mounts: drives.map((d, i) => ({ path: i ? `disk${i + 1}` : "disk", drive: all.find(p => p.block === d).name, files: d.disk.files, block: d })),
  };
}

/** Who hears a message sent from one side of a computer: a list of { block, side, distance }. */
export function listeners(w, b, side) {
  const from = reach(w, b).find(p => p.name === side), out = [];
  if (!from?.modem) return out;
  const near = from.modem === "wired" ? network(w, from.block) : [...w.find("computer"), ...w.find("turtle")];
  for (const n of near) {
    if (n === b || n.type !== "computer" && n.type !== "turtle") continue;
    for (const p of reach(w, n)) if (p.modem === from.modem) out.push({ block: n, side: p.name, distance: Math.hypot(n.x - b.x, n.y - b.y, n.z - b.z) });
  }
  return out;
}

const fail = why => { throw new Error(why); };
const whole = (v, i, what = "number") => typeof v === "number" ? Math.trunc(v) : fail(`bad argument #${i} (${what} expected, got ${v === undefined ? "no value" : typeof v})`);

function slotNumber(b, v, i, what) {
  const n = whole(v, i);
  return n >= 1 && n <= b.slots.length ? n - 1 : fail(`${what} out of range (between 1 and ${b.slots.length})`);
}

function transfer(from, to, args, sizes) {
  const [, fromSlot, limit, toSlot] = args, i = slotNumber(from, fromSlot, 2, sizes[0]);
  const most = limit === undefined ? Infinity : whole(limit, 3), only = toSlot === undefined ? undefined : slotNumber(to, toSlot, 4, sizes[1]);
  const s = from.slots[i];
  if (!s || most <= 0) return 0;
  const { name } = s, taken = Math.min(s.count, most);
  // Take first, so that a container can also tidy up its own slots.
  remove(from, i, taken);
  const moved = insert(to, name, taken, only);
  if (moved < taken) from.slots[i] = { name, count: (from.slots[i]?.count ?? 0) + taken - moved };
  return moved;
}

/**
 * Carry out one peripheral call. Returns { result } or { error }. `control(block, action)` works other
 * computers: action is "turnOn", "shutdown", "reboot", "isOn" or "getLabel".
 */
export function callPeripheral(w, b, name, method, args, control) {
  const all = reach(w, b), target = all.find(p => p.name === name)?.block;
  try {
    if (!target || !KINDS[target.type]) fail(`No peripheral attached`);
    if (!KINDS[target.type].methods.includes(method)) fail(`No such method ${method}`);
    const other = () => {
      if (typeof args[0] !== "string") fail(`bad argument #1 (string expected, got ${args[0] === undefined ? "no value" : typeof args[0]})`);
      // Items only travel along a cable, so both ends need a name on the network.
      const t = all.find(p => p.via && p.name === args[0])?.block ?? fail(`Target '${args[0]}' does not exist`);
      if (!all.some(p => p.via && p.block === target)) fail(`Target '${args[0]}' does not exist`);
      return t.slots && t.type !== "turtle" ? t : fail(`Target '${args[0]}' is not an inventory`);
    };
    const detail = s => ({ name: s.name, count: s.count });
    switch (method) {
      case "size": return { result: [target.slots.length] };
      case "list": return { result: [new Map(target.slots.flatMap((s, i) => s ? [[i + 1, detail(s)]] : []))] };
      case "getItemDetail": { const s = target.slots[slotNumber(target, args[0], 1, "Slot")]; return { result: s ? [{ ...detail(s), displayName: ITEMS[s.name].title, maxCount: stackSize(s.name), tags: {} }] : [undefined] }; }
      case "getItemLimit": { const s = target.slots[slotNumber(target, args[0], 1, "Slot")]; return { result: [s ? stackSize(s.name) : 64] }; }
      case "pushItems": return { result: [transfer(target, other(), args, ["From slot", "To slot"])], moved: true };
      case "pullItems": return { result: [transfer(other(), target, args, ["From slot", "To slot"])], moved: true };
      case "isDiskPresent": case "hasData": return { result: [!!target.disk] };
      case "getMountPath": { const m = attachments(w, b).mounts.find(m => m.block === target); return { result: m ? [m.path] : [] }; }
      case "getDiskLabel": return { result: target.disk?.label ? [target.disk.label] : [] };
      case "getDiskID": return { result: target.disk ? [target.disk.id ?? 0] : [] };
      case "getID": return { result: [target.id] };
      default: { const r = control(target, method); return { result: r === undefined ? [] : [r] }; }
    }
  } catch (e) { return { error: e.message }; }
}
