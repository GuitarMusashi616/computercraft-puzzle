local expect = dofile("rom/modules/main/cc/expect.lua").expect
local paintutils = {}

local function pixel(x, y)
    term.setCursorPos(x, y)
    term.write(" ")
end
local function use(colour) if colour then term.setBackgroundColour(colour) end end
local function round(...)
    local out = {}
    for i, v in ipairs { ... } do expect(i, v, "number") out[i] = math.floor(v) end
    return table.unpack(out)
end

function paintutils.parseImage(text)
    expect(1, text, "string")
    local image = {}
    for line in (text .. "\n"):gmatch("(.-)\n") do
        local row = {}
        for i = 1, #line do row[i] = colours.fromBlit(line:sub(i, i)) or 0 end
        image[#image + 1] = row
    end
    return image
end
function paintutils.loadImage(path)
    expect(1, path, "string")
    local file = fs.open(path, "r")
    if not file then return nil end
    local contents = file.readAll()
    file.close()
    return paintutils.parseImage(contents)
end
function paintutils.drawPixel(x, y, colour)
    x, y = round(x, y)
    use(colour)
    pixel(x, y)
end
function paintutils.drawLine(x1, y1, x2, y2, colour)
    x1, y1, x2, y2 = round(x1, y1, x2, y2)
    use(colour)
    local steps = math.max(math.abs(x2 - x1), math.abs(y2 - y1))
    if steps == 0 then return pixel(x1, y1) end
    for i = 0, steps do
        pixel(math.floor(x1 + (x2 - x1) * i / steps + 0.5), math.floor(y1 + (y2 - y1) * i / steps + 0.5))
    end
end
function paintutils.drawFilledBox(x1, y1, x2, y2, colour)
    x1, y1, x2, y2 = round(x1, y1, x2, y2)
    use(colour)
    for y = math.min(y1, y2), math.max(y1, y2) do
        term.setCursorPos(math.min(x1, x2), y)
        term.write((" "):rep(math.abs(x2 - x1) + 1))
    end
end
function paintutils.drawBox(x1, y1, x2, y2, colour)
    x1, y1, x2, y2 = round(x1, y1, x2, y2)
    paintutils.drawFilledBox(x1, y1, x2, y1, colour)
    paintutils.drawFilledBox(x1, y2, x2, y2, colour)
    paintutils.drawFilledBox(x1, y1, x1, y2, colour)
    paintutils.drawFilledBox(x2, y1, x2, y2, colour)
end
function paintutils.drawImage(image, x, y)
    expect(1, image, "table") expect(2, x, "number") expect(3, y, "number")
    for dy, row in ipairs(image) do
        for dx, colour in ipairs(row) do
            if colour > 0 then paintutils.drawPixel(x + dx - 1, y + dy - 1, colour) end
        end
    end
end
return paintutils
