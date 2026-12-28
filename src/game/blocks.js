// Block shapes. Each block is a list of boxes in sixteenths of a metre, with a texture per face.
// `flimsy` blocks take up no real room: dropped items rest among them, and they break with the block below.
// Directions: north is -z, south is +z, west is -x, east is +x.
export const DIRS = { down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
export const OPPOSITE = { down: "up", up: "down", north: "south", south: "north", west: "east", east: "west" };
export const CLOCKWISE = { north: "east", east: "south", south: "west", west: "north" };
const TURNS = { north: 0, east: 1, south: 2, west: 3 };

const all = t => ({ up: t, down: t, north: t, south: t, west: t, east: t });
const column = (side, top, bottom = top) => ({ ...all(side), up: top, down: bottom });
const box = (min, max, tex, extra) => ({ min, max, tex: typeof tex === "string" ? all(tex) : tex, ...extra });
const FULL = [[0, 0, 0], [16, 16, 16]];

/** Rotate a box that was modelled facing north. */
function turn(b, facing) {
  let { min, max, tex, uvs } = b;
  for (let i = 0; i < TURNS[facing]; i++) {
    [min, max] = [[16 - max[2], min[1], min[0]], [16 - min[2], max[1], max[0]]];
    tex = { up: tex.up, down: tex.down, east: tex.north, south: tex.east, west: tex.south, north: tex.west };
    if (uvs) uvs = { up: uvs.up, down: uvs.down, east: uvs.north, south: uvs.east, west: uvs.south, north: uvs.west };
  }
  return { ...b, min, max, tex, uvs };
}

const cube = tex => ({ solid: true, boxes: () => [box(...FULL, tex)] });

/** Redstone dust: a dot, with an arm towards everything it connects to. */
const ARMS = { north: [[6, 0, 0], [10, 0.4, 6]], south: [[6, 0, 10], [10, 0.4, 16]], west: [[0, 0, 6], [6, 0.4, 10]], east: [[10, 0, 6], [16, 0.4, 10]] };

/** The way a door's panel sits: closed doors are flush with the side they face. */
function door(material) {
  return {
    boxes: b => {
      // Modelled closed and facing north: the panel lies along the block's north side.
      // Opening swings it about the hinge (the left side as seen from the front) to lie along that side.
      const tex = `${material}_door_${b.half}`;
      const facing = b.open ? CLOCKWISE[b.facing] : b.facing;
      return [turn(box([0, 0, 0], [16, 16, 3], tex), facing)];
    },
  };
}

const plant = tex => ({ cross: tex, clickThrough: true, flimsy: true, boxes: () => [] });

const CABLE = { north: [[6, 6, 0], [10, 10, 5]], south: [[6, 6, 11], [10, 10, 16]], west: [[0, 6, 6], [5, 10, 10]], east: [[11, 6, 6], [16, 10, 10]], down: [[6, 0, 6], [10, 5, 10]], up: [[6, 11, 6], [10, 16, 10]] };

/** Bars along the edges of a glass block, apart from those where it joins up with more glass. */
function frame(joins) {
  const pairs = [["down", "up"], ["north", "south"], ["west", "east"]], bars = [];
  pairs.forEach((first, i) => pairs.slice(i + 1).forEach(second => {
    for (const a of first) for (const b of second) {
      if (joins.includes(a) || joins.includes(b)) continue;
      const min = [0, 0, 0], max = [16, 16, 16];
      for (const d of [a, b]) DIRS[d].forEach((v, k) => { if (v > 0) min[k] = 15; if (v < 0) max[k] = 1; });
      bars.push(box(min, max, "glass_edge"));
    }
  }));
  return bars;
}

/** A stone box with a hole in the side it `faces`, which can be any of the six. */
const spout = (b, tex) => box(...FULL, { ...column("furnace_side", "furnace_top"), [b.facing]: tex });

export const BLOCKS = {
  grass: cube(column("grass_side", "grass_top", "dirt")),
  dirt: cube("dirt"),
  stone: cube("stone"),
  cobble: cube("cobble"),
  planks: cube("planks"),
  log: cube(column("log_side", "log_top")),
  leaves: { solid: false, dim: true, boxes: () => [box(...FULL, "leaves")] },
  books: cube(column("books", "planks")),
  crafting_table: cube(column("craft_side", "craft_top", "planks")),
  // Not quite a full block, so it hides nothing beside it and lets light in.
  path: { boxes: () => [box([0, 0, 0], [16, 15, 16], column("path_side", "path_top", "dirt"))] },
  // `facing` is the direction you walk to climb the stairs: the tall half is on that side.
  planks_stairs: { dim: true, boxes: b => [box([0, 0, 0], [16, 8, 16], "planks"), box([0, 8, 0], [16, 16, 8], "planks")].map(x => turn(x, b.facing)) },
  planks_slab: { dim: true, boxes: () => [box([0, 0, 0], [16, 8, 16], "planks")] },
  // A pane running along its wall; `facing` points out of the wall.
  glass_pane: { boxes: b => [turn(box([0, 0, 7], [16, 16, 9], { ...all("glass_edge"), north: "glass", south: "glass" }), b.facing)] },
  wood_door: { ...door("wood"), interactive: true },
  iron_door: { ...door("iron"), interactive: true },
  // Fills the top of its block when closed, and hangs against its `facing` side when open.
  iron_trapdoor: { dynamic: true, interactive: true, boxes: b => [b.open ? turn(box([0, 0, 0], [16, 16, 3], "iron_trapdoor"), b.facing) : box([0, 13, 0], [16, 16, 16], "iron_trapdoor")] },
  computer: { solid: true, interactive: true, dynamic: true, boxes: b => [turn(box(...FULL, { ...column("computer_side", "computer_top"), north: `computer_${b.screen ?? "off"}` }), b.facing)] },
  // Drawn by its own mesh, so that the lid can move. The box is only for clicking.
  chest: { interactive: true, ownMesh: true, boxes: () => [box([1, 0, 1], [15, 14, 15], "chest")] },
  torch: { light: 14, clickThrough: true, flimsy: true, boxes: b => b.facing ? [] : [box([7, 0, 7], [9, 10, 9], "torch")], torch: true },
  bed: {
    boxes: b => {
      const top = b.part === "head" ? "bed_pillow" : "bed_top";
      const legs = b.part === "head" ? [[0, 0], [13, 0]] : [[0, 13], [13, 13]];
      return [box([0, 3, 0], [16, 9, 16], { ...all("bed_side"), up: top, down: "planks" }), ...legs.map(([x, z]) => box([x, 0, z], [x + 3, 3, z + 3], "planks"))].map(x => turn(x, b.facing));
    },
  },
  stone_bricks: cube("stone_bricks"),
  smooth_stone: cube("smooth_stone"),
  diamond_ore: cube("diamond_ore"),

  // Redstone. `power` is 0-15 and `arms` lists the directions the dust points in; the world works both out.
  // `tint` colours the texture, and `hit` is a larger shape to click on.
  redstone_dust: {
    dynamic: true, flimsy: true, boxes: b => [box([5, 0, 5], [11, 0.4, 11], "dust"), ...(b.arms ?? []).map(d => box(...ARMS[d], "dust"))],
    hit: () => [box([0, 0, 0], [16, 1, 16], "dust")],
    tint: b => b.power ? [0.62 + 0.38 * b.power / 15, 0.03 + 0.12 * (b.power / 15) ** 2, 0.02] : [0.24, 0.02, 0.02],
  },
  // Turns off while the block it hangs from (or stands on) is powered.
  redstone_torch: { dynamic: true, flimsy: true, clickThrough: true, torch: true, boxes: () => [] },
  redstone_lamp: { solid: true, dynamic: true, boxes: b => [box(...FULL, b.lit ? "lamp_on" : "lamp_off")] },
  pressure_plate: { dynamic: true, flimsy: true, interactive: true, boxes: b => [box([1, 0, 1], [15, b.pressed ? 0.5 : 1, 15], "planks")] },

  // Drawn by its own mesh, so that it can glide about. The box is only for clicking.
  turtle: { interactive: true, ownMesh: true, boxes: () => [box([2, 2, 2], [14, 14, 14], "turtle_side")] },

  // Fluids: see sim.js. Water is drawn by a mesh of its own, because it is see-through.
  water: { clickThrough: true, ownMesh: true, boxes: b => [box([0, 0, 0], [16, b.falling ? 16 : 14 - (b.level ?? 0) * 1.7, 16], "water")] },
  lava: { clickThrough: true, light: 15, joins: true, boxes: b => [box([0, 0, 0], [16, b.falling ? 16 : 14 - (b.level ?? 0) * 1.7, 16], "lava")] },
  kelp: { cross: "kelp", clickThrough: true, boxes: () => [] },
  glass: { joins: true, boxes: b => [box(...FULL, "clear_glass"), ...frame(b.joins ?? [])], hit: () => [box(...FULL, "clear_glass")] },
  sand: cube("sand"), soul_sand: cube("soul_sand"), obsidian: cube("obsidian"),
  nether_portal: { light: 11, clickThrough: true, boxes: b => [turn(box([0, 0, 6], [16, 16, 10], "portal"), b.facing)] },

  // Containers. All of them have `slots`: see inventory.js.
  furnace: { solid: true, dynamic: true, boxes: b => [turn(box(...FULL, { ...column("furnace_side", "furnace_top"), north: b.lit ? "furnace_lit" : "furnace_front" }), b.facing)] },
  dispenser: { solid: true, boxes: b => [spout(b, "dispenser_front")] },
  dropper: { solid: true, boxes: b => [spout(b, "dropper_front")] },
  hopper: { boxes: () => [box([0, 10, 0], [16, 16, 16], column("hopper", "hopper_top")), box([4, 4, 4], [12, 10, 12], "hopper"), box([6, 0, 6], [10, 4, 10], "hopper")] },

  // Networks. Cables join up with modems, and modems with whatever they touch.
  wired_modem: { solid: true, boxes: () => [box(...FULL, "wired_modem")] },
  cable: { boxes: b => [box([5, 5, 5], [11, 11, 11], "cable"), ...(b.joins ?? []).map(d => box(...CABLE[d], "cable"))], hit: () => [box([4, 4, 4], [12, 12, 12], "cable")] },
  wireless_modem: { boxes: () => [box([2, 0, 2], [14, 3, 14], "wireless_modem")] },
  drive: { solid: true, boxes: b => [turn(box(...FULL, { ...column("computer_side", "computer_top"), north: "drive_front" }), b.facing)] },

  // `facing` is the way a piston pushes, and the way a comparator's signal goes.
  piston: { solid: true, dynamic: true, boxes: b => [turn(box([0, 0, b.extended ? 4 : 0], [16, 16, 16], { ...all("piston_side"), north: b.extended ? "piston_inner" : "piston_face", south: "piston_inner" }), b.facing)] },
  piston_head: { dynamic: true, boxes: b => [turn(box([0, 0, 0], [16, 16, 4], { ...all("planks"), north: "piston_face" }), b.facing), turn(box([6, 6, 4], [10, 10, 20], "planks"), b.facing)] },
  redstone_block: cube("redstone_block"),
  comparator: {
    dynamic: true, flimsy: true, boxes: b => [
      box([0, 0, 0], [16, 2, 16], { ...all("smooth_stone"), up: "comparator" }), box([7, 2, 2], [9, 5, 4], b.power ? "torch_tip_on" : "torch_tip_off"),
      ...[4, 10].map(x => box([x, 2, 11], [x + 2, 7, 13], b.power ? "torch_tip_on" : "torch_tip_off")),
    ].map(x => turn(x, b.facing)),
  },
  grass_tuft: { ...plant("grass_tuft"), replaceable: true }, poppy: plant("poppy"), dandelion: plant("dandelion"), cornflower: plant("cornflower"),
};
for (const name of ["wood_door", "iron_door"]) BLOCKS[name].dynamic = true;

/** What each block is called, and what a turtle gets for mining it. */
const NAMES = {
  grass: ["grass_block", "dirt"], dirt: ["dirt", "dirt"], stone: ["stone", "cobblestone"], cobble: ["cobblestone", "cobblestone"],
  planks: ["oak_planks", "oak_planks"], log: ["oak_log", "oak_log"], leaves: ["oak_leaves"], books: ["bookshelf"], path: ["dirt_path", "dirt"],
  crafting_table: ["crafting_table", "crafting_table"], stone_bricks: ["stone_bricks", "stone_bricks"], smooth_stone: ["smooth_stone", "smooth_stone"],
  diamond_ore: ["diamond_ore", "diamond"], grass_tuft: ["short_grass"], redstone_dust: ["redstone_wire", "redstone"], pressure_plate: ["oak_pressure_plate"],
  sand: ["sand", "sand"], soul_sand: ["soul_sand", "soul_sand"], obsidian: ["obsidian", "obsidian"], furnace: ["furnace", "furnace"], kelp: ["kelp_plant", "kelp"], torch: ["torch", "torch"],
  piston: ["sticky_piston"], redstone_torch: ["redstone_torch"],
  planks_stairs: ["oak_stairs"], planks_slab: ["oak_slab"], wood_door: ["oak_door"], bed: ["red_bed"],
};
const COMPUTERCRAFT = { computer: "computer_normal", turtle: "turtle_normal", drive: "disk_drive", wired_modem: "wired_modem_full", cable: "cable", wireless_modem: "wireless_modem_normal" };
export const blockName = b => COMPUTERCRAFT[b.type] ? "computercraft:" + COMPUTERCRAFT[b.type] : "minecraft:" + (NAMES[b.type]?.[0] ?? b.type);
export const blockDrop = b => NAMES[b.type]?.[1] && "minecraft:" + NAMES[b.type][1];
