local name, value = ...
if not name then
    local out = {}
    for _, n in ipairs(settings.getNames()) do out[#out + 1] = n .. " is " .. textutils.serialize(settings.get(n)) end
    textutils.pagedPrint(table.concat(out, "\n"))
elseif not value then
    print(textutils.serialize(settings.get(name)))
    local description = settings.getDetails(name).description
    if description then print(description) end
else
    local parsed = value
    if value == "true" then parsed = true elseif value == "false" then parsed = false
    elseif value == "nil" then parsed = nil elseif tonumber(value) then parsed = tonumber(value) end
    if parsed == nil then settings.unset(name) print(name .. " unset")
    else
        local ok, err = pcall(settings.set, name, parsed)
        if not ok then printError((err:gsub("^bad argument #2 ", ""))) return end
        print(name .. " set to " .. textutils.serialize(parsed))
    end
    if not settings.save(".settings") then printError("Cannot write settings to .settings") end
end
