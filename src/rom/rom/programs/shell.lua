local expect = dofile("rom/modules/main/cc/expect.lua").expect
local make_require = dofile("rom/modules/main/cc/require.lua").make
local exception = dofile("rom/modules/main/cc/internal/tiny_require.lua")("cc.internal.exception")

local shell_env = _ENV
local parent = shell
local shell = {}
local exiting = false
local dir = parent and parent.dir() or ""
local path = parent and parent.path() or ".:/rom/programs"
local aliases = parent and parent.aliases() or {}
local completions = parent and parent.getCompletionInfo() or {}
local running = {}

local prompt_colour, text_colour = colours.white, colours.white
if term.isColour() then prompt_colour = colours.yellow end

-- Everything a program's environment holds beyond the globals.
local function make_env(program_dir)
    local env = setmetatable({ shell = shell, multishell = multishell }, { __index = _G })
    env._ENV_NAME = nil
    env.require, env.package = make_require(env, program_dir)
    return env
end

-- Split a command line into words, honouring "double quotes".
local function tokenise(...)
    local words, quoted = {}, false
    for part in (table.concat({ ... }, " ") .. '"'):gmatch("(.-)\"") do
        if quoted then words[#words + 1] = part
        else for word in part:gmatch("[^ \t]+") do words[#words + 1] = word end end
        quoted = not quoted
    end
    return words
end

function shell.execute(command, ...)
    expect(1, command, "string")
    for i = 1, select("#", ...) do expect(i + 1, (select(i, ...)), "string") end
    local file_path = shell.resolveProgram(command)
    if not file_path then
        printError("No such program")
        return false
    end
    running[#running + 1] = file_path

    local env = make_env(fs.getDir(file_path))
    env.arg = { [0] = command, ... }
    local ok = false
    local file = fs.open(file_path, "r")
    local contents = file.readAll()
    file.close()
    local fn, err = load(contents, "@/" .. file_path, nil, env)
    if not fn then
        -- Explain the problem nicely, falling back to Lua's own message if we cannot.
        if require("cc.internal.syntax").parse_program(contents) then printError(err) end
    else
        local success, message, thread = exception.try(fn, ...)
        ok = success
        if not success and message ~= nil and message ~= "" then
            printError(message)
            exception.report(message, thread)
        end
    end
    running[#running] = nil
    return ok
end

function shell.run(...)
    local words = tokenise(...)
    if #words == 0 then return false end
    return shell.execute(table.unpack(words))
end

function shell.exit() exiting = true end
function shell.dir() return dir end
function shell.setDir(new)
    expect(1, new, "string")
    if not fs.isDir(new) then error("Not a directory", 2) end
    dir = fs.combine(new, "")
end
function shell.path() return path end
function shell.setPath(new) expect(1, new, "string") path = new end
function shell.resolve(p)
    expect(1, p, "string")
    local first = p:sub(1, 1)
    if first == "/" or first == "\\" then return fs.combine("", p) end
    return fs.combine(dir, p)
end

local function program_at(p)
    if fs.exists(p) and not fs.isDir(p) then return p end
    if fs.exists(p .. ".lua") and not fs.isDir(p .. ".lua") then return p .. ".lua" end
end
function shell.resolveProgram(command)
    expect(1, command, "string")
    command = aliases[command] or command
    if command:find("/") or command:find("\\") then return program_at(shell.resolve(command)) end
    for entry in path:gmatch("[^:]+") do
        local found = program_at(fs.combine(shell.resolve(entry), command))
        if found then return found end
    end
end
function shell.programs(include_hidden)
    local seen, out = {}, {}
    for entry in path:gmatch("[^:]+") do
        entry = shell.resolve(entry)
        if fs.isDir(entry) then
            for _, file in ipairs(fs.list(entry)) do
                if not fs.isDir(fs.combine(entry, file)) and (include_hidden or file:sub(1, 1) ~= ".") then
                    local name = file:gsub("%.lua$", "")
                    if not seen[name] then seen[name] = true out[#out + 1] = name end
                end
            end
        end
    end
    table.sort(out)
    return out
end
function shell.getRunningProgram() return running[#running] end
function shell.setAlias(command, program) expect(1, command, "string") expect(2, program, "string") aliases[command] = program end
function shell.clearAlias(command) expect(1, command, "string") aliases[command] = nil end
function shell.aliases()
    local out = {}
    for k, v in pairs(aliases) do out[k] = v end
    return out
end

function shell.setCompletionFunction(program, fn)
    expect(1, program, "string") expect(2, fn, "function")
    completions[program] = { fnComplete = fn }
end
function shell.getCompletionInfo() return completions end
function shell.completeProgram(prefix)
    expect(1, prefix, "string")
    if prefix:find("/") then return fs.complete(prefix, dir, true, false) end
    local seen, out = {}, {}
    local function add(name, suffix)
        if #name + #suffix > #prefix and name:sub(1, #prefix) == prefix and not seen[name] then
            seen[name] = true
            out[#out + 1] = name:sub(#prefix + 1) .. suffix
        end
    end
    if #prefix > 0 then
        for name in pairs(aliases) do add(name, "") end
        for _, name in ipairs(shell.programs()) do add(name, "") end
        for _, file in ipairs(fs.list(dir)) do if fs.isDir(fs.combine(dir, file)) then add(file, "/") end end
    end
    table.sort(out)
    return out
end
function shell.complete(line)
    expect(1, line, "string")
    if #line == 0 then return end
    local words = tokenise(line)
    local index = #words
    if line:sub(-1) == " " then index = index + 1 end
    if index <= 1 then
        local prefix = words[1] or ""
        local out = shell.completeProgram(prefix)
        local program = shell.resolveProgram(prefix)
        if program and completions[program] then table.insert(out, 1, " ") end
        return out
    end
    local program = shell.resolveProgram(words[1])
    local info = program and completions[program]
    if not info then return end
    local previous = { table.unpack(words, 1, index - 1) }
    return info.fnComplete(shell, index - 1, words[index] or "", previous)
end

-- The shell itself needs `require` too.
shell_env.shell = shell
shell_env.require, shell_env.package = make_require(shell_env, "rom/programs")

local args = { ... }
if #args > 0 then
    shell.run(...)
    return
end

term.setBackgroundColour(colours.black)
term.setTextColour(prompt_colour)
print(os.version())
term.setTextColour(text_colour)
if not parent then shell.run("/rom/startup.lua") end

local history = {}
while not exiting do
    term.setBackgroundColour(colours.black)
    term.setTextColour(prompt_colour)
    write(shell.dir() .. "> ")
    term.setTextColour(text_colour)
    local ok, line = pcall(read, nil, history, settings.get("shell.autocomplete") and shell.complete or nil)
    if not ok then
        -- Ctrl+T at the prompt.
        printError(line)
        if line ~= "Terminated" then return end
    else
        if line:find("%S") and history[#history] ~= line then history[#history + 1] = line end
        shell.run(line)
    end
end
