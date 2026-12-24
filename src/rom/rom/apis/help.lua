local help, path = {}, "/rom/help"
function help.path() return path end
function help.setPath(new) path = new end
function help.lookup(topic)
    for dir in path:gmatch("[^:]+") do
        for _, ext in ipairs { "", ".txt", ".md" } do
            local file = fs.combine(dir, topic .. ext)
            if fs.exists(file) and not fs.isDir(file) then return file end
        end
    end
end
function help.topics()
    local seen, out = { index = true }, { "index" }
    for dir in path:gmatch("[^:]+") do
        if fs.isDir(dir) then
            for _, file in ipairs(fs.list(dir)) do
                local name = file:gsub("%.[^.]*$", "")
                if not seen[name] then seen[name] = true out[#out + 1] = name end
            end
        end
    end
    table.sort(out)
    return out
end
function help.completeTopic(prefix)
    local out = {}
    for _, topic in ipairs(help.topics()) do
        if #topic > #prefix and topic:sub(1, #prefix) == prefix then out[#out + 1] = topic:sub(#prefix + 1) end
    end
    return out
end
return help
