local completion = require "cc.completion"
local M = {}
local function wrap(f) return function(_, text, _, space) return f(text, space) end end
for name, f in pairs(completion) do if name ~= "choice" then M[name] = wrap(f) end end
function M.file(shell, text) return fs.complete(text, shell.dir(), true, false) end
function M.dir(shell, text) return fs.complete(text, shell.dir(), false, true) end
function M.dirOrFile(shell, text, previous, space)
    local out = fs.complete(text, shell.dir(), true, true)
    if space then for i, v in ipairs(out) do if v:sub(-1) ~= "/" then out[i] = v .. " " end end end
    return out
end
function M.program(shell, text) return shell.completeProgram(text) end
function M.programWithArgs(shell, text, previous, start)
    if #previous + 1 == start then return shell.completeProgram(text) end
    local program = shell.resolveProgram(previous[start])
    local info = program and shell.getCompletionInfo()[program]
    if not info then return end
    local args = { table.unpack(previous, start) }
    return info.fnComplete(shell, #previous - start + 1, text, args)
end
function M.help(_, text) return help.completeTopic(text) end
function M.choice(_, text, _, choices, space) return completion.choice(text, choices, space) end
function M.build(...)
    local specs = table.pack(...)
    return function(shell, index, text, previous)
        local spec = specs[index]
        if not spec and specs.n > 0 and type(specs[specs.n]) == "table" and specs[specs.n].many then spec = specs[specs.n] end
        if type(spec) == "function" then return spec(shell, text, previous)
        elseif type(spec) == "table" then return spec[1](shell, text, previous, table.unpack(spec, 2)) end
    end
end
return M
