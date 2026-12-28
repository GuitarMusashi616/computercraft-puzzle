-- The rednet API, written for this game: named messages between computers, on top of modems.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local rednet = { CHANNEL_BROADCAST = 65535, CHANNEL_REPEAT = 65533, MAX_ID_CHANNELS = 65500 }
local hosted, seen = {}, {}

local function own_channel() return os.getComputerID() % rednet.MAX_ID_CHANNELS end
local function check_modem(side, level)
    if not peripheral.hasType(side, "modem") then error("No such modem: " .. side, level + 1) end
end
local function modems()
    local out = {}
    for _, name in ipairs(peripheral.getNames()) do if peripheral.hasType(name, "modem") then out[#out + 1] = name end end
    return out
end

function rednet.open(modem)
    expect(1, modem, "string")
    check_modem(modem, 2)
    peripheral.call(modem, "open", own_channel())
    peripheral.call(modem, "open", rednet.CHANNEL_BROADCAST)
end
function rednet.isOpen(modem)
    expect(1, modem, "string", "nil")
    if modem then
        return peripheral.hasType(modem, "modem") and peripheral.call(modem, "isOpen", own_channel()) and peripheral.call(modem, "isOpen", rednet.CHANNEL_BROADCAST) or false
    end
    for _, name in ipairs(modems()) do if rednet.isOpen(name) then return true end end
    return false
end
function rednet.close(modem)
    expect(1, modem, "string", "nil")
    if modem then check_modem(modem, 2) end
    for _, name in ipairs(modem and { modem } or modems()) do
        peripheral.call(name, "close", own_channel())
        peripheral.call(name, "close", rednet.CHANNEL_BROADCAST)
    end
end

function rednet.send(recipient, message, protocol)
    expect(1, recipient, "number")
    expect(3, protocol, "string", "nil")
    if recipient == os.getComputerID() then
        os.queueEvent("rednet_message", recipient, message, protocol)
        return true
    end
    local sent, packet = false, { nMessageID = math.random(1, 2147483647), nRecipient = recipient, nSender = os.getComputerID(), message = message, sProtocol = protocol }
    local channel = recipient == rednet.CHANNEL_BROADCAST and recipient or recipient % rednet.MAX_ID_CHANNELS
    for _, name in ipairs(modems()) do
        if rednet.isOpen(name) then peripheral.call(name, "transmit", channel, own_channel(), packet) sent = true end
    end
    return sent
end
function rednet.broadcast(message, protocol)
    expect(2, protocol, "string", "nil")
    rednet.send(rednet.CHANNEL_BROADCAST, message, protocol)
end

function rednet.receive(protocol, timeout)
    if type(protocol) == "number" and timeout == nil then protocol, timeout = nil, protocol end
    expect(1, protocol, "string", "nil")
    expect(2, timeout, "number", "nil")
    local timer = timeout and os.startTimer(timeout)
    while true do
        local event, a, b, c = os.pullEvent(not timer and "rednet_message" or nil)
        if event == "rednet_message" and (protocol == nil or c == protocol) then return a, b, c end
        if event == "timer" and a == timer then return nil end
    end
end

function rednet.host(protocol, name)
    expect(1, protocol, "string")
    expect(2, name, "string")
    if name == "localhost" then error("Reserved hostname", 2) end
    if hosted[protocol] ~= name and rednet.lookup(protocol, name) then error("Hostname in use", 2) end
    hosted[protocol] = name
end
function rednet.unhost(protocol) expect(1, protocol, "string") hosted[protocol] = nil end

function rednet.lookup(protocol, name)
    expect(1, protocol, "string")
    expect(2, name, "string", "nil")
    local found = {}
    if hosted[protocol] and (name == nil or name == "localhost" or name == hosted[protocol]) then
        if name then return os.getComputerID() end
        found[1] = os.getComputerID()
    end
    if not rednet.isOpen() then return table.unpack(found) end
    rednet.broadcast({ sType = "lookup", sProtocol = protocol, sHostname = name }, "dns")
    local timer = os.startTimer(2)
    while true do
        local event, a, b, c = os.pullEvent()
        if event == "rednet_message" and c == "dns" and type(b) == "table" and b.sType == "lookup response" and b.sProtocol == protocol then
            if name == nil then found[#found + 1] = a elseif b.sHostname == name then os.cancelTimer(timer) return a end
        elseif event == "timer" and a == timer then
            return table.unpack(found)
        end
    end
end

--- Runs in the background: turns modem messages into rednet ones, and answers lookups.
function rednet.run()
    while true do
        local event, side, channel, reply, packet = os.pullEventRaw()
        if event == "modem_message" and type(packet) == "table" and packet.nMessageID and (channel == own_channel() or channel == rednet.CHANNEL_BROADCAST)
            and packet.nMessageID == packet.nMessageID and not seen[packet.nMessageID] and rednet.isOpen(side) then
            seen[packet.nMessageID] = true
            local sender, message = packet.nSender or reply, packet.message
            os.queueEvent("rednet_message", sender, message, packet.sProtocol)
            if packet.sProtocol == "dns" and type(message) == "table" and message.sType == "lookup" then
                local name = hosted[message.sProtocol]
                if name and (message.sHostname == nil or message.sHostname == name) then
                    rednet.send(sender, { sType = "lookup response", sProtocol = message.sProtocol, sHostname = name }, "dns")
                end
            end
        end
    end
end

return rednet
