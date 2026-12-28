-- The peripheral API, written for this game. __peripheral knows what is attached. Calls to anything but a modem
-- go out to the world, which answers with a "task_complete" event.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local native = __peripheral
local peripheral = {}

local function find(name)
    for _, p in ipairs(native.list()) do if p.name == name then return p end end
end
local function contains(list, value)
    for _, v in ipairs(list) do if v == value then return true end end
    return false
end
local function name_of(p)
    local meta = getmetatable(p)
    if type(meta) ~= "table" or meta.__name ~= "peripheral" then error("bad argument #1 (table is not a peripheral)", 3) end
    return meta.name
end

function peripheral.getNames()
    local names = {}
    for i, p in ipairs(native.list()) do names[i] = p.name end
    return names
end
function peripheral.isPresent(name) expect(1, name, "string") return find(name) ~= nil end
function peripheral.getType(p)
    expect(1, p, "string", "table")
    if type(p) == "table" then name_of(p) return table.unpack(getmetatable(p).types) end
    local found = find(p)
    if found then return table.unpack(found.types) end
end
function peripheral.hasType(p, kind)
    expect(1, p, "string", "table")
    expect(2, kind, "string")
    if type(p) == "table" then name_of(p) return contains(getmetatable(p).types, kind) end
    local found = find(p)
    if found then return contains(found.types, kind) end
end
function peripheral.getMethods(name)
    expect(1, name, "string")
    local p = find(name)
    if not p then return nil end
    local methods = p.methods
    if p.types[2] == "peripheral_hub" then
        for _, m in ipairs { "isPresentRemote", "getTypeRemote", "hasTypeRemote", "getMethodsRemote", "callRemote" } do methods[#methods + 1] = m end
    end
    return methods
end
function peripheral.getName(p) expect(1, p, "table") return name_of(p) end

local remote = { isPresentRemote = "isPresent", getTypeRemote = "getType", hasTypeRemote = "hasType", getMethodsRemote = "getMethods", callRemote = "call" }

function peripheral.call(name, method, ...)
    expect(1, name, "string")
    expect(2, method, "string")
    if not find(name) then return nil end
    if native.isModem(name) then
        if not contains(peripheral.getMethods(name), method) then error("No such method " .. method, 2) end
        if remote[method] then return peripheral[remote[method]](...) end
        local result = table.pack(pcall(native.modem, name, method, ...))
        if not result[1] then error(result[2], 2) end
        return table.unpack(result, 2, result.n)
    end
    local id, event = native.start(name, method, ...)
    repeat event = table.pack(os.pullEvent("task_complete")) until event[2] == id
    if not event[3] then error(event[4], 2) end
    return table.unpack(event, 4, event.n)
end

function peripheral.wrap(name)
    expect(1, name, "string")
    local p = find(name)
    if not p then return nil end
    local wrapped = setmetatable({}, { __name = "peripheral", name = name, type = p.types[1], types = p.types })
    for _, method in ipairs(peripheral.getMethods(name)) do
        wrapped[method] = function(...)
            local result = table.pack(pcall(peripheral.call, name, method, ...))
            if not result[1] then error(result[2], 2) end
            return table.unpack(result, 2, result.n)
        end
    end
    return wrapped
end

function peripheral.find(kind, filter)
    expect(1, kind, "string")
    expect(2, filter, "function", "nil")
    local found = {}
    for _, name in ipairs(peripheral.getNames()) do
        if peripheral.hasType(name, kind) then
            local wrapped = peripheral.wrap(name)
            if not filter or filter(name, wrapped) then found[#found + 1] = wrapped end
        end
    end
    return table.unpack(found)
end

return peripheral
