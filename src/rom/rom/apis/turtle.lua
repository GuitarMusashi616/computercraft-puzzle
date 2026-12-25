-- The turtle API, written for this game. Commands are sent to the turtle's body, which answers with a
-- "turtle_response" event, so programs can be stopped (or do something else in parallel) while they wait.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local native = __turtle
local turtle = {}

local function wait_for(id)
    while true do
        local response = table.pack(os.pullEvent("turtle_response"))
        if response[2] == id then return table.unpack(response, 3, response.n) end
    end
end
local function run(...) return wait_for(native.start(...)) end

local function check_slot(index, slot)
    expect(index, slot, "number")
    slot = math.floor(slot)
    if slot < 1 or slot > 16 then error("Slot number " .. slot .. " out of range", 3) end
    return slot
end
local function check_count(index, count)
    expect(index, count, "number", "nil")
    count = math.floor(count or 64)
    if count < 0 or count > 64 then error("Item count " .. count .. " out of range", 3) end
    return count
end
local function check_side(index, side)
    expect(index, side, "string", "nil")
    if side and side ~= "left" and side ~= "right" then error("Invalid side", 3) end
    return side
end

for _, name in ipairs { "forward", "back", "up", "down", "turnLeft", "turnRight" } do
    turtle[name] = function() return run(name) end
end

-- Actions that come in three directions
for suffix, where in pairs { [""] = "front", Up = "up", Down = "down" } do
    for _, name in ipairs { "place", "detect", "compare", "inspect" } do
        turtle[name .. suffix] = function() return run(name, where) end
    end
    for _, name in ipairs { "dig", "attack" } do
        turtle[name .. suffix] = function(side) return run(name, where, check_side(1, side)) end
    end
    for _, name in ipairs { "drop", "suck" } do
        turtle[name .. suffix] = function(count) return run(name, where, check_count(1, count)) end
    end
end

turtle.getFuelLevel, turtle.getFuelLimit, turtle.getSelectedSlot = native.getFuelLevel, native.getFuelLimit, native.getSelectedSlot
function turtle.select(slot) return run("select", check_slot(1, slot)) end
function turtle.getItemCount(slot)
    local item = native.getItem(slot and check_slot(1, slot) or native.getSelectedSlot())
    return item and item.count or 0
end
function turtle.getItemSpace(slot)
    slot = slot and check_slot(1, slot) or native.getSelectedSlot()
    local item = native.getItem(slot)
    if not item then return 64 end
    return (item.name == "minecraft:diamond_pickaxe" and 1 or 64) - item.count
end
function turtle.getItemDetail(slot) return native.getItem(slot and check_slot(1, slot) or native.getSelectedSlot()) end
function turtle.compareTo(slot)
    local a, b = native.getItem(native.getSelectedSlot()), native.getItem(check_slot(1, slot))
    return (a and a.name) == (b and b.name)
end
function turtle.transferTo(slot, count) return run("transferTo", check_slot(1, slot), check_count(2, count)) end
function turtle.refuel(count) return run("refuel", check_count(1, count)) end

local function equipped(side)
    local name = native.getEquipped(side)
    return name and { name = name, count = 1 } or nil
end
function turtle.getEquippedLeft() return equipped("left") end
function turtle.getEquippedRight() return equipped("right") end

-- As in the mod, turtle.craft only exists while a crafting table is equipped.
local function craft(limit) return run("craft", check_count(1, limit)) end
local function update_craft()
    local table_name = "minecraft:crafting_table"
    turtle.craft = (native.getEquipped("left") == table_name or native.getEquipped("right") == table_name) and craft or nil
end
for _, name in ipairs { "equipLeft", "equipRight" } do
    turtle[name] = function()
        local result = table.pack(run(name))
        update_craft()
        return table.unpack(result, 1, result.n)
    end
end
update_craft()

return turtle
