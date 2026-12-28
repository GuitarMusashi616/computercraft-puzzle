import * as THREE from "three";
import { BLOCKS, DIRS } from "./blocks.js";
import { ITEMS } from "./items.js";
import { isWet, bubbles } from "./sim.js";
import { uv, tileCanvas } from "./textures.js";

// For each face: the axis it points along, then two axes (u, v) with u x v = the outward normal,
// and how texture coordinates run across it.
const FACES = {
  up:    { n: [0, 1, 0],  u: [0, 0, 1],  v: [1, 0, 0],  shade: 1,   tex: (x, y, z) => [x, z] },
  down:  { n: [0, -1, 0], u: [1, 0, 0],  v: [0, 0, 1],  shade: 0.5, tex: (x, y, z) => [x, 16 - z] },
  north: { n: [0, 0, -1], u: [0, 1, 0],  v: [1, 0, 0],  shade: 0.8, tex: (x, y) => [16 - x, 16 - y] },
  south: { n: [0, 0, 1],  u: [1, 0, 0],  v: [0, 1, 0],  shade: 0.8, tex: (x, y) => [x, 16 - y] },
  west:  { n: [-1, 0, 0], u: [0, 0, 1],  v: [0, 1, 0],  shade: 0.6, tex: (x, y, z) => [z, 16 - y] },
  east:  { n: [1, 0, 0],  u: [0, 1, 0],  v: [0, 0, 1],  shade: 0.6, tex: (x, y, z) => [16 - z, 16 - y] },
};
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const curve = l => { const f = l / 15; return 0.12 + 0.88 * f / (3 - 2 * f); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Turn light levels into a vertex colour. Torches are a little warmer than daylight. */
function tint(sky, block, shade) {
  const s = curve(sky), t = block > 0 ? curve(block) : 0;
  return [Math.max(s, t), Math.max(s, t * 0.9), Math.max(s, t * 0.72)].map(c => c * shade);
}

export class MeshBuilder {
  constructor() { this.position = []; this.uv = []; this.color = []; this.index = []; }

  quad(points, uvs, colours, flip) {
    const i = this.position.length / 3;
    points.forEach((p, k) => { this.position.push(...p); this.uv.push(...uvs[k]); this.color.push(...colours[k]); });
    this.index.push(...(flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]).map(k => i + k));
  }

  /** `colour(face, corner)` lights each corner; `skip(face)` culls hidden faces. */
  box({ min, max, tex }, pos, colour, skip) {
    for (const [name, f] of Object.entries(FACES)) {
      if (skip?.(name)) continue;
      const pts = [], uvs = [], cols = [];
      CORNERS.forEach(([cu, cv], k) => {
        const p = [0, 1, 2].map(a => {
          if (f.n[a]) return f.n[a] > 0 ? max[a] : min[a];
          return (f.u[a] ? cu : cv) ? max[a] : min[a];
        });
        pts.push(p.map((v, a) => pos[a] + v / 16));
        uvs.push(uv(tex[name], ...f.tex(...p)));
        cols.push(colour(name, k));
      });
      // Split along the brighter diagonal, so that shading looks the same in every orientation.
      this.quad(pts, uvs, cols, cols[0][0] + cols[2][0] < cols[1][0] + cols[3][0]);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["uv", 2], ["color", 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    g.setIndex(this.index);
    return g;
  }
}

const opaque = b => !!b && !!BLOCKS[b.type].solid;

/** Build the geometry for every block that passes `filter`. */
export function buildWorld(world, filter) {
  const m = new MeshBuilder();
  for (const b of world.blocks.values()) {
    const def = BLOCKS[b.type];
    if (def.ownMesh || !filter(def)) continue;
    const pos = [b.x, b.y, b.z];

    // Light for faces that do not lie on the block's boundary, and for small blocks.
    let own = world.light(...pos);
    if (def.solid || def.dim) for (const d of Object.values(DIRS)) { const l = world.light(...add(pos, d)); own = [Math.max(own[0], l[0]), Math.max(own[1], l[1])]; }

    if (def.cross) {
      const c = tint(...own, 1), [ox, oz] = [((b.x * 7 + b.z * 13) % 5 - 2) / 20, ((b.x * 11 + b.z * 5) % 5 - 2) / 20];
      for (const [x1, z1, x2, z2] of [[0.1, 0.1, 0.9, 0.9], [0.9, 0.1, 0.1, 0.9]]) {
        const p = (x, y, z) => [b.x + x + ox, b.y + y, b.z + z + oz], t = (u, v) => uv(def.cross, u, v);
        m.quad([p(x1, 0, z1), p(x2, 0, z2), p(x2, 1, z2), p(x1, 1, z1)], [t(0, 16), t(16, 16), t(16, 0), t(0, 0)], [c, c, c, c]);
      }
      continue;
    }
    if (def.torch) { torch(m, b, b.type === "redstone_torch" ? b.lit ? "redstone_torch_on" : "redstone_torch_off" : "torch"); continue; }
    const paint = def.tint?.(b);

    for (const box of world.boxes(b)) {
      const flush = name => { const n = FACES[name].n, a = n.findIndex(Boolean); return n[a] > 0 ? box.max[a] === 16 : box.min[a] === 0; };
      const shades = {};
      const lightFace = name => {
        const f = FACES[name];
        if (!flush(name)) return CORNERS.map(() => tint(...own, f.shade));
        const front = add(pos, f.n), base = world.light(...front);
        const sample = cell => { const o = opaque(world.get(...cell)); return { o, l: o ? base : world.light(...cell) }; };
        return CORNERS.map(([cu, cv]) => {
          const du = f.u.map(v => cu ? v : -v), dv = f.v.map(v => cv ? v : -v);
          const s1 = sample(add(front, du)), s2 = sample(add(front, dv));
          const diag = s1.o && s2.o ? { o: true, l: base } : sample(add(add(front, du), dv));
          const cells = [s1, s2, diag], mean = i => (base[i] + cells.reduce((n, c) => n + c.l[i], 0)) / 4;
          const ao = 1 - cells.filter(c => c.o).length * 0.16;
          return tint(mean(0), mean(1), f.shade * ao);
        });
      };
      m.box(box, pos,
        (name, k) => { const c = (shades[name] ??= lightFace(name))[k]; return paint ? c.map((v, i) => v * paint[i]) : c; },
        name => { if (!flush(name)) return false; const n = world.get(...add(pos, FACES[name].n)); return opaque(n) || !!def.joins && n?.type === b.type; });
    }
  }
  return m.geometry();
}

/** The surface of all the water, including what kelp stands in. */
export function buildWater(world) {
  const m = new MeshBuilder();
  for (const b of world.blocks.values()) {
    if (!isWet(b)) continue;
    const light = world.light(b.x, b.y, b.z), over = isWet(world.get(b.x, b.y + 1, b.z)), [{ min, max }] = BLOCKS.water.boxes(b.type === "kelp" ? {} : b);
    const tex = bubbles(world, b) ? "bubbles" : "water";
    // Just inside its block, so that it never flickers against glass.
    m.box({ min: [min[0] + 0.1, min[1], min[2] + 0.1], max: [max[0] - 0.1, over ? 16 : max[1], max[2] - 0.1], tex: Object.fromEntries(Object.keys(FACES).map(f => [f, tex])) }, [b.x, b.y, b.z],
      name => tint(...light, FACES[name].shade),
      name => { const n = world.get(...add([b.x, b.y, b.z], FACES[name].n)); return isWet(n) || name !== "up" && opaque(n); });
  }
  return m.geometry();
}

/** Torches lean when they hang from a wall. */
function torch(m, b, tile) {
  const lean = b.facing ? DIRS[b.facing] : [0, 0, 0], y0 = b.facing ? 3 : 0, white = [1, 1, 1];
  const at = (x, y, z) => { // Shear the torch, with its base against the wall.
    const k = b.facing ? -7 + (y - 6) * 0.4 : 0;
    return [b.x + (x + lean[0] * k) / 16, b.y + (y - 6 + y0 + 6) / 16, b.z + (z + lean[2] * k) / 16];
  };
  const T = (u, v) => uv(tile, u, v);
  const sides = [[7, 9, 9, 9], [9, 9, 9, 7], [9, 7, 7, 7], [7, 7, 7, 9]];
  for (const [x1, z1, x2, z2] of sides) m.quad([at(x1, 0, z1), at(x2, 0, z2), at(x2, 10, z2), at(x1, 10, z1)], [T(7, 16), T(9, 16), T(9, 6), T(7, 6)], [white, white, white, white]);
  m.quad([at(7, 10, 9), at(9, 10, 9), at(9, 10, 7), at(7, 10, 7)], [T(7, 8), T(9, 8), T(9, 6), T(7, 6)], [white, white, white, white]);
}

const full = ([up, side]) => ({ up, down: up, north: side, south: side, west: side, east: side });

/** An item, about a metre across and centred on the origin. `flat` says which material it needs. */
export function buildItem(name, light = [15, 0]) {
  const { cube, sprite } = ITEMS[name];
  if (sprite) return { geometry: spriteGeometry(sprite), flat: true };
  const m = new MeshBuilder();
  m.box({ min: [0, 0, 0], max: [16, 16, 16], tex: full(cube) }, [-0.5, -0.5, -0.5], face => tint(...light, FACES[face].shade));
  return { geometry: m.geometry(), flat: false };
}

/** A sprite given thickness, like an item lying in the world. It has its own colours, and needs no texture. */
export function spriteGeometry(tile) {
  const data = tileCanvas(tile).getContext("2d").getImageData(0, 0, 16, 16).data;
  const position = [], color = [], index = [];
  const at = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && data[(y * 16 + x) * 4 + 3] > 0;
  const quad = (pts, rgb, shade) => {
    const i = position.length / 3;
    for (const p of pts) { position.push(p[0] / 16 - 0.5, 0.5 - p[1] / 16, p[2] / 16); color.push(...rgb.map(v => v / 255 * shade)); }
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!at(x, y)) continue;
    const rgb = [...data.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 3)], z = 0.6;
    quad([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y, z], [x, y, z]], rgb, 1);
    quad([[x + 1, y + 1, -z], [x, y + 1, -z], [x, y, -z], [x + 1, y, -z]], rgb, 1);
    if (!at(x, y - 1)) quad([[x, y, z], [x + 1, y, z], [x + 1, y, -z], [x, y, -z]], rgb, 1);
    if (!at(x, y + 1)) quad([[x, y + 1, -z], [x + 1, y + 1, -z], [x + 1, y + 1, z], [x, y + 1, z]], rgb, 0.5);
    if (!at(x - 1, y)) quad([[x, y + 1, -z], [x, y + 1, z], [x, y, z], [x, y, -z]], rgb, 0.7);
    if (!at(x + 1, y)) quad([[x + 1, y + 1, z], [x + 1, y + 1, -z], [x + 1, y, -z], [x + 1, y, z]], rgb, 0.7);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}

/** A turtle and whatever it has equipped, facing south and centred on the block's vertical axis. */
export function buildTurtle(world, b, material, flatMaterial) {
  const group = new THREE.Group(), light = world.light(b.x, b.y, b.z);
  const mesh = (...boxes) => {
    const m = new MeshBuilder();
    for (const { from, to, tex } of boxes) m.box({ min: from, max: to, tex: Object.fromEntries(Object.keys(FACES).map(n => [n, tex[n] ?? tex.side])) }, [-0.5, 0, -0.5], name => tint(...light, FACES[name].shade));
    return new THREE.Mesh(m.geometry(), material);
  };
  group.add(mesh(
    { from: [2, 2, 3], to: [14, 14, 14], tex: { side: "turtle_side", up: "turtle_top", down: "turtle_top", south: "turtle_front" } },
    { from: [4, 4, 1], to: [12, 12, 3], tex: { side: "turtle_back" } },
  ));
  const tools = new THREE.Group(); // Swings about the middle of the turtle
  tools.position.y = 0.5;
  for (const [side, x] of [["left", 1], ["right", -1]]) {
    if (b[side] === "minecraft:crafting_table") {
      const [from, to] = x > 0 ? [[14, 3, 4], [15.5, 13, 13]] : [[0.5, 3, 4], [2, 13, 13]];
      group.add(mesh({ from, to, tex: { side: "craft_side", west: "craft_top", east: "craft_top" } }));
    } else if (b[side] && !ITEMS[b[side]].sprite) {
      const [from, to] = x > 0 ? [[14, 4, 4], [15.5, 12, 12]] : [[0.5, 4, 4], [2, 12, 12]];
      group.add(mesh({ from, to, tex: { side: ITEMS[b[side]].cube[1] } }));
    } else if (b[side]) {
      const tool = new THREE.Mesh(spriteGeometry(ITEMS[b[side]].sprite), flatMaterial);
      tool.rotation.y = -Math.PI / 2;
      tool.scale.setScalar(0.85);
      tool.position.set(x * 0.43, 0.02, 0.2);
      tools.add(tool);
    }
  }
  group.add(tools);
  return { group, tools };
}

export const TURN = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };

/** A chest whose lid is a separate, hinged mesh. */
export function buildChest(world, b, material) {
  const group = new THREE.Group();
  const light = (() => { let l = world.light(b.x, b.y, b.z); return l; })();
  const colour = name => tint(...light, FACES[name].shade);
  const part = (boxes, origin) => {
    const m = new MeshBuilder();
    for (const { from, to, tex, skip } of boxes) m.box({ min: from, max: to, tex: Object.fromEntries(Object.keys(FACES).map(n => [n, tex[n] ?? tex.side])) }, origin, colour, n => n === skip);
    return new THREE.Mesh(m.geometry(), material);
  };
  // Modelled facing south, centred on the block's vertical axis.
  const base = part([
    { from: [1, 0, 1], to: [15, 10, 15], tex: { side: "chest", up: "chest_inside" } },
  ], [-0.5, 0, -0.5]);
  // The lid's origin is its hinge, at the back.
  const lid = part([
    { from: [1, 0, 0], to: [15, 5, 14], tex: { side: "chest_lid", down: "chest_inside" } },
    { from: [7, -2, 14], to: [9, 2, 15], tex: { side: "chest_latch" } },
  ], [-0.5, 0, 0]);
  lid.position.set(0, 9 / 16, -7 / 16);
  group.add(base, lid);
  group.position.set(b.x + 0.5, b.y, b.z + 0.5);
  group.rotation.y = TURN[b.facing];
  return { group, lid };
}

/** Outline of a block's boxes, shown while the mouse is over it. */
export function buildOutline(world, b) {
  const pts = [];
  for (const { min, max } of world.boxes(b)) {
    const e = 0.03, lo = min.map((v, a) => [b.x, b.y, b.z][a] + (v - e) / 16), hi = max.map((v, a) => [b.x, b.y, b.z][a] + (v + e) / 16);
    for (let a = 0; a < 3; a++) for (const i of [0, 1]) for (const j of [0, 1]) {
      const p = [0, 0, 0], u = (a + 1) % 3, v = (a + 2) % 3;
      p[u] = i ? hi[u] : lo[u]; p[v] = j ? hi[v] : lo[v];
      p[a] = lo[a]; pts.push(...p); p[a] = hi[a]; pts.push(...p);
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
}
