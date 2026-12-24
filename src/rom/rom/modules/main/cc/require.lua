--- Builds the `require` function and `package` table given to each program.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local builtin = {}
for _, name in ipairs { "bit32", "coroutine", "debug", "math", "string", "table", "utf8" } do builtin[name] = _G[name] end

local function make(env, dir)
    expect(1, env, "table")
    expect(2, dir, "string")
    local package = { loaded = { _G = _G }, preload = {}, config = "/\n;\n?\n!\n-" }
    for k, v in pairs(builtin) do package.loaded[k] = v end
    package.path = "?;?.lua;?/init.lua;/rom/modules/main/?;/rom/modules/main/?.lua;/rom/modules/main/?/init.lua"

    function package.searchpath(name, path, sep, rep)
        name = name:gsub((sep or "."):gsub("%p", "%%%0"), rep or "/")
        local err = ""
        for pattern in path:gmatch("[^;]+") do
            local file = pattern:gsub("%?", (name:gsub("%%", "%%%%")))
            if file:sub(1, 1) ~= "/" then file = fs.combine(dir, file) end
            if fs.exists(file) and not fs.isDir(file) then return file end
            err = err .. "\n  no file '" .. file .. "'"
        end
        return nil, err
    end
    package.loaders = {
        function(name)
            if package.preload[name] then return package.preload[name] end
            return nil, "\n  no field package.preload['" .. name .. "']"
        end,
        function(name)
            local file, err = package.searchpath(name, package.path)
            if not file then return nil, err end
            local fn, load_err = loadfile(file, nil, env)
            if not fn then error(load_err, 0) end
            return fn, file
        end,
    }

    local sentinel = {}
    local function require(name)
        expect(1, name, "string")
        if package.loaded[name] == sentinel then error("loop or previous error loading module '" .. name .. "'", 0) end
        if package.loaded[name] ~= nil then return package.loaded[name] end
        local message = "module '" .. name .. "' not found:"
        for _, loader in ipairs(package.loaders) do
            local fn, extra = loader(name)
            if fn then
                package.loaded[name] = sentinel
                local result = fn(name, extra)
                if result ~= nil then package.loaded[name] = result
                elseif package.loaded[name] == sentinel then package.loaded[name] = true end
                return package.loaded[name]
            end
            message = message .. (extra or "")
        end
        error(message, 2)
    end
    package.loaded.package = package
    return require, package
end
return { make = make }
