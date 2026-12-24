-- A text editor laid out and controlled like CC: Tweaked's `edit`.
local args = { ... }
if #args == 0 then
    print("Usage: edit <path>")
    return
end

local path = shell.resolve(args[1])
local extension = settings.get("edit.default_extension")
if not fs.exists(path) and not fs.getName(path):find("%.") and extension ~= "" then path = path .. "." .. extension end
if fs.isDir(path) then
    print("Cannot edit a directory.")
    return
end
local read_only = fs.isReadOnly(path)

local width, height = term.getSize()
local rows = height - 1 -- The last row is the status line.
local x, y = 1, 1
local scroll_x, scroll_y = 0, 0
local lines = {}
local running = true
local menu, menu_choice
local completions, choice

local colour = { text = colours.white, back = colours.black, keyword = colours.white, comment = colours.lightGrey, string = colours.white, status = colours.white, suggestion = colours.grey }
if term.isColour() then
    colour.keyword, colour.comment, colour.string, colour.status = colours.yellow, colours.green, colours.red, colours.yellow
end

local keywords = {}
for word in ("and break do else elseif end false for function goto if in local nil not or repeat return then true until while"):gmatch("%a+") do keywords[word] = true end

-- Status line

local status, status_ok
local function set_status(text, ok) status, status_ok = text, ok ~= false end
set_status(read_only and "File is read only" or "Press Ctrl to access menu")

local menu_items = {}
if not read_only then menu_items[1] = "Save" end
menu_items[#menu_items + 1] = "Exit"

local function draw_status()
    term.setCursorPos(1, height)
    term.setBackgroundColour(colour.back)
    term.clearLine()
    if menu then
        for i, item in ipairs(menu_items) do
            term.setTextColour(i == menu_choice and colour.status or colour.text)
            term.write(i == menu_choice and "[" or " ")
            term.setTextColour(colour.text)
            term.write(item)
            term.setTextColour(i == menu_choice and colour.status or colour.text)
            term.write(i == menu_choice and "]" or " ")
        end
    else
        term.setTextColour(status_ok and colour.status or term.isColour() and colours.red or colours.white)
        term.write(status)
    end
    term.setTextColour(colour.status)
    term.setCursorPos(width - #("Ln " .. y) + 1, height)
    term.write("Ln ")
    term.setTextColour(colour.text)
    term.write(tostring(y))
end

-- Text

-- Split a line into {text, colour} chunks.
local function highlight(line)
    local out, pos = {}, 1
    while pos <= #line do
        local s, c
        s = line:match("^%-%-%[%[.-%]%]", pos) or line:match("^%-%-.*", pos)
        if s then c = colour.comment end
        if not s then
            local quote = line:match("^[\"']", pos)
            if quote then
                local stop = pos + 1
                while stop <= #line and line:sub(stop, stop) ~= quote do
                    stop = stop + (line:sub(stop, stop) == "\\" and 2 or 1)
                end
                s, c = line:sub(pos, stop), colour.string
            end
        end
        if not s then
            s = line:match("^%[%[.-%]%]", pos)
            if s then c = colour.string end
        end
        if not s then
            s = line:match("^[%w_]+", pos)
            if s then c = keywords[s] and colour.keyword or colour.text end
        end
        if not s then s, c = line:match("^[^%w_\"'%-%[]+", pos) or line:sub(pos, pos), colour.text end
        out[#out + 1] = { s, c }
        pos = pos + #s
    end
    return out
end

local function draw_line(n)
    local row = n - scroll_y
    if row < 1 or row > rows then return end
    term.setBackgroundColour(colour.back)
    term.setCursorPos(1, row)
    term.clearLine()
    local line = lines[n]
    if not line then return end
    term.setCursorPos(1 - scroll_x, row)
    for _, chunk in ipairs(highlight(line)) do
        term.setTextColour(chunk[2])
        term.write(chunk[1])
    end
    if n == y and choice then
        term.setTextColour(colours.white)
        term.setBackgroundColour(colour.suggestion)
        term.write(completions[choice])
        term.setBackgroundColour(colour.back)
    end
end
local function draw_text() for n = scroll_y + 1, scroll_y + rows do draw_line(n) end end
local function place_cursor()
    term.setTextColour(colour.text)
    term.setCursorPos(x - scroll_x, y - scroll_y)
    term.setCursorBlink(not menu)
end

local function recomplete()
    completions, choice = nil, nil
    if read_only or not settings.get("edit.autocomplete") or x ~= #lines[y] + 1 then return end
    local line = lines[y]
    if line:find("^%s*%-%-") then return end
    local partial = line:match("[%a_][%w_.:]*$")
    if not partial then return end
    local before = line:sub(1, #line - #partial)
    local _, doubles = before:gsub('"', "")
    local _, singles = before:gsub("'", "")
    if doubles % 2 == 1 or singles % 2 == 1 then return end
    completions = textutils.complete(partial, _ENV)
    if #completions > 0 then choice = 1 end
end

-- Move the cursor, scrolling if it would leave the screen.
local function move_to(new_x, new_y, typing)
    local old_y, had_choice = y, choice
    y = math.max(1, math.min(#lines, new_y))
    x = math.max(1, math.min(#lines[y] + 1, new_x))
    if typing then recomplete() else completions, choice = nil, nil end
    local sx, sy = scroll_x, scroll_y
    if x - scroll_x < 1 then scroll_x = x - 1 elseif x - scroll_x > width then scroll_x = x - width end
    if y - scroll_y < 1 then scroll_y = y - 1 elseif y - scroll_y > rows then scroll_y = y - rows end
    if sx ~= scroll_x or sy ~= scroll_y then draw_text()
    elseif had_choice or choice then draw_line(old_y) draw_line(y) end
    draw_status()
end

local function insert(text)
    lines[y] = lines[y]:sub(1, x - 1) .. text .. lines[y]:sub(x)
    move_to(x + #text, y, true)
    draw_line(y)
end
local function accept()
    local suffix = completions[choice]
    completions, choice = nil, nil
    insert(suffix)
end

local function load_file()
    if fs.exists(path) then
        local file = fs.open(path, "r")
        for line in file.readLine do lines[#lines + 1] = line end
        file.close()
    end
    if #lines == 0 then lines[1] = "" end
end
local function save_file()
    local ok, err = pcall(function()
        local file, open_err = fs.open(path, "w")
        if not file then error(open_err, 0) end
        for _, line in ipairs(lines) do file.write(line .. "\n") end
        file.close()
    end)
    if ok then set_status("Saved to " .. path)
    else set_status(err and "Error saving: " .. tostring(err) or "Error saving to " .. path, false) end
end

local menu_actions = {}
function menu_actions.Save() save_file() end
function menu_actions.Exit() running = false end
local function run_menu(item)
    menu = false
    menu_actions[item]()
end

local function toggle_menu()
    menu = not menu
    if menu then menu_choice = 1 completions, choice = nil, nil draw_line(y) end
end

local function key_pressed(key, held)
    if key == keys.leftCtrl or key == keys.rightCtrl then
        if not held then toggle_menu() end
    elseif menu then
        if key == keys.left then menu_choice = (menu_choice - 2) % #menu_items + 1
        elseif key == keys.right then menu_choice = menu_choice % #menu_items + 1
        elseif key == keys.enter or key == keys.numPadEnter then run_menu(menu_items[menu_choice]) end
    elseif key == keys.up then
        if choice then choice = (choice - 2) % #completions + 1 draw_line(y) else move_to(x, y - 1) end
    elseif key == keys.down then
        if choice then choice = choice % #completions + 1 draw_line(y) else move_to(x, y + 1) end
    elseif key == keys.left then
        if x > 1 then move_to(x - 1, y) elseif y > 1 then move_to(#lines[y - 1] + 1, y - 1) end
    elseif key == keys.right then
        if choice then accept()
        elseif x <= #lines[y] then move_to(x + 1, y)
        elseif y < #lines then move_to(1, y + 1) end
    elseif key == keys.home then
        local indent = #lines[y]:match("^ *") + 1
        move_to(x > indent and indent or 1, y)
    elseif key == keys["end"] then move_to(#lines[y] + 1, y)
    elseif key == keys.pageUp then move_to(x, y - rows)
    elseif key == keys.pageDown then move_to(x, y + rows)
    elseif read_only then return
    elseif key == keys.tab then
        if choice then accept() else insert("    ") end
    elseif key == keys.enter or key == keys.numPadEnter then
        local line = lines[y]
        local indent = line:sub(1, x - 1):match("^ *")
        lines[y] = line:sub(1, x - 1)
        table.insert(lines, y + 1, indent .. line:sub(x))
        move_to(#indent + 1, y + 1)
        draw_text()
    elseif key == keys.backspace then
        if x > 1 then
            local before = lines[y]:sub(1, x - 1)
            local count = (before:find("^ +$") and #before % 4 == 0) and 4 or 1
            lines[y] = before:sub(1, -count - 1) .. lines[y]:sub(x)
            move_to(x - count, y, true)
            draw_line(y)
        elseif y > 1 then
            local at = #lines[y - 1] + 1
            lines[y - 1] = lines[y - 1] .. table.remove(lines, y)
            move_to(at, y - 1)
            draw_text()
        end
    elseif key == keys.delete then
        if x <= #lines[y] then
            lines[y] = lines[y]:sub(1, x - 1) .. lines[y]:sub(x + 1)
            completions, choice = nil, nil
            draw_line(y)
        elseif y < #lines then
            lines[y] = lines[y] .. table.remove(lines, y + 1)
            draw_text()
        end
    end
end

load_file()
term.setBackgroundColour(colour.back)
term.clear()
draw_text()
draw_status()
place_cursor()

while running do
    local event, param, a, b = os.pullEvent()
    if event == "key" then
        key_pressed(param, a)
    elseif event == "char" then
        if menu then
            for _, item in ipairs(menu_items) do
                if item:sub(1, 1):lower() == param:lower() then run_menu(item) break end
            end
        elseif not read_only then insert(param) end
    elseif event == "paste" then
        if menu then menu = false end
        if not read_only then insert(param) end
    elseif event == "mouse_click" and param == 1 then
        if b == height then toggle_menu() else move_to(a + scroll_x, b + scroll_y) end
    elseif event == "mouse_scroll" then
        scroll_y = math.max(0, math.min(math.max(0, #lines - rows), scroll_y + param))
        draw_text()
    elseif event == "term_resize" then
        width, height = term.getSize()
        rows = height - 1
        draw_text()
    end
    if running then draw_status() place_cursor() end
end

term.setBackgroundColour(colours.black)
term.setTextColour(colours.white)
term.setCursorBlink(false)
term.clear()
term.setCursorPos(1, 1)
