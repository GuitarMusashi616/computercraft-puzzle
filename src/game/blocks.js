// Block shapes. Each block is a list of boxes in sixteenths of a metre, with a texture per face.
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

const plant = tex => ({ cross: tex, clickThrough: true, boxes: () => [] });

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
  computer: { solid: true, interactive: true, dynamic: true, boxes: b => [turn(box(...FULL, { ...column("computer_side", "computer_top"), north: `computer_${b.screen ?? "off"}` }), b.facing)] },
  // Drawn by its own mesh, so that the lid can move. The box is only for clicking.
  chest: { interactive: true, ownMesh: true, boxes: () => [box([1, 0, 1], [15, 14, 15], "chest")] },
  torch: { light: 14, clickThrough: true, boxes: b => b.facing ? [] : [box([7, 0, 7], [9, 10, 9], "torch")], torch: true },
  bed: {
    boxes: b => {
      const top = b.part === "head" ? "bed_pillow" : "bed_top";
      const legs = b.part === "head" ? [[0, 0], [13, 0]] : [[0, 13], [13, 13]];
      return [box([0, 3, 0], [16, 9, 16], { ...all("bed_side"), up: top, down: "planks" }), ...legs.map(([x, z]) => box([x, 0, z], [x + 3, 3, z + 3], "planks"))].map(x => turn(x, b.facing));
    },
  },
  grass_tuft: plant("grass_tuft"), poppy: plant("poppy"), dandelion: plant("dandelion"), cornflower: plant("cornflower"),
};
for (const name of ["wood_door", "iron_door"]) BLOCKS[name].dynamic = true;
