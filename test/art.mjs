// Verify the actual service worker installation list without a browser or network.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { FACTIONS } from '../js/game.js';
import { landscapes } from '../js/landscape.js';

let install, cached;
const self = { addEventListener(type, cb) { if (type === 'install') install = cb; }, skipWaiting() {} };
const caches = { async open() { return { addAll(paths) { cached = new Set(paths); } }; } };
function importScripts(file) {
  runInNewContext(readFileSync(file, 'utf8'), { self, caches, importScripts }, { filename: file });
}
importScripts('sw.js');
await install({ waitUntil: promise => promise });
for (const path of cached) assert.ok(existsSync(path), `Missing offline asset ${path}`);
function offline(path) { assert.ok(cached.has(path), `Missing from cache ${path}`); }
for (const module of ['ui', 'game', 'audio', 'art', 'landscape']) offline(`js/${module}.js`);
for (const { id } of FACTIONS) {
  const [tile, , props] = landscapes[id];
  offline(`art/bg/ground${tile}.png`);
  for (const [name] of props) offline(`art/bg/${name}.png`);
  offline(`art/u/h_${id}.png`);
  for (let i = 0; i < 4; i++) offline(`art/u/${id}_${i}.png`);
}
const gear = 'art/ic/sets.png';
offline(gear);
const png = readFileSync(gear);
assert.equal(png.readUInt32BE(16), 32 * FACTIONS.length);
assert.equal(png.readUInt32BE(20), 32 * 3);
console.log(`${FACTIONS.length} battlefields, ${3 * FACTIONS.length} gear slots, ${cached.size} offline entries ok`);
