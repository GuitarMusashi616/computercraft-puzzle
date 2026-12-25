if not turtle.craft then
    print("Requires a Crafty Turtle")
    return
end
local amount = ...
local limit = amount == "all" and 64 or tonumber(amount)
if not limit then print("Usage: craft all|<amount>") return end
local ok, err = turtle.craft(limit)
if ok then print("Items crafted") else print(err) end
