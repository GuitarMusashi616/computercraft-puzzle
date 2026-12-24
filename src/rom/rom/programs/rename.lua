local from, to = ...
if not to then print("Usage: rename <source> <destination>") return end
from, to = shell.resolve(from), shell.resolve(to)
local sources = fs.find(from)
if #sources == 0 then printError("No matching files") return end
for _, source in ipairs(sources) do
    local target = to
    if fs.isDir(to) then target = fs.combine(to, fs.getName(source))
    elseif #sources > 1 then printError("Cannot overwrite file multiple times") return end
    if fs.exists(target) then printError("Destination exists") return end
    fs.move(source, target)
end
