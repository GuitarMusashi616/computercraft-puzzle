local expect_lib = dofile("rom/modules/main/cc/expect.lua")
local expect, field = expect_lib.expect, expect_lib.field
local textutils = {}

function textutils.slowWrite(text, rate)
    expect(2, rate, "number", "nil")
    text = tostring(text or "")
    local delay = 1 / math.max(0.05, rate or 20)
    -- Print progressively longer prefixes, so that word wrapping is worked out on the whole text.
    for i = 1, #text do
        sleep(delay)
        write(text:sub(i, i))
    end
end
function textutils.slowPrint(text, rate)
    textutils.slowWrite(text, rate)
    print()
end

function textutils.formatTime(time, twenty_four)
    expect(1, time, "number")
    local suffix = ""
    if not twenty_four then
        suffix = time >= 12 and " PM" or " AM"
        if time >= 13 then time = time - 12 elseif time < 1 then time = time + 12 end
    end
    local hour = math.floor(time)
    return ("%d:%02d%s"):format(hour, math.floor((time - hour) * 60), suffix)
end

-- Run `body` with a terminal that pauses each time a screenful has scrolled past.
local function paged(free_lines, body)
    local target = term.current()
    local pager = {}
    for k, v in pairs(target) do pager[k] = v end
    local _, height = target.getSize()
    local remaining = free_lines or (select(2, target.getCursorPos()) - 1)
    remaining = math.max(remaining, 0)
    function pager.scroll(n)
        for _ = 1, n do
            if remaining <= 0 then
                local fg = target.getTextColour()
                target.setCursorPos(1, height)
                if target.isColour() then target.setTextColour(colours.lightGrey) end
                target.write("Press any key to continue")
                os.pullEvent("key")
                target.clearLine()
                target.setTextColour(fg)
                target.setCursorPos(1, height)
                remaining = height - 2
            else
                remaining = remaining - 1
            end
            target.scroll(1)
        end
    end
    local old = term.redirect(pager)
    local ok, err = pcall(body)
    term.redirect(old)
    if not ok then error(err, 0) end
end

function textutils.pagedPrint(text, free_lines)
    expect(2, free_lines, "number", "nil")
    local lines
    paged(free_lines, function() lines = print(text) end)
    return lines
end

local function tabulate(...)
    local width = term.getSize()
    local column = width / 8
    for _, t in ipairs { ... } do
        if type(t) == "table" then
            for _, item in ipairs(t) do column = math.max(#tostring(item) + 1, column) end
        end
    end
    local columns = math.max(1, math.floor(width / column))
    for _, t in ipairs { ... } do
        if type(t) == "number" then
            term.setTextColour(t)
        elseif #t > 0 then
            for i, item in ipairs(t) do
                local index = (i - 1) % columns
                if index == 0 and i > 1 then print() end
                local _, y = term.getCursorPos()
                term.setCursorPos(math.floor(index * column) + 1, y)
                term.write(tostring(item))
            end
            print()
        end
    end
end
local function check_tabulate(...)
    for i = 1, select("#", ...) do expect(i, (select(i, ...)), "number", "table") end
end
function textutils.tabulate(...) check_tabulate(...) tabulate(...) end
function textutils.pagedTabulate(...)
    check_tabulate(...)
    local args = { ... }
    paged(nil, function() tabulate(table.unpack(args)) end)
end

-- Serialisation

local keywords = {}
for word in ("and break do else elseif end false for function goto if in local nil not or repeat return then true until while"):gmatch("%a+") do
    keywords[word] = true
end
local function sorted_keys(t)
    local out = {}
    for k in pairs(t) do out[#out + 1] = k end
    table.sort(out, function(a, b)
        if type(a) == type(b) and (type(a) == "string" or type(a) == "number") then return a < b end
        return type(a) < type(b)
    end)
    return out
end

local function serialise(value, seen, indent, opts)
    local kind = type(value)
    if kind == "string" then return (("%q"):format(value):gsub("\\\n", "\\n"))
    elseif kind == "number" then
        if value ~= value then return "0/0" elseif value == math.huge then return "1/0" elseif value == -math.huge then return "-1/0" end
        return ("%.17g"):format(value) == tostring(value) and tostring(value) or tostring(tonumber(tostring(value)) == value and value or ("%.17g"):format(value))
    elseif kind == "boolean" or kind == "nil" then return tostring(value)
    elseif kind ~= "table" then error("Cannot serialize type " .. kind, 0) end

    if seen[value] == true then error("Cannot serialize table with recursive entries", 0) end
    if seen[value] == false and not opts.allow_repetitions then error("Cannot serialize table with repeated entries", 0) end
    if next(value) == nil then return "{}" end
    seen[value] = true
    local open, sep, inner, close = "{\n", ",\n", indent .. "  ", indent .. "}"
    local equals = " = "
    if opts.compact then open, sep, inner, close, equals = "{", ",", "", "}", "=" end
    local out, done = { open }, {}
    for i, v in ipairs(value) do
        done[i] = true
        out[#out + 1] = inner .. serialise(v, seen, inner, opts) .. sep
    end
    for _, k in ipairs(sorted_keys(value)) do
        if not done[k] then
            local key
            if type(k) == "string" and k:find("^[%a_][%w_]*$") and not keywords[k] then key = k
            else key = "[" .. (opts.compact and "" or " ") .. serialise(k, seen, inner, opts) .. (opts.compact and "" or " ") .. "]" end
            out[#out + 1] = inner .. key .. equals .. serialise(value[k], seen, inner, opts) .. sep
        end
    end
    seen[value] = false
    return table.concat(out) .. close
end
function textutils.serialize(value, opts)
    expect(2, opts, "table", "nil")
    local ok, result = pcall(serialise, value, {}, "", opts or {})
    if not ok then error(result, 2) end
    return result
end
function textutils.unserialize(s)
    expect(1, s, "string")
    local fn = load("return " .. s, "=unserialize", "t", {})
    if not fn then return nil end
    local ok, result = pcall(fn)
    if ok then return result end
end

textutils.empty_json_array = setmetatable({}, { __newindex = function() error("attempt to mutate textutils.empty_json_array", 2) end })
textutils.json_null = setmetatable({}, { __newindex = function() error("attempt to mutate textutils.json_null", 2) end, __tostring = function() return "null" end })

local escapes = { ["\b"] = "\\b", ["\f"] = "\\f", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t", ['"'] = '\\"', ["\\"] = "\\\\" }
local function json_string(s)
    return '"' .. s:gsub('[%c"\\\127-\255]', function(c) return escapes[c] or ("\\u%04x"):format(c:byte()) end) .. '"'
end
local function to_json(value, seen, nbt)
    local kind = type(value)
    if value == textutils.empty_json_array then return "[]"
    elseif value == textutils.json_null then return "null"
    elseif kind == "string" then return json_string(value)
    elseif kind == "boolean" then return tostring(value)
    elseif kind == "number" then
        if value ~= value or value == math.huge or value == -math.huge then error("Cannot serialize non-finite number", 0) end
        return tostring(value)
    elseif kind ~= "table" then error("Cannot serialize type " .. kind, 0) end
    if seen[value] then error("Cannot serialize table with recursive entries", 0) end
    seen[value] = true
    local out, result = {}, nil
    if #value > 0 then
        for i, v in ipairs(value) do out[i] = to_json(v, seen, nbt) end
        result = "[" .. table.concat(out, ",") .. "]"
    else
        for _, k in ipairs(sorted_keys(value)) do
            if type(k) == "string" then
                out[#out + 1] = (nbt and k:find("^[%a_][%w_]*$") and k or json_string(k)) .. ":" .. to_json(value[k], seen, nbt)
            end
        end
        result = "{" .. table.concat(out, ",") .. "}"
    end
    seen[value] = nil
    return result
end
function textutils.serializeJSON(value, options)
    expect(1, value, "table", "string", "number", "boolean")
    expect(2, options, "table", "boolean", "nil")
    local nbt = options == true or type(options) == "table" and options.nbt_style
    local ok, result = pcall(to_json, value, {}, nbt)
    if not ok then error(result, 2) end
    return result
end
local json
function textutils.unserializeJSON(s, options)
    expect(1, s, "string")
    expect(2, options, "table", "nil")
    json = json or dofile("rom/modules/main/cc/internal/tiny_require.lua")("cc.internal.json")
    options = options or {}
    return json.parse(s, {
        nbt_style = options.nbt_style,
        null = options.parse_null and textutils.json_null or nil,
        parse_null = options.parse_null,
        empty_array = options.parse_empty_array ~= false and textutils.empty_json_array or nil,
        parse_empty_array = options.parse_empty_array,
    })
end

function textutils.urlEncode(s)
    expect(1, s, "string")
    return (s:gsub("\n", "\r\n"):gsub("[^A-Za-z0-9 %-%_%.]", function(c) return ("%%%02X"):format(c:byte()) end):gsub(" ", "+"))
end

--- Complete a partial Lua expression, such as "redstone.setO".
function textutils.complete(text, env)
    expect(1, text, "string")
    expect(2, env, "table", "nil")
    env = env or _G
    if text:find("^[%d%.]*$") and not text:find("%a") then return {} end
    local start, dot = 1, text:find("[.:]")
    local t = env
    while dot do
        t = t[text:sub(start, dot - 1)]
        if type(t) ~= "table" then return {} end
        start = dot + 1
        dot = text:find("[.:]", start)
    end
    local part = text:sub(start)
    local methods = start > 1 and text:sub(start - 1, start - 1) == ":"
    local out, seen = {}, {}
    local function consider(k, v)
        if type(k) ~= "string" or seen[k] or k:sub(1, #part) ~= part or not k:find("^[%a_][%w_]*$") or keywords[k] then return end
        if methods and type(v) ~= "function" then return end
        seen[k] = true
        local suffix = k:sub(#part + 1)
        if type(v) == "function" then suffix = suffix .. "("
        elseif type(v) == "table" and next(v) ~= nil and not methods then suffix = suffix .. "." end
        if suffix ~= "" then out[#out + 1] = suffix end
    end
    while type(t) == "table" do
        for k, v in pairs(t) do consider(k, v) end
        local mt = getmetatable(t)
        t = type(mt) == "table" and rawget(mt, "__index") or nil
    end
    if start == 1 then
        for word in pairs(keywords) do
            if #word > #part and word:sub(1, #part) == part then out[#out + 1] = word:sub(#part + 1) end
        end
    end
    table.sort(out)
    return out
end

textutils.serialise, textutils.unserialise = textutils.serialize, textutils.unserialize
textutils.serialiseJSON, textutils.unserialiseJSON = textutils.serializeJSON, textutils.unserializeJSON
return textutils
