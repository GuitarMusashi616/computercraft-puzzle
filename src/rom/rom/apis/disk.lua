-- The disk API: shortcuts for asking a disk drive about its disk.
local expect = dofile("rom/modules/main/cc/expect.lua").expect
local disk = {}
for name, method in pairs { isPresent = "isDiskPresent", hasData = "hasData", getMountPath = "getMountPath", getLabel = "getDiskLabel", getID = "getDiskID" } do
    disk[name] = function(drive)
        expect(1, drive, "string")
        if peripheral.hasType(drive, "drive") then return peripheral.call(drive, method) end
        if name == "isPresent" or name == "hasData" then return false end
    end
end
return disk
