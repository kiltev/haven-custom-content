__bundle_register("api.Resource", function(require, _LOADED, __bundle_register, __bundle_modules)
local Resource = {}

---@type seb_Version
Resource.Version = { 2, 0, 0 }

function Resource.getVersion()
  return table.concat(Resource.Version, ".")
end

Resource.Remove = "__REMOVE__"
---@type gloom_Spawn_Element
Resource.EmptyElement = { type = 0, name = Resource.Remove }

Resource.LockType = {
  None = 0,
  Hard = 1,
  Soft = 2,
}

Resource.ElementType = {
  Enemy = 0,
  Corridor = 1,
  DifficultTerrain = 2,
  HazardousTerrain = 3,
  Obstacle = 5,
  Trap = 7,
  Treasure = 8,
  Coin = 9,
  Door = 10,
  Start = 11,
  MapTile = 12,
  ScenarioAid = 13,
  ScenarioSection = 14,
  ObjectiveToken = 15,
  Figure = 16,
  Summon = 17,
  Loot = 18,
}

---@param guid GUID
---@return fun(): tts__Object
local function byGuid(guid)
  return function()
    return --[[---@not nil]] getObjectFromGUID(guid)
  end
end

---@alias typed<R> fun(): R

--- Possible objects on the table
Resource.Object = {
  LockedClasses = --[[---@type fun(): tts__Bag]] byGuid("class-unlock"),
  HiddenSection = byGuid("d30150"),
  BlessBag = byGuid("am.bless"),
  PlayerCurseBag = byGuid("am.curse.player"),
  MonsterCurseBag = byGuid("am.curse.monster"),
  MinusOneBag = byGuid("am.minusone"),
  BattleGoalsBag = byGuid("scenario.goals"),
  Shop = --[[---@type fun(): tts__Bag]] byGuid("items.unlocked"),
  RandomItems = --[[---@type fun(): tts__Bag]] byGuid("items.random"),
  LockedItems = --[[---@type fun(): tts__Bag]] byGuid("items.locked"),
  QuestDeck = --[[---@type fun(): tts__Bag]] byGuid("decks.quests"),
  CampaignManager = byGuid("campaignmanager"),
}

---@alias ContainerComponent fun(elementId: string): tts__ContainerState
---@alias ContainerElements fun(elementId: string): tts__ObjectState[]

---@param groupId GUID
---@return tts__ObjectState[]
local function componentGroup(groupId)
  local components = --[[---@type tts__Container]] getObjectFromGUID("components." .. groupId)
  return components.getData().ContainedObjects or {}
end

---@param groupId GUID
---@return fun(elementId: GUID): tts__ObjectState
local function fromComponentGroup(groupId)
  return function(elementId)
    elementId = groupId .. "." .. elementId
    local elements = componentGroup(groupId)
    for _, element in ipairs(elements) do
      if element.GUID == elementId then
        return element
      end
    end
  end
end

---@param deckId GUID
---@param cardName string
---@return tts__ObjectState
local function cardFromDeck(deckId, cardName)
  local deck = fromComponentGroup("decks")(deckId)
  local content = ( --[[---@type tts__ContainerState]] deck).ContainedObjects or {}

  for _, card in ipairs(content) do
    if card.Nickname == cardName then
      return card
    end
  end
end

---@param groupId GUID
---@return fun(elementId: GUID): tts__ObjectState[]
local function elementsFromComponentGroup(groupId)
  return function(elementId)
    local elements = --[[---@type tts__ContainerState]] fromComponentGroup(groupId)(elementId)
    return elements.ContainedObjects or {}
  end
end

---@param groupId GUID
---@return fun(name: string): tts__ObjectState[]
local function namedElements(groupId)
  return function(name)
    local elements = componentGroup(groupId)
    for _, element in ipairs(elements) do
      if element.Nickname == name then
        return ( --[[---@type tts__BagState]] element).ContainedObjects or {}
      end
    end
  end
end

---@param name string
local function classEnvelope(name)
  local elements = Resource.Object.LockedClasses().getData().ContainedObjects or {}
  for _, element in ipairs(elements) do
    if element.Nickname == name or element.Memo == name then
      return element
    end
  end
end

--- Available objects hidden in the components bag
Resource.Component = {
  Group = componentGroup,
  Class = classEnvelope,
  Deck = --[[---@type ContainerComponent]] fromComponentGroup("decks"),
  Card = cardFromDeck,
  MonsterAbilities = namedElements("monster.abilities"),
  Events = --[[---@type ContainerElements]] namedElements("events"),
  Marker = fromComponentGroup("markers"),
  Mat = fromComponentGroup("mats"),
  Overlay = elementsFromComponentGroup("overlays"),
  Tool = fromComponentGroup("tools"),
}

---@param name string
---@return nil | tts__Object
function Resource.Content(name)
  for _, obj in ipairs(getObjectsWithTag(Resource.Tag.ContentBox)) do
    if obj.getName() == name then
      return obj
    end
  end
end

Resource.Error = {
  Extension = "__ERROR_IN_EXTENSION__",
}

Resource.Tag = {
  --- A static element that should never be deleted (e.g. the table or the bag containing mod components)
  Static = "Static",
  --- Tags for class specific components.
  Class = {
    Envelope = "Class Envelope",
    Figure = "Character",
    Sheet = "Character Sheet",
    Summon = "Summon",
    Ability = "Ability Card",
    HpDial = "HP Dial",
    XpDial = "XP Dial",
    Tracker = "Class Tracker"
  },
  --- Tags for enemy specific components.
  Monster = {
    Envelope = "Enemy Envelope",
    Figure = "Enemy",
    Mat = "Monster Mat",
    AbilityMat = "Monster Ability Mat",
    Bag = "MonsterFigureBag",
    Abilities = "Monster Ability Deck",
    Ability = "Monster Ability Card",
    AttackModifiers = "Attack Modifier Mat"
  },
  --- Tags for Overlays.
  Overlay = {
    Corridor = "Corridor",
    DifficultTerrain = "Difficult Terrain",
    Door = "Door",
    HazardousTerrain = "Hazardous Terrain",
    Loot = "Loot",
    Map = "Map",
    Obstacle = "Obstacle",
    Trap = "Trap",
    TreasureChest = "Treasure Chest",
    Figure = "Figure",
    Removable = "Removable",
    Token = "Token",
    Terrain = "Terrain",
  },
  --- Tags for traits a component can have.
  Trait = {
    --- Supports adding actions.
    HasAction = "Has Action",
    --- Supports adding aid tokens.
    HasAidTokens = "Has Aid Tokens",
    HasAttackEffects = "Has Attack Effects",
    --- Supports adding conditions.
    HasConditions = "Has Conditions",
    --- Supports adding health bar.
    HasHealth = "Has Health",
    --- Supports adding immunities.
    HasImmunities = "Has Immunities",
    HasStats = "Has Stats",
    HasInitiative = "Has Initiative",
    HasTheme = "Has Theme",
    CanReload = "Can Reload",
    CanSpawn = "Can Spawn",
  },
  Scenario = {
    Definition = "Scenario",
    ExtraContent = "Scenario Extra Content",
    Active = "Active Scenario",
    BattleGoal = "Battle Goal",
    Random = "Random Side Scenario",
    RandomRoom = "Random Dungeon Room",
    RandomMonster = "Random Dungeon Monster",
  },
  Event = {
    Card = "Event",
    Deck = "Event Deck",
    Mat = "Event Mat",
  },
  Item = {
    Item = "Item",
    Head = "ItemHead",
    Chest = "ItemChest",
    OneHand = "ItemOneHanded",
    TwoHand = "ItemTwoHanded",
    Boots = "ItemBoots",
    Consumable = "ItemConsumable",
    Blueprint = "Item Blueprint",
    Reward = "Item Reward",
    Solo = "Item Solo Reward",
    Random = "Item Random",
  },
  AMD = {
    RemoveAfterDiscard = "Remove After Discard",
  },
  Character = {
    Figure = "Character",
    PersonalQuest = "PersonalQuest",
    Trial = "Trial",
  },
  Component = {
    Base = "Component Base",
    Deck = "Component Deck",
    Mat = "Component Mat",
    DeckBag = "Deck Bag",
    Mock = "GHE API Mock",
    BagOfLockedCharacters = "LockedCharacters",
    BagOfPersonalQuests = "PersonalQuestBag",
    LockedContent = "Locked Content",
    Treasure = "Treasure",
    ShopItems = "Shop Items",
    RewardItems = "Reward Items",
    ItemDesigns = "Item Designs",
    SoloRewardItems = "Solo Reward Items",
    RoadEvents = "Available Road Events",
    CityEvents = "Available City Events",
    RiftEvents = "Available Rift Events",
    PersonalQuests = "Personal Quests",
    Book = "Book",
    Sticker = "Sticker",
  },
  Book = {
    Guide = "Guide Book",
    Scenarios = "Scenario Book",
    Sections = "Section Book",
    Rule = "Rule Book",
  },
  Game = {
    Campaign = "Gloomhaven Campaign",
    Gloomhaven = "Gloomhaven",
    ForgottenCircles = "Forgotten Circles",
  },
  Tool = {
    EnhancementCalculator = "Enhancement Calculator",
  },
  Information = {
    Campaign = "Campaign",
    Scenario = "Scenario Information",
  },
  Deck = {
    Filter = "Filter",
    Split = "Split",
    Unique = "Unique",
  },
  -- TODO better group those below
  Enemy = "Enemy",
  Summon = "Summon",
  Tile = {
    Start = "Tile - Start Area"
  },
  SoftLock = "Soft-Lock",
  CustomContent = "Gloomhaven Custom Content",
  ContentBox = "Content Box",
  PartySheet = "Party Sheet",
  ScenarioLevelChart = "Scenario Level Chart",
  ConditionStack = "ConditionStack"
}

---@param tag string
---@return boolean
function Resource.hasObject(tag)
  local objects = getObjectsWithTag(tag)
  return objects[1] ~= nil
end

function Resource.invalidateCache()
  cache = {}
end

return Resource

end)
__bundle_register("api.ScenarioApi", function(require, _LOADED, __bundle_register, __bundle_modules)
local ApiConsumer = require("api.ApiConsumer")

local ScenarioApi = --[[---@type ScenarioApi]] ApiConsumer("scenario")
    .withApi("registerScenario")
    .withApi("registerRandomPool")
    .withApi("getCampaigns")
    .withApi("unlockScenario")
    .withApi("revealScenario")
    .withApi("calculateFormula")
    .withApi("getScenarioLevel")
    .withApi("getScenarioLevelSettings")
    .withApi("getScenario")
    .withApi("getActiveScenario")
    .withApi("getCharacterCount")
    .withApi("getRandomPool")
    .withApi("getRandomPools")
    .withApi("revealRooms")
    .withApi("revealTreasure")
    .withApi("getElements")
    .withApi("changeElement")
    .withApi("getCurrentRound")
    .withApi("changeCurrentRound")
    .withApi("startScenario")

ScenarioApi.GridType = {
  Horizontal = 1,
  Vertical = 2,
}

ScenarioApi.MonsterLevel = {
  Normal = 1,
  Elite = 2,
}

ScenarioApi.OverlayType = {
  Corridor = 1,
  DifficultTerrain = 2,
  HazardousTerrain = 3,
  Obstacle = 5,
  Trap = 7,
  Treasure = 8,
  Door = 10,
}

ScenarioApi.RandomType = {
  Tokens = 1,
  Objects = 2,
  Card = 3,
}

ScenarioApi.Element = { "Fire", "Ice", "Air", "Earth", "Light", "Dark" }

return ScenarioApi

end)
__bundle_register("api.ApiConsumer", function(require, _LOADED, __bundle_register, __bundle_modules)
local Api = require("api.ApiUtil").forObject(Global)

---@class ApiConsumer

---@class ApiConsumer_static
---@overload fun(name: string): ApiConsumer
local ApiConsumer = {}

---@param name string
local function new(name)
  local consumer = --[[---@type ApiConsumer]] {}

  ---@param base string
  ---@param name string
  ---@return ApiConsumer
  function consumer.withApi(apiName)
    consumer[apiName] = function(...)
      return Api.call("api_" .. name .. "_" .. apiName, table.pack(...))
    end

    return consumer
  end

  return consumer
end

setmetatable(ApiConsumer, {
  ---@param name string
  __call = function(_, name)
    return new(name)
  end
})

return ApiConsumer

end)
__bundle_register("api.ApiUtil", function(require, _LOADED, __bundle_register, __bundle_modules)
---@class gloom_Api_Util_Static
---@overload fun(object: GUID | tts__Global | tts__Object_Tag, type: gloom_Api_FindType): gloom_Api_Util
local ApiUtil = {}

local R = require("api.Resource")

---@alias gloom_Api_FindType 'object' | 'guid' | 'tag'

local FindType = {
  Object = "object",
  Guid = "guid",
  Tag = "tag",
}

---@return gloom_Api_Util
local function new(object, findType)
  ---@class gloom_Api_Util
  local this = {}

  ---@type tts__Object
  local onObject

  ---@return boolean
  local isInGloomhavenMod = Info.name:find("^.*haven Enhanced") ~= nil or
  Info.name:find("^.*haven %- TTS Enhanced") ~= nil

  ---@return tts__Object
  function this.getObject()
    if onObject ~= nil then
      return onObject
    end

    if findType == FindType.Object then
      onObject = object
    elseif findType == FindType.Guid then
      onObject = getObjectFromGUID(object) --[[@as tts__Object]]
    elseif findType == FindType.Tag then
      local objects = getObjectsWithTag(object)
      if not objects or not objects[1] then
        ApiUtil.error("Not object with tag " .. tostring(object) .. " found!")
      elseif objects[2] then
        ApiUtil.error("Multiple objects with tag " .. tostring(object) .. " found!")
      else
        onObject = objects[1]
      end
    else
      ApiUtil.error("Unknown API type: " .. tostring(findType))
    end

    return onObject
  end

  ---@param functionName string
  ---@param parameters any
  local function callInObject(functionName, parameters)
    parameters = parameters or {}
    if type(parameters) ~= "table" then
      ApiUtil.error("Wrong parameter type given for calling API " .. functionName)
    end
    parameters["__caller"] = self.getGUID()
    parameters["__version"] = R.Version

    return this.getObject().call(functionName, parameters)
  end

  ---@overload fun(functionName: string): any
  ---@param functionName string
  ---@param parameters any
  ---@return any
  function this.call(functionName, parameters)
    if isInGloomhavenMod then
      if this.getObject() == self then
        if _G[functionName] then
          return _G[functionName](parameters)
        end
        error("The function " .. functionName .. " doesn't exist! This will lead to more errors")
        return nil
      else
        return callInObject(functionName, parameters)
      end
    else
      local hasApiMock = getObjectsWithTag(R.Tag.Component.Mock)[1] ~= nil
      if hasApiMock then
        ApiUtil.debug("Calling API mock " .. functionName)
        findType = FindType.Tag
        object = R.Tag.Component.Mock

        local success, value = pcall(function()
          return callInObject(functionName, parameters)
        end)

        if success then
          return value
        else
          ApiUtil.warning("Tried to reach API mock for " .. functionName .. " but it returned error " .. value)
          return nil
        end
      else
        ApiUtil.debug("Would call API " .. functionName)
        return nil
      end
    end
  end

  return this
end

setmetatable(ApiUtil, {
  ---@param object GUID | tts__Global | tts__Object_Tag
  ---@param findType gloom_Api_FindType
  __call = function(_, object, findType)
    return new(object, findType)
  end
})

---@param message string
function ApiUtil.debug(message)
  log(message)
end

---@param message string
function ApiUtil.warning(message)
  printToAll(message, "Yellow")
end

---@param message string
function ApiUtil.error(message)
  printToAll(message, "Red")
end

---@param object GUID | tts__Global
---@return gloom_Api_Util
function ApiUtil.forObject(object)
  if type(object) == "string" then
    return ApiUtil(object, FindType.Guid)
  end
  return ApiUtil(object, FindType.Object)
end

---@param tag tts__Object_Tag
---@return gloom_Api_Util
function ApiUtil.forInstance(tag)
  return ApiUtil(tag, FindType.Tag)
end

return ApiUtil

end)
__bundle_register("api.ClassApi", function(require, _LOADED, __bundle_register, __bundle_modules)
local ApiConsumer = require("api.ApiConsumer")

local ClassApi = --[[---@type ClassApi]] ApiConsumer("class")
  .withApi("registerClass")
  .withApi("getClasses")
  .withApi("getClass")
  .withApi("getClassBox")
  .withApi("getAbility")
  .withApi("getAbilityForUnknownClass")
  .withApi("getSpawnableElements")

--- Default HP progressions. Defines the maximum HP per level.
ClassApi.HpProgression = {
  Low = { 6, 7, 8, 9, 10, 11, 12, 13, 14 },
  Medium = { 8, 9, 11, 12, 14, 15, 17, 18, 20 },
  High = { 10, 12, 14, 16, 18, 20, 22, 24, 26 }
}

ClassApi.AbilityType = {
  Move = "move",
  Attack = "attack",
  Range = "range",
  Shield = "shield",
  Push = "push",
  Pull = "pull",
  Pierce = "pierce",
  Retaliate = "retaliate",
  Heal = "heal",
  Target = "target",
  Teleport = "teleport",
  SummonMove = "summMove",
  SummonAttack = "summAttack",
  SummonRange = "summRange",
  SummonHp = "summHp",
  EnemyCondition = "enemyCondition",
  AllyCondition = "allyCondition",
  Hex = "hex",
}

ClassApi.EnhancementShape = {
  Square = "square",
  Circle = "circle",
  Diamond = "diamond",
  DiamondPlus = "diamondPlus",
  Hex = "hex",
}

ClassApi.PerkType = {
  IgnoreItem = "I",
  IgnoreScenario = "S",
}

return ClassApi

end)
__bundle_register("api.ComponentApi", function(require, _LOADED, __bundle_register, __bundle_modules)
local ApiConsumer = require("api.ApiConsumer")

local ComponentApi = --[[---@type ComponentApi]] ApiConsumer("component")
  .withApi("spawnElement")
  .withApi("hasElement")
  .withApi("registerOverlay")
  .withApi("getOverlays")
  .withApi("registerSummon")
  .withApi("getSummons")
  .withApi("getAssetsForElementType")
  .withApi("getAssetsForObjectType")
  .withApi("requestAssetUpdate")
  .withApi("placeGameComponent")
  .withApi("placeDeck")
  .withApi("setupDeck")
  .withApi("addToDeck")
  .withApi("removeFromDeck")
  .withApi("removeDeck")
  .withApi("getDecks")
  .withApi("getDeck")
  .withApi("cleanScenarioArea")
  .withApi("cleanMonsterArea")
  .withApi("getOwner")
  .withApi("setOwner")
  .withApi("destroyObject")

ComponentApi.GameComponent = {
  EnhancementCalculator = "enhancementCalculator",
  EnhancementGuide = "enhancementGuide",
}

ComponentApi.DeckType = {
  AttackModifier = "attack-modifiers",
  Deck = "deck",
  EventDeck = "event-deck",
}

ComponentApi.DeckContainer = {
  Default = "default",
  Deck = "deck",
}

ComponentApi.Order = {
  LIFO = 0,
  FIFO = 1,
  Random = 2,
}

return ComponentApi

end)
return __bundle_require("__root")
