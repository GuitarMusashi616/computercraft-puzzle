local slot, side = ...
slot = tonumber(slot)
if not slot or side ~= "left" and side ~= "right" then print("Usage: equip <slot> <side>") return end
turtle.select(slot)
if turtle.getItemCount(slot) == 0 then print("Nothing to equip") return end
local equip = side == "left" and turtle.equipLeft or turtle.equipRight
local ok, err = equip()
if not ok then printError(err)
elseif turtle.getItemCount(slot) > 0 then print("Items swapped")
else print("Item equipped") end
