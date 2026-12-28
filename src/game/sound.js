// Small synthesised sound effects.
let ctx;
export let muted = false;
try { muted = localStorage.getItem("cc-puzzle:muted") === "1"; } catch { /* Fine without. */ }
export function setMuted(m) { muted = m; try { localStorage.setItem("cc-puzzle:muted", m ? "1" : "0"); } catch { /* Fine without. */ } }

function tone(at, freq, length, { type = "square", volume = 0.05, to = freq } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + length);
}
function thud(at, length, cutoff, volume) {
  const b = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = "lowpass"; f.frequency.value = cutoff; g.gain.value = volume;
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(ctx.currentTime + at);
}
const SOUNDS = {
  click: () => tone(0, 900, 0.05, { volume: 0.04 }),
  locked: () => { thud(0, 0.12, 900, 0.5); tone(0, 160, 0.08, { type: "triangle", volume: 0.15 }); },
  iron: () => { thud(0, 0.25, 2200, 0.6); tone(0, 320, 0.3, { type: "triangle", volume: 0.12, to: 210 }); thud(0.12, 0.18, 1200, 0.5); },
  wood: () => { thud(0, 0.18, 700, 0.8); thud(0.08, 0.14, 500, 0.6); },
  chest: () => { tone(0, 170, 0.4, { type: "sawtooth", volume: 0.03, to: 260 }); thud(0.02, 0.3, 500, 0.5); },
  move: () => { tone(0, 95, 0.32, { type: "sawtooth", volume: 0.025, to: 120 }); thud(0, 0.3, 300, 0.12); },
  dig: () => { thud(0, 0.1, 1600, 0.5); thud(0.12, 0.1, 1300, 0.5); thud(0.24, 0.16, 900, 0.7); },
  drop: () => tone(0, 520, 0.12, { type: "triangle", volume: 0.1, to: 260 }),
  plate: () => { tone(0, 420, 0.05, { volume: 0.05 }); tone(0.06, 560, 0.07, { volume: 0.05 }); },
  equip: () => { thud(0, 0.08, 2600, 0.4); tone(0.02, 700, 0.09, { type: "triangle", volume: 0.12, to: 900 }); },
  refuel: () => { thud(0, 0.4, 700, 0.35); tone(0.05, 180, 0.35, { type: "sawtooth", volume: 0.03, to: 320 }); },
  splash: () => { thud(0, 0.25, 1100, 0.4); thud(0.1, 0.3, 700, 0.3); },
  piston: () => { thud(0, 0.12, 1800, 0.5); tone(0, 140, 0.18, { type: "sawtooth", volume: 0.03, to: 220 }); },
  hiss: () => thud(0, 0.45, 5000, 0.35),
  portal: () => { tone(0, 110, 1.4, { type: "sine", volume: 0.12, to: 440 }); tone(0.2, 165, 1.2, { type: "sine", volume: 0.08, to: 330 }); },
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(i * 0.11, f, 0.28, { volume: 0.05 })),
};
export function play(name) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    SOUNDS[name]();
  } catch { /* Sound is optional. */ }
}
