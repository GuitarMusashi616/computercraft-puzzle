import test from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/game/world.js";
import level1 from "../src/levels/level1.js";
import sandbox from "../src/levels/sandbox.js";

const make = level => { const w = new World(); level.build(w); return w; };

/** Which blocks can be clicked from somewhere the camera can go? Casts rays from all around at `b`. */
function visible(w, level, b) {
  const [tx, ty, tz] = level.camera.target;
  let hits = 0;
  for (let yaw = 0; yaw < 360; yaw += 4) for (let pitch = 2; pitch <= 88; pitch += 4) {
    const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, d = level.camera.distance;
    const o = [tx + Math.sin(a) * Math.cos(p) * d, ty + Math.sin(p) * d, tz + Math.cos(a) * Math.cos(p) * d];
    for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.05, 0.4, 0.85]) for (const fz of [0.1, 0.5, 0.9]) {
      const t = [b.x + fx, b.y + fy, b.z + fz], v = t.map((x, i) => x - o[i]), n = Math.hypot(...v);
      if (w.raycast(o, v.map(x => x / n)) === b) hits++;
    }
  }
  return hits;
}

test("the chest is sealed in until the iron door opens", () => {
  const w = make(level1), [chest] = w.find("chest"), [computer] = w.find("computer");
  assert.equal(visible(w, level1, chest), 0);
  assert.ok(visible(w, level1, computer) > 100);
  computer.outputs = { left: 15 };
  assert.equal(w.updateRedstone().length, 1);
  assert.ok(w.find("iron_door").every(d => d.open));
  const n = visible(w, level1, chest);
  assert.ok(n > 100, `chest can be seen from ${n} rays`);
  computer.outputs = { left: 0 };
  w.updateRedstone();
  assert.ok(w.find("iron_door").every(d => !d.open));
  assert.equal(visible(w, level1, chest), 0);
});

test("only sides that reach the door open it", () => {
  // As in Minecraft, "bottom" works too: it strongly powers the cobblestone beside the door's lower half.
  for (const [side, opens] of Object.entries({ left: true, bottom: true, right: false, top: false, front: false, back: false })) {
    const w = make(level1);
    w.find("computer")[0].outputs = { [side]: 1 };
    w.updateRedstone();
    assert.equal(w.find("iron_door")[0].open, opens, side);
  }
});

test("wooden doors open by hand and reveal what is behind them", () => {
  const w = make(sandbox), [chest] = w.find("chest"), [door] = w.find("wood_door");
  const ray = () => w.raycast([-1.5, 1.6, 8], [0, -0.02, -1]);
  assert.equal(ray().type, "wood_door");
  w.setDoor(door, true);
  assert.equal(ray(), chest);
});
