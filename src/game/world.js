import { BLOCKS, DIRS, OPPOSITE, CLOCKWISE } from "./blocks.js";

const key = (x, y, z) => `${x},${y},${z}`;

export class World {
  constructor() { this.blocks = new Map(); }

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
  find(type) { return [...this.blocks.values()].filter(b => b.type === type); }
  boxes(b) { return BLOCKS[b.type].boxes(b); }

  setDoor(b, open) {
    const other = this.get(b.x, b.y + (b.half === "top" ? -1 : 1), b.z);
    const changed = b.open !== open;
    for (const half of [b, other]) if (half?.type === b.type) half.open = open;
    return changed;
  }

  // ---- Redstone ----

  /** The world direction of a computer's side. Its left and right are as seen by someone facing the screen. */
  static sideDirection(side, facing) {
    switch (side) {
      case "top": return "up";
      case "bottom": return "down";
      case "front": return facing;
      case "back": return OPPOSITE[facing];
      case "left": return OPPOSITE[CLOCKWISE[OPPOSITE[facing]]];
      case "right": return CLOCKWISE[OPPOSITE[facing]];
    }
  }

  /** Is the block at this position receiving a signal? Computers power their neighbours, and, through solid blocks, the blocks beyond. */
  isPowered(x, y, z, through = true) {
    for (const [dir, [dx, dy, dz]] of Object.entries(DIRS)) {
      const n = this.get(x + dx, y + dy, z + dz);
      if (!n) continue;
      if (n.type === "computer") {
        for (const [side, level] of Object.entries(n.outputs ?? {}))
          if (level > 0 && World.sideDirection(side, n.facing) === OPPOSITE[dir]) return true;
      } else if (through && BLOCKS[n.type].solid && this.isPowered(n.x, n.y, n.z, false)) return true;
    }
    return false;
  }

  /** Move every door to where its redstone signal says it should be. Returns the doors that moved. */
  updateRedstone() {
    const moved = [];
    for (const type of ["iron_door", "wood_door"]) for (const b of this.find(type)) {
      if (b.half !== "bottom") continue;
      const powered = this.isPowered(b.x, b.y, b.z) || this.isPowered(b.x, b.y + 1, b.z);
      if (powered === !!b.powered) continue;
      b.powered = powered;
      if (this.setDoor(b, powered)) moved.push(b);
    }
    return moved;
  }

  // ---- Clicking ----

  /** The first block hit by a ray, or undefined. Anything with a surface blocks it, glass included. */
  raycast(origin, dir) {
    let best, bestT = Infinity;
    for (const b of this.blocks.values()) {
      if (BLOCKS[b.type].clickThrough) continue;
      const pos = [b.x, b.y, b.z];
      for (const { min, max } of this.boxes(b)) {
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
    this.blockLight = flood([...this.blocks.values()].filter(b => BLOCKS[b.type].light).map(b => [b.x, b.y, b.z, BLOCKS[b.type].light]));
    this.inside = inside;
  }

  /** [sky, block] light at a cell, each 0-15. */
  light(x, y, z) {
    if (!this.inside(x, y, z)) return [15, 0];
    const k = key(x, y, z);
    return [this.skyLight.get(k) ?? 0, this.blockLight.get(k) ?? 0];
  }
}
