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
  checkSheet(`art/arena/${id}.png`, 288, 174);
  const [tile, , props] = landscapes[id];
  offline(`art/bg/ground${tile}.png`);
  for (const [name] of props) offline(`art/bg/${name}.png`);
  offline(`art/u/h_${id}.png`);
  for (let i = 0; i < 4; i++) offline(`art/u/${id}_${i}.png`);
}
function checkSheet(path, width, height) {
  offline(path);
  const png = readFileSync(path);
  assert.equal(png.readUInt32BE(16), width, path);
  assert.equal(png.readUInt32BE(20), height, path);
}
for (const name of ['rift', 'awakening']) checkSheet(`art/arena/${name}.png`, 288, 174);
checkSheet('art/ic/sets.png', 32 * FACTIONS.length, 32 * 3);
checkSheet('art/ic/loot.png', 40 * FACTIONS.length, 40 * 3);
checkSheet('art/ui/portraits.png', 88 * 4, 88 * 4);
console.log(`${FACTIONS.length} battlefields, ${3 * FACTIONS.length} gear slots, ${cached.size} offline entries ok`);
