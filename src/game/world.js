import { BLOCKS, DIRS, OPPOSITE, CLOCKWISE } from "./blocks.js";
import { fullness } from "./inventory.js";
import { isWet, movePiston } from "./sim.js";

const key = (x, y, z) => `${x},${y},${z}`;
const SIDES = ["top", "bottom", "left", "right", "front", "back"];
const FLAT = ["north", "south", "west", "east"];
const isComputer = b => b?.type === "computer" || b?.type === "turtle";
const lightOf = b => b.type === "redstone_lamp" ? b.lit ? 15 : 0 : b.type === "redstone_torch" ? b.lit ? 7 : 0 : b.type === "furnace" ? b.lit ? 13 : 0 : BLOCKS[b.type].light ?? 0;
/** Solid blocks carry a signal through to the far side. */
const conducts = b => !!BLOCKS[b.type].solid && !isComputer(b) && b.type !== "redstone_block" && b.type !== "piston";
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);

export class World {
  constructor() {
    this.blocks = new Map();
    this.items = []; // Dropped items, each { name, count, x, y, z }
  }

  get(x, y, z) { return this.blocks.get(key(x, y, z)); }
  set(x, y, z, type, props = {}) {
    if (!type) return void this.blocks.delete(key(x, y, z));
    if (!BLOCKS[type]) throw new Error("No block " + type);
    const b = { type, x, y, z, ...props };
    this.blocks.set(key(x, y, z), b);
    return b;
  }
  fill([x1, y1, z1], [x2, y2, z2], type, props) {
    for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) this.set(x, y, z, type, props);
  }
  /** Place both halves of a door. `facing` is the side the closed panel is flush with. */
  door(x, y, z, type, facing) {
    this.set(x, y, z, type, { half: "bottom", facing, open: false });
    this.set(x, y + 1, z, type, { half: "top", facing, open: false });
  }
  /** Move a block, keeping its identity. */
  move(b, x, y, z) {
    this.blocks.delete(key(b.x, b.y, b.z));
    Object.assign(b, { x, y, z });
    this.blocks.set(key(x, y, z), b);
  }
  /** Remove a block, along with anything that was resting on it. */
  break(b) {
    if (b.type === "kelp") {
      // The whole stalk goes, and leaves still water behind. Whoever broke it gets the first piece.
      for (let y = b.y, k = b; k?.type === "kelp"; k = this.get(b.x, ++y, b.z)) {
        this.set(b.x, y, b.z, "water", { level: 0 });
        if (y > b.y) this.dropItem("minecraft:kelp", 1, b.x, y, b.z);
      }
      return;
    }
    this.set(b.x, b.y, b.z);
    const above = this.get(b.x, b.y + 1, b.z);
    if (above && BLOCKS[above.type].flimsy) this.break(above);
    for (const i of this.items.splice(0)) this.dropItem(i.name, i.count, i.x, i.y, i.z);
  }
  /** How far things can go before they are lost: a margin around the level as it was built. */
  get bounds() {
    if (!this._bounds) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const b of this.blocks.values()) [b.x, b.y, b.z].forEach((v, i) => { min[i] = Math.min(min[i], v); max[i] = Math.max(max[i], v); });
      this._bounds = { min: min.map(v => v - 5), max: max.map(v => v + 5) };
    }
    return this._bounds;
  }
  /** Let go of an item. It falls until it lands on something, or out of the world: then this returns undefined. */
  dropItem(name, count, x, y, z) {
    const open = b => !b || BLOCKS[b.type].flimsy || isWet(b) || b.type === "lava", dropped = y;
    const floats = b => isWet(b) && !b.falling;
    while (!floats(this.get(x, y, z)) && open(this.get(x, y - 1, z))) if (--y < this.bounds.min[1]) return;
    if (this.get(x, y, z)?.type === "lava") return;
    const heap = this.items.find(i => i.name === name && i.x === x && i.y === y && i.z === z);
    if (heap) { heap.count += count; return heap; }
    const item = { name, count, x, y, z, dropped };
    this.items.push(item);
    return item;
  }
  find(type) { return [...this.blocks.values()].filter(b => b.type === type); }
  boxes(b) { return BLOCKS[b.type].boxes(b); }

  setDoor(b, open) {
    const other = this.get(b.x, b.y + (b.half === "top" ? -1 : 1), b.z);
    const changed = b.open !== open;
    for (const half of [b, other]) if (half?.type === b.type) half.open = open;
    return changed;
  }

  // ---- Redstone ----

  /** The world direction of a computer's side. A computer's left and right are as seen by someone facing the screen; a turtle's are its own. */
  static sideDirection(side, facing, turtle = false) {
    if (turtle && (side === "left" || side === "right")) side = side === "left" ? "right" : "left";
    switch (side) {
      case "top": return "up";
      case "bottom": return "down";
      case "front": return facing;
      case "back": return OPPOSITE[facing];
      case "left": return OPPOSITE[CLOCKWISE[OPPOSITE[facing]]];
      case "right": return CLOCKWISE[OPPOSITE[facing]];
    }
  }

  beside(b, dir) { const [dx, dy, dz] = DIRS[dir]; return this.get(b.x + dx, b.y + dy, b.z + dz); }

  /** What a piece of dust joins up with: a list of { dir, dust }, where `dust` is missing for other components. */
  dustLinks(b) {
    const links = [], roof = this.beside(b, "up");
    for (const dir of FLAT) {
      const n = this.beside(b, dir), solid = !!n && !!BLOCKS[n.type].solid;
      if (n?.type === "redstone_dust") links.push({ dir, dust: n });
      else if (isComputer(n) || n?.type === "redstone_torch" || n?.type === "pressure_plate" || n?.type === "redstone_block" || n?.type === "comparator" && (n.facing === dir || n.facing === OPPOSITE[dir])) links.push({ dir });
      else if (solid) {
        const up = this.beside(n, "up");
        if (up?.type === "redstone_dust" && !(roof && BLOCKS[roof.type].solid)) links.push({ dir, dust: up });
      } else {
        const [dx, , dz] = DIRS[dir], down = this.get(b.x + dx, b.y - 1, b.z + dz);
        if (down?.type === "redstone_dust") links.push({ dir, dust: down });
      }
    }
    return links;
  }

  /** The signal that block `n` itself sends in a direction. `strong` signals also travel through a solid block. */
  emits(n, dir, strong, dust) {
    switch (n.type) {
      case "computer": case "turtle":
        for (const side of SIDES) if (n.outputs?.[side] > 0 && World.sideDirection(side, n.facing, n.type === "turtle") === dir) return n.outputs[side];
        return 0;
      case "redstone_torch": return n.lit && (strong ? dir === "up" : dir !== OPPOSITE[n.facing ?? "up"]) ? 15 : 0;
      case "pressure_plate": return n.pressed && (!strong || dir === "down") ? 15 : 0;
      case "redstone_dust": return dust && (dir === "down" || n.arms?.includes(dir)) ? n.power ?? 0 : 0;
      case "redstone_block": return strong ? 0 : 15;
      case "comparator": return n.facing === dir ? n.power ?? 0 : 0;
      default: return 0;
    }
  }

  /** The signal arriving at a position from the neighbour in one direction. `dust: false` ignores what dust sends, because dust never feeds dust through a block. */
  signalFrom(x, y, z, dir, dust = true) {
    const [dx, dy, dz] = DIRS[dir], n = this.get(x + dx, y + dy, z + dz);
    if (!n) return 0;
    let level = this.emits(n, OPPOSITE[dir], false, dust);
    if (conducts(n)) for (const d of Object.keys(DIRS)) {
      const source = this.beside(n, d);
      if (source) level = Math.max(level, this.emits(source, OPPOSITE[d], true, dust));
    }
    return level;
  }
  /** The strongest signal arriving at a position, 0-15. */
  signalAt(x, y, z, dust) { return Math.max(...Object.keys(DIRS).map(d => this.signalFrom(x, y, z, d, dust))); }

  /** Let the dust and torches settle. */
  settle() {
    const dust = this.find("redstone_dust"), torches = this.find("redstone_torch");
    const links = new Map(dust.map(b => [b, this.dustLinks(b)]));
    for (const [b, l] of links) {
      const dirs = [...new Set(l.map(x => x.dir))];
      // Dust that joins only one thing carries on in a straight line. Dust on its own points every way.
      b.arms = dirs.length === 0 ? [...FLAT] : dirs.length === 1 ? [dirs[0], OPPOSITE[dirs[0]]] : dirs;
    }
    for (const t of torches) t.lit ??= true;
    for (const c of this.find("comparator")) { const n = this.beside(c, OPPOSITE[c.facing]); c.power = n?.slots ? fullness(n) : 0; }
    // Every torch in a chain can need a turn. The limit only matters for loops, which never settle.
    for (let turn = 0; turn <= torches.length + 1; turn++) {
      for (const b of dust) b.power = this.signalAt(b.x, b.y, b.z, false);
      // Each step along the dust costs one level, so work down from the strongest.
      const queue = dust.filter(b => b.power > 1).sort((a, b) => b.power - a.power);
      for (let i = 0; i < queue.length; i++) for (const { dust: n } of links.get(queue[i]))
        if (n && n.power < queue[i].power - 1) { n.power = queue[i].power - 1; queue.push(n); }
      let changed = false;
      for (const t of torches) {
        const lit = this.signalFrom(t.x, t.y, t.z, OPPOSITE[t.facing ?? "up"]) === 0;
        if (lit !== t.lit) { t.lit = lit; changed = true; }
      }
      if (!changed) break;
    }
  }

  /** Pistons are the one thing that can be out of date: they only look when something near enough to them changes. */
  updatePistons() {
    const pistons = this.find("piston");
    if (!pistons.length) return false;
    const now = new Map(), before = this.lastSeen ?? new Map(), changed = [];
    for (const [k, b] of this.blocks) now.set(k, { b, x: b.x, y: b.y, z: b.z, far: b.type === "redstone_dust" || b.type === "redstone_torch" || isComputer(b), state: [b.type, b.power, b.lit, b.open, b.facing, b.extended, b.pressed, SIDES.map(s => b.outputs?.[s] || 0)].join() });
    this.lastSeen = now;
    for (const [k, s] of now) if (before.get(k)?.state !== s.state) changed.push(s);
    for (const [k, s] of before) if (!now.has(k)) changed.push(s);
    // Dust, torches and computers also tell the blocks two away.
    const told = pistons.filter(p => changed.some(c => c.b !== p && distance(c, p) <= (c.far ? 2 : 1)));
    let moved = false;
    for (const p of told) {
      // A piston is powered through any side but its face, or by whatever would power the space above it.
      const powered = Object.keys(DIRS).some(d => d !== p.facing && this.signalFrom(p.x, p.y, p.z, d) > 0 || d !== "down" && this.signalFrom(p.x, p.y + 1, p.z, d) > 0);
      if (powered !== !!p.extended && movePiston(this, p, powered)) moved = true;
    }
    return moved;
  }

  /** Bring everything that runs on redstone up to date. Returns the doors and trapdoors that moved. */
  updateRedstone() {
    for (const p of this.find("pressure_plate")) p.pressed = this.items.some(i => i.x === p.x && i.y === p.y && i.z === p.z);
    this.settle();
    for (let i = 0; i < 8 && this.updatePistons(); i++) this.settle();
    const moved = [];
    for (const b of this.find("dispenser")) {
      const powered = this.signalAt(b.x, b.y, b.z) > 0;
      if (powered && !b.powered) b.fires = (this.time ?? 0) + 4;
      b.powered = powered;
    }
    for (const b of this.find("cable")) b.joins = Object.keys(DIRS).filter(d => ["cable", "wired_modem"].includes(this.beside(b, d)?.type));
    for (const b of this.find("glass")) b.joins = Object.keys(DIRS).filter(d => this.beside(b, d)?.type === "glass");
    for (const type of ["iron_door", "wood_door"]) for (const b of this.find(type)) {
      if (b.half !== "bottom") continue;
      const powered = this.signalAt(b.x, b.y, b.z) > 0 || this.signalAt(b.x, b.y + 1, b.z) > 0;
      if (powered === !!b.powered) continue;
      b.powered = powered;
      if (this.setDoor(b, powered)) moved.push(b);
    }
    for (const b of this.find("iron_trapdoor")) {
      const open = this.signalAt(b.x, b.y, b.z) > 0;
      if (open !== !!b.open) { b.open = open; moved.push(b); }
    }
    for (const b of this.find("redstone_lamp")) b.lit = this.signalAt(b.x, b.y, b.z) > 0;
    for (const type of ["computer", "turtle"]) for (const b of this.find(type))
      b.inputs = Object.fromEntries(SIDES.map(s => [s, this.signalFrom(b.x, b.y, b.z, World.sideDirection(s, b.facing, type === "turtle"))]));
    return moved;
  }

  // ---- Clicking ----

  /** The first block hit by a ray, or undefined. Anything with a surface blocks it, glass included. */
  raycast(origin, dir) {
    let best, bestT = Infinity;
    for (const b of this.blocks.values()) {
      if (BLOCKS[b.type].clickThrough) continue;
      const pos = [b.x, b.y, b.z];
      for (const { min, max } of BLOCKS[b.type].hit?.(b) ?? this.boxes(b)) {
        let near = 0, far = Infinity;
        for (let a = 0; a < 3 && near <= far; a++) {
          const lo = pos[a] + min[a] / 16 - origin[a], hi = pos[a] + max[a] / 16 - origin[a];
          if (Math.abs(dir[a]) < 1e-12) { if (lo > 0 || hi < 0) near = Infinity; continue; }
          const t1 = lo / dir[a], t2 = hi / dir[a];
          near = Math.max(near, Math.min(t1, t2));
          far = Math.min(far, Math.max(t1, t2));
        }
        if (near <= far && near < bestT) { bestT = near; best = b; }
      }
    }
    return best;
  }

  // ---- Lighting: Minecraft's flood fill, with sky light and torch light. ----

  computeLight() {
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const b of this.blocks.values()) [b.x, b.y, b.z].forEach((v, i) => { min[i] = Math.min(min[i], v - 1); max[i] = Math.max(max[i], v + 1); });
    const inside = (x, y, z) => x >= min[0] && x <= max[0] && y >= min[1] && y <= max[1] && z >= min[2] && z <= max[2];
    const blocks = (x, y, z) => { const b = this.get(x, y, z); return !!b && !!(BLOCKS[b.type].solid || BLOCKS[b.type].dim); };
    const flood = seeds => {
      const light = new Map(), queue = [];
      for (const [x, y, z, l] of seeds) { light.set(key(x, y, z), l); queue.push([x, y, z, l]); }
      for (let i = 0; i < queue.length; i++) {
        const [x, y, z, l] = queue[i];
        if (light.get(key(x, y, z)) !== l) continue;
        for (const [dx, dy, dz] of Object.values(DIRS)) {
          const nx = x + dx, ny = y + dy, nz = z + dz, k = key(nx, ny, nz);
          if (l > 1 && inside(nx, ny, nz) && !blocks(nx, ny, nz) && (light.get(k) ?? 0) < l - 1) { light.set(k, l - 1); queue.push([nx, ny, nz, l - 1]); }
        }
      }
      return light;
    };
    const sky = [];
    for (let x = min[0]; x <= max[0]; x++) for (let z = min[2]; z <= max[2]; z++) for (let y = max[1]; y >= min[1] && !blocks(x, y, z); y--) sky.push([x, y, z, 15]);
    this.skyLight = flood(sky);
    this.blockLight = flood([...this.blocks.values()].map(b => [b.x, b.y, b.z, lightOf(b)]).filter(s => s[3]));
    this.inside = inside;
  }

  /** Changes whenever a block gives off more or less light. */
  glow() { return [...this.blocks.values()].filter(lightOf).map(b => key(b.x, b.y, b.z)).join(); }

  /** [sky, block] light at a cell, each 0-15. */
  light(x, y, z) {
    if (!this.inside(x, y, z)) return [15, 0];
    const k = key(x, y, z);
    return [this.skyLight.get(k) ?? 0, this.blockLight.get(k) ?? 0];
  }
}
