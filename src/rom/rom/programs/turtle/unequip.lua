local side = ...
if side ~= "left" and side ~= "right" then print("Usage: unequip <side>") return end
for slot = 1, 16 do
    if turtle.getItemCount(slot) == 0 then
        turtle.select(slot)
        local unequip = side == "left" and turtle.equipLeft or turtle.equipRight
        unequip()
        print(turtle.getItemCount(slot) > 0 and "Item unequipped" or "Nothing to unequip")
        return
    end
end
print("No space to unequip item")
