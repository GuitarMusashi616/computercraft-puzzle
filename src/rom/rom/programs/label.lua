local command, text = ...
if command == nil or command == "get" then
    local label = os.getComputerLabel()
    print(label and 'Computer label is "' .. label .. '"' or "No Computer label")
elseif command == "set" and text then
    os.setComputerLabel(table.concat({ select(2, ...) }, " "))
    print('Computer label set to "' .. tostring(os.getComputerLabel()) .. '"')
elseif command == "clear" then
    os.setComputerLabel(nil)
    print("Computer label cleared")
else
    print("Usages:\nlabel get\nlabel set <text>\nlabel clear")
end
