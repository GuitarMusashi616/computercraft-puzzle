import { LuaError, num, int, str, bool, opt } from "./machine.js";

// Colours are stored as blit characters: "0" is white (colour 1), "f" is black (colour 32768).
export const PALETTE = [0xf0f0f0, 0xf2b233, 0xe57fd8, 0x99b2f2, 0xdede6c, 0x7fcc19, 0xf2b2cc, 0x4c4c4c, 0x999999, 0x4c99b2, 0xb266e5, 0x3366cc, 0x7f664c, 0x57a64e, 0xcc4c4c, 0x111111];

const splice = (line, x, s) => { // x is 0-based and may be off screen
  if (x < 0) { s = s.slice(-x); x = 0; }
  s = s.slice(0, Math.max(0, line.length - x));
  return line.slice(0, x) + s + line.slice(x + s.length);
};

export class Terminal {
  constructor(width, height, colour) {
    Object.assign(this, { width, height, colour, x: 1, y: 1, blink: false, fg: "0", bg: "f", dirty: true });
    this.palette = [...PALETTE];
    this.clear();
  }
  blank() { return { t: " ".repeat(this.width), f: this.fg.repeat(this.width), b: this.bg.repeat(this.width) }; }
  clear() { this.lines = Array.from({ length: this.height }, () => this.blank()); this.dirty = true; }
  setCursor(x, y) { this.x = x; this.y = y; this.dirty = true; }
  write(s) { this.blit(s, this.fg.repeat(s.length), this.bg.repeat(s.length)); }
  blit(t, f, b) {
    const line = this.lines[this.y - 1];
    if (line) { line.t = splice(line.t, this.x - 1, t); line.f = splice(line.f, this.x - 1, f); line.b = splice(line.b, this.x - 1, b); }
    this.x += t.length;
    this.dirty = true;
  }
  scroll(n) {
    const old = this.lines;
    this.lines = old.map((_, i) => old[i + n] ?? this.blank());
    this.dirty = true;
  }
  snapshot() {
    return { width: this.width, height: this.height, lines: this.lines.map(l => ({ ...l })), x: this.x, y: this.y, blink: this.blink, fg: this.fg, palette: [...this.palette], colour: this.colour };
  }

  api() {
    const colour = (a, i) => {
      const n = int(a, i);
      if (n <= 0) throw new LuaError(`Colour out of range`);
      const bit = 31 - Math.clz32(n);
      if (bit > 15) throw new LuaError(`Colour out of range`);
      return bit;
    };
    const api = {
      write: a => { this.write(a[0] === undefined ? "" : String(a[0])); },
      blit: a => {
        const t = str(a, 0), f = str(a, 1).toLowerCase(), b = str(a, 2).toLowerCase();
        if (t.length !== f.length || t.length !== b.length) throw new LuaError("Arguments must be the same length");
        this.blit(t, f.replace(/[^0-9a-f]/g, "0"), b.replace(/[^0-9a-f]/g, "f"));
      },
      scroll: a => { this.scroll(int(a, 0)); },
      clear: () => { this.clear(); },
      clearLine: () => { if (this.lines[this.y - 1]) this.lines[this.y - 1] = this.blank(); this.dirty = true; },
      getCursorPos: () => [this.x, this.y],
      setCursorPos: a => { this.setCursor(int(a, 0), int(a, 1)); },
      getCursorBlink: () => [this.blink],
      setCursorBlink: a => { this.blink = bool(a, 0); this.dirty = true; },
      getSize: () => [this.width, this.height],
      isColour: () => [this.colour],
      getTextColour: () => [2 ** parseInt(this.fg, 16)],
      setTextColour: a => { this.fg = colour(a, 0).toString(16); this.dirty = true; },
      getBackgroundColour: () => [2 ** parseInt(this.bg, 16)],
      setBackgroundColour: a => { this.bg = colour(a, 0).toString(16); this.dirty = true; },
      getPaletteColour: a => split(this.palette[colour(a, 0)]),
      nativePaletteColour: a => split(PALETTE[colour(a, 0)]),
      setPaletteColour: a => {
        const c = colour(a, 0);
        const ch = v => Math.max(0, Math.min(255, Math.round(v * 255)));
        this.palette[c] = a.length <= 2 ? int(a, 1) & 0xffffff : ch(num(a, 1)) * 65536 + ch(num(a, 2)) * 256 + ch(num(a, 3));
        this.dirty = true;
      },
    };
    const split = v => [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255];
    for (const k of Object.keys(api)) if (k.includes("Colour")) api[k.replace("Colour", "Color")] = api[k];
    return api;
  }
}
