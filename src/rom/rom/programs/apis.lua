local out = {}
for name, api in pairs(_G) do if type(name) == "string" and type(api) == "table" and name ~= "_G" then out[#out + 1] = name end end
table.sort(out)
textutils.pagedTabulate(out)
