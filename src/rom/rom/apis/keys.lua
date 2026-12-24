-- GLFW key codes, as used by the "key" event.
local keys = {}
local function add(code, ...) for _, name in ipairs { ... } do keys[name] = code end end
for c = 65, 90 do add(c, string.char(c + 32)) end
for i, name in ipairs { "one", "two", "three", "four", "five", "six", "seven", "eight", "nine" } do
    add(48 + i, name)
    add(320 + i, "numPad" .. i)
end
add(48, "zero") add(320, "numPad0")
for i = 1, 25 do add(289 + i, "f" .. i) end
add(32, "space") add(39, "apostrophe") add(44, "comma") add(45, "minus") add(46, "period") add(47, "slash")
add(59, "semicolon") add(61, "equals") add(91, "leftBracket") add(92, "backslash") add(93, "rightBracket") add(96, "grave")
add(257, "enter") add(258, "tab") add(259, "backspace") add(260, "insert") add(261, "delete")
add(262, "right") add(263, "left") add(264, "down") add(265, "up")
add(266, "pageUp") add(267, "pageDown") add(268, "home") add(269, "end")
add(280, "capsLock") add(281, "scrollLock") add(282, "numLock") add(283, "printScreen") add(284, "pause")
add(330, "numPadDecimal") add(331, "numPadDivide") add(332, "numPadMultiply") add(333, "numPadSubtract")
add(334, "numPadAdd") add(335, "numPadEnter") add(336, "numPadEqual")
add(340, "leftShift") add(341, "leftCtrl") add(342, "leftAlt") add(343, "leftSuper")
add(344, "rightShift") add(345, "rightCtrl") add(346, "rightAlt") add(348, "menu")

local names = {}
for name, code in pairs(keys) do names[code] = name end
keys["return"] = keys.enter -- Legacy alias

function keys.getName(code)
    if type(code) ~= "number" then error("bad argument #1 (number expected, got " .. type(code) .. ")", 2) end
    return names[code]
end
return keys
