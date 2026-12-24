local parallel = {}

local function run(limit, ...)
    local threads, filters = {}, {}
    for i = 1, select("#", ...) do
        local fn = select(i, ...)
        if type(fn) ~= "function" then
            error("bad argument #" .. i .. " (function expected, got " .. type(fn) .. ")", 3)
        end
        threads[i] = coroutine.create(fn)
    end
    local exception = dofile("rom/modules/main/cc/internal/tiny_require.lua")("cc.internal.exception")
    local alive, event = #threads, { n = 0 }
    if alive == 0 then return end
    while true do
        for i, co in ipairs(threads) do
            if co and (filters[i] == nil or filters[i] == event[1] or event[1] == "terminate") then
                local ok, param = coroutine.resume(co, table.unpack(event, 1, event.n))
                if not ok then error(exception.wrap_error(param, co), 0) end
                filters[i] = param
                if coroutine.status(co) == "dead" then
                    threads[i] = false
                    alive = alive - 1
                    if alive <= limit(#threads) then return i end
                end
            end
        end
        event = table.pack(os.pullEventRaw())
    end
end

--- Run every function until any one of them finishes.
function parallel.waitForAny(...) return run(function(n) return n - 1 end, ...) end
--- Run every function until all of them have finished.
function parallel.waitForAll(...) run(function() return 0 end, ...) end
return parallel
