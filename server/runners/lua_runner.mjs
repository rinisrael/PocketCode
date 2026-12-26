import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const fengari = require('fengari');
const { lua, lauxlib, lualib, to_jsstring, to_luastring } = fengari;

const sourceFile = process.argv[2];
if (!sourceFile) {
  process.stderr.write('Missing Lua source file.\n');
  process.exit(1);
}

const sourceCode = fs.readFileSync(sourceFile, 'utf8');
const stdinText = fs.readFileSync(0, 'utf8');
let stdinPos = 0;

function readLine() {
  if (stdinPos >= stdinText.length) return null;
  const nl = stdinText.indexOf('\n', stdinPos);
  if (nl === -1) {
    const rest = stdinText.slice(stdinPos);
    stdinPos = stdinText.length;
    return rest.replace(/\r$/, '');
  }
  const line = stdinText.slice(stdinPos, nl).replace(/\r$/, '');
  stdinPos = nl + 1;
  return line;
}

function readAll() {
  if (stdinPos >= stdinText.length) return '';
  const rest = stdinText.slice(stdinPos);
  stdinPos = stdinText.length;
  return rest;
}

function readNumber() {
  const remaining = stdinText.slice(stdinPos);
  const match = remaining.match(/^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/);
  if (!match) return null;
  stdinPos += match[0].length;
  return Number(match[1]);
}

const L = lauxlib.luaL_newstate();

// Open safe standard Lua libraries (omit os/io filesystem execution)
lauxlib.luaL_requiref(L, to_luastring('_G'), lualib.luaopen_base, 1);
lua.lua_pop(L, 1);
lauxlib.luaL_requiref(L, to_luastring('table'), lualib.luaopen_table, 1);
lua.lua_pop(L, 1);
lauxlib.luaL_requiref(L, to_luastring('string'), lualib.luaopen_string, 1);
lua.lua_pop(L, 1);
lauxlib.luaL_requiref(L, to_luastring('math'), lualib.luaopen_math, 1);
lua.lua_pop(L, 1);
lauxlib.luaL_requiref(L, to_luastring('utf8'), lualib.luaopen_utf8, 1);
lua.lua_pop(L, 1);
lauxlib.luaL_requiref(L, to_luastring('coroutine'), lualib.luaopen_coroutine, 1);
lua.lua_pop(L, 1);

// Remove dofile / loadfile so scripts cannot access host files
lua.lua_pushnil(L);
lua.lua_setglobal(L, to_luastring('dofile'));
lua.lua_pushnil(L);
lua.lua_setglobal(L, to_luastring('loadfile'));

// Custom print() writing cleanly to process.stdout
lua.lua_pushcfunction(L, (state) => {
  const n = lua.lua_gettop(state);
  const parts = [];
  for (let i = 1; i <= n; i += 1) {
    const str = lauxlib.luaL_tolstring(state, i);
    parts.push(to_jsstring(str));
    lua.lua_pop(state, 1);
  }
  process.stdout.write(`${parts.join('\t')}\n`);
  return 0;
});
lua.lua_setglobal(L, to_luastring('print'));

// Minimal safe io table (stdin read + stdout write)
lua.lua_newtable(L);
lua.lua_pushcfunction(L, (state) => {
  const mode = lua.lua_gettop(state) >= 1 ? to_jsstring(lauxlib.luaL_tolstring(state, 1)) : '*l';
  if (mode === '*a' || mode === 'a') {
    lua.lua_pushstring(state, to_luastring(readAll()));
    return 1;
  }
  if (mode === '*n' || mode === 'n') {
    const num = readNumber();
    if (num === null) {
      lua.lua_pushnil(state);
    } else {
      lua.lua_pushnumber(state, num);
    }
    return 1;
  }
  const line = readLine();
  if (line === null) {
    lua.lua_pushnil(state);
  } else {
    lua.lua_pushstring(state, to_luastring(line));
  }
  return 1;
});
lua.lua_setfield(L, -2, to_luastring('read'));

lua.lua_pushcfunction(L, (state) => {
  const n = lua.lua_gettop(state);
  for (let i = 1; i <= n; i += 1) {
    const str = lauxlib.luaL_tolstring(state, i);
    process.stdout.write(to_jsstring(str));
    lua.lua_pop(state, 1);
  }
  return 0;
});
lua.lua_setfield(L, -2, to_luastring('write'));
lua.lua_setglobal(L, to_luastring('io'));

const loadStatus = lauxlib.luaL_loadbuffer(
  L,
  to_luastring(sourceCode),
  null,
  to_luastring('@main.lua'),
);

if (loadStatus !== lua.LUA_OK) {
  const errMsg = to_jsstring(lua.lua_tostring(L, -1));
  process.stderr.write(`${errMsg}\n`);
  process.exit(1);
}

const runStatus = lua.lua_pcall(L, 0, lua.LUA_MULTRET, 0);
if (runStatus !== lua.LUA_OK) {
  const errMsg = to_jsstring(lua.lua_tostring(L, -1));
  process.stderr.write(`${errMsg}\n`);
  process.exit(1);
}
