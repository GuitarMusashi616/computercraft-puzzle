// Items: what turtles carry. `fuel` is how many moves one gives.
// The mod gives 15 for a log or a plank. It is 4 here, so that distances fit on a small island. What matters
// is the same in both: a log burns for no longer than one plank, so crafting it into four is worth four times as much.
const WOOD_FUEL = 4;
export const ITEMS = {
  "minecraft:oak_log": { title: "Oak Log", cube: ["log_top", "log_side"], fuel: WOOD_FUEL, places: "log" },
  "minecraft:oak_planks": { title: "Oak Planks", cube: ["planks", "planks"], fuel: WOOD_FUEL, places: "planks" },
  "minecraft:crafting_table": { title: "Crafting Table", cube: ["craft_top", "craft_side"], fuel: WOOD_FUEL, places: "crafting_table", upgrade: true },
  "minecraft:stick": { title: "Stick", sprite: "stick", fuel: 1 },
  "minecraft:diamond_pickaxe": { title: "Diamond Pickaxe", sprite: "pickaxe", stack: 1, upgrade: true, digs: true },
  "minecraft:diamond": { title: "Diamond", sprite: "diamond" },
  "minecraft:apple": { title: "Apple", sprite: "apple" },
  "minecraft:redstone": { title: "Redstone Dust", sprite: "redstone" },
  "minecraft:dirt": { title: "Dirt", cube: ["dirt", "dirt"], places: "dirt" },
  "minecraft:cobblestone": { title: "Cobblestone", cube: ["cobble", "cobble"], places: "cobble" },
  "minecraft:stone_bricks": { title: "Stone Bricks", cube: ["stone_bricks", "stone_bricks"], places: "stone_bricks" },
  "minecraft:smooth_stone": { title: "Smooth Stone", cube: ["smooth_stone", "smooth_stone"], places: "smooth_stone" },
};
export const stackSize = name => ITEMS[name].stack ?? 64;

const LOG = "minecraft:oak_log", PLANK = "minecraft:oak_planks";
// Shapes with the empty rows and columns trimmed off.
const RECIPES = [
  { shape: [[LOG]], gives: PLANK, count: 4 },
  { shape: [[PLANK, PLANK], [PLANK, PLANK]], gives: "minecraft:crafting_table", count: 1 },
  { shape: [[PLANK], [PLANK]], gives: "minecraft:stick", count: 4 },
];

/** Find the recipe for a 3x3 grid of item names (or undefined for empty). */
export function findRecipe(grid) {
  let rows = [0, 1, 2].map(y => grid.slice(y * 3, y * 3 + 3));
  const cols = [0, 1, 2].filter(x => rows.some(r => r[x]));
  const used = rows.flatMap((r, y) => r.some(Boolean) ? [y] : []);
  if (!used.length) return;
  rows = rows.slice(used[0], used.at(-1) + 1).map(r => r.slice(cols[0], cols.at(-1) + 1));
  return RECIPES.find(({ shape }) => shape.length === rows.length && shape[0].length === rows[0].length && shape.every((r, y) => r.every((name, x) => name === rows[y][x])));
}
