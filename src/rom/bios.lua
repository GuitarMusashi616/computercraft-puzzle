-- CraftOS-compatible BIOS, written for this game. Not derived from CC: Tweaked's bios.lua.

local error_info = __error_info
__error_info = nil

-- Hide the parts of Lua 5.3 that ComputerCraft does not have.
math.type, math.tointeger, math.ult = nil, nil, nil
collectgarbage = nil
debug.sethook, debug.gethook, debug.debug = nil, nil, nil
rs = redstone
_VERSION = "Lua 5.2"

unpack = table.unpack
function loadstring(chunk, name) return load(chunk, name) end
function math.pow(a, b) return a ^ b end
function math.log10(x) return math.log(x, 10) end
function table.maxn(t)
    local max = 0
    for k in pairs(t) do if type(k) == "number" and k > max then max = k end end
    return max
end

-- setfenv/getfenv, in terms of the _ENV upvalue.
local function env_upvalue(f)
    for i = 1, 255 do
        local name, value = debug.getupvalue(f, i)
        if name == "_ENV" then return i, value elseif not name then return end
    end
end
function getfenv(f)
    if type(f) ~= "function" then
        if f == 0 then return _G end
        local info = debug.getinfo((f or 1) + 1, "f")
        if not info then error("bad argument #1 (invalid level)", 2) end
        f = info.func
    end
    local _, env = env_upvalue(f)
    return env or _G
end
function setfenv(f, env)
    if type(f) ~= "function" then f = debug.getinfo(f + 1, "f").func end
    local i = env_upvalue(f)
    if i then debug.upvaluejoin(f, i, function() return env end, 1) end
    return f
end

function loadfile(filename, mode, env)
    -- Support the older loadfile(filename, env).
    if type(mode) == "table" and env == nil then mode, env = nil, mode end
    local file, err = fs.open(filename, "r")
    if not file then return nil, err or "File not found" end
    local contents = file.readAll()
    file.close()
    return load(contents, "@/" .. fs.combine(filename), mode, env or _G)
end

function dofile(filename)
    local fn, err = loadfile(filename, nil, _G)
    if not fn then error(err, 2) end
    return fn()
end

local expect_lib = dofile("rom/modules/main/cc/expect.lua")
local expect, field = expect_lib.expect, expect_lib.field

debug.getregistry().cc_error_info = { info_for_nil = error_info }

-- Events

os.pullEventRaw = coroutine.yield

function os.pullEvent(filter)
    local event = table.pack(os.pullEventRaw(filter))
    if event[1] == "terminate" then error("Terminated", 0) end
    return table.unpack(event, 1, event.n)
end

function sleep(time)
    expect(1, time, "number", "nil")
    local timer = os.startTimer(time or 0)
    repeat local _, id = os.pullEvent("timer") until id == timer
end
os.sleep = sleep

function os.version() return turtle and "TurtleOS 1.9" or "CraftOS 1.9" end

-- Terminal input and output

function write(text)
    expect(1, text, "string", "number")
    text = tostring(text)
    local width, height = term.getSize()
    local x, y = term.getCursorPos()
    local lines = 0

    local function newline()
        if y < height then y = y + 1 else term.scroll(1) y = height end
        x = 1
        term.setCursorPos(x, y)
        lines = lines + 1
    end
    local function put(s)
        term.write(s)
        x = x + #s
        term.setCursorPos(x, y)
    end

    local pos = 1
    while pos <= #text do
        local space = text:match("^[ \t]+", pos)
        if space then
            put(space)
            pos = pos + #space
        elseif text:sub(pos, pos) == "\n" then
            newline()
            pos = pos + 1
        else
            local word = text:match("^[^ \t\n]+", pos)
            pos = pos + #word
            if #word <= width then
                if x + #word - 1 > width then newline() end
                put(word)
            else
                while #word > 0 do
                    if x > width then newline() end
                    local room = width - x + 1
                    put(word:sub(1, room))
                    word = word:sub(room + 1)
                end
            end
        end
    end
    return lines
end

function print(...)
    local lines, n = 0, select("#", ...)
    for i = 1, n do
        local s = tostring((select(i, ...)))
        if i < n then s = s .. "\t" end
        lines = lines + write(s)
    end
    return lines + write("\n")
end

function printError(...)
    local old
    if term.isColour() then
        old = term.getTextColour()
        term.setTextColour(colours.red)
    end
    print(...)
    if old then term.setTextColour(old) end
end

function read(mask, history, complete, default)
    expect(1, mask, "string", "nil")
    expect(2, history, "table", "nil")
    expect(3, complete, "function", "nil")
    expect(4, default, "string", "nil")

    local line = default or ""
    local cursor, scroll = #line, 0
    local start_x = term.getCursorPos()
    local history_pos, unsent
    local completions, choice
    if mask then mask = mask:sub(1, 1) end
    term.setCursorBlink(true)

    local function draw(erase)
        local width = term.getSize()
        local room = width - start_x
        if cursor - scroll > room then scroll = cursor - room end
        if cursor < scroll then scroll = cursor end
        local _, y = term.getCursorPos()
        term.setCursorPos(start_x, y)
        local fill = erase and " " or mask
        local shown = line:sub(scroll + 1)
        term.write((fill and fill:rep(#shown) or shown):sub(1, room + 1))
        if choice then
            local suffix = completions[choice]
            local fg, bg
            if not erase then
                fg, bg = term.getTextColour(), term.getBackgroundColour()
                term.setTextColour(colours.white)
                term.setBackgroundColour(colours.grey)
            end
            term.write(erase and (" "):rep(#suffix) or suffix)
            if fg then term.setTextColour(fg) term.setBackgroundColour(bg) end
        end
        term.setCursorPos(start_x + cursor - scroll, y)
    end

    local function recomplete()
        completions, choice = nil, nil
        if complete and cursor == #line then
            completions = complete(line)
            if completions and #completions > 0 then choice = 1 end
        end
    end

    -- Change the line (or the cursor), keeping the screen in step.
    local function update(new_line, new_cursor, keep_completions)
        draw(true)
        line, cursor = new_line, new_cursor
        if keep_completions then completions, choice = nil, nil else recomplete() end
        draw()
    end
    local function insert(s) update(line:sub(1, cursor) .. s .. line:sub(cursor + 1), cursor + #s) end
    local function accept()
        if choice then
            local suffix = completions[choice]
            update(line .. suffix, #line + #suffix)
        end
    end
    local function browse(step)
        if choice then
            draw(true)
            choice = (choice - 1 + step) % #completions + 1
            draw()
        elseif history and #history > 0 then
            local pos = (history_pos or #history + 1) + step
            if pos < 1 or pos > #history + 1 then return end
            if not history_pos then unsent = line end
            history_pos = pos <= #history and pos or nil
            local new = history_pos and history[pos] or unsent
            scroll = 0
            update(new, #new, true)
        end
    end

    recomplete()
    draw()
    while true do
        local event, param, x, y = os.pullEvent()
        if event == "char" then
            insert(param)
        elseif event == "paste" then
            insert(param)
        elseif event == "key" then
            if param == keys.enter or param == keys.numPadEnter then
                if choice then draw(true) choice = nil draw() end
                break
            elseif param == keys.left then
                if cursor > 0 then update(line, cursor - 1) end
            elseif param == keys.right then
                if cursor < #line then update(line, cursor + 1) else accept() end
            elseif param == keys.up then browse(-1)
            elseif param == keys.down then browse(1)
            elseif param == keys.backspace then
                if cursor > 0 then
                    if scroll > 0 then draw(true) scroll = scroll - 1 end
                    update(line:sub(1, cursor - 1) .. line:sub(cursor + 1), cursor - 1)
                end
            elseif param == keys.delete then
                if cursor < #line then update(line:sub(1, cursor) .. line:sub(cursor + 2), cursor) end
            elseif param == keys.home then update(line, 0)
            elseif param == keys["end"] then update(line, #line)
            elseif param == keys.tab then accept()
            end
        elseif event == "term_resize" then
            draw()
        end
    end

    local _, y = term.getCursorPos()
    term.setCursorBlink(false)
    term.setCursorPos(start_x + #line - scroll, y)
    print()
    return line
end

-- Running programs and loading APIs

function os.run(env, path, ...)
    expect(1, env, "table")
    expect(2, path, "string")
    setmetatable(env, { __index = _G })
    if settings and settings.get("bios.strict_globals") then
        getmetatable(env).__newindex = function(_, name) error("Attempt to create global " .. tostring(name), 2) end
    end
    local fn, err = loadfile(path, nil, env)
    if not fn then
        if err and err ~= "" then printError(err) end
        return false
    end
    local ok, err = pcall(fn, ...)
    if not ok then
        if err and err ~= "" then printError(err) end
        return false
    end
    return true
end

function os.loadAPI(path)
    expect(1, path, "string")
    local name = fs.getName(path):gsub("%.lua$", "")
    local env = setmetatable({}, { __index = _G })
    local fn, err = loadfile(path, nil, env)
    if not fn then printError("Failed to load API " .. name .. " due to " .. err) return false end
    local ok, err = pcall(fn)
    if not ok then printError("Failed to load API " .. name .. " due to " .. tostring(err)) return false end
    local api = {}
    for k, v in pairs(env) do if k ~= "_ENV" then api[k] = v end end
    _G[name] = api
    return true
end

function os.unloadAPI(name)
    expect(1, name, "string")
    if name ~= "_G" and type(_G[name]) == "table" then _G[name] = nil end
end

local shutdown, reboot = os.shutdown, os.reboot
function os.shutdown() shutdown() while true do coroutine.yield() end end
function os.reboot() reboot() while true do coroutine.yield() end end

-- Extra file system functions

function fs.isDriveRoot(path)
    expect(1, path, "string")
    return fs.getDir(path) == ".." or fs.getDrive(path) ~= fs.getDrive(fs.getDir(path))
end

function fs.find(pattern)
    expect(1, pattern, "string")
    local results = { "" }
    for part in fs.combine(pattern):gmatch("[^/]+") do
        local next_results = {}
        if part:find("[*?]") then
            local lua_pattern = "^" .. part:gsub("[%^%$%(%)%%%.%[%]%+%-]", "%%%0"):gsub("%*", ".*"):gsub("%?", ".") .. "$"
            for _, dir in ipairs(results) do
                if fs.isDir(dir) then
                    for _, name in ipairs(fs.list(dir)) do
                        if name:find(lua_pattern) then next_results[#next_results + 1] = fs.combine(dir, name) end
                    end
                end
            end
        else
            for _, dir in ipairs(results) do
                local path = fs.combine(dir, part)
                if fs.exists(path) then next_results[#next_results + 1] = path end
            end
        end
        results = next_results
    end
    table.sort(results)
    return results
end

function fs.complete(partial, path, include_files, include_dirs)
    expect(1, partial, "string")
    expect(2, path, "string")
    local include_hidden
    if type(include_files) == "table" then
        include_hidden = include_files.include_hidden
        include_files, include_dirs = include_files.include_files, include_files.include_dirs
    end
    include_files, include_dirs = include_files ~= false, include_dirs ~= false

    local dir, name = path, partial
    local before, after = partial:match("^(.*/)([^/]*)$")
    if before then
        dir, name = before:sub(1, 1) == "/" and before or fs.combine(path, before), after
    end
    local out = {}
    if not fs.isDir(dir) then return out end
    if name == ".." or name == "." and not before then out[#out + 1] = name == "." and "./" or "/" end
    for _, file in ipairs(fs.list(dir)) do
        if #file >= #name and file:sub(1, #name) == name
            and (include_hidden or name ~= "" or file:sub(1, 1) ~= ".") then
            local suffix = file:sub(#name + 1)
            if fs.isDir(fs.combine(dir, file)) then
                out[#out + 1] = suffix .. "/"
                if include_dirs and suffix ~= "" then out[#out + 1] = suffix end
            elseif include_files and suffix ~= "" then
                out[#out + 1] = suffix
            end
        end
    end
    return out
end

-- Load the rest of the APIs. colours and term come first, as the others use them.

local function load_api(name)
    local env = setmetatable({}, { __index = _G })
    local fn = assert(loadfile("rom/apis/" .. name .. ".lua", nil, env))
    _G[name] = fn() or error("API " .. name .. " returned nothing")
end
load_api("colors")
colours = setmetatable({ grey = colors.gray, lightGrey = colors.lightGray }, nil)
for k, v in pairs(colors) do if k ~= "gray" and k ~= "lightGray" then colours[k] = v end end
for _, name in ipairs { "term", "keys", "window", "settings", "textutils", "parallel", "peripheral", "paintutils", "vector", "io", "help", "rednet", "disk" } do
    load_api(name)
end

__peripheral = nil

if __turtle then
    load_api("turtle")
    __turtle = nil
end

settings.define("shell.allow_startup", { default = true, description = "Run startup files when the computer turns on.", type = "boolean" })
settings.define("shell.allow_disk_startup", { default = true, description = "Run startup files from disk drives when the computer turns on.", type = "boolean" })
settings.define("shell.autocomplete", { default = true, description = "Autocomplete program and arguments in the shell.", type = "boolean" })
settings.define("edit.autocomplete", { default = true, description = "Autocomplete API and function names in the editor.", type = "boolean" })
settings.define("edit.default_extension", { default = "lua", description = 'The file extension the editor will use if none is given. Set to "" to disable.', type = "string" })
settings.define("lua.autocomplete", { default = true, description = "Autocomplete API and function names in the Lua REPL.", type = "boolean" })
settings.define("lua.function_args", { default = true, description = "Show function arguments when printing functions.", type = "boolean" })
settings.define("lua.function_source", { default = false, description = "Show where a function was defined when printing functions.", type = "boolean" })
settings.define("lua.warn_against_use_of_local", { default = true, description = "Print a message when input in the Lua REPL starts with the word 'local'.", type = "boolean" })
settings.define("list.show_hidden", { default = false, description = 'Show hidden files (those starting with "." in the list program).', type = "boolean" })
settings.define("motd.enable", { default = true, description = "Display a random message when the computer starts up.", type = "boolean" })
settings.define("motd.path", { default = "/rom/motd.txt:/motd.txt", description = 'The path to load random messages from. Should be a colon (":") separated string of file paths.', type = "string" })
settings.define("bios.strict_globals", { default = false, description = "Prevents assigning variables into a program's environment.", type = "boolean" })
if fs.exists(".settings") then settings.load(".settings") end

local ok, err = pcall(function()
    parallel.waitForAny(function()
        os.run({}, "rom/programs/shell.lua")
        os.run({}, "rom/programs/shutdown.lua")
    end, rednet.run)
end)
term.redirect(term.native())
if not ok then
    printError(err)
    pcall(function()
        term.setCursorBlink(false)
        print("Press any key to continue")
        os.pullEvent("key")
    end)
end
os.shutdown()
