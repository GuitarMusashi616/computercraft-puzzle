local args = { ... }
if #args == 0 then print("Usage: delete <paths>") return end
for _, pattern in ipairs(args) do
    local files = fs.find(shell.resolve(pattern))
    if #files == 0 then printError(pattern .. ": No matching files") end
    for _, file in ipairs(files) do
        if fs.isReadOnly(file) then printError("Cannot delete read-only file /" .. file)
        elseif fs.isDriveRoot(file) then printError("Cannot delete mount /" .. file)
        else
            local ok, err = pcall(fs.delete, file)
            if not ok then printError((err:gsub("^pcall: ", ""))) end
        end
    end
end
