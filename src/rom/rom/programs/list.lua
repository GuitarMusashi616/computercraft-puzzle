local dir = ... and shell.resolve(...) or shell.dir()
if not fs.isDir(dir) then
    printError("Not a directory")
    return
end
local dirs, files = {}, {}
for _, name in ipairs(fs.list(dir)) do
    if name:sub(1, 1) ~= "." or settings.get("list.show_hidden") then
        local t = fs.isDir(fs.combine(dir, name)) and dirs or files
        t[#t + 1] = name
    end
end
if term.isColour() then textutils.pagedTabulate(colours.green, dirs, colours.white, files)
else textutils.pagedTabulate(colours.lightGrey, dirs, colours.white, files) end
