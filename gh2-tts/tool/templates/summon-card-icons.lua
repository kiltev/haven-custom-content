local ComponentApi = require("api.ComponentApi")

local function isRegistered(name, url)
  local registered = (ComponentApi.getSummons() or {})[name]
  return registered ~= nil and registered.image.url == url
end

local loadSummonCard = onLoad

function onLoad()
  loadSummonCard()
  for name, url in pairs(summonIcons) do
    if not isRegistered(name, url) then
      ComponentApi.registerSummon({ name = name, image = url })
    end
  end
end
