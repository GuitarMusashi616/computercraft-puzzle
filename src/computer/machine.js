// A single ComputerCraft computer: a Lua VM plus the native APIs (term, fs, os, redstone, ...) that the
// ROM is built on. Knows nothing about the browser; see worker.js for the glue.
import lua from "fengari/src/lua.js";
import lauxlib from "fengari/src/lauxlib.js";
import { luaopen_base } from "fengari/src/lbaselib.js";
import { luaopen_coroutine } from "fengari/src/lcorolib.js";
import { luaopen_string } from "fengari/src/lstrlib.js";
import { luaopen_table } from "fengari/src/ltablib.js";
import { luaopen_math } from "fengari/src/lmathlib.js";
import { luaopen_utf8 } from "fengari/src/lutf8lib.js";
import { luaopen_debug } from "fengari/src/ldblib.js";
import romFiles from "virtual:rom";
import { FileSystem } from "./fs.js";
import { Terminal } from "./term.js";
import { errorInfo } from "./errorinfo.js";
import { formatDate } from "./date.js";

const TIMEOUT = 7000; // Same limit as the mod: 7 seconds without yielding.
const GRACE = 1500; // Then whatever caught the error gets a moment to tidy up.
const SIDES = ["top", "bottom", "left", "right", "front", "back"];
const MAX_EVENTS = 256;

export class LuaError extends Error {
  constructor(message, level = 1) { super(message); this.level = level; }
}

export const bytes = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
export function latin1(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
  return s;
}

// ---- Lua <-> JS values ----
// Lua strings are byte strings, and become JS strings with one char per byte.

function toJS(L, idx, depth = 0) {
  switch (lua.lua_type(L, idx)) {
    case lua.LUA_TBOOLEAN: return lua.lua_toboolean(L, idx);
    case lua.LUA_TNUMBER: return lua.lua_tonumber(L, idx);
    case lua.LUA_TSTRING: return latin1(lua.lua_tostring(L, idx));
    case lua.LUA_TTABLE: {
      const map = new Map();
      if (depth > 32) return map;
      idx = lua.lua_absindex(L, idx);
      lauxlib.luaL_checkstack(L, 4);
      lua.lua_pushnil(L);
      while (lua.lua_next(L, idx)) {
        const k = toJS(L, -2, depth + 1), v = toJS(L, -1, depth + 1);
        if (k !== undefined && v !== undefined) map.set(k, v);
        lua.lua_pop(L, 1);
      }
      return map;
    }
    default: return undefined; // Functions, threads, ... cannot cross over, as in the mod.
  }
}

function push(L, v) {
  if (v === undefined || v === null) return lua.lua_pushnil(L);
  switch (typeof v) {
    case "boolean": return lua.lua_pushboolean(L, v);
    case "number": return lua.lua_pushnumber(L, v);
    case "string": return lua.lua_pushstring(L, bytes(v));
    case "function": return lua.lua_pushcfunction(L, wrap(v));
  }
  lauxlib.luaL_checkstack(L, 4);
  lua.lua_newtable(L);
  const entries = Array.isArray(v) ? v.map((x, i) => [i + 1, x]) : v instanceof Map ? v : Object.entries(v);
  for (const [k, x] of entries) {
    push(L, k);
    push(L, x);
    lua.lua_rawset(L, -3);
  }
}

/** Expose a JS function to Lua. It receives an array of arguments and returns an array of results. */
function wrap(f) {
  return L => {
    const args = [];
    for (let i = 1, n = lua.lua_gettop(L); i <= n; i++) args.push(toJS(L, i));
    let results;
    try {
      results = f(args) ?? [];
    } catch (e) {
      if (!(e instanceof LuaError)) throw e;
      if (e.level > 0) lauxlib.luaL_where(L, e.level); else lua.lua_pushstring(L, bytes(""));
      lua.lua_pushstring(L, bytes(e.message));
      lua.lua_concat(L, 2);
      return lua.lua_error(L);
    }
    lauxlib.luaL_checkstack(L, results.length + 4);
    for (const r of results) push(L, r);
    return results.length;
  };
}

// ---- Argument checking, worded as the mod does ----

const typeName = v => v === undefined ? "nil" : v instanceof Map ? "table" : typeof v;
function arg(args, i, type) {
  if (typeName(args[i]) !== type) throw new LuaError(`bad argument #${i + 1} (${type} expected, got ${i < args.length ? typeName(args[i]) : "no value"})`);
  return args[i];
}
export const num = (a, i) => arg(a, i, "number");
export const int = (a, i) => { const n = Math.trunc(num(a, i)); if (!Number.isFinite(n)) throw new LuaError(`bad argument #${i + 1} (number expected, got ${n !== n ? "nan" : n > 0 ? "inf" : "-inf"})`); return n; };
export const str = (a, i) => typeof a[i] === "number" ? String(a[i]) : arg(a, i, "string");
export const bool = (a, i) => arg(a, i, "boolean");
export const opt = (f, a, i, def) => a[i] === undefined ? def : f(a, i);

function side(a, i) {
  const s = str(a, i);
  if (!SIDES.includes(s)) throw new LuaError(`bad argument #${i + 1} (unknown option ${s})`);
  return s;
}

const unsigned = (a, i) => { const n = num(a, i) % 4294967296; return (n < 0 ? n + 4294967296 : n) >>> 0; };

export class Machine {
  /**
   * @param {object} o
   * @param {Record<string, string|null>} [o.files] Saved files (null marks a directory).
   * @param {boolean} [o.advanced]
   * @param {(outputs: Record<string, number>) => void} [o.onRedstone]
   * @param {object} [o.turtle] Makes this a turtle: what it knows about itself, from turtleState().
   * @param {(id: number, name: string, args: any[]) => void} [o.onTurtle] A command for the turtle's body. Answer with turtleResponse().
   * @param {object[]} [o.peripherals] What is attached, from attachments() in game/devices.js.
   * @param {object[]} [o.mounts] Disks that can be read: { path, drive, files }.
   * @param {(id: number, name: string, method: string, args: any[]) => void} [o.onPeripheral] A call to a peripheral. Answer with peripheralResponse().
   * @param {(side: string, channel: number, reply: number, message: any) => void} [o.onTransmit]
   * @param {(drive: string, path: string, data: string|null|undefined) => void} [o.onDisk]
   * @param {number} [o.speed] Makes timers run faster, for the tests.
   * @param {(path: string, data: string|null|undefined) => void} [o.onFile] undefined means deleted.
   * @param {(term: Terminal) => void} [o.onScreen]
   * @param {(state: "off"|"reboot") => void} [o.onStop]
   * @param {(label: string|undefined) => void} [o.onLabel]
   */
  constructor(o = {}) {
    this.o = o;
    this.id = o.id ?? 0;
    this.label = o.label;
    this.started = Date.now();
    this.worldStart = o.worldStart ?? Date.now();
    this.running = true;
    this.pendingStop = null;
    this.queue = [];
    this.timers = new Map();
    this.nextTimer = 0;
    this.pumping = false;
    this.filter = undefined;
    this.redstone = Object.fromEntries(SIDES.map(s => [s, 0]));
    this.inputs = Object.fromEntries(SIDES.map(s => [s, 0]));
    this.bundled = Object.fromEntries(SIDES.map(s => [s, 0]));
    this.turtle = o.turtle;
    this.nextCommand = 0;
    this.term = o.turtle ? new Terminal(39, 13, !!o.advanced) : new Terminal(51, 19, !!o.advanced);
    this.fs = new FileSystem(romFiles, o.files ?? {}, (p, d) => o.onFile?.(p, d), (drive, p, d) => o.onDisk?.(drive, p, d));
    this.peripherals = o.peripherals ?? [];
    this.channels = new Map(); // The open channels of each modem, by side
    this.fs.setMounts(o.mounts ?? []);
    this.createVM();
    this.resume([]);
    this.pump();
  }

  // ---- Lua state ----

  createVM() {
    const L = this.L = lauxlib.luaL_newstate();
    for (const [name, open] of Object.entries({ _G: luaopen_base, coroutine: luaopen_coroutine, string: luaopen_string, table: luaopen_table, math: luaopen_math, utf8: luaopen_utf8, debug: luaopen_debug })) {
      lauxlib.luaL_requiref(L, bytes(name), open, 1);
      lua.lua_pop(L, 1);
    }
    lua.lua_atnativeerror(L, L => {
      const e = lua.lua_touserdata(L, 1);
      push(L, e instanceof RangeError ? "stack overflow" : `vm error: ${e?.message ?? e}`);
      return 1;
    });
    for (const [name, value] of Object.entries(this.apis())) {
      push(L, value);
      lua.lua_setglobal(L, bytes(name));
    }
    lua.lua_pushcfunction(L, errorInfo);
    lua.lua_setglobal(L, bytes("__error_info"));

    this.co = lua.lua_newthread(L);
    // New coroutines inherit the hook, so everything is covered by the timeout.
    lua.lua_sethook(this.co, L => {
      const now = Date.now();
      if (now - this.lastFlush > 50) { this.lastFlush = now; this.flush(); }
      if (now - this.sliceStart > TIMEOUT) {
        this.sliceStart = now - TIMEOUT + GRACE;
        lauxlib.luaL_where(L, 0);
        lua.lua_pushstring(L, bytes("Too long without yielding"));
        lua.lua_concat(L, 2);
        lua.lua_error(L);
      }
    }, lua.LUA_MASKCOUNT, 5000);

    const bios = romFiles["bios.lua"];
    if (lauxlib.luaL_loadbuffer(this.co, bytes(bios), bios.length, bytes("@bios.lua")) !== lua.LUA_OK)
      throw new Error(latin1(lua.lua_tostring(this.co, -1)));
  }

  resume(event) {
    const co = this.co;
    this.sliceStart = this.lastFlush = Date.now();
    for (const v of event) push(co, v);
    const status = lua.lua_resume(co, this.L, event.length);
    if (status === lua.LUA_YIELD) {
      this.filter = lua.lua_gettop(co) > 0 && lua.lua_type(co, 1) === lua.LUA_TSTRING ? latin1(lua.lua_tostring(co, 1)) : undefined;
      lua.lua_settop(co, 0);
    } else {
      this.running = false;
      if (status !== lua.LUA_OK && !this.pendingStop) {
        // The BIOS itself crashed. Show the mod's blue... well, red-on-black screen of death.
        const t = this.term;
        t.fg = "e"; t.bg = "f"; t.clear(); t.setCursor(1, 1); t.blink = false;
        t.write("Error running computer");
        t.setCursor(1, 2);
        t.write(latin1(lauxlib.luaL_tolstring(co, -1)));
      }
    }
    if (this.pendingStop) this.running = false;
    this.flush();
    if (!this.running) {
      for (const t of this.timers.values()) clearTimeout(t);
      this.timers.clear();
      for (const s of SIDES) this.redstone[s] = this.bundled[s] = 0;
      this.o.onRedstone?.({ ...this.redstone });
      this.o.onStop?.(this.pendingStop ?? "off");
    }
  }

  flush() {
    if (!this.term.dirty) return;
    this.term.dirty = false;
    this.o.onScreen?.(this.term);
  }

  queueEvent(name, ...args) {
    if (!this.running || this.queue.length >= MAX_EVENTS) return;
    this.queue.push([name, ...args]);
    this.pump();
  }

  /** A turtle command has finished. */
  turtleResponse(id, result, state) {
    const changed = JSON.stringify(state.slots) !== JSON.stringify(this.turtle.slots);
    this.turtle = state;
    // Straight into the queue: a response lost to a full queue would leave the program waiting for ever.
    this.queue.push(["turtle_response", id, ...result]);
    if (changed) this.queueEvent("turtle_inventory");
    this.pump();
  }

  /** A peripheral has answered: with { result }, or { error }. */
  peripheralResponse(id, { result, error }) {
    this.queue.push(error === undefined ? ["task_complete", id, true, ...result] : ["task_complete", id, false, error]);
    this.pump();
  }

  /** Peripherals or disks have come or gone. */
  setAttached(peripherals, mounts) {
    const had = this.peripherals, hadDisks = this.fs.mounts;
    this.peripherals = peripherals;
    this.fs.setMounts(mounts);
    for (const p of had) if (!peripherals.some(q => q.name === p.name)) { this.channels.delete(p.name); this.queueEvent("peripheral_detach", p.name); }
    for (const p of peripherals) if (!had.some(q => q.name === p.name)) this.queueEvent("peripheral", p.name);
    for (const m of hadDisks) if (!mounts.some(n => n.drive === m.drive)) this.queueEvent("disk_eject", m.drive);
    for (const m of mounts) if (!hadDisks.some(n => n.drive === m.drive)) this.queueEvent("disk", m.drive);
  }

  modemMessage(side, channel, reply, message, distance) {
    if (this.channels.get(side)?.has(channel)) this.queueEvent("modem_message", side, channel, reply, message, distance);
  }

  /** The redstone signals reaching the computer have changed. */
  setInputs(inputs) {
    if (SIDES.every(s => (inputs[s] ?? 0) === this.inputs[s])) return;
    for (const s of SIDES) this.inputs[s] = inputs[s] ?? 0;
    this.queueEvent("redstone");
  }

  pump() {
    if (this.pumping) return;
    this.pumping = true;
    // One event per macrotask, so that input arriving meanwhile is seen in order.
    const step = () => {
      const event = this.queue.shift();
      if (!event || !this.running) { this.pumping = false; return; }
      if (this.filter === undefined || event[0] === this.filter || event[0] === "terminate") this.resume(event);
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
  }

  // ---- Time. A Minecraft day lasts 20 minutes, and worlds start at 6:00 on day 1. ----

  gameTime() {
    const hours = 6 + (Date.now() - this.worldStart) / 50000;
    return { day: 1 + Math.floor(hours / 24), time: Math.floor(hours % 24 * 1000) / 1000 };
  }

  startTimer(ms, name) {
    const id = this.nextTimer++;
    // The mod runs at 20 ticks per second, and timers always take at least one tick.
    const ticks = Math.max(1, Math.round(ms / 50));
    this.timers.set(id, setTimeout(() => { this.timers.delete(id); this.queueEvent(name, id); }, Math.min(ticks * 50 / (this.o.speed ?? 1), 2 ** 31 - 1)));
    return id;
  }

  cancelTimer(id) { clearTimeout(this.timers.get(id)); this.timers.delete(id); }

  apis() {
    const setOutput = (s, level) => {
      if (this.redstone[s] === level) return;
      this.redstone[s] = level;
      this.o.onRedstone?.({ ...this.redstone });
    };
    const setAnalog = a => {
      const s = side(a, 0), v = int(a, 1);
      if (v < 0 || v > 15) throw new LuaError("Expected number in range 0-15");
      setOutput(s, v);
    };
    const getAnalogOutput = a => [this.redstone[side(a, 0)]];
    const getAnalogInput = a => [this.inputs[side(a, 0)]];
    const redstone = {
      getSides: () => [SIDES],
      setOutput: a => { const s = side(a, 0); setOutput(s, bool(a, 1) ? 15 : 0); },
      getOutput: a => [this.redstone[side(a, 0)] > 0],
      getInput: a => [this.inputs[side(a, 0)] > 0],
      setAnalogOutput: setAnalog, setAnalogueOutput: setAnalog,
      getAnalogOutput, getAnalogueOutput: getAnalogOutput,
      getAnalogInput, getAnalogueInput: getAnalogInput,
      setBundledOutput: a => { this.bundled[side(a, 0)] = int(a, 1); },
      getBundledOutput: a => [this.bundled[side(a, 0)]],
      getBundledInput: a => { side(a, 0); return [0]; },
      testBundledInput: a => { side(a, 0); return [int(a, 1) === 0]; },
    };

    const locale = a => (opt(str, a, 0, "ingame")).toLowerCase();
    const local = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    const badLocale = () => { throw new LuaError("Unsupported operation"); };
    const hoursOf = d => d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    const stop = kind => () => { this.pendingStop = kind; };
    const setLabel = a => {
      let l = opt(str, a, 0);
      if (l !== undefined) l = l.replace(/[^\x20-\x7e\xa1-\xac\xae-\xff]/g, "").slice(0, 32);
      this.label = l || undefined;
      this.o.onLabel?.(this.label);
    };
    const os = {
      queueEvent: a => { const n = str(a, 0); this.queueEvent(n, ...a.slice(1)); },
      startTimer: a => [this.startTimer(num(a, 0) * 1000, "timer")],
      cancelTimer: a => { this.cancelTimer(int(a, 0)); },
      setAlarm: a => {
        const t = num(a, 0);
        if (!(t >= 0 && t < 24)) throw new LuaError("Number out of range");
        let delta = t - this.gameTime().time;
        if (delta <= 0) delta += 24;
        return [this.startTimer(delta * 50000, "alarm")];
      },
      cancelAlarm: a => { this.cancelTimer(int(a, 0)); },
      shutdown: stop("off"),
      reboot: stop("reboot"),
      getComputerID: () => [this.id], computerID: () => [this.id],
      getComputerLabel: () => this.label === undefined ? [] : [this.label],
      computerLabel: () => this.label === undefined ? [] : [this.label],
      setComputerLabel: setLabel,
      clock: () => [Math.floor((Date.now() - this.started) / 50) / 20],
      time: a => {
        if (a[0] instanceof Map) {
          const f = (k, d) => { const v = a[0].get(k); if (v === undefined && d === undefined) throw new LuaError(`field "${k}" missing in date table`); return Number(v ?? d); };
          return [new Date(f("year"), f("month") - 1, f("day"), f("hour", 12), f("min", 0), f("sec", 0)).getTime() / 1000];
        }
        switch (locale(a)) {
          case "ingame": return [this.gameTime().time];
          case "utc": return [hoursOf(new Date())];
          case "local": return [hoursOf(local(new Date()))];
          default: badLocale();
        }
      },
      day: a => {
        switch (locale(a)) {
          case "ingame": return [this.gameTime().day];
          case "utc": return [Math.floor(Date.now() / 86400000)];
          case "local": return [Math.floor(local(new Date()).getTime() / 86400000)];
          default: badLocale();
        }
      },
      epoch: a => {
        switch (locale(a)) {
          case "ingame": { const t = this.gameTime(); return [Math.floor(t.day * 86400000 + t.time * 3600000)]; }
          case "utc": return [Date.now()];
          case "local": return [local(new Date()).getTime()];
          case "nano": return [Math.floor(performance.now() * 1e6)];
          default: badLocale();
        }
      },
      date: a => {
        let format = opt(str, a, 0, "%c");
        let d = new Date(opt(num, a, 1, Math.floor(Date.now() / 1000)) * 1000);
        if (format.startsWith("!")) format = format.slice(1); else d = local(d);
        if (format.startsWith("*t")) {
          const start = Date.UTC(d.getUTCFullYear(), 0, 1);
          return [{ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), min: d.getUTCMinutes(), sec: d.getUTCSeconds(), wday: d.getUTCDay() + 1, yday: Math.floor((d - start) / 86400000) + 1, isdst: false }];
        }
        const out = formatDate(format, d);
        if (out.error) throw new LuaError(`bad argument #1: invalid conversion specifier '%${out.error}'`);
        return [out.text];
      },
    };

    const fold = (f, init) => a => { let r = init; for (let i = 0; i < a.length; i++) r = f(r, unsigned(a, i)); return [r >>> 0]; };
    const shl = (x, n) => n <= -32 || n >= 32 ? 0 : n >= 0 ? (x << n) >>> 0 : x >>> -n;
    const sar = (x, n) => n < 0 ? shl(x, -n) : (x | 0) >> Math.min(n, 31) >>> 0;
    const rot = (x, n) => { n = ((n % 32) + 32) % 32; return n ? ((x << n) | (x >>> (32 - n))) >>> 0 : x; };
    const field = (a, i) => {
      const f = int(a, i), w = opt(int, a, i + 1, 1);
      if (f < 0 || w < 1 || f + w > 32) throw new LuaError("trying to access non-existent bits");
      return [f, w === 32 ? 0xffffffff : (2 ** w - 1)];
    };
    const bit32 = {
      band: fold((x, y) => x & y, 0xffffffff), bor: fold((x, y) => x | y, 0), bxor: fold((x, y) => x ^ y, 0),
      btest: a => [fold((x, y) => x & y, 0xffffffff)(a)[0] !== 0],
      bnot: a => [~unsigned(a, 0) >>> 0],
      lshift: a => [shl(unsigned(a, 0), int(a, 1))], rshift: a => [shl(unsigned(a, 0), -int(a, 1))],
      arshift: a => [sar(unsigned(a, 0), int(a, 1))],
      lrotate: a => [rot(unsigned(a, 0), int(a, 1))], rrotate: a => [rot(unsigned(a, 0), -int(a, 1))],
      extract: a => { const x = unsigned(a, 0), [f, m] = field(a, 1); return [((x >>> f) & m) >>> 0]; },
      replace: a => { const x = unsigned(a, 0), v = unsigned(a, 1), [f, m] = field(a, 2); return [((x & ~(m << f)) | ((v & m) << f)) >>> 0]; },
    };
    const bit = {
      band: bit32.band, bor: bit32.bor, bxor: bit32.bxor, bnot: bit32.bnot,
      blshift: bit32.lshift, blogic_rshift: bit32.rshift, brshift: bit32.arshift,
    };

    // The parts of the turtle API that need no waiting. rom/apis/turtle.lua builds the rest on top of `start`.
    const turtle = this.turtle && {
      start: a => { const id = this.nextCommand++; this.o.onTurtle?.(id, a[0], a.slice(1)); return [id]; },
      getFuelLevel: () => [this.turtle.fuel],
      getFuelLimit: () => [this.turtle.fuelLimit],
      getSelectedSlot: () => [this.turtle.selected],
      getItem: a => { const s = this.turtle.slots[a[0] - 1]; return s ? [s] : []; },
      getSpace: a => { const s = this.turtle.slots[a[0] - 1]; return [s ? this.turtle.limits[a[0] - 1] - s.count : 64]; },
      getEquipped: a => [this.turtle[a[0]] ?? undefined],
    };

    // Peripherals. Modems answer at once, and everything else takes a trip to the world and back.
    // rom/apis/peripheral.lua builds the API on top of this.
    const channel = (a, i) => { const n = int(a, i); if (n < 0 || n > 65535) throw new LuaError("Expected number in range 0-65535"); return n; };
    const openOn = side => { if (!this.channels.has(side)) this.channels.set(side, new Set()); return this.channels.get(side); };
    const modem = {
      isWireless: m => [m.modem === "wireless"],
      open: (m, a) => { const c = channel(a, 0), open = openOn(m.name); if (open.size >= 128 && !open.has(c)) throw new LuaError("Too many open channels"); open.add(c); },
      isOpen: (m, a) => [openOn(m.name).has(channel(a, 0))],
      close: (m, a) => { openOn(m.name).delete(channel(a, 0)); },
      closeAll: m => { this.channels.delete(m.name); },
      transmit: (m, a) => { const c = channel(a, 0), r = channel(a, 1); this.o.onTransmit?.(m.name, c, r, a[2]); },
      getNameLocal: m => [m.localName],
      getNamesRemote: m => [this.peripherals.filter(p => p.via === m.name).map(p => p.name)],
    };
    const native = {
      list: () => [this.peripherals.map(p => ({ name: p.name, types: p.types, methods: p.modem ? Object.keys(modem).filter(k => p.modem === "wired" || !/^getName/.test(k)) : p.methods }))],
      isModem: a => [!!this.peripherals.find(p => p.name === a[0])?.modem],
      modem: a => { const m = this.peripherals.find(p => p.name === a[0]); return modem[a[1]](m, a.slice(2)); },
      start: a => { const id = this.nextCommand++; this.o.onPeripheral?.(id, a[0], a[1], a.slice(2)); return [id]; },
    };

    return {
      __peripheral: native,
      ...(turtle && { __turtle: turtle }),
      term: this.term.api(), fs: this.fs.api(), os, bit32, bit, redstone,
      _HOST: "ComputerCraft 1.122.0 (Minecraft 1.21.1)",
      _CC_DEFAULT_SETTINGS: "",
    };
  }
}
