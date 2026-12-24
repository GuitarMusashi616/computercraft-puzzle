import { World } from "./game/world.js";
import { Scene } from "./game/scene.js";
import { setText } from "./game/font.js";
import { tileCanvas } from "./game/textures.js";
import { play, muted, setMuted } from "./game/sound.js";
import { ComputerClient } from "./computer/client.js";
import { ComputerGui } from "./computer/gui.js";
import level1 from "./levels/level1.js";
import sandbox from "./levels/sandbox.js";

const LEVELS = [level1]; // Add new levels here.

const $ = id => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)").matches;
document.body.classList.toggle("touch", touch);
$("controls").dataset.text = touch ? "Drag to look around. Pinch to zoom. Tap to use." : "Right-click and drag to look around. Scroll to zoom. Left-click to use.";
$("close-computer").dataset.text = touch ? "Close" : "Close (Esc)";
// Right-drags often end over a button or a label.
addEventListener("contextmenu", e => e.preventDefault());
document.querySelectorAll("[data-text]").forEach(el => setText(el, el.dataset.text, el.dataset.colour));

let scene, level, world, computers = new Map(), hintsShown = 0, solved = false;

const gui = new ComputerGui($("computer"), () => { $("view").focus({ preventScroll: true }); });

let messageTimer;
function message(text) {
  setText($("message"), text);
  $("message").classList.add("show");
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => $("message").classList.remove("show"), 3500);
}

function load(next) {
  for (const c of computers.values()) { c.saveNow(); c.turnOff(); }
  computers.clear();
  gui.close();
  level = next;
  solved = false;
  hintsShown = 0;
  $("victory").hidden = true;
  $("hints").hidden = true;
  world = new World();
  level.build(world);
  scene.load(level, world);
  setText($("title"), typeof level.id === "number" ? `Level ${level.id}: ${level.title}` : level.title, "#ffff55", "#3f3f15");
  setText($("goal"), level.goal);
}

function computerAt(b) {
  let c = computers.get(b);
  if (!c) {
    c = new ComputerClient({
      storageKey: `cc-puzzle:level-${level.id}:computer-${b.id}`,
      advanced: b.advanced,
      onRedstone(outputs) {
        if (computers.get(b) !== c) return;
        b.outputs = outputs;
        const moved = world.updateRedstone();
        if (!moved.length) return;
        scene.refresh();
        play(moved[0].type === "iron_door" ? "iron" : "wood");
        message(moved[0].open ? "You hear a door open" : "You hear a door close");
      },
      onState() { gui.draw(); },
    });
    computers.set(b, c);
  }
  return c;
}

// The block's screen lights up while the computer is on, with a blinking cursor.
setInterval(() => {
  let changed = false;
  for (const [b, c] of computers) {
    const screen = !c.on ? "off" : c.screen?.blink && Date.now() % 800 < 400 ? "blink" : "on";
    if (screen !== (b.screen ?? "off")) { b.screen = screen; changed = true; }
  }
  if (changed) scene.refresh();
}, 200);

function use(b) {
  switch (b?.type) {
    case "computer": {
      play("click");
      const c = computerAt(b);
      c.turnOn();
      gui.open(c);
      break;
    }
    case "iron_door":
      if (b.open) return;
      play("locked");
      message("The iron door won't budge. It needs a redstone signal.");
      break;
    case "wood_door":
      world.setDoor(b, !b.open);
      scene.refresh();
      play("wood");
      break;
    case "glass_pane":
      message("The glass is in the way.");
      break;
    case "chest":
      if (solved) return;
      solved = b.goal;
      play("chest");
      scene.openChest(b);
      if (b.goal) setTimeout(() => { if (solved) victory(); }, 1900);
      break;
  }
}

function victory() {
  play("win");
  const next = LEVELS[LEVELS.indexOf(level) + 1];
  $("next").disabled = !next;
  setText($("next"), next ? "Next level" : "Level 2 is coming soon", next ? "#ffffff" : "#a0a0a0");
  $("victory").hidden = false;
  (next ? $("next") : $("replay")).focus();
}

function showHint() {
  hintsShown = Math.min(hintsShown + 1, level.hints.length);
  $("hints").hidden = false;
  $("hint-list").replaceChildren(...level.hints.slice(0, hintsShown).map(h => { const li = document.createElement("li"); setText(li, h); return li; }));
  $("more").hidden = hintsShown === level.hints.length;
}

function showSound() { setText($("sound"), muted ? "Sound: off" : "Sound: on"); }

const click = (id, f) => $(id).addEventListener("click", () => { play("click"); f(); });
click("hint", () => { if ($("hints").hidden) { hintsShown = Math.max(0, hintsShown - 1); showHint(); } else $("hints").hidden = true; });
click("more", showHint);
click("reset", () => load(level));
click("replay", () => load(level));
click("stay", () => { $("victory").hidden = true; });
click("next", () => { const next = LEVELS[LEVELS.indexOf(level) + 1]; if (next) load(next); });
click("close-computer", () => gui.close());
$("sound").addEventListener("click", () => { setMuted(!muted); showSound(); play("click"); });
addEventListener("keydown", e => { if (e.key === "Escape") { $("hints").hidden = true; $("victory").hidden = true; } });
addEventListener("pagehide", () => { for (const c of computers.values()) c.saveNow(); });

const diamond = tileCanvas("diamond");
diamond.setAttribute("aria-hidden", "true");
$("prize").append(diamond);
showSound();

try {
  scene = new Scene($("view"), use);
  load(new URLSearchParams(location.search).get("level") === "sandbox" ? sandbox : LEVELS[0]);
} catch (e) {
  console.error(e);
  $("error").hidden = false;
}

// For the browser tests, and for poking at in the console.
window.game = { get world() { return world; }, get scene() { return scene; }, get computers() { return [...computers.values()]; }, use, gui };
