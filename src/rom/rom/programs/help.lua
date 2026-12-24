local topic = ... or "intro"
if topic == "index" then
    print("Help topics available:")
    textutils.pagedTabulate(help.topics())
    return
end
local path = help.lookup(topic)
if not path then printError("No help available for " .. topic) return end
local file = fs.open(path, "r")
textutils.pagedPrint((file.readAll():gsub("%s+$", "")))
file.close()
