local moves = {
    forward = turtle.forward, fd = turtle.forward, back = turtle.back, bk = turtle.back, up = turtle.up, down = turtle.down, dn = turtle.down,
    left = turtle.turnLeft, lt = turtle.turnLeft, right = turtle.turnRight, rt = turtle.turnRight,
}
local args = { ... }
if #args == 0 then print("Usage: go <direction> <distance>") return end
local i = 1
while args[i] do
    local move = moves[args[i]:lower()]
    if not move then
        printError("No such direction: " .. args[i])
        print("Try: forward, back, up, down, left, right")
        return
    end
    local count = tonumber(args[i + 1])
    i = i + (count and 2 or 1)
    for _ = 1, count or 1 do
        local ok, err = move()
        if not ok then printError(err) return end
    end
end
