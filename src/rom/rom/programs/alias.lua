local alias, program = ...
if program then shell.setAlias(alias, program)
elseif alias then shell.clearAlias(alias)
else
    local out = {}
    for name, command in pairs(shell.aliases()) do out[#out + 1] = name .. ":" .. command end
    table.sort(out)
    textutils.pagedTabulate(out)
end
