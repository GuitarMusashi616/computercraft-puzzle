import { LuaError, num, int, str, opt } from "./machine.js";

const CAPACITY = 1000000;

export function sanitise(path) {
  const out = [];
  for (let part of path.replace(/\\/g, "/").replace(/["*:<>?|\x00-\x1f]/g, "").split("/")) {
    part = part.trim();
    if (part === "" || /^\.$|^\.{3,}$/.test(part)) continue;
    if (part === ".." && out.length && out.at(-1) !== "..") out.pop();
    else out.push(part.slice(0, 255));
  }
  return out.join("/");
}
const parent = p => p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
const inRom = p => p === "rom" || p.startsWith("rom/");
const within = (p, dir) => dir === "" || p === dir || p.startsWith(dir + "/");

/** In-memory files: path -> {data} for files, {data: null} for directories. */
export class FileSystem {
  /** `onMount(drive, path, data)` hears of changes to disks, where `path` is within the disk. */
  constructor(rom, saved, onChange, onMount) {
    this.mounts = []; // Disks: { path, drive }
    this.onMount = onMount;
    this.nodes = new Map([["", { data: null, created: 0, modified: 0 }]]);
    this.onChange = (p, data) => {
      const m = this.mountOf(p);
      if (!m) onChange(p, data); else if (p !== m.path) this.onMount?.(m.drive, p.slice(m.path.length + 1), data);
    };
    const now = Date.now();
    const add = (path, data) => {
      for (let p = parent(path); p && !this.nodes.has(p); p = parent(p)) this.nodes.set(p, { data: null, created: now, modified: now });
      this.nodes.set(path, { data, created: now, modified: now });
    };
    for (const [p, d] of Object.entries(rom)) if (inRom(p)) add(p, d);
    for (const [p, d] of Object.entries(saved)) if (!inRom(p)) add(p, d);
    this.add = add;
  }

  mountOf(p) { return this.mounts.find(m => within(p, m.path)); }
  /** Swap the disks for these: a list of { path, drive, files }. */
  setMounts(mounts) {
    for (const m of this.mounts) if (!mounts.some(n => n.path === m.path && n.drive === m.drive)) for (const k of [...this.nodes.keys()]) if (within(k, m.path)) this.nodes.delete(k);
    const old = this.mounts;
    this.mounts = mounts.map(({ path, drive }) => old.find(m => m.path === path && m.drive === drive) ?? { path, drive });
    for (const { path, drive, files } of mounts) {
      if (old.some(m => m.path === path && m.drive === drive)) continue;
      for (const k of [...this.nodes.keys()]) if (within(k, path)) this.nodes.delete(k);
      this.add(path, null);
      for (const [p, d] of Object.entries(files)) this.add(`${path}/${p}`, d);
    }
  }
  /** Another computer changed a file on a disk that this one can see too. */
  diskChanged(drive, path, data) {
    const m = this.mounts.find(m => m.drive === drive);
    if (!m) return;
    if (data === undefined) this.nodes.delete(`${m.path}/${path}`); else this.add(`${m.path}/${path}`, data);
  }

  path(a, i) {
    const p = sanitise(str(a, i));
    if (p.startsWith("..")) throw new LuaError("Invalid Path");
    return p;
  }
  isDir(p) { return this.nodes.get(p)?.data === null; }
  list(p) { const pre = p ? p + "/" : ""; return [...this.nodes.keys()].filter(k => k && k.startsWith(pre) && !k.slice(pre.length).includes("/")).map(k => k.slice(pre.length)).sort(); }
  used() { let n = 0; for (const [p, f] of this.nodes) if (p && !inRom(p)) n += Math.max(500, f.data?.length ?? 0); return n; }
  set(p, data) {
    const old = this.nodes.get(p), now = Date.now();
    this.nodes.set(p, { data, created: old?.created ?? now, modified: now });
    this.onChange(p, data);
  }
  mkdirs(p) {
    if (!p || this.isDir(p)) return;
    if (this.nodes.has(p)) throw new LuaError(`/${p}: File exists`);
    if (inRom(p)) throw new LuaError(`/${p}: Access denied`);
    this.mkdirs(parent(p));
    this.set(p, null);
  }
  remove(p) {
    for (const k of [...this.nodes.keys()]) if (k && within(k, p)) { this.nodes.delete(k); this.onChange(k, undefined); }
  }
  copy(from, to) {
    if (!this.nodes.has(from)) throw new LuaError(`/${from}: No such file`);
    if (this.nodes.has(to)) throw new LuaError(`/${to}: File exists`);
    if (inRom(to)) throw new LuaError(`/${to}: Access denied`);
    if (within(to, from)) throw new LuaError(`/${from}: Can't copy a directory inside itself`);
    const all = [...this.nodes].filter(([k]) => within(k, from));
    if (this.used() + all.reduce((n, [, f]) => n + (f.data?.length ?? 0), 0) > CAPACITY) throw new LuaError("Out of space");
    this.mkdirs(parent(to));
    for (const [k, f] of all) this.set(to + k.slice(from.length), f.data);
  }

  open(p, mode) {
    const m = /^(r|w|a)(\+?)(b?)$/.exec(mode);
    if (!m) throw new LuaError("Unsupported mode");
    const [, kind, plus, binary] = m, fail = msg => [undefined, `/${p}: ${msg}`];
    const node = this.nodes.get(p);
    if (kind === "r" && !node) return fail("No such file");
    if (node?.data === null) return fail(kind === "r" ? "Not a file" : "Cannot write to directory");
    const writable = kind !== "r" || plus, readable = kind === "r" || plus;
    if (writable && inRom(p)) return fail("Access denied");
    if (kind !== "r") {
      try { this.mkdirs(parent(p)); } catch (e) { return [undefined, e.message]; }
      if (kind === "w" || !node) this.set(p, "");
    }

    // Writes collect in memory, and reach the disk on flush() or close().
    let data = this.nodes.get(p).data, chunks = [], pos = 0, closed = false;
    const mount = this.mountOf(p), gone = () => closed || mount && !this.mounts.includes(mount); // Files close when their disk is taken away.
    if (kind === "a") pos = data.length;
    const merge = () => {
      if (!chunks.length) return;
      const s = chunks.join(""); chunks = [];
      data = data.slice(0, pos).padEnd(pos, "\0") + s + data.slice(pos + s.length);
      pos += s.length;
    };
    const check = () => { if (gone()) throw new LuaError("attempt to use a closed file"); merge(); };
    const save = () => {
      merge();
      if (this.used() - (this.nodes.get(p)?.data?.length ?? 0) + data.length > CAPACITY) throw new LuaError("Out of space");
      this.set(p, data);
    };
    const h = {
      close: () => { check(); closed = true; if (writable) save(); },
      seek: a => {
        check();
        const whence = opt(str, a, 0, "cur"), off = opt(int, a, 1, 0);
        const base = { set: 0, cur: pos, end: data.length }[whence];
        if (base === undefined) throw new LuaError(`bad argument #1 to 'seek' (invalid option '${whence}')`);
        if (base + off < 0) return [undefined, "Position is negative"];
        return [pos = base + off];
      },
    };
    if (readable) {
      h.read = a => {
        check();
        if (a[0] === undefined && binary) return pos < data.length ? [data.charCodeAt(pos++)] : [undefined];
        const n = opt(int, a, 0, 1);
        if (n < 0) throw new LuaError("Cannot read a negative number of characters");
        if (pos >= data.length) return n === 0 ? [""] : [undefined];
        const s = data.slice(pos, pos + n); pos += s.length;
        return [s];
      };
      h.readAll = () => { check(); const s = data.slice(pos); pos = Math.max(pos, data.length); return [s]; };
      h.readLine = a => {
        check();
        if (pos >= data.length) return [undefined];
        const end = data.indexOf("\n", pos), stop = end < 0 ? data.length : end;
        let s = data.slice(pos, stop); pos = end < 0 ? stop : end + 1;
        if (s.endsWith("\r")) s = s.slice(0, -1);
        return [a[0] === true && end >= 0 ? s + "\n" : s];
      };
    }
    if (writable) {
      const write = s => { if (gone()) throw new LuaError("attempt to use a closed file"); if (kind === "a") { merge(); pos = data.length; } chunks.push(s); };
      h.write = a => { write(typeof a[0] === "number" && binary ? String.fromCharCode(a[0] & 255) : str(a, 0)); };
      h.writeLine = a => { write(str(a, 0) + "\n"); };
      h.flush = () => { check(); save(); };
    }
    return [h];
  }

  api() {
    const exists = (a, i) => { const p = this.path(a, i); if (!this.nodes.has(p)) throw new LuaError(`/${p}: No such file`); return p; };
    const writable = p => { if (inRom(p)) throw new LuaError(`/${p}: Access denied`); return p; };
    return {
      list: a => { const p = this.path(a, 0); if (!this.isDir(p)) throw new LuaError(`/${p}: Not a directory`); return [this.list(p)]; },
      exists: a => { const p = sanitise(str(a, 0)); return [this.nodes.has(p)]; },
      isDir: a => [this.isDir(sanitise(str(a, 0)))],
      isReadOnly: a => [inRom(this.path(a, 0))],
      isDriveRoot: a => { const p = this.path(a, 0); return [p === "" || p === "rom" || this.mounts.some(m => m.path === p)]; },
      getDrive: a => { const p = this.path(a, 0); return this.nodes.has(p) ? [inRom(p) ? "rom" : this.mountOf(p)?.drive ?? "hdd"] : []; },
      getName: a => { const p = sanitise(str(a, 0)); return [p === "" ? "root" : p.split("/").pop()]; },
      getDir: a => { const p = sanitise(str(a, 0)); return [p === "" ? ".." : parent(p)]; },
      combine: a => { const parts = a.map((_, i) => str(a, i)); str(a, 0); return [sanitise(parts.join("/"))]; },
      getSize: a => [this.nodes.get(exists(a, 0)).data?.length ?? 0],
      getFreeSpace: a => [inRom(this.path(a, 0)) ? 0 : Math.max(0, CAPACITY - this.used())],
      getCapacity: a => inRom(this.path(a, 0)) ? [] : [CAPACITY],
      attributes: a => {
        const p = exists(a, 0), n = this.nodes.get(p);
        return [{ size: n.data?.length ?? 0, isDir: n.data === null, isReadOnly: inRom(p), created: n.created, modified: n.modified, modification: n.modified }];
      },
      makeDir: a => { this.mkdirs(this.path(a, 0)); },
      delete: a => { const p = this.path(a, 0); if (p === "") throw new LuaError("/: Access denied"); if (this.mounts.some(m => m.path === p)) throw new LuaError(`/${p}: Access denied`); this.remove(writable(p)); },
      copy: a => { this.copy(this.path(a, 0), this.path(a, 1)); },
      move: a => { const from = writable(this.path(a, 0)); this.copy(from, this.path(a, 1)); this.remove(from); },
      open: a => this.open(this.path(a, 0), str(a, 1)),
    };
  }
}
