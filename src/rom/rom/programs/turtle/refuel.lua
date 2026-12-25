local amount = ...
local limit = amount == "all" and math.huge or tonumber(amount or 1)
if not limit then print("Usage: refuel [amount|all]") return end
local before = turtle.getFuelLevel()
for slot = 1, 16 do
    if limit <= 0 then break end
    local count = turtle.getItemCount(slot)
    if count > 0 then
        turtle.select(slot)
        if turtle.refuel(math.min(limit, count)) then limit = limit - (count - turtle.getItemCount(slot)) end
    end
end
turtle.select(1)
print("Fuel level is " .. turtle.getFuelLevel())
if turtle.getFuelLevel() == before then print("No fuel was found in the turtle") end
