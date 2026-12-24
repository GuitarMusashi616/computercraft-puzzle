local target = ...
if not target then print("Usage: cd <path>") return end
local dir = shell.resolve(target)
if fs.isDir(dir) then shell.setDir(dir) else print("Not a directory") end
