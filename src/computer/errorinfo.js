// Works out *what* was nil when Lua reports "attempt to call field 'foo' (a nil value)", so the ROM can
// suggest similar names ("Did you mean: setOutput?"). Walks the bytecode back from the failing instruction.
import lua from "fengari/src/lua.js";
import lauxlib from "fengari/src/lauxlib.js";
import ldebug from "fengari/src/ldebug.js";
import lopcodes from "fengari/src/lopcodes.js";
import ltable from "fengari/src/ltable.js";
import lobject from "fengari/src/lobject.js";

const { OpCodesI: OP, ISK, INDEXK } = lopcodes;
const nil = new lobject.TValue(lua.LUA_TNIL, null);

/** Table lookup without running any Lua code, but following __index tables. */
function get(L, t, key) {
  for (let i = 0; i < 10 && t?.ttistable(); i++) {
    const v = ltable.luaH_get(L, t.value, key);
    if (!v.ttisnil()) return v;
    const mt = t.value.metatable;
    if (!mt) return nil;
    t = [...mt.strong.values()].find(e => e.key.ttisstring() && String.fromCharCode(...e.key.svalue()) === "__index")?.value;
  }
  return nil;
}

export function errorInfo(L) {
  const thread = lua.lua_tothread(L, 1), level = lauxlib.luaL_checkinteger(L, 2);
  const ar = new lua.lua_Debug();
  if (!thread || !lua.lua_getstack(thread, level, ar)) return 0;
  const ci = ar.i_ci;
  if (!ci.func.ttisLclosure()) return 0;
  const cl = ci.func.value, p = cl.p, stack = thread.stack;

  const upval = i => cl.upvals[i];
  const operand = (x, pc) => ISK(x) ? p.k[INDEXK(x)] : reg(x, pc);
  // How register `r` got its value by instruction `pc`.
  function access(r, pc) {
    const at = ldebug.findsetreg(p, pc, r);
    if (at < 0) return null;
    const i = p.code[at];
    switch (i.opcode) {
      case OP.OP_GETTABUP: return { global: p.upvalues[i.B].name && String.fromCharCode(...p.upvalues[i.B].name.getstr()) === "_ENV", table: upval(i.B), key: operand(i.C, at) };
      case OP.OP_GETTABLE: case OP.OP_SELF: return { global: false, table: reg(i.B, at), key: operand(i.C, at) };
      case OP.OP_MOVE: return i.B < i.A ? access(i.B, at) : null;
      default: return null;
    }
  }
  function reg(r, pc) {
    const a = access(r, pc);
    return a ? get(L, a.table, a.key) : stack[ci.l_base + r];
  }

  const pc = ci.l_savedpc - 1, i = p.code[pc];
  let op, found;
  switch (i.opcode) {
    case OP.OP_CALL: case OP.OP_TAILCALL: op = "call"; found = access(i.A, pc); break;
    case OP.OP_GETTABLE: case OP.OP_SELF: op = "index"; found = access(i.B, pc); break;
    case OP.OP_SETTABLE: op = "index"; found = access(i.A, pc); break;
    default: return 0;
  }
  if (!found || !found.table || !found.key) return 0;
  lua.lua_pushstring(L, Uint8Array.from(op, c => c.charCodeAt(0)));
  lua.lua_pushboolean(L, found.global);
  for (const v of [found.table, found.key]) {
    lua.lua_pushnil(L);
    L.stack[L.top - 1].setfrom(v);
  }
  return 4;
}
