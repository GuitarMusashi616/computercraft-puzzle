// Fengari implements Lua 5.3 with 32-bit integers. ComputerCraft's Lua only has doubles, and words its
// errors like Lua 5.1. These source patches close that gap. Each one must match exactly once (or `n`
// times), so upgrading Fengari fails loudly instead of silently changing behaviour.
const patches = {
  "luaconf.js": [
    ["process.env.FENGARICONF ? JSON.parse(process.env.FENGARICONF) : {}", "{}"],
    ["conf.LUA_COMPAT_FLOATSTRING || false", "true"],
    // Real "%.14g" formatting.
    ["return String(Number(n.toPrecision(14)));", `
    if (n !== n) return "nan";
    if (n === Infinity) return "inf";
    if (n === -Infinity) return "-inf";
    if (n === 0) return 1 / n < 0 ? "-0" : "0";
    let [mant, exp] = n.toExponential(13).split("e");
    exp = Number(exp);
    const trim = s => s.includes(".") ? s.replace(/\\.?0+$/, "") : s;
    if (exp < -4 || exp >= 14)
        return trim(mant) + "e" + (exp < 0 ? "-" : "+") + String(Math.abs(exp)).padStart(2, "0");
    return trim(n.toFixed(13 - exp));`],
  ],
  "lvm.js": [
    ["L.stack[ra].setivalue((op1.value + op2.value)|0);", "L.stack[ra].setfltvalue(op1.value + op2.value);"],
    ["L.stack[ra].setivalue((op1.value - op2.value)|0);", "L.stack[ra].setfltvalue(op1.value - op2.value);"],
    ["L.stack[ra].setivalue(luaV_imul(op1.value, op2.value));", "L.stack[ra].setfltvalue(op1.value * op2.value);"],
    ["L.stack[ra].setivalue(luaV_mod(L, op1.value, op2.value));", "L.stack[ra].setfltvalue(luai_nummod(L, op1.value, op2.value));"],
    ["L.stack[ra].setivalue(luaV_div(L, op1.value, op2.value));", "L.stack[ra].setfltvalue(Math.floor(op1.value / op2.value));"],
    ["L.stack[ra].setivalue((-op.value)|0);", "L.stack[ra].setfltvalue(-op.value);"],
  ],
  "lobject.js": [
    ["a = (a * 16 + luaO_hexavalue(s[i]))|0;", "a = a * 16 + luaO_hexavalue(s[i]);"],
    ["n: (neg ? -a : a)|0,", "n: neg ? -a : a,"],
    ["o.setivalue(s2i.n);", "if (Math.abs(s2i.n) <= MAX_INT) o.setivalue(s2i.n); else o.setfltvalue(s2i.n);"],
    ["if (p1.ttisinteger() && p2.ttisinteger()) {", "if (false) {"],
  ],
  "lauxlib.js": [
    // Fractional arguments are truncated rather than rejected: ("x"):rep(2.5) is common in CC programs.
    ["let d = lua_tointegerx(L, arg);\n    if (d === false)\n        interror(L, arg);\n    return d;", `
    let d = lua_tonumberx(L, arg);
    if (d === false) interror(L, arg);
    if (d !== d) return 0;
    return Math.trunc(Math.max(-2147483648, Math.min(2147483647, d)));`],
  ],
  "lstrlib.js": [
    ["let n = luaL_checkinteger(L, arg);\n                    addlenmod", "let n = Math.trunc(luaL_checknumber(L, arg));\n                    addlenmod"],
  ],
  "defs.js": [['const LUA_VERSION_MINOR   = "3";', 'const LUA_VERSION_MINOR   = "2";']],
  // Track columns as well as lines, so runtime errors can point at the offending code.
  "llex.js": [
    ["const next = function(ls) {", "const next = function(ls) {\n    ls.col++;"],
    ["if (++ls.linenumber >= MAX_INT)", "ls.col = 1;\n    if (++ls.linenumber >= MAX_INT)"],
    ["ls.linenumber = 1;", "ls.linenumber = 1;\n    ls.col = ls.tokcol = ls.lastcol = ls.aheadcol = 1;"],
    ["lua_assert(typeof ls.current == \"number\"); /* fengari addition */", "ls.scancol = ls.col;"],
    ["ls.lastline = ls.linenumber;", "ls.lastline = ls.linenumber;\n    ls.lastcol = ls.tokcol;"],
    ["ls.lookahead.token = TK_EOS;  /* and discharge it */", "ls.lookahead.token = TK_EOS;\n        ls.tokcol = ls.aheadcol;"],
    ["    } else\n        ls.t.token = llex(ls, ls.t.seminfo);  /* read next token */", "    } else {\n        ls.t.token = llex(ls, ls.t.seminfo);\n        ls.tokcol = ls.scancol;\n    }"],
    ["ls.lookahead.token = llex(ls, ls.lookahead.seminfo);", "ls.lookahead.token = llex(ls, ls.lookahead.seminfo);\n    ls.aheadcol = ls.scancol;"],
  ],
  "lcode.js": [
    ["f.lineinfo[fs.pc] = fs.ls.lastline;", "f.lineinfo[fs.pc] = fs.ls.lastline;\n    f.colinfo[fs.pc] = fs.ls.lastcol;"],
  ],
  "lfunc.js": [["this.lineinfo = [];", "this.colinfo = [];\n        this.lineinfo = [];"]],
  "lparser.js": [
    ["const funcargs = function(ls, f, line) {", "const funcargs = function(ls, f, line) {\n    const calleeCol = ls.lastcol;"],
    ["luaK_fixline(fs, line);\n    fs.freereg = base + 1;", "luaK_fixline(fs, line);\n    fs.f.colinfo[fs.pc - 1] = calleeCol;\n    fs.freereg = base + 1;"],
  ],
  "ldebug.js": [
    ["ar.currentline = ci &&", "ar.currentcolumn = ci && ci.callstatus & lstate.CIST_LUA ? ci.func.value.p.colinfo[currentpc(ci)] : undefined;\n                ar.currentline = ci &&"],
    ["luaG_runerror(L, to_luastring(\"attempt to %s a %s value%s\", true), op, t, varinfo(L, o));", `
    let info = varinfo(L, o);
    if (info.length) luaG_runerror(L, to_luastring("attempt to %s%s (a %s value)", true), op, info, t);
    else luaG_runerror(L, to_luastring("attempt to %s a %s value", true), op, t);`],
    ['to_luastring(" (%s \'%s\')", true)', 'to_luastring(" %s \'%s\'", true)'],
    ["module.exports.luaG_typeerror   = luaG_typeerror;", "module.exports.luaG_typeerror   = luaG_typeerror;\nmodule.exports.findsetreg = findsetreg;"],
  ],
  "ldblib.js": [
    ['settabsi(L, to_luastring("currentline", true), ar.currentline);', '{\n        settabsi(L, to_luastring("currentline", true), ar.currentline);\n        if (ar.currentcolumn) settabsi(L, to_luastring("currentcolumn", true), ar.currentcolumn);\n    }'],
  ],
};

export function patchFengari(file, source) {
  source = source.replaceAll("\r\n", "\n").replaceAll("typeof process", '"undefined"');
  for (const [from, to] of patches[file] ?? []) {
    const n = source.split(from).length - 1;
    if (n !== 1) throw new Error(`Fengari patch for ${file} matched ${n} times: ${from}`);
    source = source.replace(from, () => to);
  }
  return source;
}
