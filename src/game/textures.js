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
    if (x < 0 || y < 0 || x >= S || y >= S) return this;
    const i = (y * S + x) * 4, [r, g, b] = hex(c);
    this.d.set([r * shade, g * shade, b * shade, 255], i);
    return this;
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

/** Turtles: a casing like the computer's, with a dark visor instead of a screen. */
function turtleFront(t) {
  casing(t);
  t.bevel(2, 2, 12, 12, "#c9c9c9", "#6b6b6b").bevel(3, 4, 10, 5, "#5a5a5a", "#dcdcdc").rect(4, 5, 8, 3, "#111111");
  t.rect(5, 6, 2, 1, "#7fcc19").rect(9, 6, 2, 1, "#7fcc19").rect(4, 11, 8, 1, "#4a4a4a");
}
function lamp(t, lit) {
  const [frame, dark, mid, light] = lit ? ["#7a4a24", "#d98a3a", "#f2c06a", "#fff0c0"] : ["#3a2416", "#4a2a18", "#5f3a22", "#75492c"];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5) + t.r() * 1.6;
    t.set(x, y, d < 3.4 ? light : d < 6.4 ? mid : dark);
  }
  t.bevel(0, 0, S, S, frame, frame);
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) t.set(x, y, frame);
  for (let i = 1; i < 15; i++) if (i % 5 === 2) t.rect(i, 1, 1, 2, frame).rect(i, 13, 1, 2, frame).rect(1, i, 2, 1, frame).rect(13, i, 2, 1, frame);
}
function bricks(t) {
  t.noise(["#7c7c7c", "#757575", "#838383", "#797979"]);
  for (const [y, x0] of [[0, 0], [8, 8]]) for (const x of [x0, x0 - 16]) {
    t.rect(x, y + 7, 16, 1, "#565656").rect(x + 15, y, 1, 8, "#565656").rect(x, y, 15, 1, "#969696").rect(x, y, 1, 7, "#969696");
  }
}
function torchOf(t, stick, tip, spark) { t.rect(7, 8, 2, 8, stick[0]).rect(7, 8, 1, 8, stick[1]).rect(7, 6, 2, 2, tip).set(7, 6, spark); }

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

function furnaceFront(t, lit) {
  PAINTERS.furnace_side(t);
  t.rect(3, 2, 10, 3, "#2a2a2a").bevel(2, 7, 12, 8, "#5a5a5a", "#a0a0a0").rect(3, 8, 10, 6, "#161616");
  if (lit) for (let x = 3; x < 13; x++) { const h = 2 + t.r() * 4 | 0; for (let y = 0; y < h; y++) t.set(x, 13 - y, y < h / 2 ? "#ffd84a" : "#f08a24"); }
}
function bucket(t, inside, shine) {
  t.rect(3, 4, 10, 1, "#e6e6e6").rect(3, 5, 10, 2, inside).rect(4, 5, 4, 1, shine).rect(3, 7, 10, 1, "#c8c8c8");
  for (let y = 8; y < 14; y++) { const x = 3 + (y - 7 >> 1); t.rect(x, y, 16 - x * 2, 1, "#b4b4b4").set(x, y, "#e6e6e6").set(15 - x, y, "#7a7a7a"); }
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
  craft_top: t => { planks(t, ["#b08150", "#a87a4a"], "#7b5735"); t.bevel(0, 0, S, S, "#79553a", "#79553a").bevel(1, 1, 14, 14, "#86603f", "#7b5735"); for (const i of [5, 10]) t.rect(3, i, 10, 1, "#5d3f22").rect(i, 3, 1, 10, "#5d3f22"); },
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
  redstone_torch_on: t => torchOf(t, ["#6b5130", "#87683f"], "#ff2a14", "#ffb09a"),
  redstone_torch_off: t => torchOf(t, ["#6b5130", "#87683f"], "#4a1410", "#5e1c16"),
  dust: t => t.noise(["#ffffff", "#e2e2e2", "#c4c4c4", "#f2f2f2"]), // Coloured by the strength of the signal
  lamp_on: t => lamp(t, true), lamp_off: t => lamp(t, false),
  stone_bricks: bricks,
  smooth_stone: t => t.noise(["#a0a0a0", "#9b9b9b", "#a5a5a5"]).bevel(0, 0, S, S, "#b2b2b2", "#848484"),
  diamond_ore: t => {
    t.noise(STONE);
    for (const [x, y] of [[3, 2], [10, 3], [6, 7], [12, 9], [2, 10], [8, 12]]) t.rect(x - 1, y, 4, 2, "#5c6f70").rect(x, y - 1, 2, 4, "#5c6f70").rect(x, y, 2, 2, "#4aedd9").set(x, y, "#d8fffa");
  },
  turtle_front: turtleFront,
  turtle_side: t => { casing(t); t.bevel(2, 2, 12, 12, "#c9c9c9", "#6b6b6b"); for (const y of [6, 9]) t.rect(5, y, 6, 1, "#6e6e6e").rect(5, y + 1, 6, 1, "#c2c2c2"); },
  turtle_top: t => { casing(t); t.bevel(2, 2, 12, 12, "#c9c9c9", "#6b6b6b").bevel(5, 5, 6, 6, "#8b8b8b", "#c6c6c6"); },
  turtle_back: t => t.noise(["#8d8d8d", "#868686", "#949494"]).bevel(4, 4, 8, 8, "#aaaaaa", "#5c5c5c"),
  pickaxe: t => {
    for (let i = 0; i < 10; i++) t.set(2 + i, 13 - i, i % 3 ? "#87683f" : "#6b5130").set(3 + i, 13 - i, "#4f3a1e");
    t.art([".ddddd....", "dlwwccdd..", ".ddddcccd.", ".....dccd.", "......dccd", "......dccd", "......dccd", ".......dcd", ".......dwd", "........d."], { d: "#0f6f66", l: "#9ff5ea", w: "#eafffc", c: "#4aedd9" }, 5, 1);
  },
  stick: t => { for (let i = 0; i < 11; i++) t.set(2 + i, 13 - i, "#87683f").set(3 + i, 13 - i, "#5c472a"); },
  apple: t => t.art([
    ".....k....", "....k.gg..", ".rrrkrrg..", "rwwrrrrrr.", "rwrrrrrrr.", "rrrrrrrrd.", "rrrrrrrrd.", "rrrrrrrdd.", ".rrrrrdd..", "..rd.dd...",
  ], { r: "#e0241c", w: "#ff9c90", d: "#9c120e", k: "#5c3a1e", g: "#5fae3a" }, 3, 3),
  redstone: t => { for (let i = 0; i < 46; i++) { const a = t.r() * 6.3, r = t.r() * 5.4; t.set(8 + Math.cos(a) * r | 0, 9 + Math.sin(a) * r * 0.75 | 0, ["#ff1a08", "#c01208", "#8a0a05"][i % 3]); } },
  iron_trapdoor: t => {
    t.noise(["#c4c4c4", "#bebebe", "#cacaca", "#c1c1c1"]).bevel(0, 0, S, S, "#e6e6e6", "#8a8a8a");
    for (const x of [3, 9]) for (const y of [3, 9]) t.bevel(x, y, 4, 4, "#7d7d7d", "#efefef").rect(x + 1, y + 1, 2, 2, "#8f8f8f");
    [[1, 1], [14, 1], [1, 14], [14, 14]].forEach(([x, y]) => t.set(x, y, "#8f8f8f"));
  },
  lock: t => t.bevel(5, 2, 6, 7, "#d8d8d8", "#9a9a9a").bevel(6, 3, 4, 6, "#9a9a9a", "#d8d8d8").clear(7, 4, 2, 4)
    .rect(3, 7, 10, 7, "#e0b030").bevel(3, 7, 10, 7, "#ffe27a", "#8a6414").rect(7, 9, 2, 3, "#3a2a10"),
  cloud: t => t.rect(0, 0, S, S, "#ffffff"),

  // Whole blocks of glass are clear, with a frame only round the outside of each wall: see blocks.js.
  clear_glass: t => t.set(4, 5, "#eefbfc").set(5, 4, "#eefbfc").set(11, 12, "#eefbfc").set(12, 11, "#eefbfc"),
  water: t => { t.noise(["#3f76e4", "#3a6fdb", "#447cea"]); for (let i = 0; i < 9; i++) t.rect(t.r() * 12 | 0, t.r() * S | 0, 3 + t.r() * 4 | 0, 1, "#6b9bf2"); },
  bubbles: t => { t.noise(["#3f76e4", "#447cea"]); for (let i = 0; i < 9; i++) { const x = t.r() * 13 | 0, y = t.r() * 13 | 0; t.bevel(x, y, 3, 3, "#e6f2ff", "#a9c9fb"); } },
  lava: t => { t.noise(["#d4500f", "#dc6114", "#cf450c", "#e06f1a"]); for (let i = 0; i < 14; i++) t.rect(t.r() * 13 | 0, t.r() * S | 0, 2 + t.r() * 4 | 0, 1 + t.r() * 2 | 0, t.r() < 0.5 ? "#f7b03a" : "#f08a24"); },
  kelp: t => { for (let y = 0; y < S; y++) { const x = 7 + Math.round(Math.sin(y / 2.5)); t.rect(x, y, 2, 1, "#4b7a2c"); if (y % 4 < 2) t.rect(x - 4 + y % 4, y, 4, 1, "#5f9636").rect(x + 2, (y + 2) % S, 4 - y % 4, 1, "#6aa33d"); } },
  sand: t => t.noise(["#dbd3a0", "#d6cb95", "#e0d8aa", "#d1c58d"]),
  soul_sand: t => { t.noise(["#51402f", "#4a3a2b", "#5a4836", "#443426"]); for (const [x, y] of [[2, 3], [9, 2], [5, 9], [11, 10]]) t.rect(x, y, 1, 2, "#2a1f16").rect(x + 2, y, 1, 2, "#2a1f16").rect(x, y + 3, 3, 1, "#2a1f16"); },
  obsidian: t => { t.noise(["#0f0a18", "#140d20", "#1a1129", "#0c0813"]); for (let i = 0; i < 12; i++) t.rect(t.r() * 14 | 0, t.r() * S | 0, 1 + t.r() * 2 | 0, 1, t.r() < 0.5 ? "#3b2a5a" : "#2a1d42"); },
  portal: t => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) t.set(x, y, ["#5a12b8", "#7a22d8", "#4a0c9c", "#a04cf0"][(Math.sin(x / 2.6 + Math.sin(y / 3) * 2) + 1) * 1.45 + t.r() | 0]); },
  sponge: t => { t.noise(["#c8c14a", "#cfc850", "#c0b843"]); for (let i = 0; i < 16; i++) t.rect(t.r() * 14 | 0, t.r() * 14 | 0, 2, 2, "#96902f"); },
  wet_sponge: t => { t.noise(["#a3a044", "#9b983d", "#aba84c"]); for (let i = 0; i < 16; i++) t.rect(t.r() * 14 | 0, t.r() * 14 | 0, 2, 2, "#5f7a4a"); },
  furnace_side: t => { cobble(t); t.bevel(0, 0, S, S, "#9a9a9a", "#4f4f4f"); },
  furnace_top: t => t.noise(["#767676", "#7e7e7e", "#6e6e6e"]).bevel(0, 0, S, S, "#9a9a9a", "#4f4f4f"),
  furnace_front: t => furnaceFront(t, false), furnace_lit: t => furnaceFront(t, true),
  dispenser_front: t => { PAINTERS.furnace_side(t); t.bevel(3, 3, 10, 10, "#5a5a5a", "#a0a0a0").rect(6, 5, 4, 1, "#161616").rect(5, 6, 6, 4, "#161616").rect(6, 10, 4, 1, "#161616"); },
  dropper_front: t => { PAINTERS.furnace_side(t); t.bevel(3, 3, 10, 10, "#5a5a5a", "#a0a0a0").rect(5, 6, 6, 2, "#161616").rect(6, 8, 4, 2, "#161616"); },
  hopper: t => t.noise(["#454548", "#4b4b4e", "#404043"]).bevel(0, 0, S, S, "#5d5d61", "#2e2e30"),
  hopper_top: t => t.noise(["#454548", "#4b4b4e"]).rect(2, 2, 12, 12, "#1c1c1e").bevel(1, 1, 14, 14, "#5d5d61", "#2e2e30"),
  wired_modem: t => { casing(t); t.bevel(4, 4, 8, 8, "#5a5a5a", "#dcdcdc").rect(5, 5, 6, 6, "#2b2b2b").rect(6, 7, 4, 2, "#c02a20"); },
  cable: t => t.noise(["#3a3a3a", "#343434", "#404040"]).rect(0, 7, S, 2, "#8a2a22").rect(7, 0, 2, S, "#8a2a22"),
  wireless_modem: t => { casing(t); t.bevel(3, 3, 10, 10, "#5a5a5a", "#dcdcdc").rect(4, 4, 8, 8, "#2b2b2b"); for (const r of [1, 3]) t.bevel(7 - r, 7 - r, r * 2 + 2, r * 2 + 2, "#7fcc19", "#4c8a0c"); },
  drive_front: t => { casing(t); t.bevel(2, 5, 12, 6, "#5a5a5a", "#dcdcdc").rect(3, 6, 10, 4, "#111111").rect(4, 7, 8, 2, "#3a5fc0").rect(6, 7, 4, 1, "#dedede").set(13, 13, "#7fcc19"); },
  piston_side: t => { cobble(t); t.noise(OAK, 0, 0, S, 4).rect(0, 3, S, 1, OAK_DARK); },
  piston_face: t => { planks(t); t.bevel(0, 0, S, S, OAK_DARK, OAK_DARK); for (let i = 0; i < 40; i++) { const a = t.r() * 6.3, r = t.r() * 5; t.set(8 + Math.cos(a) * r | 0, 8 + Math.sin(a) * r | 0, i % 3 ? "#7fbf5a" : "#93d06c"); } },
  piston_inner: t => { t.noise(["#767676", "#7e7e7e", "#6e6e6e"]).bevel(0, 0, S, S, "#9a9a9a", "#4f4f4f").rect(5, 5, 6, 6, "#4a4a4a"); },
  redstone_block: t => { t.noise(["#b01a0a", "#a51708", "#bc1f0d"]).bevel(0, 0, S, S, "#e03a22", "#6e0d04"); t.bevel(4, 4, 8, 8, "#d62f18", "#7d1106"); },
  comparator: t => { t.noise(["#a0a0a0", "#9b9b9b", "#a5a5a5"]).bevel(0, 0, S, S, "#b2b2b2", "#848484").rect(7, 3, 2, 9, "#8a1a10").rect(4, 11, 8, 2, "#8a1a10"); },
  torch_tip_on: t => t.noise(["#ff3a20", "#ff5a3a"]), torch_tip_off: t => t.noise(["#4a1410", "#5e1c16"]),

  raw_iron: t => t.art(["...ooo....", "..owwlo...", ".owllllo..", "owlldlloo.", "ollldlldlo", "oldllllldo", ".oddlldd o", "..ooooooo."], { o: "#6e5444", w: "#f0d8c4", l: "#d8b59a", d: "#a88468" }, 3, 4),
  iron_ingot: t => t.art([".......ooo.", ".....oowwlo", "...oowwllmo", ".oowwllmmdo", "owwllmmddo.", "ollmmddoo..", "ommddoo....", "oddoo......", ".oo........"], { o: "#4a4a4a", w: "#ffffff", l: "#dcdcdc", m: "#bcbcbc", d: "#8e8e8e" }, 3, 4),
  bucket: t => bucket(t, "#3a3a3a", "#2a2a2a"), water_bucket: t => bucket(t, "#3f76e4", "#6b9bf2"), lava_bucket: t => bucket(t, "#e06f1a", "#f7b03a"),
  bone_meal: t => { for (let i = 0; i < 60; i++) { const a = t.r() * 6.3, r = t.r() * 5; t.set(8 + Math.cos(a) * r | 0, 10 + Math.sin(a) * r * 0.6 | 0, ["#ffffff", "#dcdcd0", "#c0c0b4"][i % 3]); } },
  flint_and_steel: t => t.bevel(2, 3, 7, 8, "#d8d8d8", "#8e8e8e").bevel(4, 5, 5, 4, "#8e8e8e", "#d8d8d8").clear(5, 6, 4, 2).art(["..kk", ".kgk", "kggk", "kgk.", "kk.."], { k: "#1c1c1c", g: "#4a4a4a" }, 9, 8),
  ender_pearl: t => t.art(["..dddd..", ".dgglld.", "dggllwld", "dgkkllld", "dgkkgggd", "dggggggd", ".dggggd.", "..dddd.."], { d: "#0c3b34", g: "#1c7a68", l: "#34ab92", w: "#c9f7ea", k: "#0f4c42" }, 4, 4),
  boat: t => t.rect(1, 7, 14, 1, "#d0ac70").rect(1, 8, 14, 2, "#a5834c").rect(2, 10, 12, 2, "#94733f").rect(4, 12, 8, 1, "#6a5029").rect(3, 6, 10, 1, "#4c3a22"),
  saddle: t => t.art(["..bbbbbb..", ".bllllllb.", "bllllllllb", "blbbbbbblb", "bb......bb", ".g......g.", ".g......g."], { b: "#6b3a16", l: "#b9672c", g: "#c8c8c8" }, 3, 4),
  minecart: t => t.rect(2, 5, 12, 7, "#6a6a6a").bevel(2, 5, 12, 7, "#a8a8a8", "#4a4a4a").rect(4, 6, 8, 2, "#2e2e2e").rect(4, 12, 2, 2, "#3a3a3a").rect(10, 12, 2, 2, "#3a3a3a"),
  arrow: t => t.art(["....dddd....", "....dlyd....", "....dlyd....", "....dlyd....", "....dlyd....", ".ddddlydddd.", ".dlllyyyyod.", "..dlyyyyod..", "...dlyyod...", "....dyod....", ".....dd....."], { d: "#4a3200", l: "#fff3a0", y: "#ffd83a", o: "#e0a010" }, 2, 5),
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

/** A little picture of an item, as it looks in an inventory slot. `item` comes from ITEMS. */
export function itemIcon(item) {
  if (item.sprite) return tileCanvas(item.sprite);
  const [top, side] = item.cube.map(t => tileCanvas(t).getContext("2d").getImageData(0, 0, S, S).data);
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = S;
  const img = g.createImageData(S, S);
  // A cube seen from a corner: undo the projection for each pixel.
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const across = x + 0.5 - 8, down = y + 0.5 - 1; // The top face is a diamond, 14 wide and 7 high.
    if (Math.abs(across) > 7) continue;
    const u = (down / 3.5 + across / 7) / 2, v = (down / 3.5 - across / 7) / 2, wall = (down - 7 + Math.abs(across) / 2) / 7.2;
    let from, tu, tv, shade;
    if (u >= 0 && v >= 0 && u < 1 && v < 1) [from, tu, tv, shade] = [top, u, v, 1];
    else if (wall >= 0 && wall < 1) [from, tu, tv, shade] = [side, across < 0 ? (across + 7) / 7 : across / 7, wall, across < 0 ? 0.8 : 0.6];
    else continue;
    const i = ((tv * S | 0) * S + Math.min(S - 1, tu * S | 0)) * 4;
    img.data.set([from[i] * shade, from[i + 1] * shade, from[i + 2] * shade, 255], (y * S + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return c;
}
