local expect = dofile("rom/modules/main/cc/expect.lua").expect
local io, methods = {}, {}
local mt = { __name = "FILE*", __index = methods }
function mt:__tostring() return self._handle and "file" or "file (closed)" end
local function check(f)
    if getmetatable(f) ~= mt then error("bad argument #1 (FILE expected, got " .. type(f) .. ")", 3) end
    if not f._handle then error("attempt to use a closed file", 3) end
    return f._handle
end
local function make(handle) return setmetatable({ _handle = handle }, mt) end

local function read_one(h, format)
    if type(format) == "number" then return h.read(format) end
    format = tostring(format):gsub("^%*", ""):sub(1, 1)
    if format == "l" then return h.readLine(false)
    elseif format == "L" then return h.readLine(true)
    elseif format == "a" then return h.readAll() or ""
    elseif format == "n" then return tonumber(h.readLine(false))
    end
    error("bad argument #1 (invalid format)", 3)
end
function methods:read(...)
    local h = check(self)
    if not h.read then return nil, "Not opened for reading" end
    if select("#", ...) == 0 then return h.readLine(false) end
    local out = {}
    for i = 1, select("#", ...) do
        out[i] = read_one(h, (select(i, ...)))
        if out[i] == nil then return table.unpack(out, 1, i) end
    end
    return table.unpack(out)
end
function methods:lines(...)
    check(self)
    local args = table.pack(...)
    return function() if self._handle then return self:read(table.unpack(args, 1, args.n)) end end
end
function methods:write(...)
    local h = check(self)
    if not h.write then return nil, "Not opened for writing" end
    for i = 1, select("#", ...) do
        local v = select(i, ...)
        expect(i, v, "string", "number")
        h.write(tostring(v))
    end
    return self
end
function methods:seek(whence, offset) return check(self).seek(whence, offset) end
function methods:flush() local h = check(self) if h.flush then h.flush() end return self end
function methods:setvbuf() return true end
function methods:close()
    local h = check(self)
    if not h.close then return nil, "attempt to close standard stream" end
    h.close()
    self._handle = nil
    return true
end

io.stdin = make { readLine = function(nl) return read() .. (nl and "\n" or "") end, readAll = function() return read() end, read = function() return read() end }
io.stdout = make { write = function(s) write(s) end }
io.stderr = make { write = function(s)
    local old = term.getTextColour()
    if term.isColour() then term.setTextColour(colours.red) end
    write(s)
    term.setTextColour(old)
end }
local input, output = io.stdin, io.stdout

function io.open(path, mode)
    expect(1, path, "string")
    expect(2, mode, "string", "nil")
    mode = mode or "r"
    if not mode:find("^[rwa]%+?b?$") then error("bad argument #2 (invalid mode '" .. mode .. "')", 2) end
    local handle, err = fs.open(path, mode)
    if not handle then return nil, err end
    return make(handle)
end
function io.close(file) return (file or output):close() end
function io.type(f) if getmetatable(f) == mt then return f._handle and "file" or "closed file" end end
function io.lines(path, ...)
    if not path then return input:lines(...) end
    local file, err = io.open(path, "r")
    if not file then error(err, 2) end
    local args = table.pack(...)
    return function()
        if not file._handle then error("file is already closed", 2) end
        local out = table.pack(file:read(table.unpack(args, 1, args.n)))
        if out[1] == nil then file:close() end
        return table.unpack(out, 1, out.n)
    end
end
local function selector(mode, get, set)
    return function(file)
        if type(file) == "string" then
            local f, err = io.open(file, mode)
            if not f then error(err, 2) end
            set(f)
        elseif file then check(file) set(file) end
        return get()
    end
end
io.input = selector("r", function() return input end, function(f) input = f end)
io.output = selector("w", function() return output end, function(f) output = f end)
function io.read(...) return input:read(...) end
function io.write(...) return output:write(...) end
return io
