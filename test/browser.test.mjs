// Plays the levels in a real browser, from file://, with real mouse and keyboard input.
// Set CHROME to use a particular browser binary.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const page_url = new URL("../index.html", import.meta.url).href;
const shots = process.env.SHOTS;
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }); });
after(() => browser?.close());

async function open(options = {}, query = "?level=1", creative = query !== "") {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  if (creative) await context.addInitScript(() => localStorage.setItem("cc-puzzle:creative", "1"));
  const p = await context.newPage();
  p.errors = [];
  p.on("pageerror", e => p.errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") p.errors.push(m.text()); });
  await p.goto(page_url + query);
  await p.waitForFunction(() => window.game?.world);
  await p.waitForTimeout(300);
  p.snap = async name => { if (shots) await p.screenshot({ path: `${shots}/${name}.png` }); };
  /** Find somewhere on screen where a click would really hit this kind of block, as a player would. */
  p.spot = type => p.evaluate(type => {
    const hits = [];
    for (let y = 5; y < innerHeight; y += 5) for (let x = 5; x < innerWidth; x += 5)
      if (document.elementFromPoint(x, y)?.id === "view" && game.scene.pick(x, y)?.type === type) hits.push([x, y]);
    return hits[hits.length >> 1] ?? null;
  }, type);
  p.clickBlock = async type => { const s = await p.spot(type); assert.ok(s, `${type} is visible`); await p.mouse.click(...s); await p.waitForTimeout(150); };
  p.text = () => p.evaluate(() => (game.computers[0]?.screen?.lines ?? []).map(l => l.t.trimEnd()).join("\n").trimEnd());
  p.waitText = async re => { try { await p.waitForFunction(([s, f]) => new RegExp(s, f).test((game.computers[0]?.screen?.lines ?? []).map(l => l.t.trimEnd()).join("\n")), [re.source, re.flags], { timeout: 8000 }); } catch { assert.fail(`Waited for ${re}, but saw:\n${await p.text()}`); } };
    p.solved = async () => { await p.waitForSelector("#victory:not([hidden])", { timeout: 40000 }); await p.waitForTimeout(200); };
  p.enter = async s => { await p.keyboard.type(s); await p.keyboard.press("Enter"); };
  /** Enter a command and wait for the prompt to come back. As in the mod, keys pressed while a program is busy are lost. */
  p.run = async s => {
    await p.enter(s);
    await p.waitForTimeout(250);
    await p.waitForFunction(() => /(^|\n)(lua)?>$/.test(game.computers[0].screen.lines.map(l => l.t.trimEnd()).join("\n").trimEnd()), null, { timeout: 40000 });
  };
  p.doorOpen = () => p.evaluate(() => game.world.find("iron_door").every(d => d.open));
  return p;
}
async function drag(p, dx, dy, button = "right") {
  await p.mouse.move(300, 650); await p.mouse.down({ button }); await p.mouse.move(300 + dx, 650 + dy, { steps: 8 }); await p.mouse.up({ button }); await p.waitForTimeout(900);
}

test("solve the level at the lua prompt", async () => {
  const p = await open();
  await p.snap("1-start");
  assert.equal(await p.spot("chest"), null);
  await p.clickBlock("iron_door");
  assert.match(await p.textContent("#message"), /redstone/);
  assert.equal(await p.doorOpen(), false);

  await p.clickBlock("computer");
  await p.waitText(/CraftOS 1\.9\n[^]*\n> *$/m);
  await p.enter("lua");
  await p.waitText(/lua> *$/m);
  await p.enter('RS.setOutput("left", true)');
  await p.waitText(/Did you mean: rs\?/);
  await p.snap("2-mistake");
  assert.equal(await p.doorOpen(), false);
  await p.enter('rs.setOutput("left", true)');
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  await p.snap("3-open");

  await drag(p, 53, -30); // Look straight in through the doorway.
  await p.clickBlock("chest");
  await p.waitForTimeout(1100);
  await p.snap("4-chest");
  await p.waitForSelector("#victory:not([hidden])");
  await p.waitForTimeout(200);
  await p.snap("5-victory");
  await p.click("#replay");
  assert.equal(await p.doorOpen(), false);
  assert.equal(await p.spot("chest"), null);
  assert.deepEqual(p.errors, []);
});

test("solve the level with a saved program, which survives a reload", async () => {
  const p = await open();
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await p.enter("edit door");
  await p.waitText(/Press Ctrl to access menu/);
  await p.keyboard.type("-- Open the door for a while\nlocal side = \"left\"\nredstone.setOutput(side, true)\nsleep(1)\nredstone.setOutput(side, false)");
  await p.waitForTimeout(200);
  await p.snap("6-edit");
  await p.keyboard.press("Control");
  await p.waitText(/\[Save\] Exit/);
  await p.keyboard.press("Enter");
  await p.waitText(/Saved to door\.lua/);
  await p.keyboard.press("Control"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Enter");
  await p.waitText(/^> *$/m);
  await p.enter("door");
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await p.waitForFunction(() => game.world.find("iron_door").every(d => !d.open));
  await p.waitForTimeout(200);
  await p.reload();
  await p.waitForFunction(() => window.game?.world);
  await p.waitForTimeout(300);
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await p.enter("ls");
  await p.waitText(/door\.lua/);
  assert.deepEqual(p.errors, []);
});

test("an endless loop never freezes the page, and the buttons work", async () => {
  const p = await open();
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await p.enter("lua");
  await p.enter('rs.setOutput("left", true)');
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await p.enter("while true do end");
  const t = Date.now();
  await p.evaluate(() => new Promise(requestAnimationFrame));
  assert.ok(Date.now() - t < 1000);
  await p.click("[data-act=power]");
  assert.equal(await p.doorOpen(), false, "turning the computer off drops the signal");
  await p.click("[data-act=power]");
  await p.waitText(/CraftOS/);
  await p.enter("lua"); await p.enter("sleep(100)");
  await p.waitForTimeout(200);
  await p.click("[data-act=terminate]");
  await p.waitText(/Terminated/);
  await p.keyboard.down("Control"); await p.keyboard.down("r"); await p.waitForTimeout(700); await p.keyboard.up("r"); await p.keyboard.up("Control");
  await p.waitText(/^CraftOS 1\.9\n[^]*> *$/m);
  assert.doesNotMatch(await p.text(), /Terminated/);
  assert.deepEqual(p.errors, []);
});

test("dragging orbits without clicking, all the way round and from above", async () => {
  const p = await open();
  const camera = () => p.evaluate(() => game.scene.camera.position.toArray());
  const start = await camera();
  await drag(p, 500, 0, "left");
  assert.deepEqual(await camera(), start, "left-dragging does nothing");
  await drag(p, 500, 0);
  assert.notDeepEqual(await camera(), start);
  await p.snap("7-side");
  await drag(p, 400, 60);
  await p.snap("8-back");
  await drag(p, 0, 500);
  await p.snap("9-top");
  assert.equal(await p.evaluate(() => document.getElementById("computer").hidden), true);
  await p.click("#hint"); await p.click("#more"); await p.click("#more");
  await p.waitForTimeout(100);
  await p.snap("10-hints");
  assert.deepEqual(p.errors, []);
});

test("zooming in never gets a click past the walls", async () => {
  const p = await open();
  await p.mouse.move(640, 400);
  for (let i = 0; i < 40; i++) await p.mouse.wheel(0, -400);
  await p.waitForTimeout(800);
  await p.snap("11-zoomed");
  for (let i = 0; i < 6; i++) { assert.equal(await p.spot("chest"), null); await drag(p, 200, i % 2 ? 60 : -60); }
});

test("wooden doors open with a click, and chests behind them can be reached", async () => {
  const p = await open({}, "?level=sandbox");
  assert.equal(await p.evaluate(() => game.world.find("wood_door")[0].open), false);
  await p.clickBlock("wood_door");
  assert.equal(await p.evaluate(() => game.world.find("wood_door")[0].open), true);
  await p.snap("12-sandbox");
});

/** Swing the camera round until the chest shows, as a player would. */
async function findChest(p) {
  for (let i = 0; i < 24 && !await p.spot("chest"); i++) await drag(p, i < 8 ? 45 : -45, i % 8 === 0 ? -25 : 0);
  await p.clickBlock("chest");
}

test("levels unlock one at a time, unless creative mode is on", async () => {
  const p = await open({}, "");
  const list = () => p.evaluate(() => [...document.querySelectorAll("#level-list button")].map(b => b.disabled ? "locked" : b.querySelector(".done") ? "done" : "open"));
  const finish = async ids => { await p.evaluate(ids => localStorage.setItem("cc-puzzle:done", JSON.stringify(ids)), ids); await p.reload(); await p.waitForFunction(() => window.game?.world); };
  assert.deepEqual(await list(), ["open", "locked"]);
  await p.waitForFunction(() => document.querySelectorAll("#level-list .picture canvas").length === 2);
  await p.snap("19-locked");
  await p.goto(page_url + "?level=3"); await p.waitForFunction(() => window.game?.world);
  assert.match(await p.textContent("#title"), /Level 1/, "a link does not get past the lock");
  await p.goto(page_url);
  await finish([1]);
  assert.deepEqual(await list(), ["done", "open", "locked"]);
  await finish([1, 4]);
  assert.deepEqual(await list(), ["done", "open", "locked"], "levels finished out of order wait their turn");
  await p.check("#creative");
  assert.deepEqual(await list(), ["done", "open", "open", "done", ...Array(12).fill("open")]);
  await p.reload(); await p.waitForFunction(() => window.game?.world);
  assert.equal(await p.isChecked("#creative"), true);
  await p.click("#level-list li:nth-child(5) button");
  await p.click("#levels");
  await p.uncheck("#creative");
  assert.deepEqual(await list(), ["done", "open", "locked"]);
  assert.match(await p.textContent("#title"), /Level 2/, "a locked level is left");
  await finish(Array.from({ length: 16 }, (_, i) => i + 1));
  assert.deepEqual(await list(), Array(16).fill("done"));
  assert.deepEqual(p.errors, []);
});

test("the menu shows every level, opens them, and remembers which are done", async () => {
  const p = await open({}, "", true);
  await p.waitForFunction(() => document.querySelectorAll("#level-list canvas:not(.px)").length === 16);
  await p.waitForTimeout(200);
  await p.snap("20-menu");
  assert.equal(await p.locator("#level-list .done").count(), 0);
  await p.click("#level-list li:nth-child(4) button");
  assert.match(await p.textContent("#title"), /Level 4/);
  assert.equal(await p.isVisible("#menu"), false);
  await p.clickBlock("turtle");
  await p.waitText(/> *$/m);
  await p.run("go forward 7"); await p.run("lua"); 
  assert.equal(await p.spot("chest"), null);
  await p.run("turtle.drop()");
  await p.waitForFunction(() => game.world.find("iron_trapdoor")[0].open);
  await p.run("turtle.back()"); await p.run("turtle.back()");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(900);
  await p.snap("20-level4-open");
  await drag(p, 0, 140); // The chest is down a hole: look from above.
  await p.clickBlock("chest");
  await p.waitForTimeout(1200);
  await p.snap("20-level4-chest");
  await p.solved();
  await p.click("#victory-levels");
  assert.equal(await p.locator("#level-list .done").count(), 1);
  await p.reload();
  await p.waitForFunction(() => window.game?.world);
  assert.equal(await p.locator("#level-list li:nth-child(4) .done").count(), 1);
  await p.keyboard.press("Escape");
  assert.equal(await p.isVisible("#menu"), false);
  assert.match(await p.textContent("#title"), /Level 1/);
  await p.click("#levels");
  assert.equal(await p.isVisible("#menu"), true);
  assert.deepEqual(p.errors, []);
});

test("level 2: the computer starts with the wrong sides on", async () => {
  const p = await open({}, "?level=2");
  await p.waitForFunction(() => game.world.find("computer")[0].outputs?.right > 0);
  await p.waitForTimeout(300);
  await p.snap("21-level2");
  await p.clickBlock("redstone_dust");
  assert.match(await p.textContent("#message"), /signal/i);
  await p.clickBlock("computer");
  await p.waitText(/Vault locked\.\n> *$/m);
  await p.enter("redstone set right false"); await p.enter("redstone set back false");
  await p.waitForTimeout(300);
  assert.equal(await p.doorOpen(), false);
  await p.enter("redstone set left true");
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  await p.snap("22-level2-open");
  await findChest(p);
  await p.solved();
  // A reset puts the lock's own program back and runs it.
  await p.click("#replay");
  await p.waitForFunction(() => game.world.find("computer")[0].outputs?.right > 0);
  assert.equal(await p.doorOpen(), false);
  assert.deepEqual(p.errors, []);
});

test("level 3: full strength fails, the right strength wins", async () => {
  const p = await open({}, "?level=3");
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await p.enter("lua");
  await p.enter('rs.setOutput("right", true)');
  await p.waitForFunction(() => game.world.find("iron_door").some(d => d.open));
  await p.waitForTimeout(300);
  assert.equal(await p.doorOpen(), false);
  await p.enter('rs.setAnalogOutput("right", 9)');
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  await p.snap("23-level3-open");
  await findChest(p);
  await p.solved();
  assert.deepEqual(p.errors, []);
});

test("level 5: craft planks, burn the table too, and reach the diamond", async () => {
  const p = await open({}, "?level=5");
  await p.snap("24-level5");
  await p.clickBlock("turtle");
  await p.waitText(/> *$/m);
  await p.run("lua");
  for (const s of ["turtle.digDown()", "turtle.dig()", "turtle.equipRight()", "turtle.select(2)", "turtle.craft()"]) await p.run(s);
  await p.waitForFunction(() => game.world.find("turtle")[0].slots[1]?.count === 4);
  await p.waitForTimeout(500);
  await p.snap("25-level5-crafted");
  for (const s of ["turtle.refuel()", "turtle.equipRight()", "turtle.refuel()", "exit()"]) await p.run(s);
  await p.run("go forward 8 right forward 7 up 5");
  await p.waitForFunction(() => { const t = game.world.find("turtle")[0]; return t.fuel === 0 && t.y === 6; }, null, { timeout: 40000 });
  await p.waitForTimeout(900);
  await p.snap("26-level5-there");
  await p.run("lua"); await p.run("turtle.digUp()");
  await p.solved();
  await p.snap("27-level5-won");
  await p.click("#next");
  assert.match(await p.textContent("#title"), /Level 6/);
  assert.deepEqual(p.errors, []);
});

const lua = async (p, ...lines) => { await p.run("lua"); for (const l of lines) await p.run(l); };

test("level 6: a program works the machines inside the glass, and names survive a reset", async () => {
  const p = await open({}, "?level=6");
  assert.equal(await p.spot("chest"), null, "the glass is in the way");
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await p.run("peripherals");
  await p.waitText(/minecraft:furnace_0 \(minecraft:furnace, inventory\)/);
  await lua(p, 'c = peripheral.wrap("minecraft:chest_0")', 'c.pushItems("minecraft:furnace_0", 2)', 'c.pushItems("minecraft:furnace_0", 5, 2, 2)');
  await p.waitForFunction(() => game.world.find("furnace")[0].lit);
  await p.snap("31-level6-lit");
  await p.waitForFunction(() => game.world.find("furnace")[0].slots[2]?.count === 3, null, { timeout: 60000 });
  await p.run('peripheral.call("minecraft:furnace_0", "pushItems", "minecraft:chest_1", 3)');
  await p.solved();
  await p.click("#replay");
  assert.equal(await p.evaluate(() => game.world.find("chest")[0].slots[1].count), 3);
  assert.deepEqual(p.errors, []);
});

test("level 8: two computers talk by radio", async () => {
  const p = await open({}, "?level=8");
  assert.equal(await p.spot("turtle"), null);
  await p.waitForTimeout(3500);
  await p.evaluate(() => game.use(game.world.find("computer")[0]));
  await p.waitForFunction(() => game.gui.client.screen?.lines.some(l => /^> *$/.test(l.t)));
  await p.keyboard.type("lua\n");
  await p.waitForTimeout(400);
  await p.keyboard.type('rednet.open("top") id = rednet.lookup("crane", "dock")\n');
  await p.waitForTimeout(1000);
  await p.keyboard.type('for i = 1, 3 do rednet.send(id, "forward", "crane") rednet.receive("crane") end\n');
  await p.waitForFunction(() => { const t = game.world.find("turtle")[0]; return t.z === -4 && t.fuel === 197; });
  assert.deepEqual(p.errors, []);
});

test("level 9: what is written on the disk runs on the turtle, and is still there after a reset", async () => {
  const p = await open({}, "?level=9");
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await lua(p, 'f = fs.open("disk/startup.lua", "w") f.write("turtle.forward() turtle.back()") f.close()', 'peripheral.call("turtle_0", "turnOn")');
  await p.waitForFunction(() => game.world.find("turtle")[0].fuel === 398);
  await p.keyboard.press("Escape");
  await p.click("#reset");
  await p.clickBlock("computer");
  await p.waitForTimeout(800);
  await p.run("type disk/startup.lua");
  assert.equal(await p.evaluate(() => game.world.find("drive")[0].disk.files["startup.lua"]), "turtle.forward() turtle.back()");
  assert.deepEqual(p.errors, []);
});

test("levels 11 to 13: water, lava and pistons on the page", async () => {
  const p = await open({}, "?level=11");
  await p.clickBlock("turtle");
  await p.waitText(/> *$/m);
  await lua(p, "turtle.select(2) turtle.place() turtle.select(3)", "for i = 1, 6 do turtle.place() end");
  await p.snap("32-level11-kelp");
  await lua(p, "turtle.dig() turtle.select(1) turtle.drop()");
  await p.waitForTimeout(700);
  await p.snap("33-level11-bubbles");
  await p.solved();

  await p.goto(page_url + "?level=12"); await p.waitForTimeout(500);
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await lua(p, 'c = peripheral.wrap("minecraft:chest_0")', 'c.pushItems("minecraft:furnace_0", 4, 1, 1) c.pushItems("minecraft:furnace_0", 9, 1, 2)', "sleep(11)", 'peripheral.call("minecraft:furnace_0", "pushItems", "minecraft:dispenser_0", 2)', 'rs.setOutput("right", true)');
  await p.waitForFunction(() => game.world.get(3, 2, -1).type === "obsidian");
  await p.keyboard.press("Escape");
  await p.snap("34-level12-done");
  await p.solved();

  await p.goto(page_url + "?level=13"); await p.waitForTimeout(500);
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await lua(p, 'rs.setOutput("top", true) sleep(0.5) rs.setOutput("left", true) sleep(0.5) rs.setOutput("top", false)');
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  await p.snap("35-level13-open");
  await findChest(p);
  await p.solved();
  assert.deepEqual(p.errors, []);
});

test("resetting while the turtle is moving starts cleanly", async () => {
  const p = await open({}, "?level=4");
  await p.clickBlock("turtle");
  await p.waitText(/> *$/m);
  await p.enter("go forward 7");
  await p.waitForFunction(() => game.world.find("turtle")[0].z < 5);
  await p.click("#reset");
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => game.world.find("turtle")[0].z), 6);
  await p.clickBlock("turtle");
  await p.waitText(/> *$/m);
  await p.run("go forward 3"); await p.run("lua"); await p.run("turtle.drop()");
  await p.waitForFunction(() => /void/.test(document.getElementById("message").textContent));
  assert.deepEqual(p.errors, []);
});

test("the goal panel ticks off steps, and points at the goal", async () => {
  const p = await open(), steps = () => p.evaluate(() => [...document.querySelectorAll("#steps li")].map(li => li.className));
  assert.match(await p.textContent("#goal"), /Goal: Open the chest inside the house/);
  assert.deepEqual(await steps(), ["", ""]);
  assert.equal(await p.evaluate(() => game.scene.marker.visible), true);
  await p.snap("40-goal");
  await p.waitForFunction(() => !game.scene.marker.visible, null, { timeout: 60000 });
  await p.click("#show-goal"); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => game.scene.marker.visible), true);
  await p.clickBlock("computer");
  await p.waitText(/> *$/m);
  await p.run("redstone set left true");
  await p.waitForFunction(() => document.querySelector("#steps li").className === "done");
  assert.deepEqual(await steps(), ["done", ""]);
  await p.keyboard.press("Escape");
  await p.click("#reset");
  await p.waitForTimeout(300);
  assert.deepEqual(await steps(), ["", ""], "a reset starts over");
  assert.deepEqual(p.errors, []);
});

test("level 16: planks, supplies and a furnace on the page", async () => {
  const p = await open({}, "?level=16");
  await p.snap("41-level16");
  await p.clickBlock("turtle");
  await p.waitText(/> *$/m);
  await lua(p, "turtle.dig() turtle.craft() turtle.refuel()", "turtle.turnRight() turtle.suck() turtle.suck()");
  assert.equal(await p.evaluate(() => game.world.find("turtle")[0].slots[1].name), "minecraft:lava_bucket");
  assert.equal(await p.evaluate(() => game.world.find("turtle")[0].fuel), 16);
  await p.evaluate(() => { game.world.find("turtle")[0].slots[2] = { name: "minecraft:furnace", count: 1 }; });
  await lua(p, "turtle.turnLeft() turtle.select(3) turtle.place()");
  await p.waitForFunction(() => document.querySelectorAll("#steps li")[1].className === "done");
  await p.snap("42-level16-furnace");
  assert.deepEqual(p.errors, []);
});

const phone = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };

test("solve the level on a phone, with a program", async () => {
  const p = await open(phone);
  await p.snap("13-phone");
  const tapBlock = async type => { const s = await p.spot(type); assert.ok(s, `${type} is visible`); await p.touchscreen.tap(...s); };
  // Act as an on-screen keyboard: edit the text box directly.
  const type = (add, remove = 0) => p.evaluate(([add, remove]) => {
    const t = document.querySelector("textarea");
    t.value = t.value.slice(0, t.value.length - remove) + add;
    t.dispatchEvent(new Event("input"));
  }, [add, remove]);
  const tap = async sel => { await p.tap(sel); await p.waitForTimeout(150); };

  await tapBlock("computer");
  await p.waitText(/> *$/m);
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "TEXTAREA");
  await type("eidt"); await type("dit", 3); await type(" door\n");
  await p.waitText(/Press Ctrl/);
  await type("rs.setOutput(\u201cleft\u201d, true) \u2014x"); await type("", 1);
  await p.waitText(/rs\.setOutput\("left", true\) --$/m);
  await p.snap("14-phone-edit");
  await tap("[data-key='341']");
  await p.waitText(/\[Save\] Exit/);
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "TEXTAREA", "the keyboard stays up");
  await type("\n");
  await p.waitText(/Saved to door\.lua/);
  await tap("[data-key='341']"); await tap("[data-key='262']"); await type("\n");
  await p.waitText(/^> *$/m);
  await type("sleep(9)\n"); await type("lua\n"); await type("sleep(99)\n");
  await tap("#stop");
  await p.waitText(/Terminated/);
  await type("exit()\n"); await type("door\n");
  await p.waitForFunction(() => game.world.find("iron_door").every(d => d.open));
  await tap("#close-computer");

  // Drag with one finger until the chest can be seen.
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, ...pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch("touchStart", [150, 600]);
  for (let i = 1; i <= 10; i++) await touch("touchMove", [150 + i * 5.2, 600 - i * 2.6]);
  await touch("touchEnd"); await p.waitForTimeout(900);
  const distance = () => p.evaluate(() => game.scene.controls.getDistance());
  const far = await distance();
  await touch("touchStart", [180, 600], [210, 600]);
  for (let i = 1; i <= 10; i++) await touch("touchMove", [180 - i * 4, 600], [210 + i * 4, 600]);
  await touch("touchEnd"); await p.waitForTimeout(900);
  assert.ok(await distance() < far, "pinching zooms in");
  await p.snap("15-phone-open");
  await tapBlock("chest");
  await p.waitForSelector("#victory:not([hidden])");
  await p.waitForTimeout(200);
  await p.snap("16-phone-victory");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(p.errors, []);
});

test("the menu and the turtle fit on a phone", async () => {
  const p = await open(phone, "", true);
  await p.waitForFunction(() => document.querySelectorAll("#level-list canvas:not(.px)").length === 16);
  await p.snap("28-phone-menu");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.tap("#level-list li:nth-child(4) button");
  await p.waitForTimeout(200);
  await p.touchscreen.tap(...await p.spot("turtle"));
  await p.waitText(/> *$/m);
  await p.waitForTimeout(800);
  await p.snap("29-phone-turtle");
  assert.ok(await p.spot("turtle"), "the turtle can still be seen");
  assert.deepEqual(p.errors, []);
});

test("fits a phone held sideways", async () => {
  const p = await open({ ...phone, viewport: { width: 780, height: 360 } });
  await p.tap("#hint"); await p.waitForTimeout(100);
  await p.snap("17-landscape");
  await p.evaluate(() => { document.getElementById("hint").click(); game.use(game.world.find("computer")[0]); });
  await p.waitText(/> *$/m);
  await p.snap("18-landscape-computer");
  const box = await p.locator(".keys").boundingBox();
  assert.ok(box.y + box.height <= 360, "the key bar is on screen");
  await p.goto(page_url + "?level=4");
  await p.waitForTimeout(500);
  await p.evaluate(() => game.use(game.world.find("turtle")[0]));
  await p.waitForTimeout(800);
  await p.snap("30-landscape-turtle");
});
