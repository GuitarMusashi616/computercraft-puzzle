local expect_lib = dofile("rom/modules/main/cc/expect.lua")
local expect, field = expect_lib.expect, expect_lib.field
local settings, details, values = {}, {}, {}

local function copy(v)
    if type(v) ~= "table" then return v end
    local out = {}
    for k, x in pairs(v) do out[k] = copy(x) end
    return out
end
local function set(name, value)
    local old = settings.get(name)
    values[name] = copy(value)
    os.queueEvent("setting_changed", name, value, old)
end

function settings.define(name, options)
    expect(1, name, "string")
    expect(2, options, "table", "nil")
    options = options or {}
    field(options, "description", "string", "nil")
    field(options, "type", "string", "nil")
    details[name] = { description = options.description, default = copy(options.default), type = options.type }
end
function settings.undefine(name) expect(1, name, "string") details[name] = nil end
function settings.set(name, value)
    expect(1, name, "string")
    expect(2, value, "number", "string", "boolean", "table")
    local d = details[name]
    if d and d.type and type(value) ~= d.type then
        error(("bad argument #2 (%s expected, got %s)"):format(d.type, type(value)), 2)
    end
    set(name, value)
end
function settings.get(name, default)
    expect(1, name, "string")
    if values[name] ~= nil then return copy(values[name]) end
    if default ~= nil then return default end
    return details[name] and copy(details[name].default)
end
function settings.getDetails(name)
    expect(1, name, "string")
    local d = copy(details[name]) or {}
    d.value, d.changed = values[name], values[name] ~= nil
    if d.value == nil then d.value = d.default end
    return d
end
function settings.unset(name) expect(1, name, "string") set(name, nil) end
function settings.clear() for name in pairs(copy(values)) do set(name, nil) end end
function settings.getNames()
    local seen, names = {}, {}
    for _, t in ipairs { details, values } do
        for name in pairs(t) do
            if not seen[name] then seen[name] = true names[#names + 1] = name end
        end
    end
    table.sort(names)
    return names
end
function settings.load(path)
    expect(1, path, "string", "nil")
    local file = fs.open(path or ".settings", "r")
    if not file then return false end
    local contents = file.readAll()
    file.close()
    local loaded = textutils.unserialize(contents)
    if type(loaded) ~= "table" then return false end
    for name, value in pairs(loaded) do
        local d = details[name]
        if type(name) == "string" and (not d or not d.type or d.type == type(value)) then set(name, value) end
    end
    return true
end
function settings.save(path)
    expect(1, path, "string", "nil")
    local file = fs.open(path or ".settings", "w")
    if not file then return false end
    file.write(textutils.serialize(values))
    file.close()
    return true
end
return settings
