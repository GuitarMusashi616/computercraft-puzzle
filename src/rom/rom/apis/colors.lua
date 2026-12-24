local expect = dofile("rom/modules/main/cc/expect.lua").expect
local colors = {}
for i, name in ipairs { "white", "orange", "magenta", "lightBlue", "yellow", "lime", "pink", "gray", "lightGray", "cyan", "purple", "blue", "brown", "green", "red", "black" } do
    colors[name] = 2 ^ (i - 1)
end

function colors.combine(...)
    return bit32.bor(...)
end
function colors.subtract(set, ...)
    return bit32.band(set, bit32.bnot(bit32.bor(...)))
end
function colors.test(set, color)
    return bit32.band(set, color) == color
end
function colors.packRGB(r, g, b)
    expect(1, r, "number") expect(2, g, "number") expect(3, b, "number")
    local function byte(x) return math.floor(math.min(1, math.max(0, x)) * 255) end
    return byte(r) * 65536 + byte(g) * 256 + byte(b)
end
function colors.unpackRGB(rgb)
    expect(1, rgb, "number")
    return bit32.extract(rgb, 16, 8) / 255, bit32.extract(rgb, 8, 8) / 255, bit32.extract(rgb, 0, 8) / 255
end
function colors.rgb8(r, g, b)
    if g == nil and b == nil then return colors.unpackRGB(r) end
    return colors.packRGB(r, g, b)
end
function colors.toBlit(color)
    expect(1, color, "number")
    local index = color >= 1 and math.floor(math.log(color, 2) + 1e-9) or -1
    if index < 0 or index > 15 then error("Colour out of range", 2) end
    return ("%x"):format(index)
end
function colors.fromBlit(hex)
    expect(1, hex, "string")
    if #hex ~= 1 then return nil end
    local value = tonumber(hex, 16)
    return value and 2 ^ value or nil
end
return colors
