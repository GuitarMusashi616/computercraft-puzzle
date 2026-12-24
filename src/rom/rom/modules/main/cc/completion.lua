local completion = {}
local function choose(text, options, space)
    local out = {}
    for _, option in ipairs(options) do
        if #option + (space and 1 or 0) > #text and option:sub(1, #text) == text then
            out[#out + 1] = option:sub(#text + 1) .. (space and " " or "")
        end
    end
    return out
end
completion.choice = choose
function completion.peripheral(text, space) return choose(text, peripheral.getNames(), space) end
function completion.side(text, space) return choose(text, redstone.getSides(), space) end
function completion.setting(text, space) return choose(text, settings.getNames(), space) end
function completion.command() return {} end
function completion.color(text, space)
    local names = {}
    for name, value in pairs(colors) do if type(value) == "number" then names[#names + 1] = name end end
    table.sort(names)
    return choose(text, names, space)
end
completion.colour = completion.color
return completion
