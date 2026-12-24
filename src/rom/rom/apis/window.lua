local expect = dofile("rom/modules/main/cc/expect.lua").expect
local window = {}

function window.create(parent, x, y, width, height, visible)
    expect(1, parent, "table") expect(2, x, "number") expect(3, y, "number")
    expect(4, width, "number") expect(5, height, "number") expect(6, visible, "boolean", "nil")
    if parent == term then error("term is not a recommended window parent, try term.current() instead", 2) end
    visible = visible ~= false

    local win, lines, palette = {}, {}, {}
    local cx, cy, blink, fg, bg = 1, 1, false, colours.white, colours.black
    for i = 0, 15 do palette[2 ^ i] = { parent.getPaletteColour(2 ^ i) } end

    local function blank()
        return { (" "):rep(width), colours.toBlit(fg):rep(width), colours.toBlit(bg):rep(width) }
    end
    local function draw_line(i)
        if visible then
            parent.setCursorPos(x, y + i - 1)
            parent.blit(lines[i][1], lines[i][2], lines[i][3])
        end
    end
    local function draw_cursor()
        if not visible then return end
        if cx >= 1 and cx <= width and cy >= 1 and cy <= height then
            parent.setTextColour(fg)
            parent.setCursorPos(x + cx - 1, y + cy - 1)
            parent.setCursorBlink(blink)
        else
            parent.setCursorBlink(false)
        end
    end
    local function draw_all()
        if not visible then return end
        for colour, rgb in pairs(palette) do parent.setPaletteColour(colour, rgb[1], rgb[2], rgb[3]) end
        for i = 1, height do draw_line(i) end
    end
    local function blit(...)
        local parts = { ... }
        local len = #parts[1]
        local line = lines[cy]
        if line and cx <= width and cx + len > 1 then
            for i = 1, 3 do
                local s, at = parts[i], cx
                if at < 1 then s, at = s:sub(2 - at), 1 end
                s = s:sub(1, width - at + 1)
                line[i] = line[i]:sub(1, at - 1) .. s .. line[i]:sub(at + #s)
            end
            draw_line(cy)
        end
        cx = cx + len
        draw_cursor()
    end

    function win.write(text)
        text = tostring(text)
        blit(text, colours.toBlit(fg):rep(#text), colours.toBlit(bg):rep(#text))
    end
    function win.blit(text, f, b)
        expect(1, text, "string") expect(2, f, "string") expect(3, b, "string")
        if #text ~= #f or #text ~= #b then error("Arguments must be the same length", 2) end
        blit(text, f:lower(), b:lower())
    end
    function win.clear() for i = 1, height do lines[i] = blank() end draw_all() draw_cursor() end
    function win.clearLine() if lines[cy] then lines[cy] = blank() draw_line(cy) draw_cursor() end end
    function win.scroll(n)
        expect(1, n, "number")
        local old = lines
        lines = {}
        for i = 1, height do lines[i] = old[i + n] or blank() end
        draw_all() draw_cursor()
    end
    function win.getCursorPos() return cx, cy end
    function win.setCursorPos(nx, ny)
        expect(1, nx, "number") expect(2, ny, "number")
        cx, cy = math.floor(nx), math.floor(ny)
        draw_cursor()
    end
    function win.getCursorBlink() return blink end
    function win.setCursorBlink(b) expect(1, b, "boolean") blink = b draw_cursor() end
    function win.isColour() return parent.isColour() end
    function win.getTextColour() return fg end
    function win.setTextColour(c) expect(1, c, "number") colours.toBlit(c) fg = c draw_cursor() end
    function win.getBackgroundColour() return bg end
    function win.setBackgroundColour(c) expect(1, c, "number") colours.toBlit(c) bg = c end
    function win.getPaletteColour(c) return table.unpack(palette[c] or error("Invalid colour", 2)) end
    function win.setPaletteColour(c, r, g, b)
        if not palette[c] then error("Invalid colour", 2) end
        if not g then r, g, b = colours.unpackRGB(r) end
        palette[c] = { r, g, b }
        if visible then parent.setPaletteColour(c, r, g, b) end
    end
    function win.getSize() return width, height end
    function win.getLine(i)
        expect(1, i, "number")
        if not lines[i] then error("Line is out of range.", 2) end
        return table.unpack(lines[i])
    end
    function win.isVisible() return visible end
    function win.setVisible(v) expect(1, v, "boolean") if v ~= visible then visible = v win.redraw() end end
    function win.redraw() draw_all() draw_cursor() end
    function win.restoreCursor() draw_cursor() end
    function win.getPosition() return x, y end
    function win.reposition(nx, ny, w, h, new_parent)
        x, y, parent = nx, ny, new_parent or parent
        if w and h then
            local old = lines
            width, height, lines = w, h, {}
            for i = 1, h do
                lines[i] = blank()
                if old[i] then for j = 1, 3 do lines[i][j] = (old[i][j] .. lines[i][j]:sub(#old[i][j] + 1)):sub(1, w) end end
            end
        end
        win.redraw()
    end
    for _, name in ipairs { "isColour", "getTextColour", "setTextColour", "getBackgroundColour", "setBackgroundColour", "getPaletteColour", "setPaletteColour" } do
        win[name:gsub("Colour", "Color")] = win[name]
    end
    for i = 1, height do lines[i] = blank() end
    if visible then win.redraw() end
    return win
end
return window
