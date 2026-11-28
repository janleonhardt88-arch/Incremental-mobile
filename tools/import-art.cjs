// Copies the Shardrealms (Splitterreiche) game art into this app.
// Usage: node tools/import-art.cjs [path to the OpenAOS folder]   (default ../OpenAOS)
// Reads only; writes art/ and js/art.js here. Re-run after the game art changes.
const fs = require('fs'), path = require('path');
const SRC = path.resolve(process.argv[2] || path.join(__dirname, '../../OpenAOS'));
const OUT = path.join(__dirname, '..');
const { readPng, writePng } = require(path.join(SRC, 'tools/gen/canvas.js'));
const ART = path.join(SRC, 'mods/realms/art');

// app faction id -> game faction id, team colour [hue, saturation factor], kind of remains
const MAP = {
  grotto: ['grt', 0.97, 0.8, 'generic'], gnaw: ['nag', 0.15, 0.6, 'generic'], iron: ['eis', 0.05, 0.85, 'generic'],
  marrow: ['geb', 0.76, 0.6, 'bone'], wail: ['kla', 0.49, 0.6, 'ghost'], grove: ['hai', 0.24, 0.55, 'wood'],
  march: ['mrk', 0.99, 0.7, 'generic'], blight: ['seu', 0.9, 0.4, 'generic'], ember: ['glu', 0.07, 0.9, 'generic'],
  sun: ['ech', 0.52, 0.7, 'generic'], thorn: ['dor', 0.88, 0.75, 'generic'], sky: ['gil', 0.12, 0.75, 'wreck'],
  pact: ['pak', 0.0, 0.85, 'generic'], forge: ['sky', 0.02, 0.6, 'generic'],
};
const ROLES = ['inf1', 'inf2', 'mon', 'hero'];
const PLAYER = ['sky', 'hero', 0.61, 0.8];
const W = 2, E = 6; // facings: N, NW, W, SW, S, SE, E, NE

function meta(file) {
  const b = fs.readFileSync(file), text = {};
  for (let o = 8; o < b.length;) {
    const len = b.readUInt32BE(o), type = b.toString('ascii', o + 4, o + 8);
    if (type === 'tEXt') { const [k, v] = b.toString('latin1', o + 8, o + 8 + len).split('\0'); text[k] = v; }
    o += 12 + len;
  }
  const [fw, fh] = (text.FrameSize || '0,0').split(',').map(Number);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), fw, fh, n: +text.FrameAmount || 1 };
}
function cut(img, x0, y0, w, h) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) data.set(img.data.subarray(((y0 + y) * img.w + x0) * 4, ((y0 + y) * img.w + x0 + w) * 4), y * w * 4);
  return { w, h, data };
}
function bbox(imgs) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const im of imgs) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.data[(y * im.w + x) * 4 + 3] > 8) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
function strip(frames) {
  const w = frames[0].w, h = frames[0].h, data = new Uint8Array(w * frames.length * h * 4);
  frames.forEach((f, i) => { for (let y = 0; y < h; y++) data.set(f.data.subarray(y * w * 4, (y + 1) * w * 4), (y * w * frames.length + i * w) * 4); });
  return { w: w * frames.length, h, data };
}
// The game paints the team colour as pure green and remaps it per player; do the same here.
function teamColour(img, hue, sat) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
    if (g !== mx || c < 0.08 || c / mx < 0.35) continue;
    const h = (2 + (b - r) / c) / 6;
    if (h < 0.27 || h > 0.39) continue;
    const s = Math.min(1, (c / mx) * sat), v = mx, k = n => { const t = (n + hue * 6) % 6; return v - v * s * Math.max(0, Math.min(t, 4 - t, 1)); };
    d[i] = Math.round(k(5) * 255); d[i + 1] = Math.round(k(3) * 255); d[i + 2] = Math.round(k(1) * 255);
  }
}
function unitStrip(gid, role, facing, hue, sat, withWalk) {
  const file = path.join(ART, 'units', `${gid}_${role}.png`), m = meta(file), img = readPng(file);
  const j = JSON.parse(fs.readFileSync(path.join(SRC, 'build/aipack', `${gid}_${role}.json`)));
  const total = m.n;
  if (total !==8 + 8 * j.nwalk + 8 * j.natk + j.ndie) throw new Error(`frame count differs for ${gid}_${role}: ${total}`);
  const cols = Math.floor(m.w / m.fw), fr = i => cut(img, (i % cols) * m.fw, Math.floor(i / cols) * m.fh, m.fw, m.fh);
  const walk0 = 8, atk0 = 8 + 8 * j.nwalk, die0 = atk0 + 8 * j.natk;
  const idx = [facing];
  if (withWalk) for (let i = 0; i < j.nwalk; i++) idx.push(walk0 + facing * j.nwalk + i);
  for (let i = 0; i < j.natk; i++) idx.push(atk0 + facing * j.natk + i);
  if (!withWalk) for (let i = 0; i < j.ndie; i++) idx.push(die0 + i);
  let frames = idx.map(fr);
  const [x, y, w, h] = bbox(frames);
  frames = frames.map(f => cut(f, x, y, w, h));
  const out = strip(frames);
  teamColour(out, hue, sat);
  return { img: out, w, h, walk: withWalk ? j.nwalk : 0, atk: j.natk, die: withWalk ? 0 : j.ndie };
}
const scaleFor = (h, role) => (role === 'mon' ? (h > 124 ? 0.9 : 1) : [2, 1.5, 1.25, 1].find(k => h * k <= 124) || 1);

// names from the game's English texts
const ftl = fs.readFileSync(path.join(SRC, 'mods/realms/lang/en/rules.ftl'), 'utf8');
const nameOf = key => { const m = ftl.match(new RegExp(`^${key} =\\r?\\n\\s+\\.name = (.+)$`, 'm')); if (!m) throw new Error('no name for ' + key); return m[1].trim(); };

const out = (...p) => { const f = path.join(OUT, 'art', ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };
const copy = (from, ...to) => fs.copyFileSync(from, out(...to));
const info = { factions: {}, props: {} };

for (const [fid, [gid, hue, sat, remains]] of Object.entries(MAP)) {
  const units = ROLES.map((role, i) => {
    const u = unitStrip(gid, role, W, hue, sat, false);
    writePng(out('u', `${fid}_${i}.png`), u.img);
    return { n: nameOf(`actor-${gid}-${role}`), w: u.w, h: u.h, atk: u.atk, die: u.die, k: scaleFor(u.h, role) };
  });
  copy(path.join(ART, 'bestiary', `emblem-${gid}.png`), 'em', `${fid}.png`);
  info.factions[fid] = { name: nameOf(`faction-${gid}`), remains, units };
}
// Every faction hero can be the player: facing east, in the player's blue.
info.heroes = {};
for (const [fid, [gid]] of Object.entries(MAP)) {
  const [, role, hue, sat] = PLAYER, u = unitStrip(gid, role, E, hue, sat, true);
  writePng(out('u', `h_${fid}.png`), u.img);
  info.heroes[fid] = { w: u.w, h: u.h, walk: u.walk, atk: u.atk, k: scaleFor(u.h, role) };
}
fs.rmSync(out('u', 'player.png'), { force: true });

// battlefield: ground, scenery, crystals, remains
{
  const g = readPng(path.join(SRC, 'build/aimap/boden.png')), mj = JSON.parse(fs.readFileSync(path.join(SRC, 'build/aimap/meta.json'))).boden;
  for (let i = 0; i < 4; i++) writePng(out('bg', `ground${i}.png`), cut(g, (i % mj.cols) * mj.cw, Math.floor(i / mj.cols) * mj.ch, mj.cw, mj.ch));
}
for (const p of ['dead1', 'dead2', 'dead3', 'ruin1', 'ruin2', 'ruin3', 'rock1', 'rock2', 'rock3', 'bones1', 'bones2', 'stones', 'stump', 'carcass']) {
  const f = path.join(ART, 'props', `${p}.png`), m = meta(f);
  if (m.fw) { const im = cut(readPng(f), 0, 0, m.fw, m.fh); writePng(out('bg', `${p}.png`), im); info.props[p] = [m.fw, m.fh]; }
  else { copy(f, 'bg', `${p}.png`); info.props[p] = [m.w, m.h]; }
}
for (const n of [1, 2]) {
  const f = path.join(ART, 'terrain', `splitter${n}.png`), m = meta(f), img = readPng(f);
  let im = cut(img, m.w - m.fw, 0, m.fw, m.fh);
  const [x, y, w, h] = bbox([im]);
  writePng(out('bg', `crystal${n}.png`), cut(im, x, y, w, h));
  info.props[`crystal${n}`] = [w, h];
}
for (const kind of ['generic', 'bone', 'ghost', 'wood', 'wreck']) {
  const frames = [1, 2, 3, 4, 5].map(i => { const f = path.join(ART, 'fx', `remains_${kind}${i}.png`), m = meta(f); return cut(readPng(f), 0, 0, m.fw, m.fh); });
  writePng(out('bg', `remains_${kind}.png`), strip(frames));
}
copy(path.join(ART, 'fx', 'crater1.png'), 'bg', 'crater.png');

// interface: slate plaques, icons, font
{
  const d = readPng(path.join(SRC, 'mods/realms/uibits/dialog.png'));
  writePng(out('ui', 'slate.png'), cut(d, 0, 128, 256, 256));
  writePng(out('ui', 'plaque.png'), cut(d, 0, 448, 256, 48));
  writePng(out('ui', 'plaque_warm.png'), cut(d, 0, 498, 256, 48));
  writePng(out('ui', 'plaque_dark.png'), cut(d, 0, 598, 256, 48));
  writePng(out('ui', 'logo.png'), (() => { const im = cut(d, 780, 136, 232, 220); const [x, y, w, h] = bbox([im]); return cut(im, x, y, w, h); })());
}
const IC = { w1: 'sky_upg_w1', w2: 'sky_upg_w2', a1: 'sky_upg_a1', a2: 'sky_upg_a2', harv: 'sky_harv' };
for (const gid of Object.values(MAP).map(m => m[0])) IC[`spell_${gid}`] = `${gid}_spell`;
for (const [k, f] of Object.entries(IC)) copy(path.join(ART, 'icons', `${f}.png`), 'ic', `${k}.png`);
copy(path.join(SRC, 'mods/realms/fonts/PirataOne-Regular.ttf'), 'font', 'PirataOne-Regular.ttf');
copy(path.join(SRC, 'mods/realms/fonts/PirataOne-OFL.txt'), 'font', 'PirataOne-OFL.txt');

// effects: horizontal strips, [frame width, frame height, frames]
info.fx = {};
const FX = { slash: 'slash', boom: 'explosion', levelup: 'levelup', puff: 'puff' };
for (const [fid, [gid]] of Object.entries(MAP)) FX[`burst_${fid}`] = `burst_${gid}`;
for (const [k, f] of Object.entries(FX)) {
  const file = path.join(ART, 'fx', `${f}.png`), m = meta(file), fw = m.fw || m.h;
  copy(file, 'fx', `${k}.png`);
  info.fx[k] = [fw, m.fh || m.h, Math.round(m.w / fw)];
}
// sounds: weapon hits from the game's CC0 packs and its own synthesised interface sounds
for (const f of ['w_blade1', 'w_blade2', 'w_blade3', 'w_smash1', 'w_maul1', 'w_zap1', 'h_boom1', 'u_levelup', 'u_cashup', 'u_click', 'u_spellready', 'hr_upgrade', 'hr_defeat', 'hr_fallfoe'])
  copy(path.join(SRC, 'mods/realms/audio', `${f}.wav`), 'sfx', `${f}.wav`);
// app icon: a shard crystal on slate, scaled without smoothing (the mod's own icon is still the engine's default)
{
  const src = readPng(out('bg', 'crystal1.png'));
  for (const [size, box] of [[512, 330], [192, 124], [180, 116]]) {
    const k = box / Math.max(src.w, src.h), iw = Math.round(src.w * k), ih = Math.round(src.h * k);
    const data = new Uint8Array(size * size * 4), ox = Math.round((size - iw) / 2), oy = Math.round((size - ih) / 2);
    for (let i = 0; i < size * size; i++) data.set([20, 20, 22, 255], i * 4);
    for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
      const s = (Math.min(src.h - 1, Math.floor(y / k)) * src.w + Math.min(src.w - 1, Math.floor(x / k))) * 4, a = src.data[s + 3] / 255, d = ((y + oy) * size + x + ox) * 4;
      for (let c = 0; c < 3; c++) data[d + c] = Math.round(src.data[s + c] * a + data[d + c] * (1 - a));
    }
    writePng(path.join(OUT, 'icons', `icon-${size}.png`), { w: size, h: size, data });
  }
}
// everything under art/, for the service worker to store at install
{
  const files = [];
  (function walk(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(d, e.name), `${rel}${e.name}/`); else if (!e.name.endsWith('.txt')) files.push(rel + e.name); } })(path.join(OUT, 'art'), 'art/');
  fs.writeFileSync(path.join(OUT, 'art-files.js'), `// Generated by tools/import-art.cjs.\nself.ART_FILES = ${JSON.stringify(files)};\n`);
}

fs.writeFileSync(path.join(OUT, 'js/art.js'),
  '// Generated by tools/import-art.cjs from the Shardrealms game art. Do not edit by hand.\n' +
  `export const ART = ${JSON.stringify(info, null, 1)};\n`);
let n = 0, bytes = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { n++; bytes += fs.statSync(p).size; } } })(path.join(OUT, 'art'));
console.log(`art: ${n} files, ${(bytes / 1024).toFixed(0)} KB`);
