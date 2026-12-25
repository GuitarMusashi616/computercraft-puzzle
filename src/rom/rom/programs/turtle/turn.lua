local args = { ... }
if #args == 0 then print("Usage: turn <direction> <turns>") return end
shell.run("go", ...)
