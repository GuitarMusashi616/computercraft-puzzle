local vector, methods = {}, {}
local mt = { __name = "vector", __index = methods }
local function check(v, i) if getmetatable(v) ~= mt then error(("bad argument #%d (vector expected, got %s)"):format(i, type(v)), 3) end end

function vector.new(x, y, z) return setmetatable({ x = tonumber(x) or 0, y = tonumber(y) or 0, z = tonumber(z) or 0 }, mt) end
function methods:add(o) check(self, 1) check(o, 2) return vector.new(self.x + o.x, self.y + o.y, self.z + o.z) end
function methods:sub(o) check(self, 1) check(o, 2) return vector.new(self.x - o.x, self.y - o.y, self.z - o.z) end
function methods:mul(m) check(self, 1) return vector.new(self.x * m, self.y * m, self.z * m) end
function methods:div(m) check(self, 1) return vector.new(self.x / m, self.y / m, self.z / m) end
function methods:unm() return self:mul(-1) end
function methods:dot(o) check(self, 1) check(o, 2) return self.x * o.x + self.y * o.y + self.z * o.z end
function methods:cross(o)
    check(self, 1) check(o, 2)
    return vector.new(self.y * o.z - self.z * o.y, self.z * o.x - self.x * o.z, self.x * o.y - self.y * o.x)
end
function methods:length() return math.sqrt(self:dot(self)) end
function methods:normalize() return self:mul(1 / self:length()) end
function methods:round(tolerance)
    tolerance = tolerance or 1
    local function r(n) return math.floor((n + tolerance * 0.5) / tolerance) * tolerance end
    return vector.new(r(self.x), r(self.y), r(self.z))
end
function methods:tostring() return self.x .. "," .. self.y .. "," .. self.z end
function methods:equals(o) check(self, 1) check(o, 2) return self.x == o.x and self.y == o.y and self.z == o.z end
mt.__add, mt.__sub, mt.__div, mt.__unm = methods.add, methods.sub, methods.div, methods.unm
mt.__mul = function(a, b) if type(a) == "number" then return b:mul(a) end return a:mul(b) end
mt.__eq, mt.__tostring = methods.equals, methods.tostring
return vector
