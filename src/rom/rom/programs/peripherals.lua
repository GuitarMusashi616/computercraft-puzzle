print("Attached Peripherals:")
local names = peripheral.getNames()
if #names == 0 then print("None") end
for _, name in ipairs(names) do print(name .. " (" .. table.concat({ peripheral.getType(name) }, ", ") .. ")") end
