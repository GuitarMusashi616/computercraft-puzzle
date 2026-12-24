local exception = require "cc.internal.exception"
local pretty = require "cc.pretty"
if #{ ... } > 0 then
    print("This is an interactive Lua prompt.")
    print("To run a lua program, just type its name.")
    return
end

local running = true
local history, sources, count = {}, {}, 1
local env = setmetatable({
    exit = setmetatable({}, {
        __tostring = function() return "Call exit() to exit." end,
        __call = function() running = false end,
    }),
    shell = shell, require = require, package = package, multishell = multishell,
}, { __index = _G })
env._ENV_SELF = nil

if term.isColour() then term.setTextColour(colours.yellow) end
print("Interactive Lua prompt.")
print("Call exit() to exit.")
term.setTextColour(colours.white)

local function complete(line)
    if not settings.get("lua.autocomplete") then return end
    local partial = line:match("[%a_][%w_.:]*$")
    if partial and not line:find("[\"'][^\"']*$") then return textutils.complete(partial, env) end
end

while running do
    write("lua> ")
    local input = read(nil, history, complete)
    if input:find("%S") then
        if history[#history] ~= input then history[#history + 1] = input end
        if settings.get("lua.warn_against_use_of_local") and input:match("^%s*local%s+") then
            if term.isColour() then term.setTextColour(colours.yellow) end
            print("To access local variables in later inputs, remove the local keyword.")
            term.setTextColour(colours.white)
        end

        -- Try the input as an expression first, so that "1 + 1" prints 2.
        local name = "=lua[" .. count .. "]"
        local prefix = "return "
        local fn = load(prefix .. input .. "\n", name, "t", env)
        if fn then
            sources[name] = { contents = input, offset = #prefix }
        else
            local err
            fn, err = load(input, name, "t", env)
            sources[name] = input
            if not fn and require("cc.internal.syntax").parse_repl(input) then printError(err) end
        end

        if fn then
            count = count + 1
            local results = table.pack(exception.try(fn))
            if results[1] then
                for i = 2, results.n do
                    local value = results[i]
                    local ok, text = pcall(pretty.pretty, value, {
                        function_args = settings.get("lua.function_args"),
                        function_source = settings.get("lua.function_source"),
                    })
                    if ok then pretty.print(text) else print(tostring(value)) end
                end
            else
                printError(results[2])
                exception.report(results[2], results[3], sources)
            end
        end
    end
end
