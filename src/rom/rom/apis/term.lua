-- term.* forwards to whichever terminal we are currently redirected to.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local native = _G.term
local target = native
local term = {}

function term.redirect(new)
    expect(1, new, "table")
    if new == term or new == _G.term then
        error("term is not a recommended redirect target, try term.current() instead", 2)
    end
    for name, fn in pairs(native) do
        if type(new[name]) ~= "function" and name ~= "nativePaletteColour" and name ~= "nativePaletteColor" then
            new[name] = function() error("Redirect object is missing method " .. name .. ".", 2) end
        end
    end
    local old = target
    target = new
    return old
end
function term.current() return target end
function term.native() return native end

for name, fn in pairs(native) do
    if name:find("^nativePalette") then term[name] = fn
    else term[name] = function(...) return target[name](...) end end
end
return term
