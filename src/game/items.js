// Items: what turtles and chests hold. `fuel` is how many moves one gives a turtle, `burns` is how many ticks
// it keeps a furnace alight, and `smelts` is what it turns into there.
// The mod gives 15 for a log or a plank. It is 4 here, so that distances fit on a small island. What matters
// is the same in both: a log burns for no longer than one plank, so crafting it into four is worth four times as much.
const WOOD_FUEL = 4;
export const ITEMS = {
  "minecraft:oak_log": { title: "Oak Log", cube: ["log_top", "log_side"], fuel: WOOD_FUEL, burns: 300, places: "log" },
  "minecraft:oak_planks": { title: "Oak Planks", cube: ["planks", "planks"], fuel: WOOD_FUEL, burns: 300, places: "planks" },
  "minecraft:crafting_table": { title: "Crafting Table", cube: ["craft_top", "craft_side"], fuel: WOOD_FUEL, burns: 300, places: "crafting_table", upgrade: true },
  "minecraft:stick": { title: "Stick", sprite: "stick", fuel: 1, burns: 100 },
  "minecraft:diamond_pickaxe": { title: "Diamond Pickaxe", sprite: "pickaxe", stack: 1, upgrade: true, digs: true },
  "minecraft:diamond": { title: "Diamond", sprite: "diamond" },
  "minecraft:apple": { title: "Apple", sprite: "apple" },
  "minecraft:redstone": { title: "Redstone Dust", sprite: "redstone" },
  "minecraft:dirt": { title: "Dirt", cube: ["dirt", "dirt"], places: "dirt" },
  "minecraft:cobblestone": { title: "Cobblestone", cube: ["cobble", "cobble"], places: "cobble", smelts: "minecraft:stone" },
  "minecraft:stone_bricks": { title: "Stone Bricks", cube: ["stone_bricks", "stone_bricks"], places: "stone_bricks" },
  "minecraft:smooth_stone": { title: "Smooth Stone", cube: ["smooth_stone", "smooth_stone"], places: "smooth_stone" },
  "minecraft:stone": { title: "Stone", cube: ["stone", "stone"], places: "stone", smelts: "minecraft:smooth_stone" },
  "minecraft:furnace": { title: "Furnace", cube: ["furnace_top", "furnace_front"], places: "furnace" },
  "minecraft:obsidian": { title: "Obsidian", cube: ["obsidian", "obsidian"], places: "obsidian" },
  "minecraft:sand": { title: "Sand", cube: ["sand", "sand"], places: "sand" },
  "minecraft:soul_sand": { title: "Soul Sand", cube: ["soul_sand", "soul_sand"], places: "soul_sand" },
  "minecraft:sponge": { title: "Sponge", cube: ["sponge", "sponge"] },
  "minecraft:wet_sponge": { title: "Wet Sponge", cube: ["wet_sponge", "wet_sponge"], smelts: "minecraft:sponge" },
  "minecraft:raw_iron": { title: "Raw Iron", sprite: "raw_iron", smelts: "minecraft:iron_ingot" },
  "minecraft:iron_ingot": { title: "Iron Ingot", sprite: "iron_ingot" },
  "minecraft:bucket": { title: "Bucket", sprite: "bucket", stack: 16 },
  "minecraft:water_bucket": { title: "Water Bucket", sprite: "water_bucket", stack: 1 },
  "minecraft:lava_bucket": { title: "Lava Bucket", sprite: "lava_bucket", stack: 1, fuel: 1000, burns: 20000 },
  "minecraft:torch": { title: "Torch", sprite: "torch" },
  "minecraft:poppy": { title: "Poppy", sprite: "poppy", places: "poppy" },
  "minecraft:kelp": { title: "Kelp", sprite: "kelp" },
  "minecraft:bone_meal": { title: "Bone Meal", sprite: "bone_meal" },
  "minecraft:flint_and_steel": { title: "Flint and Steel", sprite: "flint_and_steel", stack: 1 },
  "minecraft:ender_pearl": { title: "Ender Pearl", sprite: "ender_pearl", stack: 16 },
  "minecraft:oak_boat": { title: "Oak Boat", sprite: "boat", stack: 1, burns: 1200 },
  "minecraft:saddle": { title: "Saddle", sprite: "saddle", stack: 1 },
  "minecraft:minecart": { title: "Minecart", sprite: "minecart", stack: 1 },
  "computercraft:wireless_modem_normal": { title: "Wireless Modem", cube: ["wireless_modem", "wireless_modem"], upgrade: true },
};
export const stackSize = name => ITEMS[name].stack ?? 64;

const LOG = "minecraft:oak_log", PLANK = "minecraft:oak_planks", COBBLE = "minecraft:cobblestone", STONE = "minecraft:stone";
// Shapes with the empty rows and columns trimmed off.
const RECIPES = [
  { shape: [[LOG]], gives: PLANK, count: 4 },
  { shape: [[PLANK, PLANK], [PLANK, PLANK]], gives: "minecraft:crafting_table", count: 1 },
  { shape: [[PLANK], [PLANK]], gives: "minecraft:stick", count: 4 },
  { shape: [[COBBLE, COBBLE, COBBLE], [COBBLE, undefined, COBBLE], [COBBLE, COBBLE, COBBLE]], gives: "minecraft:furnace", count: 1 },
  { shape: [[STONE, STONE], [STONE, STONE]], gives: "minecraft:stone_bricks", count: 4 },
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
