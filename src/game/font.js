// A 6x9 bitmap font covering ComputerCraft's character set, drawn for this game.
// Each glyph is 8 rows, top to bottom; each row is one base-32 digit holding 5 pixels (16 = leftmost).
// ASCII 32 to 126, in order.
const ASCII = `
00000000 44444040 aa000000 aavavaa0 4fge1u40 hi2489h0 4a4dmid0 44000000 24888420 84222480 004e4a00 0044v440 00000444 0000v000 00000440 122488g0
ehjlphe0 4c4444v0 eh168hv0 eh161he0 36ahv110 vgu11he0 68guhhe0 vh124440 ehhehhe0 ehhf12c0 04400440 04400444 12484210 00v00v00 84212480 eh124040
ehnlnge0 ehvhhhh0 uhuhhhu0 ehggghe0 uhhhhhu0 vgsgggv0 vgsgggg0 fgjhhhe0 hhvhhhh0 e44444e0 11111he0 hisihhh0 ggggggv0 hrlhhhh0 hpljhhh0 ehhhhhe0
uhugggg0 ehhhhid0 uhuhhhh0 fge11he0 v4444440 hhhhhhe0 hhhhaa40 hhhhlrh0 ha4ahhh0 ha444440 v1248gv0 e88888e0 g8842210 e22222e0 4ah00000 0000000v
84000000 00e1fhf0 ggmphhu0 00ehghe0 11djhhf0 00ehvgf0 68u88880 00fhhf1u ggmphhh0 40444440 10111hhe ggikoki0 44444420 00qllhh0 00uhhhh0 00ehhhe0
00mphugg 00djhf11 00mpggg0 00fge1u0 4e444420 00hhhhf0 00hhha40 00hhllf0 00ha4ah0 00hhhf1u 00v248v0 64484460 44444440 c44244c0 009m0000`.trim().split(/\s+/);

const digit = c => parseInt(c, 32);
const glyphs = new Map(ASCII.map((rows, i) => [32 + i, [...rows].map(digit)]));
for (const [code, rows] of Object.entries({
  0x07: "00eee000", 0x10: "gosusog0", 0x11: "137f7310", 0x18: "4el44440", 0x19: "4444le40", 0x1a: "0042v240", 0x1b: "0048v840",
  0x1e: "004ev000", 0x1f: "00ve4000", 0x7f: "lalalala", 0xab: "005aka50", 0xbb: "00ka5ak0", 0xb7: "00040000", 0xb0: "4a400000",
  0xa1: "40444440", 0xbf: "404248he", 0xd7: "00ha4ah0", 0xf7: "040v0400", 0xa3: "698u88v0", 0xb1: "44v440v0",
})) glyphs.set(+code, [...rows].map(digit));

export const FONT_W = 6, FONT_H = 9;

/** Is pixel (x, y) of the character set? `code` is a ComputerCraft character code. */
export function pixel(code, x, y) {
  if (code >= 128 && code < 160) { // 2x3 "teletext" blocks. The sixth is always background.
    const cell = (y / 3 | 0) * 2 + (x / 3 | 0);
    return cell < 5 && (code - 128 >> cell & 1) === 1;
  }
  let g = glyphs.get(code);
  if (!g && code >= 0xc0) g = glyphs.get(String.fromCharCode(code).normalize("NFD").charCodeAt(0)); // é -> e
  if (!g) g = code < 32 || code >= 127 ? [31, 17, 17, 17, 17, 17, 31, 0] : glyphs.get(63);
  return x < 5 && y < 8 && (g[y] >> 4 - x & 1) === 1;
}

/** Horizontal extent of a glyph, for proportional text. */
function extent(code) {
  if (code === 32) return [0, 3];
  let lo = 5, hi = -1;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) if (pixel(code, x, y)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  return [lo, hi + 1];
}

const ARROWS = { "\u2190": 0x1b, "\u2191": 0x18, "\u2192": 0x1a, "\u2193": 0x19 };
const codeOf = c => ARROWS[c] ?? c.charCodeAt(0);

/** Draw Minecraft-style proportional text with a drop shadow into a canvas, one pixel per font pixel. */
export function textCanvas(text, colour = "#ffffff", shadow = "#3f3f3f") {
  const canvas = document.createElement("canvas");
  const chars = [...text].map(c => ({ code: codeOf(c), e: extent(codeOf(c)) }));
  canvas.width = Math.max(1, chars.reduce((w, c) => w + c.e[1] - c.e[0] + 1, 0));
  canvas.height = 9;
  const ctx = canvas.getContext("2d");
  for (const [off, fill] of shadow ? [[1, shadow], [0, colour]] : [[0, colour]]) {
    ctx.fillStyle = fill;
    let x = 0;
    for (const { code, e } of chars) {
      for (let gy = 0; gy < 8; gy++) for (let gx = e[0]; gx < e[1]; gx++) if (pixel(code, gx, gy)) ctx.fillRect(x + gx - e[0] + off, gy + off, 1, 1);
      x += e[1] - e[0] + 1;
    }
  }
  return canvas;
}

/** Replace an element's text with pixel text, wrapping by word. The real text stays for screen readers. */
export function setText(el, text, colour, shadow) {
  el.replaceChildren();
  const label = document.createElement("span");
  label.className = "sr-only";
  label.textContent = text;
  el.append(label);
  for (const word of text.split(" ")) {
    const c = textCanvas(word, colour, shadow);
    c.className = "px";
    c.style.setProperty("--w", c.width);
    c.setAttribute("aria-hidden", "true");
    el.append(c);
  }
}
