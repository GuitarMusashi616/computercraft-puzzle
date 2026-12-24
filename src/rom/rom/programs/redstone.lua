local args = { ... }
local function usage()
    print("Usages:")
    print("redstone probe")
    print("redstone set <side> <value>")
    print("redstone set <side> <color> <value>")
    print("redstone pulse <side> <count> <period>")
end
local command, side = args[1], args[2]
if command == "probe" then
    local on = {}
    for _, s in ipairs(redstone.getSides()) do if redstone.getInput(s) then on[#on + 1] = s end end
    print("Redstone inputs: " .. (#on > 0 and table.concat(on, ", ") or "None"))
elseif command == "set" and side and args[3] then
    local value = args[4] or args[3]
    if args[4] then
        local colour = colours[args[3]] or colors[args[3]]
        if type(colour) ~= "number" then printError("Unknown color") return end
        local bundled = redstone.getBundledOutput(side)
        redstone.setBundledOutput(side, value == "true" and colours.combine(bundled, colour) or colours.subtract(bundled, colour))
    elseif value == "true" or value == "false" then redstone.setOutput(side, value == "true")
    elseif tonumber(value) then redstone.setAnalogOutput(side, tonumber(value))
    else print("Value must be boolean or 0-15") end
elseif command == "pulse" and side then
    local count, period = tonumber(args[3]) or 1, tonumber(args[4]) or 0.5
    for _ = 1, count do
        redstone.setOutput(side, true)
        sleep(period / 2)
        redstone.setOutput(side, false)
        sleep(period / 2)
    end
else usage() end
