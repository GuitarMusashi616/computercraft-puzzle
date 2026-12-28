// Scenery that several levels share.

/** A floating island: grass from one corner to the other, narrowing to a point underneath. */
export function island(w, x1, z1, x2, z2, under = "stone") {
  w.fill([x1, 0, z1], [x2, 0, z2], "grass");
  w.fill([x1, -1, z1], [x2, -1, z2], "dirt");
  w.fill([x1 + 1, -2, z1 + 1], [x2 - 1, -2, z2 - 1], "dirt");
  w.fill([x1 + 2, -3, z1 + 2], [x2 - 2, -3, z2 - 2], under);
  for (const x of [x1, x2]) for (const z of [z1, z2]) for (const y of [0, -1]) w.set(x, y, z);
}

/** Plants, dotted about on bare grass. */
export function plants(w, spots) {
  for (const [type, cells] of Object.entries(spots)) for (const [x, z] of cells) if (!w.get(x, 1, z) && w.get(x, 0, z)?.type === "grass") w.set(x, 1, z, type);
}

/** Lay a row of blocks at each of these places. */
export const put = (w, type, cells, props) => { for (const c of cells) w.set(...c, type, props); };

/** The vault of level 3: the outer door is at z = -1, the inner one at z = -3, and the chest is behind them. */
export function vault(w) {
  w.fill([-1, 0, -6], [1, 0, -1], "stone_bricks");
  w.fill([-1, 1, -6], [1, 4, -1], "stone_bricks");
  w.fill([0, 1, -5], [0, 2, -1], null);
  w.door(0, 1, -1, "iron_door", "south");
  w.door(0, 1, -3, "iron_door", "south");
  w.set(0, 1, -4, "chest", { facing: "south", goal: true });
}

/** A turtle's radio program: it does as it is told, and says how it went. */
export const RADIO = [
  'rednet.open("left")',
  'rednet.host("crane", "dock")',
  'print("Waiting for orders.")',
  "while true do",
  '  local sender, order = rednet.receive("crane")',
  '  local name, n = tostring(order):match("^(%a+) ?(%d*)$")',
  "  local action = turtle[name]",
  "  local ok = action ~= nil and action(tonumber(n))",
  '  rednet.send(sender, ok, "crane")',
  "end",
].join("\n") + "\n";
