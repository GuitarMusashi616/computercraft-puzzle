// The computer's screen, as it appears when you use one: a 51x19 terminal in a casing, with a power and a
// terminate button down the left side. Turtles have a 39x13 terminal, and their inventory beside it. Drawn at one canvas pixel per Minecraft GUI pixel, then scaled up.
import { FONT_W, FONT_H, pixel, textCanvas } from "../game/font.js";
import { itemIcon } from "../game/textures.js";
import { ITEMS } from "../game/items.js";

const MARGIN = 2, BORDER = 12, SIDEBAR = 17, SLOT = 18;
const TERM_X = SIDEBAR + BORDER, TERM_Y = BORDER;

function sizes(cols, rows, inventory) {
  const termW = cols * FONT_W + MARGIN * 2, termH = rows * FONT_H + MARGIN * 2;
  const m = { cols, rows, termW, termH, width: SIDEBAR + BORDER * 2 + termW + (inventory ? SLOT * 4 + 8 : 0), height: BORDER * 2 + termH, slots: [] };
  if (inventory) {
    const x = TERM_X + termW + 8, y = TERM_Y + 24;
    // What it has equipped, then the sixteen slots
    ["left", "right"].forEach((side, i) => m.slots.push({ side, x: x + SLOT + i * SLOT, y: TERM_Y }));
    for (let i = 0; i < 16; i++) m.slots.push({ slot: i + 1, x: x + i % 4 * SLOT, y: y + (i >> 2) * SLOT });
  }
  return m;
}
const COMPUTER = sizes(51, 19, false), TURTLE = sizes(39, 13, true);
const HOLD = 500; // Ctrl+T, Ctrl+R and Ctrl+S must be held for half a second.

// KeyboardEvent.code -> GLFW key code
const KEYS = {
  Space: 32, Quote: 39, Comma: 44, Minus: 45, Period: 46, Slash: 47, Semicolon: 59, Equal: 61, BracketLeft: 91, Backslash: 92, BracketRight: 93, Backquote: 96,
  Enter: 257, Tab: 258, Backspace: 259, Insert: 260, Delete: 261, ArrowRight: 262, ArrowLeft: 263, ArrowDown: 264, ArrowUp: 265,
  PageUp: 266, PageDown: 267, Home: 268, End: 269, CapsLock: 280, ScrollLock: 281, NumLock: 282, PrintScreen: 283, Pause: 284,
  NumpadDecimal: 330, NumpadDivide: 331, NumpadMultiply: 332, NumpadSubtract: 333, NumpadAdd: 334, NumpadEnter: 335, NumpadEqual: 336,
  ShiftLeft: 340, ControlLeft: 341, AltLeft: 342, MetaLeft: 343, ShiftRight: 344, ControlRight: 345, AltRight: 346, MetaRight: 347, ContextMenu: 348,
};
for (let i = 0; i < 26; i++) KEYS["Key" + String.fromCharCode(65 + i)] = 65 + i;
for (let i = 0; i < 10; i++) { KEYS["Digit" + i] = 48 + i; KEYS["Numpad" + i] = 320 + i; }
for (let i = 1; i <= 25; i++) KEYS["F" + i] = 289 + i;
// Phones often report no key code, only the resulting key.
const BY_NAME = { Enter: 257, Tab: 258, Backspace: 259, Delete: 261, ArrowRight: 262, ArrowLeft: 263, ArrowDown: 264, ArrowUp: 265 };

// Phone keyboards like to "improve" punctuation, which would break Lua strings and comments.
const PLAIN = { "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u2018": "'", "\u2019": "'", "\u2013": "-", "\u2014": "--", "\u2026": "...", "\u00a0": " " };
const plain = s => s.replace(/[\u201c-\u201e\u2018\u2019\u2013\u2014\u2026\u00a0]/g, c => PLAIN[c]);
// The hidden text box always holds something, so that on-screen keyboards have something to delete.
const FILLER = "\n\n\n\n\n\n\n\n";

const toChar = c => { const n = c.codePointAt(0); return n >= 32 && n < 256 && n !== 127 ? String.fromCharCode(n) : "?"; };

export class ComputerGui {
  /** `onLayout(height)` hears how much of the bottom of the page the screen covers: 0 unless it is a turtle's. */
  constructor(root, onClose, onLayout) {
    this.root = root;
    this.onClose = onClose;
    this.onLayout = onLayout;
    this.canvas = root.querySelector("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.input = root.querySelector("textarea");
    this.power = root.querySelector("[data-act=power]");
    this.terminate = root.querySelector("[data-act=terminate]");
    this.held = new Set();
    this.timers = {};
    this.glyphs = new Map();
    this.icons = {};
    this.use(COMPUTER);

    this.power.onclick = () => { this.client.on ? this.client.turnOff() : this.client.turnOn(); this.input.focus(); };
    this.terminate.onclick = () => { this.client.queueEvent("terminate"); this.input.focus(); };
    for (const b of [this.power, this.terminate]) for (const e of ["mouseenter", "mouseleave", "focus", "blur"]) b.addEventListener(e, () => this.draw());

    this.input.addEventListener("keydown", e => this.keyDown(e));
    this.input.addEventListener("keyup", e => this.keyUp(e));
    this.input.addEventListener("input", () => this.typed());
    this.input.addEventListener("compositionend", () => setTimeout(() => this.resetInput(), 0));
    this.input.addEventListener("paste", e => { e.preventDefault(); this.paste(e.clipboardData.getData("text")); });
    this.input.addEventListener("blur", () => this.releaseAll());
    this.canvas.addEventListener("pointerdown", e => { e.preventDefault(); this.input.focus(); this.mouse(e, "mouse_click"); });
    this.canvas.addEventListener("pointerup", e => this.mouse(e, "mouse_up"));
    this.canvas.addEventListener("wheel", e => { e.preventDefault(); this.mouse(e, "mouse_scroll"); }, { passive: false });
    this.canvas.addEventListener("contextmenu", e => e.preventDefault());
    this.canvas.addEventListener("pointermove", e => { this.canvas.title = this.slotName(e); });
    root.addEventListener("pointerdown", e => { if (e.target === root) this.close(); });
    root.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.close(); } });
    for (const b of root.querySelectorAll("[data-key]")) this.keyButton(b, Number(b.dataset.key));
    root.querySelector("#stop").addEventListener("click", () => this.client.queueEvent("terminate"));
    // Using the key bar must not close the on-screen keyboard.
    for (const e of ["pointerdown", "mousedown"]) root.querySelector(".keys").addEventListener(e, ev => ev.preventDefault());
    addEventListener("resize", () => this.layout());
    for (const e of ["resize", "scroll"]) visualViewport?.addEventListener(e, () => this.layout());
  }

  get isOpen() { return !this.root.hidden; }

  /** Take on the shape of a computer or a turtle. */
  use(m) {
    if (this.m === m) return;
    this.m = m;
    this.canvas.width = m.width;
    this.canvas.height = m.height;
    this.frame = this.drawFrame();
    // Place the real buttons over the drawn ones.
    [this.power, this.terminate].forEach((b, i) => Object.assign(b.style, {
      left: `${4 / m.width * 100}%`, top: `${(BORDER + 5 + i * 16) / m.height * 100}%`, width: `${12 / m.width * 100}%`, height: `${12 / m.height * 100}%`,
    }));
  }

  /** `turtle` is the turtle's block, if it is one. Its screen sits at the bottom, so you can watch it work. */
  open(client, turtle) {
    this.close();
    this.client = client;
    this.turtle = turtle;
    this.use(turtle ? TURTLE : COMPUTER);
    this.root.classList.toggle("docked", !!turtle);
    this.root.setAttribute("aria-label", turtle ? "Turtle" : "Computer");
    this.root.hidden = false;
    this.resetInput();
    this.layout();
    this.draw();
    this.input.focus({ preventScroll: true });
    this.blinker = setInterval(() => this.draw(), 100);
  }

  close() {
    if (!this.isOpen) return;
    this.releaseAll();
    clearInterval(this.blinker);
    this.root.hidden = true;
    this.input.blur();
    this.onLayout(0);
    this.onClose();
  }

  layout() {
    if (!this.isOpen) return;
    // Scale by a whole number of device pixels when there is room, so that text stays crisp.
    const dpr = devicePixelRatio || 1, vw = visualViewport?.width ?? innerWidth, vh = visualViewport?.height ?? innerHeight;
    const { width, height } = this.m, keys = this.root.querySelector(".keys").offsetHeight + 20;
    // Leave half the page to see the turtle in, when there is room.
    const room = this.turtle ? Math.max(vh * 0.5, Math.min(vh, 330)) - keys : vh - keys;
    const fit = Math.min((vw - 8) / width, room / height);
    const whole = Math.floor(fit * dpr) / dpr;
    const scale = Math.min(whole > 0 && whole / fit > 0.6 ? whole : fit, 4);
    this.canvas.parentElement.style.width = width * scale + "px";
    this.root.style.height = vh + "px";
    this.root.style.top = (visualViewport?.offsetTop ?? 0) + "px"; // iOS scrolls the page instead of resizing it.
    this.onLayout(this.turtle ? innerHeight - vh + height * scale + keys : 0);
  }

  // ---- Input ----

  hold(key, action) { this.timers[key] ??= setTimeout(action, HOLD); }
  releaseHold(...keys) { for (const k of keys) { clearTimeout(this.timers[k]); delete this.timers[k]; } }

  keyDown(e) {
    if (e.key === "Escape") return; // Handled by the root.
    if (e.isComposing || e.key === "Unidentified" || e.key === "Process") return; // Arrives as an "input" event instead.
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyV") return; // Let the browser paste.
    if (e.metaKey) return;
    e.preventDefault();

    if (e.ctrlKey && !e.altKey) {
      const c = this.client;
      if (e.code === "KeyT") this.hold("KeyT", () => c.queueEvent("terminate"));
      if (e.code === "KeyR") this.hold("KeyR", () => c.reboot());
      if (e.code === "KeyS") this.hold("KeyS", () => c.turnOff());
    }
    const code = KEYS[e.code] ?? BY_NAME[e.key];
    if (code) { this.held.add(code); this.client.queueEvent("key", code, e.repeat); }
    const altGr = e.getModifierState?.("AltGraph");
    if ([...e.key].length === 1 && (altGr || !e.ctrlKey && !e.altKey)) for (const ch of plain(e.key)) this.client.queueEvent("char", toChar(ch));
  }

  keyUp(e) {
    const code = KEYS[e.code] ?? BY_NAME[e.key];
    this.releaseHold(e.code);
    if (e.key === "Control") this.releaseHold("KeyT", "KeyR", "KeyS");
    if (code && this.held.delete(code)) this.client.queueEvent("key_up", code);
  }

  press(code) { this.client.queueEvent("key", code, false); this.client.queueEvent("key_up", code); }

  /** On-screen keyboards edit the hidden text box. Work out what changed, and replay it as key presses. */
  typed() {
    const now = this.input.value, old = this.lastInput;
    let same = 0;
    while (same < old.length && same < now.length && old[same] === now[same]) same++;
    for (let i = same; i < old.length; i++) this.press(KEYS.Backspace);
    for (const ch of plain(now.slice(same))) {
      if (ch === "\n") this.press(KEYS.Enter); else this.client.queueEvent("char", toChar(ch));
    }
    this.lastInput = now;
    if (now.length < 3 || now.length > 200 || now.endsWith("\n")) this.resetInput();
  }

  resetInput() {
    this.input.value = this.lastInput = FILLER;
    this.input.setSelectionRange(FILLER.length, FILLER.length);
  }

  /** A button standing in for a key that phones lack. It repeats while held, like the real thing. */
  keyButton(button, code) {
    let timer;
    const release = () => { if (!timer) return; clearTimeout(timer); timer = null; this.client.queueEvent("key_up", code); };
    button.addEventListener("pointerdown", () => {
      this.client.queueEvent("key", code, false);
      const repeat = () => { this.client.queueEvent("key", code, true); timer = setTimeout(repeat, 60); };
      timer = setTimeout(repeat, 400);
    });
    for (const e of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(e, release);
  }

  paste(text) {
    // As in the mod, only the first line is pasted.
    const line = [...plain(text.split(/\r?\n/, 1)[0])].map(toChar).join("").slice(0, 512);
    if (line) this.client.queueEvent("paste", line);
  }

  releaseAll() {
    this.releaseHold("KeyT", "KeyR", "KeyS");
    for (const code of this.held) this.client?.queueEvent("key_up", code);
    this.held.clear();
  }

  mouse(e, name) {
    if (!this.client.screen?.colour) return; // Only advanced computers have a touch screen.
    const r = this.canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width * this.m.width - TERM_X - MARGIN) / FONT_W) + 1;
    const y = Math.floor(((e.clientY - r.top) / r.height * this.m.height - TERM_Y - MARGIN) / FONT_H) + 1;
    if (x < 1 || y < 1 || x > this.m.cols || y > this.m.rows) return;
    this.client.queueEvent(name, name === "mouse_scroll" ? Math.sign(e.deltaY) : [1, 3, 2][e.button], x, y);
  }

  // ---- Drawing ----

  slotName(e) {
    if (!this.turtle) return "";
    const r = this.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * this.m.width, y = (e.clientY - r.top) / r.height * this.m.height;
    const s = this.m.slots.find(s => x >= s.x && y >= s.y && x < s.x + SLOT && y < s.y + SLOT);
    if (!s) return "";
    const name = s.side ? this.turtle[s.side] : this.turtle.slots[s.slot - 1]?.name, place = s.side ? `Equipped ${s.side}` : `Slot ${s.slot}`;
    return name ? `${place}: ${ITEMS[name].title}` : place;
  }

  drawInventory(g) {
    for (const { side, slot, x, y } of this.m.slots) {
      const item = side ? this.turtle[side] && { name: this.turtle[side], count: 1 } : this.turtle.slots[slot - 1];
      if (slot === this.turtle.selected) { g.fillStyle = "#fff"; g.fillRect(x - 1, y - 1, SLOT + 2, SLOT + 2); g.fillStyle = "#8b8b8b"; g.fillRect(x + 1, y + 1, SLOT - 2, SLOT - 2); }
      if (!item) continue;
      g.drawImage(this.icons[item.name] ??= itemIcon(ITEMS[item.name]), x + 1, y + 1);
      if (item.count > 1) { const n = textCanvas(String(item.count)); g.drawImage(n, x + SLOT - n.width, y + SLOT - 9); }
    }
  }

  drawFrame() {
    const { width: WIDTH, height: HEIGHT, termW: TERM_W, termH: TERM_H } = this.m;
    const c = document.createElement("canvas");
    c.width = WIDTH; c.height = HEIGHT;
    const g = c.getContext("2d");
    const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    const panel = (x, y, w, h) => {
      rect(x + 1, y, w - 2, h, "#000"); rect(x, y + 1, w, h - 2, "#000");
      rect(x + 1, y + 1, w - 2, h - 2, "#a8a8a8");
      rect(x + 1, y + 1, w - 3, 2, "#dcdcdc"); rect(x + 1, y + 1, 2, h - 3, "#dcdcdc");
      rect(x + 2, y + h - 3, w - 3, 2, "#6a6a6a"); rect(x + w - 3, y + 2, 2, h - 3, "#6a6a6a");
    };
    panel(0, BORDER, SIDEBAR + 4, 38);
    panel(SIDEBAR, 0, WIDTH - SIDEBAR, HEIGHT);
    rect(SIDEBAR - 1, BORDER + 3, 5, 32, "#a8a8a8"); // Join the two panels
    rect(TERM_X - 2, TERM_Y - 2, TERM_W + 4, TERM_H + 4, "#6a6a6a");
    rect(TERM_X, TERM_Y, TERM_W + 2, TERM_H + 2, "#dcdcdc");
    rect(TERM_X - 1, TERM_Y - 1, TERM_W + 2, TERM_H + 2, "#2a2a2a");
    for (const { x, y } of this.m.slots) { rect(x, y, SLOT, SLOT, "#4a4a4a"); rect(x + 1, y + 1, SLOT - 1, SLOT - 1, "#dcdcdc"); rect(x + 1, y + 1, SLOT - 2, SLOT - 2, "#8b8b8b"); }
    return c;
  }

  glyph(code, colour) {
    const key = code + colour;
    let c = this.glyphs.get(key);
    if (!c) {
      c = document.createElement("canvas");
      c.width = FONT_W; c.height = FONT_H;
      const g = c.getContext("2d");
      g.fillStyle = colour;
      for (let y = 0; y < FONT_H; y++) for (let x = 0; x < FONT_W; x++) if (pixel(code, x, y)) g.fillRect(x, y, 1, 1);
      if (this.glyphs.size > 4000) this.glyphs.clear();
      this.glyphs.set(key, c);
    }
    return c;
  }

  draw() {
    if (!this.isOpen) return;
    const g = this.ctx, { on, screen } = this.client;
    g.drawImage(this.frame, 0, 0);

    const button = (i, el, face, icon) => {
      const x = 4, y = BORDER + 5 + i * 16, hot = el.matches(":hover, :focus-visible");
      g.fillStyle = hot ? "#fff" : "#2a2a2a"; g.fillRect(x, y, 12, 12);
      g.fillStyle = face; g.fillRect(x + 1, y + 1, 10, 10);
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 1, y + 1, 10, 1); g.fillRect(x + 1, y + 1, 1, 10);
      g.fillStyle = "#fff";
      icon.forEach((row, j) => [...row].forEach((c, k) => { if (c === "#") g.fillRect(x + 3 + k, y + 3 + j, 1, 1); }));
    };
    button(0, this.power, on ? "#4f9e3a" : "#7a7a7a", ["..##..", "#.##.#", "#.##.#", "#....#", "#....#", ".####."]);
    button(1, this.terminate, "#b23a32", ["#....#", ".#..#.", "..##..", "..##..", ".#..#.", "#....#"]);
    this.power.title = on ? `Turn this ${this.turtle ? "turtle" : "computer"} off (hold Ctrl+S)` : `Turn this ${this.turtle ? "turtle" : "computer"} on`;
    this.power.setAttribute("aria-label", this.power.title);

    if (this.turtle) this.drawInventory(g);
    g.fillStyle = "#111";
    g.fillRect(TERM_X, TERM_Y, this.m.termW, this.m.termH);
    if (!screen) return;
    const palette = screen.palette.map(v => {
      let r = v >> 16 & 255, gr = v >> 8 & 255, b = v & 255;
      if (!screen.colour) r = gr = b = Math.round((r + gr + b) / 3); // Standard computers are greyscale.
      return `rgb(${r},${gr},${b})`;
    });
    const px = TERM_X + MARGIN, py = TERM_Y + MARGIN;
    screen.lines.forEach((line, y) => {
      for (let x = 0; x < screen.width; x++) {
        // Cells at the edge extend into the margin.
        const l = x === 0 ? MARGIN : 0, r = x === screen.width - 1 ? MARGIN : 0, t = y === 0 ? MARGIN : 0, b = y === screen.height - 1 ? MARGIN : 0;
        g.fillStyle = palette[parseInt(line.b[x], 16)];
        g.fillRect(px + x * FONT_W - l, py + y * FONT_H - t, FONT_W + l + r, FONT_H + t + b);
        const code = line.t.charCodeAt(x);
        if (code !== 32) g.drawImage(this.glyph(code, palette[parseInt(line.f[x], 16)]), px + x * FONT_W, py + y * FONT_H);
      }
    });
    const visible = screen.x >= 1 && screen.x <= screen.width && screen.y >= 1 && screen.y <= screen.height;
    if (screen.blink && visible && Math.floor(Date.now() / 400) % 2 === 0)
      g.drawImage(this.glyph(95, palette[parseInt(screen.fg, 16)]), px + (screen.x - 1) * FONT_W, py + (screen.y - 1) * FONT_H);
    this.canvas.setAttribute("aria-label", "Computer screen: " + screen.lines.map(l => l.t.trimEnd()).join("\n").trim());
  }
}
