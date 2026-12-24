import test from "node:test";
import assert from "node:assert/strict";
import { Machine } from "./.out/machine.mjs";

const wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = { enter: 257, ctrl: 341, right: 262, left: 263, up: 265, tab: 258 };

function boot(o = {}) {
  const files = { ...o.files };
  const c = { redstone: {}, files, stopped: undefined };
  c.m = new Machine({ files, onRedstone: r => { c.redstone = r; }, onFile: (p, d) => { if (d === undefined) delete files[p]; else files[p] = d; }, onStop: s => { c.stopped = s; } });
  c.screen = () => c.m.term.lines.map(l => l.t.trimEnd()).join("\n").trimEnd();
  c.text = () => c.screen().replace(/\s+/g, " "); // Ignores word wrapping
  c.key = k => { c.m.queueEvent("key", KEY[k], false); c.m.queueEvent("key_up", KEY[k]); };
  c.idle = async () => { do await wait(15); while (c.m.pumping); };
  c.type = async s => { for (const ch of s) { c.m.queueEvent("char", ch); if (c.m.queue.length > 100) await c.idle(); } };
  c.enter = async s => { await c.type(s); c.key("enter"); await c.idle(); };
  c.lua = async code => { c.m.fs.set("t.lua", code); await c.enter("clear"); await c.enter("t"); return c.screen().split("\n").slice(1, -1).join("\n"); };
  return c;
}

test("boots to the shell", async () => {
  const c = boot(); await c.idle();
  assert.match(c.screen(), /^CraftOS 1\.9\n[^]+\n>$/);
  assert.equal(c.stopped, undefined);
});

test("lua prompt opens the door", async () => {
  const c = boot(); await c.idle();
  await c.enter("lua");
  await c.enter("1 + 2");
  assert.match(c.screen(), /Interactive Lua prompt\.\nCall exit\(\) to exit\.\nlua> 1 \+ 2\n3\nlua>/);
  await c.enter('rs.setOutput("left", true)');
  assert.equal(c.redstone.left, 15);
  await c.enter("exit()");
  await c.enter("id");
  assert.match(c.screen(), /computer #0/);
  assert.equal(c.redstone.left, 15, "output survives leaving the prompt");
});

test("edit, save, run, and files persist", async () => {
  const c = boot(); await c.idle();
  await c.enter("edit door");
  assert.match(c.screen(), /Press Ctrl to access menu +Ln 1$/);
  await c.enter("for i = 1, 2 do");
  await c.enter('  redstone.setOutput("left", i == 2)');
  await c.type("end");
  c.key("ctrl"); await c.idle();
  assert.match(c.screen(), /\[Save\] Exit/);
  c.key("enter"); await c.idle();
  assert.match(c.screen(), /Saved to door\.lua/);
  c.key("ctrl"); c.key("right"); c.key("enter"); await c.idle();
  assert.equal(c.files["door.lua"], 'for i = 1, 2 do\n  redstone.setOutput("left", i == 2)\n  end\n');
  await c.enter("door");
  assert.equal(c.redstone.left, 15);
  const again = boot({ files: c.files }); await again.idle();
  await again.enter("ls");
  assert.match(again.screen(), /rom[^]*door\.lua/);
});

test("mistakes are explained", async () => {
  const c = boot(); await c.idle();
  await c.enter("lua");
  await c.enter('RS.setOutput("left", true)');
  assert.match(c.text(), /attempt to index global 'RS' \(a nil value\)/);
  assert.match(c.text(), /Did you mean: rs\?/);
  await c.enter('rs.setoutput("left", true)');
  assert.match(c.text(), /attempt to call field 'setoutput' \(a nil value\)/);
  assert.match(c.text(), /Did you mean: setOutput\?/);
  await c.enter('rs.setOutput("left" true)');
  await c.enter("rs.setOutput(left, true)");
  assert.match(c.text(), /bad argument #1 \(string expected, got nil\)/);
  await c.enter('rs.setOutput("lft", true)');
  assert.match(c.text(), /unknown option lft/);
});

test("numbers and libraries behave like ComputerCraft", async () => {
  const c = boot(); await c.idle();
  const out = await c.lua(`
print(10/2, 2^53, 2147483647+1, 1/3, 1e15, 0xFFFFFFFF, 7 % -3, -7 % 3, 1/0)
print(("%d %5.2f %s %q"):format(3000000000, 1.005, true, "a"))
print(textutils.serialize({1,2,a={b=true}},{compact=true}), textutils.unserialize("{1,x=2}").x)
print(textutils.serializeJSON({a={1,2},b="x"}), textutils.unserializeJSON('{"a":[1,2,3]}').a[3])
print(bit32.bxor(5,3), colors.toBlit(colors.red), colours.lightGrey, _VERSION, os.version())
print(#fs.list("rom"), fs.combine("a","../b"), fs.exists("rom/programs/edit.lua"))
parallel.waitForAll(function() sleep(0.1) write("b ") end, function() write("a ") end) print()
local w = window.create(term.current(), 1, 1, 5, 1, false) w.write("hello!") print(w.getLine(1))
print(select(2, pcall(error, {}))~=nil, require("cc.strings").wrap("hello world", 5)[2])
print(select(2, pcall(fs.open("rom/x","w") and 1 or function() local _, e = fs.open("rom/x","w") error(e, 0) end)))
local f = io.open("x.txt","w") f:write("one\\ntwo") f:close() for l in io.lines("x.txt") do write(l.."|") end print()
print(vector.new(1,2,3) + vector.new(1,1,1), os.date("!%Y-%m-%d", 0), type(os.time()))`);
  await wait(300);
  const s = c.screen();
  for (const want of ["5", "9.007199254741e+15", "2147483648", "0.33333333333333", "4294967295", "-2", "inf", "3000000000", '{1,2,a={b=true,},}', '{"a":[1,2],"b":"x"}', "a b", "hello", "world", "one|two|", "2,3,4", "1970-01-01", "Access denied"]) assert.ok(s.includes(want), want);
});

test("terminate, reboot and shutdown", async () => {
  const c = boot({ files: { "loop.lua": "while true do sleep(1) end" } }); await c.idle();
  await c.enter("loop");
  c.m.queueEvent("terminate"); await c.idle();
  assert.match(c.screen(), /Terminated\n>/);
  await c.enter('lua'); await c.enter('rs.setOutput("left", true)');
  await c.enter("os.reboot()");
  assert.equal(c.stopped, "reboot");
  assert.equal(c.redstone.left, 0);
});

test("stuck programs are stopped after 7 seconds", async () => {
  const c = boot({ files: { "stuck.lua": "while true do end", "rec.lua": "local function f() return 1 + f() end f()" } }); await c.idle();
  await c.enter("rec");
  assert.match(c.screen(), /stack overflow/);
  const t = Date.now();
  await c.enter("clear"); await c.enter("stuck");
  assert.ok(Date.now() - t > 6900 && Date.now() - t < 9000);
  assert.match(c.screen(), /Too long without yielding/);
  await c.enter("id");
  assert.match(c.screen(), /computer #0/);
});

test("every program runs", async () => {
  const c = boot(); await c.idle();
  for (const cmd of ["about", "motd", "alias", "apis", "label set Door Bot", "label", "time", "set", "set motd.enable false", "type rom", "mkdir a", "cd a", "cd ..", "cp rom/motd.txt a", "mv a/motd.txt b.txt", "rm b.txt a", "peripherals", "redstone probe", "redstone set left true", "redstone pulse right 1 0.1", "hello", "help", "help redstone", "help index", "programs", "nope"]) {
    await c.enter("clear"); await c.enter(cmd); await wait(120); 
    if (/Press any key/.test(c.screen())) { c.key("up"); await c.idle(); }
    if (cmd === "hello") await wait(800);
    const s = c.screen();
    if (cmd !== "nope") assert.doesNotMatch(s, /\.lua:\d+:|attempt to|No such program/, cmd + "\n" + s);
    assert.match(s, /(^|\n)a?>$/, cmd + "\n" + s);
  }
  assert.equal(c.redstone.left, 15);
});
