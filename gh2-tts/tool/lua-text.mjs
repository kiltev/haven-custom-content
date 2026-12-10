const LUA_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function luaString(text) {
  return JSON.stringify(text);
}

function luaKey(key) {
  return LUA_IDENTIFIER.test(key) ? key : `[${luaString(key)}]`;
}

function luaTable(value) {
  if (Array.isArray(value)) return `{ ${value.map(luaValue).join(", ")} }`;
  return `{ ${Object.entries(value).map(([key, entry]) => `${luaKey(key)} = ${luaValue(entry)}`).join(", ")} }`;
}

export function luaValue(value) {
  if (value === null || value === undefined) return "nil";
  if (typeof value === "string") return luaString(value);
  if (typeof value === "object") return luaTable(value);
  return String(value);
}
