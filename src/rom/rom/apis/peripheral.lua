-- Nothing in this world provides peripherals yet, but programs may still ask.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local peripheral = {}
function peripheral.getNames() return {} end
function peripheral.isPresent(name) expect(1, name, "string") return false end
function peripheral.getType(p) expect(1, p, "string", "table") return nil end
function peripheral.hasType(p, kind) expect(1, p, "string", "table") expect(2, kind, "string") return nil end
function peripheral.getMethods(name) expect(1, name, "string") return nil end
function peripheral.getName(p) expect(1, p, "table") error("bad argument #1 (table is not a peripheral)", 2) end
function peripheral.call(name, method) expect(1, name, "string") expect(2, method, "string") return nil end
function peripheral.wrap(name) expect(1, name, "string") return nil end
function peripheral.find(kind, filter) expect(1, kind, "string") expect(2, filter, "function", "nil") return nil end
return peripheral
