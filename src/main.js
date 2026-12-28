import { World } from "./game/world.js";
import { Scene } from "./game/scene.js";
import { setText } from "./game/font.js";
import { tileCanvas } from "./game/textures.js";
import { runTurtle, turtleState } from "./game/turtle.js";
import { tick } from "./game/sim.js";
import { contents } from "./game/inventory.js";
import { attachments, callPeripheral, listeners, nameDevices } from "./game/devices.js";
import { progress, targetOf } from "./game/goals.js";
import { play, muted, setMuted } from "./game/sound.js";
import { ComputerClient } from "./computer/client.js";
import { ComputerGui } from "./computer/gui.js";
import level1 from "./levels/level1.js";
import level2 from "./levels/level2.js";
import level3 from "./levels/level3.js";
import level4 from "./levels/level4.js";
import level5 from "./levels/level5.js";
import level6 from "./levels/level6.js";
import level7 from "./levels/level7.js";
import level8 from "./levels/level8.js";
import level9 from "./levels/level9.js";
import level10 from "./levels/level10.js";
import level11 from "./levels/level11.js";
import level12 from "./levels/level12.js";
import level13 from "./levels/level13.js";
import level14 from "./levels/level14.js";
import level15 from "./levels/level15.js";
import level16 from "./levels/level16.js";
import sandbox from "./levels/sandbox.js";

const LEVELS = [level1, level2, level3, level4, level5, level6, level7, level8, level9, level10, level11, level12, level13, level14, level15, level16]; // Add new levels here.

const $ = id => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)").matches;
document.body.classList.toggle("touch", touch);
$("controls").dataset.text = touch ? "Drag to look around. Pinch to zoom. Tap to use." : "Right-click and drag to look around. Scroll to zoom. Left-click to use.";
$("close-computer").dataset.text = touch ? "Close" : "Close (Esc)";
// Right-drags often end over a button or a label.
addEventListener("contextmenu", e => e.preventDefault());
document.querySelectorAll("[data-text]").forEach(el => setText(el, el.dataset.text, el.dataset.colour));

let done = [];
try { done = JSON.parse(localStorage.getItem("cc-puzzle:done") ?? "[]"); } catch { /* Progress lasts until the page closes. */ }
let creative = false; // Every level can be played, in any order.
try { creative = localStorage.getItem("cc-puzzle:creative") === "1"; } catch { /* Off, then. */ }

/** The first level still to be done. Everything up to it is open, the one after it shows as locked, and the rest stay out of sight. */
const frontier = () => { const i = LEVELS.findIndex(l => !done.includes(l.id)); return i < 0 ? LEVELS.length - 1 : i; };
const locked = l => !creative && LEVELS.indexOf(l) > frontier();
const visible = () => creative ? LEVELS : LEVELS.slice(0, frontier() + 2);

let kept = new Set(), stepsShown; // Steps done for good, and the list as it is on the page
let scene, level, world, computers = new Map(), hintsShown = 0, solved = false, stuck = false;

const gui = new ComputerGui($("computer"), () => { $("view").focus({ preventScroll: true }); }, height => scene?.setCovered(height));
// Clicks in the world must not take the keyboard away from an open turtle.
$("view").addEventListener("mousedown", e => { if (gui.isOpen) e.preventDefault(); });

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
  solved = stuck = false;
  hintsShown = 0;
  $("victory").hidden = true;
  $("hints").hidden = true;
  world = new World();
  level.build(world);
  nameDevices(world);
  for (const d of world.find("drive")) loadDisk(d);
  world.updateRedstone();
  world.dirty = false;
  scene.load(level, world);
  for (const b of world.blocks.values()) if (b.running) computerAt(b).turnOn();
  setText($("title"), typeof level.id === "number" ? `Level ${level.id}: ${level.title}` : level.title, "#ffff55", "#3f3f15");
  setText($("goal"), `Goal: ${level.goal}`, "#ffffff");
  $("goal").hidden = !level.steps && level !== sandbox; // Then the goal is its own only step.
  $("show-goal").hidden = level === sandbox;
  kept = new Set();
  showSteps();
  pointAtGoal();
}

/** Tick off the steps that are done. */
function showSteps() {
  const steps = level === sandbox ? [] : progress(level, world, kept).map(s => level.steps ? s : { ...s, text: `Goal: ${s.text}` }), now = JSON.stringify(steps);
  if (now === stepsShown) return;
  stepsShown = now;
  $("steps").replaceChildren(...steps.map(({ text, done }) => {
    const li = document.createElement("li"), label = document.createElement("div"), state = document.createElement("span");
    setText(label, text, done ? "#8fe06a" : "#e0e0e0");
    state.className = "sr-only";
    state.textContent = done ? "Done" : "To do";
    li.className = done ? "done" : "";
    li.append(label, state);
    return li;
  }));
}

function pointAtGoal(look) {
  const at = level === sandbox ? null : targetOf(level, world, kept);
  scene.point(at);
  if (look && at) scene.lookAt(at);
}

// What is written to a disk stays there, like the files on a computer.
const diskKey = d => `cc-puzzle:level-${level.id}:disk-${d.disk.id ?? 0}`;
function loadDisk(d) {
  try { d.disk.files = JSON.parse(localStorage.getItem(diskKey(d))) ?? d.disk.files; } catch { /* Start with a fresh one. */ }
}
function diskWritten(from, { drive, path, data }) {
  const d = attachments(world, from).mounts.find(m => m.drive === drive)?.block;
  if (!d) return;
  if (data === undefined) delete d.disk.files[path]; else d.disk.files[path] = data;
  try { localStorage.setItem(diskKey(d), JSON.stringify(d.disk.files)); } catch { /* It lasts until the page closes. */ }
  for (const [b, c] of computers) if (b !== from) for (const m of attachments(world, b).mounts) if (m.block === d) c.diskChanged(m.drive, path, data);
}

/** What a computer's worker is told of its surroundings. */
function attachedTo(b) {
  const { peripherals, mounts } = attachments(world, b);
  return { peripherals, mounts: mounts.map(({ block, ...m }) => m) };
}

/** Work one computer from another. */
function control(b, action) {
  const c = computerAt(b);
  switch (action) {
    case "isOn": return c.on;
    case "getLabel": return c.saved.label;
    case "shutdown": c.turnOff(); break;
    case "turnOn": c.turnOn(); break;
    case "reboot": if (c.on) c.reboot(); else c.turnOn();
  }
}

function computerAt(b) {
  let c = computers.get(b), queue = Promise.resolve(); // A turtle does one thing at a time.
  if (!c) {
    c = new ComputerClient({
      storageKey: `cc-puzzle:level-${level.id}:computer-${b.id}`,
      advanced: b.advanced,
      onRedstone(outputs) {
        if (computers.get(b) !== c) return;
        b.outputs = outputs;
        worldChanged();
      },
      onState() { b.on = c?.on; gui.draw(); },
      id: b.id,
      attached: () => attachedTo(b),
      onPeripheral({ id, name, method, args }) {
        if (computers.get(b) !== c) return;
        const worker = c.worker, { moved, ...answer } = callPeripheral(world, b, name, method, args, control);
        if (moved) { if (answer.result[0]) play("drop"); worldChanged(); }
        // Like the mod, each call takes a tick.
        setTimeout(() => { if (c.worker === worker) c.answerPeripheral(id, answer); }, 50);
        checkGoal();
      },
      onTransmit({ side, channel, reply, message }) {
        if (computers.get(b) !== c) return;
        for (const l of listeners(world, b, side)) computers.get(l.block)?.modemMessage(l.side, channel, reply, message, l.distance);
      },
      onDisk: change => { if (computers.get(b) === c) diskWritten(b, change); },
      files: b.files,
      turtle: b.type === "turtle" ? () => turtleState(b) : undefined,
      onTurtle: command => { queue = queue.then(() => turtleCommand(b, c, command)); },
    });
    computers.set(b, c);
  }
  return c;
}

/** Something in the world is different: let the redstone, the scene and the computers catch up. */
function worldChanged(blocksToo) {
  const pistons = world.find("piston").filter(p => p.extended).length, moved = world.updateRedstone();
  if (world.find("piston").filter(p => p.extended).length !== pistons) play("piston");
  scene.update(blocksToo || world.dirty);
  world.dirty = false;
  for (const [b, c] of computers) {
    c.setInputs(b.inputs);
    const attached = attachedTo(b), names = JSON.stringify([attached.peripherals, attached.mounts.map(m => [m.path, m.drive])]);
    if (c.on && names !== c.attachedNames) { c.attachedNames = names; c.setAttached(attached); }
  }
  showSteps();
  if (moved.length) {
    play(moved[0].type === "wood_door" ? "wood" : "iron");
    const opened = moved.filter(d => d.open).length;
    const door = moved[0].type === "iron_trapdoor" ? "trapdoor" : "door";
    message(moved.length === 1 ? `You hear a ${door} ${opened ? "open" : "close"}`
      : opened === moved.length ? "You hear doors open" : opened ? "One door opens, and another closes" : "You hear doors close");
  }
}

function checkGoal() {
  showSteps();
  if (solved) return;
  const here = world;
  if (level.goalMet?.(world)) {
    solved = true;
    setTimeout(() => { if (solved && world === here) victory(); }, 1100);
  } else if (!stuck && level.stuck?.(world)) {
    stuck = true;
    message(level.stuckText ?? "There isn't enough fuel left to win. Press Reset to try again.");
  }
}

// The world's own clock. After a pause, such as a hidden tab, it catches up a little at a time.
let ticked = performance.now();
setInterval(() => {
  const now = performance.now(), due = Math.min(100, Math.floor((now - ticked) / 50));
  ticked = due === 100 ? now : ticked + due * 50;
  if (!world) return;
  let changed = false;
  const hardened = () => world.find("obsidian").length + world.find("cobble").length, before = due && world.find("lava").length ? hardened() : 0;
  for (let i = 0; i < due; i++) if (tick(world)) changed = true;
  if (!changed) return;
  if (before && hardened() > before) play("hiss");
  worldChanged();
  gui.draw();
  checkGoal();
}, 50);

const SOUND_OF = { splash: "splash", portal: "portal",  move: "move", turn: "move", dig: "dig", place: "wood", drop: "drop", lost: "drop", suck: "drop", equip: "equip", craft: "wood", refuel: "refuel" };

async function turtleCommand(b, c, { id, name, args }) {
  // The turtle may have been switched off, or the level left, since this was asked for.
  if (!c.on || computers.get(b) !== c) return;
  const here = world, worker = c.worker, { result, ms, effect, landed } = runTurtle(world, b, name, args);
  if (effect) {
    if (effect === "dig") scene.syncTurtles(b);
    worldChanged(["dig", "place", "splash", "portal"].includes(effect) || world.dirty);
    play(SOUND_OF[effect]);
    if (effect === "lost") message("It fell into the void. Press Reset to try again.");
    if (landed && world.get(landed.x, landed.y, landed.z)?.type === "pressure_plate") setTimeout(() => play("plate"), 250);
  }
  gui.draw();
  if (ms) await new Promise(r => setTimeout(r, ms));
  if (c.worker !== worker || world !== here) return;
  c.answer(id, result);
  checkGoal();
}

// The block's screen lights up while the computer is on, with a blinking cursor.
setInterval(() => {
  let changed = false;
  for (const [b, c] of computers) {
    if (b.type !== "computer") continue;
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
    case "turtle": {
      play("click");
      const c = computerAt(b);
      c.turnOn();
      if (gui.isOpen && gui.client === c) return;
      gui.open(c, b);
      scene.follow(b);
      break;
    }
    case "redstone_dust":
      message(b.power ? `Signal strength: ${b.power}` : "No signal");
      break;
    case "pressure_plate":
      message("Something has to land on it.");
      break;
    case "iron_door":
      if (b.open) return;
      play("locked");
      message("The iron door won't budge. It needs a redstone signal.");
      break;
    case "iron_trapdoor":
      if (b.open) return;
      play("locked");
      message("The iron trapdoor won't budge. It needs a redstone signal.");
      break;
    case "wood_door":
      world.setDoor(b, !b.open);
      scene.refresh();
      play("wood");
      break;
    case "comparator":
      message(b.power ? `Signal strength: ${b.power}` : "No signal");
      break;
    case "furnace": case "dispenser": case "dropper": case "hopper":
      message(contents(b));
      break;
    case "wired_modem": case "cable": case "wireless_modem":
      message("It joins computers up with other things.");
      break;
    case "drive":
      message("There is a floppy disk inside.");
      break;
    case "glass": case "glass_pane":
      message("The glass is in the way.");
      break;
    case "chest":
      if (b.slots) { message(contents(b)); break; }
      if (solved) return;
      solved = b.opened = b.goal;
      showSteps();
      play("chest");
      scene.openChest(b);
      if (b.goal) setTimeout(() => { if (solved) victory(); }, 1900);
      break;
  }
}

function victory() {
  play("win");
  if (typeof level.id === "number" && !done.includes(level.id)) {
    done.push(level.id);
    try { localStorage.setItem("cc-puzzle:done", JSON.stringify(done)); } catch { /* Progress lasts until the page closes. */ }
  }
  gui.close();
  setText($("victory-text"), level.won ?? "");
  const next = LEVELS[LEVELS.indexOf(level) + 1];
  $("next").disabled = !next;
  setText($("next"), next ? "Next level" : "More levels are coming soon", next ? "#ffffff" : "#a0a0a0");
  $("victory").hidden = false;
  (next ? $("next") : $("replay")).focus();
}

// ---- The level menu ----

const pictures = new Map();
let painting;

function openMenu() {
  gui.close();
  $("victory").hidden = true;
  $("hints").hidden = true;
  $("menu").hidden = false;
  $("menu").scrollTop = 0;
  listLevels();
  $("level-list").children[Math.max(0, LEVELS.indexOf(level))].firstChild.focus({ preventScroll: true });
}

function listLevels() {
  const count = LEVELS.filter(l => done.includes(l.id)).length;
  setText($("menu-text"), count === LEVELS.length ? "Every level complete!" : count ? `${count} of ${LEVELS.length} levels complete` : "Choose a level");
  $("level-list").replaceChildren(...visible().map(l => {
    const li = document.createElement("li"), button = document.createElement("button"), picture = document.createElement("div"), name = document.createElement("span");
    picture.className = "picture";
    if (pictures.has(l)) picture.append(pictures.get(l));
    name.className = "name";
    setText(name, `${l.id}. ${l.title}`);
    button.append(picture, name);
    if (locked(l)) {
      button.disabled = true;
      setText(name, `${l.id}. ${l.title}`, "#a0a0a0");
      const lock = tileCanvas("lock"), label = document.createElement("span");
      lock.className = "lock";
      lock.setAttribute("aria-hidden", "true");
      label.className = "sr-only";
      label.textContent = "Locked";
      button.append(lock, label);
    } else if (done.includes(l.id)) {
      const tick = document.createElement("span");
      tick.className = "done";
      setText(tick, "Done");
      button.append(tick);
    }
    button.addEventListener("click", () => { play("click"); $("menu").hidden = true; load(l); $("view").focus({ preventScroll: true }); });
    li.append(button);
    return li;
  }));
  clearTimeout(painting);
  painting = setTimeout(paintPicture, 50);
}

/** Draw the pictures one at a time, so that the menu appears at once. */
function paintPicture() {
  const l = visible().find(l => !pictures.has(l));
  if (!l || $("menu").hidden) return;
  const w = new World();
  l.build(w);
  w.updateRedstone();
  const canvas = scene.picture(l, w, 480, 300);
  canvas.setAttribute("aria-hidden", "true");
  pictures.set(l, canvas);
  $("level-list").children[LEVELS.indexOf(l)].querySelector(".picture").append(canvas);
  painting = setTimeout(paintPicture, 20);
}

function showHint() {
  hintsShown = Math.min(hintsShown + 1, level.hints.length);
  $("hints").hidden = false;
  $("hint-list").replaceChildren(...level.hints.slice(0, hintsShown).map(h => { const li = document.createElement("li"); setText(li, h); return li; }));
  $("more").hidden = hintsShown === level.hints.length;
}

function showSound() { setText($("sound"), muted ? "Sound: off" : "Sound: on"); }

const click = (id, f) => $(id).addEventListener("click", () => { play("click"); f(); });
click("levels", openMenu);
click("victory-levels", openMenu);
click("close-menu", () => { $("menu").hidden = true; pointAtGoal(); });
click("show-goal", () => pointAtGoal(true));
$("creative").checked = creative;
$("creative").addEventListener("change", () => {
  creative = $("creative").checked;
  try { localStorage.setItem("cc-puzzle:creative", creative ? "1" : "0"); } catch { /* It lasts until the page closes. */ }
  play("click");
  if (locked(level)) load(LEVELS[frontier()]);
  listLevels();
});
click("hint", () => { if ($("hints").hidden) { hintsShown = Math.max(0, hintsShown - 1); showHint(); } else $("hints").hidden = true; });
click("more", showHint);
click("reset", () => load(level));
click("replay", () => load(level));
click("stay", () => { $("victory").hidden = true; });
click("next", () => { const next = LEVELS[LEVELS.indexOf(level) + 1]; if (next) load(next); });
click("close-computer", () => gui.close());
$("sound").addEventListener("click", () => { setMuted(!muted); showSound(); play("click"); });
addEventListener("keydown", e => { if (e.key === "Escape") { $("hints").hidden = true; $("victory").hidden = true; if (!$("menu").hidden) { $("menu").hidden = true; pointAtGoal(); } } });
addEventListener("pagehide", () => { for (const c of computers.values()) c.saveNow(); });

const diamond = tileCanvas("diamond");
diamond.setAttribute("aria-hidden", "true");
$("prize").append(diamond);
showSound();

try {
  scene = new Scene($("view"), use);
  const asked = new URLSearchParams(location.search).get("level"), chosen = asked === "sandbox" ? sandbox : LEVELS.find(l => String(l.id) === asked && !locked(l));
  // Behind the menu, show the first level that is still to be done.
  load(chosen ?? LEVELS.find(l => !done.includes(l.id)) ?? LEVELS[0]);
  if (!chosen) openMenu();
} catch (e) {
  console.error(e);
  $("error").hidden = false;
}

// For the browser tests, and for poking at in the console.
window.game = { get world() { return world; }, get scene() { return scene; }, get computers() { return [...computers.values()]; }, use, gui };
