// Runs a whole level without a browser: every computer in it, and the world's own clock, sped up.
import { World } from "../src/game/world.js";
import { tick } from "../src/game/sim.js";
import { runTurtle, turtleState } from "../src/game/turtle.js";
import { attachments, callPeripheral, listeners, nameDevices } from "../src/game/devices.js";
import { Machine } from "./.out/machine.mjs";

const wait = ms => new Promise(r => setTimeout(r, ms));
export const make = level => { const w = new World(); level.build(w); nameDevices(w); w.updateRedstone(); return w; };
export const SPEED = 10;

export async function play(level, { at, files = {}, disk } = {}) {
  const w = make(level), machines = new Map(), pending = new Map();
  if (disk) Object.assign(w.find("drive")[0].disk.files, disk);
  const attached = b => { const a = attachments(w, b); return { peripherals: a.peripherals, mounts: a.mounts.map(({ block, ...m }) => m) }; };
  const names = a => JSON.stringify([a.peripherals, a.mounts.map(m => m.drive)]);
  const sync = () => {
    w.updateRedstone();
    for (const [b, c] of machines) {
      if (!c.m) continue;
      c.m.setInputs(b.inputs);
      const a = attached(b);
      if (names(a) !== c.names) { c.names = names(a); c.m.setAttached(a.peripherals, a.mounts); }
    }
  };
  const off = b => { const c = machines.get(b); if (!c) return; machines.delete(b); if (c.m) { c.m.o = {}; c.m.running = false; } b.outputs = {}; b.on = false; sync(); };
  const on = b => {
    if (machines.has(b)) return;
    const c = { files: { ...b.saved, ...b.files } }, mine = () => machines.get(b) === c, a = attached(b);
    let queue = Promise.resolve();
    machines.set(b, c);
    b.on = true;
    c.names = names(a);
    c.m = new Machine({
      id: b.id, files: c.files, speed: SPEED, ...a, turtle: b.type === "turtle" ? turtleState(b) : undefined,
      onRedstone: v => { if (mine()) { b.outputs = v; sync(); } },
      onFile: (p, d) => { b.saved ??= {}; if (d === undefined) delete b.saved[p]; else b.saved[p] = d; },
      onDisk: (drive, p, d) => {
        const block = attachments(w, b).mounts.find(m => m.drive === drive).block;
        if (d === undefined) delete block.disk.files[p]; else block.disk.files[p] = d;
        for (const [o, k] of machines) if (o !== b) for (const m of attachments(w, o).mounts) if (m.block === block) k.m.fs.diskChanged(m.drive, p, d);
      },
      onPeripheral: (id, name, method, args) => { const { moved, ...r } = callPeripheral(w, b, name, method, args, control); if (moved) sync(); setTimeout(() => mine() && c.m.peripheralResponse(id, r), 50 / SPEED); },
      onTransmit: (side, channel, reply, message) => { for (const l of listeners(w, b, side)) machines.get(l.block)?.m.modemMessage(l.side, channel, reply, message, l.distance); },
      onTurtle: (id, name, args) => {
        queue = queue.then(async () => {
          if (!mine()) return;
          const { result, ms } = runTurtle(w, b, name, args);
          sync();
          if (ms) await wait(ms / SPEED);
          if (mine()) c.m.turtleResponse(id, result, turtleState(b));
        });
      },
      onStop: why => { if (mine()) { off(b); if (why === "reboot") on(b); } },
    });
  };
  const control = (b, action) => {
    if (action === "isOn") return machines.has(b);
    if (action === "shutdown" || action === "reboot") off(b);
    if (action === "turnOn" || action === "reboot") on(b);
  };
  let going = true, last = performance.now();
  (async () => { while (going) { await wait(50 / SPEED); const n = Math.floor((performance.now() - last) * SPEED / 50); last += n * 50 / SPEED; let changed = false; for (let i = 0; i < n; i++) changed = tick(w) || changed; if (changed) sync(); } })();

  const main = at ? w.find(at)[0] : w.find("computer")[0] ?? w.find("turtle")[0];
  main.files = { ...main.files, ...files };
  for (const b of w.blocks.values()) if (b.running) on(b);
  on(main);
  const c = {
    w, main, on, off, machines,
    turtle: w.find("turtle")[0],
    screen: (b = main) => machines.get(b)?.m.term.lines.map(l => l.t.trimEnd()).join("\n").trimEnd() ?? "",
    enter: async s => { const { m } = machines.get(main); for (const ch of s) m.queueEvent("char", ch); m.queueEvent("key", 257, false); await wait(20); },
    until: async (f, ms = 30000) => { for (const end = performance.now() + ms; performance.now() < end;) { if (f()) return true; await wait(10); } return false; },
    /** Run a program to its end. */
    run: async (code, ms) => {
      const { m } = machines.get(main);
      m.fs.set("t.lua", `local ok, e = pcall(function() ${code}\nend) if not ok then print(e) end print("[done]")`);
      await c.enter("clear"); await c.enter("t");
      if (!await c.until(() => /\[done\]\n(lua)?>/.test(c.screen()), ms)) throw new Error("Never finished:\n" + c.screen());
      return c.screen().split("\n").slice(1, -2).join("\n");
    },
    won: () => level.goalMet ? level.goalMet(w) : [...w.find("iron_door"), ...w.find("iron_trapdoor")].every(d => d.open),
    stuck: () => !!level.stuck?.(w),
    stop: () => { going = false; for (const b of [...machines.keys()]) off(b); },
  };
  await c.until(() => /> *$/.test(c.screen()));
  return c;
}
