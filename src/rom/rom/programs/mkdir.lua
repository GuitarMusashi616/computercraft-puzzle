local args = { ... }
if #args == 0 then print("Usage: mkdir <paths>") return end
for _, name in ipairs(args) do
    local dir = shell.resolve(name)
    if fs.isDir(dir) then printError(name .. ": Directory exists")
    elseif fs.exists(dir) then printError(name .. ": Destination exists")
    elseif fs.isReadOnly(dir) then printError(name .. ": Access denied")
    else fs.makeDir(dir) end
end
