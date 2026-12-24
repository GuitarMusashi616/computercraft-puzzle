local what = ... or "screen"
if what ~= "screen" and what ~= "palette" and what ~= "all" then print("Usages:\nclear\nclear screen\nclear palette\nclear all") return end
if what ~= "palette" then term.clear() term.setCursorPos(1, 1) end
if what ~= "screen" then for i = 0, 15 do term.setPaletteColour(2 ^ i, term.nativePaletteColour(2 ^ i)) end end
