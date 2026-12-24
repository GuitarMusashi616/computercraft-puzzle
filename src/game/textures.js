// Every texture is painted here, 16x16 pixels at a time. They are original art in the style of
// Minecraft and ComputerCraft: neither game's textures may be redistributed with this one.
const S = 16, PAD = 1, COLS = 8;

function rng(seed) {
  return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

class Tile {
  constructor(seed) { this.d = new Uint8ClampedArray(S * S * 4); this.r = rng(seed); }
  set(x, y, c, shade = 1) {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4, [r, g, b] = hex(c);
    this.d.set([r * shade, g * shade, b * shade, 255], i);
  }
  rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }
  clear(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.d[(j * S + i) * 4 + 3] = 0; return this; }
  /** Raised (or, with the colours swapped, sunken) border. */
  bevel(x, y, w, h, light, dark) { return this.rect(x, y, w, 1, light).rect(x, y, 1, h, light).rect(x, y + h - 1, w, 1, dark).rect(x + w - 1, y, 1, h, dark); }
  noise(colours, x = 0, y = 0, w = S, h = S) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, colours[this.r() * colours.length | 0]); return this; }
  /** Pixel art: one character per pixel, looked up in `key`. */
  art(rows, key, x = 0, y = 0) { rows.forEach((row, j) => [...row].forEach((c, i) => key[c] && this.set(x + i, y + j, key[c]))); return this; }
}

const DIRT = ["#866043", "#79553a", "#966c4a", "#593d29", "#866043", "#79553a"];
const GRASS = ["#6fa844", "#7cb850", "#649a3c", "#75b049", "#5b8f36"];
const OAK = ["#b8945f", "#af8f55", "#a5834c", "#c29d62"], OAK_DARK = "#7e6237";
const BARK = ["#6b5433", "#5c472a", "#745a36", "#4c3a22"];
const STONE = ["#7f7f7f", "#747474", "#888888", "#7a7a7a"];

function planks(t, base = OAK, dark = OAK_DARK) {
  for (let y = 0; y < S; y++) for (let x = 0, c = 0; x < S; x++) {
    if (x % 4 === 0 || t.r() < 0.25) c = t.r() * base.length | 0;
    t.set(x, y, y % 4 === 3 ? dark : base[c], y % 4 === 0 ? 1.06 : 1);
  }
  [[7, 0], [15, 4], [3, 8], [11, 12]].forEach(([x, y]) => t.rect(x, y, 1, 3, dark));
}
function cobble(t) {
  const pts = Array.from({ length: 13 }, () => [t.r() * S, t.r() * S, 0.8 + t.r() * 0.4]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = pts.map(([px, py, s]) => {
      const dx = Math.abs(x - px), dy = Math.abs(y - py);
      return [Math.hypot(Math.min(dx, S - dx), Math.min(dy, S - dy)), s];
    }).sort((a, b) => a[0] - b[0]);
    const edge = d[1][0] - d[0][0];
    t.set(x, y, edge < 0.9 ? "#555555" : "#8a8a8a", edge < 0.9 ? 1 : d[0][1] * (0.94 + t.r() * 0.1));
  }
}
function woodDoor(t, top) {
  planks(t, ["#a07c47", "#97743f", "#a98450"], "#8a6a39");
  t.rect(0, 0, 1, S, "#6a5029").rect(15, 0, 1, S, "#6a5029").rect(7, 0, 2, S, "#7a5d31");
  t.rect(0, top ? 0 : 14, S, top ? 2 : 2, "#7a5d31");
  if (top) for (const x of [2, 9]) { t.bevel(x, 3, 5, 4, "#6a5029", "#6a5029").clear(x + 1, 4, 3, 2); t.bevel(x, 9, 5, 5, "#7a5d31", "#c19a5f"); }
  else { for (const x of [2, 9]) t.bevel(x, 3, 5, 9, "#7a5d31", "#c19a5f"); t.rect(12, 0, 2, 2, "#3f3f3f"); }
}
function ironDoor(t, top) {
  t.noise(["#c4c4c4", "#bebebe", "#cacaca", "#c1c1c1"]).bevel(0, 0, S, S, "#e6e6e6", "#8a8a8a");
  if (top) {
    t.rect(1, 15, 14, 1, "#a8a8a8");
    for (const x of [2, 9]) for (const y of [2, 8]) t.bevel(x, y, 5, 5, "#7d7d7d", "#efefef").clear(x + 1, y + 1, 3, 3);
  } else {
    t.rect(1, 0, 14, 1, "#d8d8d8");
    t.bevel(2, 3, 12, 10, "#929292", "#ededed").bevel(4, 5, 8, 6, "#e2e2e2", "#979797");
    t.rect(12, 0, 2, 2, "#5e5e5e");
  }
  [[1, 1], [14, 1], [1, 14], [14, 14]].forEach(([x, y]) => t.set(x, y, "#8f8f8f"));
}

const CASE = ["#a9a9a9", "#a2a2a2", "#b0b0b0", "#a5a5a5"];
function casing(t) { t.noise(CASE).bevel(0, 0, S, S, "#c9c9c9", "#6b6b6b"); t.set(15, 0, "#9a9a9a"); t.set(0, 15, "#9a9a9a"); }
function computerFront(t, screen) {
  casing(t);
  t.bevel(1, 1, 14, 11, "#5a5a5a", "#dcdcdc").rect(2, 2, 12, 9, "#111111");
  t.rect(3, 13, 4, 1, "#4a4a4a"); // Vent
  t.rect(10, 13, 3, 1, "#3a3a3a").set(13, 13, screen ? "#7fcc19" : "#5a5a5a"); // Drive slot and power light
  if (screen) {
    t.rect(3, 3, 5, 1, "#dedede").rect(9, 3, 2, 1, "#dedede"); // "CraftOS 1.9"
    t.set(3, 5, "#dedede"); t.set(4, 6, "#dedede"); t.set(3, 7, "#dedede"); // ">"
    if (screen === "blink") t.rect(6, 7, 3, 1, "#f0f0f0");
  }
}

function chestBox(t, lid) {
  const wood = ["#a2742a", "#9a6c25", "#aa7b30", "#95681f"];
  t.noise(wood);
  for (const y of [4, 9, 13]) t.rect(1, y, 14, 1, "#875f1f");
  t.bevel(0, 0, S, S, "#3b2a11", "#3b2a11").bevel(1, 1, 14, 14, "#4c3717", "#4c3717");
  if (lid) t.rect(1, 1, 14, 1, "#5d441e");
}
function flower(t, petals) {
  t.rect(7, 9, 1, 7, "#3f7a2a").rect(8, 12, 2, 1, "#4c8f33").rect(5, 13, 2, 1, "#4c8f33").art(petals.rows, petals.key, 5, 4);
}

const PAINTERS = {
  dirt: t => t.noise(DIRT),
  grass_top: t => t.noise(GRASS),
  grass_side: t => { t.noise(DIRT); for (let x = 0; x < S; x++) { const h = 3 + (t.r() * 3 | 0); for (let y = 0; y < h; y++) t.set(x, y, GRASS[t.r() * GRASS.length | 0], y === h - 1 ? 0.8 : 1); } },
  path_top: t => t.noise(["#947a41", "#9c8248", "#8a713b", "#a58b50", "#7f6734"]),
  path_side: t => { t.noise(DIRT); for (let x = 0; x < S; x++) { const h = 3 + (t.r() * 2 | 0); for (let y = 0; y < h; y++) t.set(x, y, "#947a41", 0.9 + t.r() * 0.15); } },
  stone: t => { t.noise(STONE); for (let i = 0; i < 9; i++) t.rect(t.r() * 13 | 0, t.r() * S | 0, 2 + t.r() * 4 | 0, 1, t.r() < 0.5 ? "#6d6d6d" : "#8c8c8c"); },
  cobble,
  planks,
  log_side: t => { for (let x = 0; x < S; x++) { let c = BARK[x * 7 % 4]; for (let y = 0; y < S; y++) { if (t.r() < 0.22) c = BARK[t.r() * 4 | 0]; t.set(x, y, c); } } },
  log_top: t => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); t.set(x, y, d > 7 ? BARK[t.r() * 4 | 0] : Math.floor(d) % 2 ? "#9a7b4a" : "#b8945f", 0.96 + t.r() * 0.08); } },
  glass: t => { t.bevel(0, 0, S, S, "#d5edf0", "#a9cfd4"); [[3, 3], [4, 2], [2, 4], [5, 3], [4, 4], [3, 5], [11, 12], [12, 11]].forEach(([x, y]) => t.set(x, y, "#eefbfc")); },
  glass_edge: t => t.rect(0, 0, S, S, "#b9dde1"),
  wood_door_top: t => woodDoor(t, true), wood_door_bottom: t => woodDoor(t, false),
  iron_door_top: t => ironDoor(t, true), iron_door_bottom: t => ironDoor(t, false),
  computer_side: t => { casing(t); for (const y of [4, 6, 8]) t.rect(4, y, 8, 1, "#6e6e6e").rect(4, y + 1, 8, 1, "#c2c2c2"); },
  computer_top: t => { casing(t); t.bevel(3, 3, 10, 10, "#8b8b8b", "#c6c6c6"); },
  computer_off: t => computerFront(t, null),
  computer_on: t => computerFront(t, "on"),
  computer_blink: t => computerFront(t, "blink"),
  chest: t => chestBox(t, false), chest_lid: t => chestBox(t, true),
  chest_inside: t => t.noise(["#3a2911", "#33240e", "#402e14"]),
  chest_latch: t => t.noise(["#b8b8b8", "#a8a8a8"]).bevel(0, 0, S, S, "#dedede", "#6e6e6e"),
  torch: t => t.rect(7, 8, 2, 8, "#6b5130").rect(7, 8, 1, 8, "#87683f").rect(7, 6, 2, 2, "#ffd84a").set(7, 6, "#fff6b0"),
  craft_top: t => { planks(t, ["#b08150", "#a87a4a"], "#7b5735"); t.bevel(0, 0, S, S, "#6a4a2a", "#6a4a2a").bevel(1, 1, 14, 14, "#c79a63", "#7b5735"); for (const i of [5, 10]) t.rect(3, i, 10, 1, "#5d3f22").rect(i, 3, 1, 10, "#5d3f22"); },
  craft_side: t => { planks(t); t.rect(0, 0, S, 3, "#8d6238").rect(0, 3, S, 1, "#5d3f22").rect(0, 0, 2, S, "#8d6238").rect(14, 0, 2, S, "#8d6238"); t.rect(4, 6, 1, 6, "#6a4a2a").rect(3, 5, 4, 2, "#9a9a9a").rect(10, 5, 1, 7, "#6a4a2a").rect(9, 8, 3, 4, "#a8a8a8"); },
  books: t => {
    planks(t);
    for (const y of [1, 9]) { t.rect(0, y, S, 6, "#3a2a16"); for (let x = 0; x < S;) { const w = 1 + (t.r() * 2 | 0), h = 4 + (t.r() * 3 | 0); t.rect(x, y + 6 - h, w, h, ["#8a2d25", "#2f4f8a", "#3f7a3a", "#9a8a3a", "#6b3f7a", "#b8b0a0"][t.r() * 6 | 0]); x += w + (t.r() < 0.2 ? 1 : 0); } }
  },
  bed_top: t => t.noise(["#a12722", "#9a231f", "#a82c27"]).bevel(0, 0, S, S, "#b83a34", "#7f1a17"),
  bed_pillow: t => { t.noise(["#a12722", "#9a231f"]); t.rect(1, 1, 14, 8, "#e9e9e9").bevel(1, 1, 14, 8, "#ffffff", "#c4c4c4"); },
  bed_side: t => { t.noise(["#9a231f", "#8f1f1b"]); t.rect(0, 0, S, 1, "#b83a34"); },
  leaves: t => { t.noise(["#3f7a2a", "#356a22", "#4a8a32", "#2d5a1c"]); for (let i = 0; i < 26; i++) t.clear(t.r() * S | 0, t.r() * S | 0, 1, 1); },
  grass_tuft: t => { for (let i = 0; i < 13; i++) { let x = 1 + t.r() * 14; const h = 5 + t.r() * 9, lean = (t.r() - 0.5) * 0.5; for (let y = 0; y < h; y++) { t.set(x | 0, 15 - y, GRASS[i % 5], 0.7 + y / h * 0.4); x += lean; } } },
  poppy: t => flower(t, { rows: [".rr..", "rrRr.", "rRkRr", ".rRr."], key: { r: "#d8261c", R: "#a5130c", k: "#2a1010" } }),
  dandelion: t => flower(t, { rows: [".....", ".yYy.", ".YoY.", ".yYy."], key: { y: "#ffe23a", Y: "#f5c518", o: "#d99a10" } }),
  cornflower: t => flower(t, { rows: [".b.b.", "bBbBb", ".bWb.", "..b.."], key: { b: "#5a7be8", B: "#3a56c0", W: "#c8d4ff" } }),
  diamond: t => t.art([
    "....dddddd....", "...dlwwlcmd...", "..dlwwlccmmd..", ".dlwwlcccmmmd.", ".dclllccmmmmd.", "..dccccmmmmd..", "...dcccmmmd...", "....dccmmd....", ".....dcmd.....", "......dd......",
  ], { d: "#0f6f66", l: "#9ff5ea", w: "#eafffc", c: "#4aedd9", m: "#2cbfae" }, 1, 3),
  cloud: t => t.rect(0, 0, S, S, "#ffffff"),
};

export const NAMES = Object.keys(PAINTERS);
const ROWS = Math.ceil(NAMES.length / COLS);
const cell = S + PAD * 2;
const atlasW = COLS * cell, atlasH = ROWS * cell;
let atlas;

export function atlasCanvas() {
  if (atlas) return atlas;
  atlas = document.createElement("canvas");
  atlas.width = atlasW; atlas.height = atlasH;
  const ctx = atlas.getContext("2d");
  NAMES.forEach((name, i) => {
    const t = new Tile(i * 7919 + 17);
    PAINTERS[name](t);
    const img = ctx.createImageData(cell, cell);
    // Repeat the edge pixels around each tile, so neighbours never bleed in.
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const sx = Math.max(0, Math.min(S - 1, x - PAD)), sy = Math.max(0, Math.min(S - 1, y - PAD));
      img.data.set(t.d.subarray((sy * S + sx) * 4, (sy * S + sx) * 4 + 4), (y * cell + x) * 4);
    }
    ctx.putImageData(img, i % COLS * cell, (i / COLS | 0) * cell);
  });
  return atlas;
}

/** Atlas coordinates of texel (u, v), measured in pixels from the tile's top left. */
export function uv(name, u, v) {
  const i = NAMES.indexOf(name);
  if (i < 0) throw new Error("No texture " + name);
  return [(i % COLS * cell + PAD + u) / atlasW, 1 - ((i / COLS | 0) * cell + PAD + v) / atlasH];
}

/** A standalone canvas of one tile, for the 2D interface. */
export function tileCanvas(name) {
  const i = NAMES.indexOf(name), c = document.createElement("canvas");
  c.width = c.height = S;
  c.getContext("2d").drawImage(atlasCanvas(), i % COLS * cell + PAD, (i / COLS | 0) * cell + PAD, S, S, 0, 0, S, S);
  return c;
}
