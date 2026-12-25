print("This is " .. (turtle and "turtle" or "computer") .. " #" .. os.getComputerID())
local label = os.getComputerLabel()
if label then print('This computer is labelled "' .. label .. '"') end
