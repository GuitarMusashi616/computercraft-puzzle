local completion = require "cc.shell.completion"
shell.setPath(".:/rom/programs:/rom/programs/fun" .. (turtle and ":/rom/programs/turtle" or ""))
help.setPath("/rom/help")

for alias, program in pairs { ls = "list", dir = "list", cp = "copy", mv = "move", rm = "delete", clr = "clear", rs = "redstone", sh = "shell" } do
    shell.setAlias(alias, program)
end

local function complete(program, ...) shell.setCompletionFunction("rom/programs/" .. program .. ".lua", completion.build(...)) end
complete("cd", completion.dir)
complete("list", completion.dir)
complete("clear", { completion.choice, { "screen", "palette", "all" } })
complete("copy", { completion.dirOrFile, true }, completion.dirOrFile)
complete("move", { completion.dirOrFile, true }, completion.dirOrFile)
complete("rename", { completion.dirOrFile, true }, completion.dirOrFile)
complete("delete", { completion.dirOrFile, many = true })
complete("mkdir", { completion.dir, many = true })
complete("edit", completion.file)
complete("help", completion.help)
complete("id", completion.peripheral)
complete("label", { completion.choice, { "get", "set ", "clear" } })
complete("type", completion.dirOrFile)
complete("set", { completion.setting, true })
complete("alias", nil, completion.program)
complete("shell", { completion.programWithArgs, 1, many = true })
complete("redstone",
    { completion.choice, { "probe", "set ", "pulse " } },
    completion.side)

if turtle then
    local function turtle_complete(program, ...) shell.setCompletionFunction("rom/programs/turtle/" .. program .. ".lua", completion.build(...)) end
    turtle_complete("go", { completion.choice, { "forward", "back", "up", "down", "left", "right" }, true, many = true })
    turtle_complete("turn", { completion.choice, { "left", "right" }, true, many = true })
    turtle_complete("equip", nil, { completion.choice, { "left", "right" } })
    turtle_complete("unequip", { completion.choice, { "left", "right" } })
end

if settings.get("motd.enable") then shell.run("motd") end

-- A startup program on a disk runs in place of the computer's own.
local function find_startup(dir)
    for _, name in ipairs { "startup.lua", "startup" } do
        local path = fs.combine(dir, name)
        if fs.exists(path) and not fs.isDir(path) then return "/" .. path end
    end
end
local from_disk
if settings.get("shell.allow_disk_startup") then
    for _, name in ipairs(fs.list("/")) do
        if name:find("^disk%d*$") and fs.isDriveRoot(name) then from_disk = from_disk or find_startup(name) end
    end
end

-- Run the player's own startup program, if they have written one.
if from_disk then
    shell.run(from_disk)
elseif settings.get("shell.allow_startup") then
    if fs.exists("startup.lua") or fs.exists("startup") and not fs.isDir("startup") then
        shell.run("/startup")
    end
    if fs.isDir("startup") then
        for _, file in ipairs(fs.list("startup")) do
            if not fs.isDir("startup/" .. file) then shell.run("/startup/" .. file) end
        end
    end
end
