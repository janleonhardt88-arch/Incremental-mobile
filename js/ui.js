import {
  Game, SAVE_KEY, BAG_SIZE, PRESTIGE_WAVE, UPGRADES, RELICS, SKILLS, RARITIES, STAT_LABEL, SLOT_ICON,
  FACTIONS, CONDS, factionOf, fmt, fmtTime, upgradeCost, relicCost, xpNeed, prismsFor, zoneName, zoneOf,
} from './game.js';

const $ = q => document.querySelector(q);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const setText = (node, t) => { if (node.textContent !== t) node.textContent = t; };
const pct = v => `${Math.round(v * 100)}%`;

function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
let game = new Game(loadSave());
const save = () => { try { localStorage.setItem(SAVE_KEY, game.serialize()); } catch { /* storage unavailable */ } };

// ---------- sprites ----------
const SH = '<i class="cur"></i>', PR = '<i class="cur pr"></i>';
const em = x => `<span class="em">${x}</span>`;
function rng32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).toString(16).padStart(2, '0')).join('');

// Pixel grid -> crisp SVG with an automatic dark outline.
function pixelSvg(cells, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : cells[y * w + x]);
  let out = '';
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    const c = at(x, y) || ((at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) && '#08080a');
    if (c) out += `<rect x="${x}" y="${y}" width="1.04" height="1.04" fill="${c}"/>`;
  }
  return `<svg viewBox="-1 -1 ${w + 2} ${h + 2}" shape-rendering="crispEdges">${out}</svg>`;
}

// Left halves, mirrored. 1 body, 2 optional trim (varies per unit), 3 glowing eye, 4 dark detail.
const TEMPLATES = {
  human: ['00000211', '00000111', '00001111', '00001431', '00001111', '00211111', '02111111', '02112111',
    '02101111', '02101141', '00101111', '00001111', '00001121', '00001101', '00001101', '00011101'],
  beast: ['02000000', '02200011', '00210111', '00011111', '00111311', '01111111', '11111141', '11111414',
    '12111111', '12011111', '02011111', '00011211', '00011011', '00011011', '00111011', '00000000'],
  spirit: ['00000011', '00000111', '00001111', '00001311', '00011114', '00111111', '02111111', '02111111',
    '02111111', '00111111', '00121111', '00021121', '00020121', '00000020', '00000020', '00000000'],
  construct: ['00001111', '00001131', '00001111', '01111111', '11111111', '11211411', '11011111', '11011141',
    '11011111', '11011111', '12001111', '02001111', '00001101', '00011101', '00011101', '00111101'],
};

function enemySvg(e) {
  const f = factionOf(e.wave), r = rng32(FACTIONS.indexOf(f) * 100 + e.unit * 7 + 1);
  const [body, trim, eye] = f.pal, cells = new Array(256).fill(null);
  TEMPLATES[f.tpl].forEach((row, y) => {
    for (let x = 0; x < 8; x++) {
      const ch = row[x];
      const col = ch === '1' ? body : ch === '2' ? (r() < 0.55 ? trim : null) : ch === '3' ? eye : ch === '4' ? shade(body, 0.4) : null;
      if (!col) continue;
      const solid = ch === '1' || ch === '2';
      cells[y * 16 + x] = solid ? shade(col, y < 6 ? 1.15 : 1) : col;
      cells[y * 16 + 15 - x] = solid ? shade(col, 0.72) : col;
    }
  });
  return pixelSvg(cells, 16, 16);
}

const HERO_COLORS = { h: '#9a9ea6', d: '#17171b', v: '#7df9ff', c: '#4a2828', a: '#6e727a', g: '#8a7440', s: '#c9ced6', x: '#7df9ff', k: '#34343a' };
const HERO_MAP = [
  '................', '.....hhhh.......', '....hhhhhh....x.', '....hddddh...xs.', '....hhvvhh...xs.', '.....hhhh...xs..',
  '...cchhhhcc.xs..', '..ccaaaaaaccs...', '..ccaaaaaahgs...', '.ccca.aaaa.gg...', '.cc.a.aaaa......', '.cc..akkka......',
  '.c...aa.aa......', '.c.c.aa.aa......', '..c..aa.aa......', '....kkk.kkk.....'];
const HERO_SVG = pixelSvg(HERO_MAP.flatMap(row => [...row].map(ch => HERO_COLORS[ch] || null)), 16, 16);

// Ashen battlefield: dead trees, ruins, mud, and the only light there is.
function sceneSvg(zone) {
  const r = rng32(zone * 31 + 5), G = 27;
  let o = '', cr = '';
  const px = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  for (let i = 0; i < 8; i++) {
    const x = Math.floor(r() * 92), far = i % 2 ? '#1b1b1f' : '#232327';
    if (r() < 0.5) {
      const h = 6 + Math.floor(r() * 9);
      o += px(x, G - h, 1, h, far);
      for (let b = 0; b < 3; b++) {
        const by = G - h + 1 + Math.floor(r() * (h - 3)), dir = r() < 0.5 ? -1 : 1, len = 2 + Math.floor(r() * 3);
        for (let k = 1; k <= len; k++) o += px(x + dir * k, by - k, 1, 1, far);
      }
    } else {
      const w = 2 + Math.floor(r() * 3), h = 4 + Math.floor(r() * 8);
      o += px(x, G - h, w, h, far) + px(x, G - h - 1, 1, 1, far);
      if (r() < 0.5) o += px(x - 1, G - h + 2, w + 2, 1, far);
    }
  }
  o += px(0, G, 96, 13, '#211e1b') + px(0, G, 96, 1, '#2f2b26');
  for (let i = 0; i < 46; i++) o += px(Math.floor(r() * 95), G + 1 + Math.floor(r() * 12), 1 + Math.floor(r() * 3), 1, r() < 0.5 ? '#181614' : '#2b2723');
  for (let i = 0; i < 5; i++) o += px(Math.floor(r() * 94), G + 2 + Math.floor(r() * 10), 2, 1, '#6e695c');
  for (let i = 0; i < 3; i++) {
    const x = 6 + Math.floor(r() * 84), h = 3 + Math.floor(r() * 4);
    for (let k = 0; k < h; k++) cr += px(x, G - k, 1, 1, k > h - 2 ? '#eaffff' : '#5fd9e6');
    cr += px(x + 1, G - Math.floor(h / 2), 1, Math.floor(h / 2) + 1, '#3aa9b8') + px(x - 1, G - 1, 1, 2, '#3aa9b8');
  }
  return `<svg viewBox="0 0 96 40" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">${o}<g class="glow">${cr}</g></svg>`;
}

// ---------- static DOM ----------
const dom = {
  shards: $('#shards'), shardRate: $('#shardRate'), prisms: $('#prisms'), level: $('#level'), xpBar: $('#xpBar'),
  zone: $('#zoneName'), pips: $('#pips'), advance: $('#advance'), bossBar: $('#bossBar'),
  heroSprite: $('#heroSprite'), heroHp: $('#heroHp'), heroHpTxt: $('#heroHpTxt'),
  enemyUnit: $('#enemyUnit'), enemySprite: $('#enemySprite'), enemyName: $('#enemyName'), enemyHp: $('#enemyHp'), enemyHpTxt: $('#enemyHpTxt'),
  fx: $('#fx'), bg: $('#bg'), debris: $('#debris'), conds: $('#conds'), trait: $('#trait'), skills: $('#skills'), toasts: $('#toasts'), modal: $('#modal'), sheet: $('#modal .sheet'),
  gearBadge: $('#gearBadge'), shatterBadge: $('#shatterBadge'),
};
dom.heroSprite.innerHTML = HERO_SVG;
for (let i = 0; i < 10; i++) dom.pips.append(el('i', i === 9 ? 'boss' : ''));

let shownZone = 0;
let gearDirty = true, relicDirty = true, newItems = 0, activeTab = 'upgrades';

function toast(html) {
  const t = el('div', 'toast', html);
  dom.toasts.append(t);
  while (dom.toasts.children.length > 3) dom.toasts.firstChild.remove();
  setTimeout(() => t.remove(), 2600);
}

function modal(html, buttons = [{ label: 'OK' }]) {
  dom.sheet.innerHTML = html;
  const actions = el('div', 'actions');
  for (const b of buttons) {
    const btn = el('button', `btn ${b.cls || ''}`, b.label);
    btn.onclick = () => { if (!b.keep) closeModal(); b.fn?.(); };
    actions.append(btn);
  }
  dom.sheet.append(actions);
  dom.modal.classList.remove('hidden');
}
const closeModal = () => dom.modal.classList.add('hidden');
dom.modal.addEventListener('click', e => { if (e.target === dom.modal) closeModal(); });

function floatText(text, cls, side) {
  if (!game.s.settings.dmgNumbers || document.hidden) return;
  const d = el('div', `dmg ${cls}`);
  d.innerHTML = text;
  const enemy = side === 'enemy';
  d.style.left = `${(enemy ? 62 : 14) + Math.random() * 18}%`;
  d.style.top = `${30 + Math.random() * 30}%`;
  dom.fx.append(d);
  if (dom.fx.children.length > 14) dom.fx.firstChild.remove();
  setTimeout(() => d.remove(), 800);
}
function pulse(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

// ---------- game events ----------
function bind() {
  game.listener = (type, d) => {
    switch (type) {
      case 'hit':
        if (document.hidden) break;
        if (d.kind !== 'tap') pulse(dom.heroSprite, 'lunge');
        pulse(dom.enemySprite, 'hit');
        floatText(fmt(d.dmg) + (d.crit ? '!' : ''), d.kind === 'skill' ? 'skill' : d.crit ? 'crit' : '', 'enemy');
        break;
      case 'heroHit': pulse(dom.heroSprite, 'hurt'); floatText('-' + fmt(d.dmg), 'hero', 'hero'); break;
      case 'kill': floatText('+' + fmt(d.shards) + SH, 'coin', 'enemy'); scar(); break;
      case 'miss': if (!document.hidden) { pulse(dom.heroSprite, 'lunge'); floatText('miss', 'miss', 'enemy'); } break;
      case 'spawn': drawEnemy(); break;
      case 'drop': {
        const R = RARITIES[d.rarity];
        if (activeTab !== 'gear') newItems++;
        gearDirty = true;
        if (d.rarity >= 1) toast(`${em(SLOT_ICON[d.slot])} <span style="color:${R.color}">${d.name}</span> found`);
        break;
      }
      case 'level': toast(`${em('⬆️')} Level ${d}`); break;
      case 'unlock': toast(`${em(d.icon)} New skill: ${d.name}`); buildSkills(); break;
      case 'prestigeReady': toast(`${PR} Shatter is now available`); break;
      case 'retreat': toast(d === 'death' ? `${em('💀')} Defeated — falling back` : `${em('⏳')} Out of time — falling back`); break;
    }
  };
}

function drawEnemy() {
  const e = game.s.enemy;
  dom.enemySprite.innerHTML = enemySvg(e);
  setText(dom.trait, factionOf(e.wave).trait);
  if (zoneOf(e.wave) !== shownZone) { shownZone = zoneOf(e.wave); dom.bg.innerHTML = sceneSvg(shownZone); dom.debris.innerHTML = ''; }
  dom.enemyUnit.classList.toggle('boss', e.boss);
  pulse(dom.enemySprite, 'in');
  dom.enemySprite.classList.remove('hit');
  setText(dom.enemyName, e.name);
}

function scar() {
  if (document.hidden) return;
  const d = el('i', `scar s${Math.floor(Math.random() * 3)}`);
  d.style.left = `${50 + Math.random() * 44}%`;
  d.style.bottom = `${4 + Math.random() * 40}px`;
  dom.debris.append(d);
  if (dom.debris.children.length > 16) dom.debris.firstChild.remove();
}

// ---------- skills ----------
function buildSkills() {
  dom.skills.innerHTML = '';
  for (const sk of SKILLS) {
    const unlocked = game.skillUnlocked(sk.id);
    const b = el('button', `skill ${unlocked ? '' : 'locked'}`, unlocked
      ? `<span class="si">${sk.icon}</span>${sk.name}<i class="cool"></i>`
      : `${em('🔒')} Zone ${zoneOf(sk.unlock)}`);
    b.dataset.id = sk.id;
    if (unlocked) b.onclick = () => game.cast(sk.id);
    dom.skills.append(b);
  }
}

// ---------- upgrades tab ----------
const upRows = {};
function buildUpgrades() {
  const tab = $('#tab-upgrades');
  tab.innerHTML = '';
  const seg = el('div', 'seg');
  for (const a of [1, 10, 'max']) {
    const b = el('button', game.s.settings.buyAmount === a ? 'active' : '', a === 'max' ? 'Max' : `×${a}`);
    b.onclick = () => { game.s.settings.buyAmount = a; seg.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); };
    seg.append(b);
  }
  tab.append(seg);
  for (const u of UPGRADES) {
    const row = el('div', 'row', `<div class="ic">${u.icon}</div><div class="info"><div class="nm">${u.name}<small></small></div><div class="fx"></div></div>`);
    const btn = el('button', 'btn');
    btn.onclick = () => { game.buyUpgrade(u.id, game.s.settings.buyAmount); };
    row.append(btn);
    tab.append(row);
    upRows[u.id] = { lv: row.querySelector('small'), fx: row.querySelector('.fx'), btn, last: '' };
  }
}

function bulk(def, L, shards, amount) {
  let n = 0, cost = 0;
  const limit = amount === 'max' ? 1e4 : amount;
  while (n < limit && L + n < def.max) {
    const c = upgradeCost(def, L + n);
    if (amount === 'max' && cost + c > shards && n > 0) break;
    cost += c; n++;
    if (amount === 'max' && cost > shards) break;
  }
  return { n, cost };
}

function renderUpgrades() {
  const s = game.s;
  for (const u of UPGRADES) {
    const r = upRows[u.id], L = s.upgrades[u.id], maxed = L >= u.max;
    const { n, cost } = maxed ? { n: 0, cost: 0 } : bulk(u, L, s.shards, s.settings.buyAmount);
    const key = `${L}|${n}|${cost}|${s.shards >= cost}`;
    if (key === r.last) continue;
    r.last = key;
    r.lv.textContent = `Lv ${L}`;
    r.fx.innerHTML = maxed ? `${u.fx(L)} · MAX` : `${u.fx(L)} → <b>${u.fx(L + n)}</b>`;
    r.btn.innerHTML = maxed ? 'MAX' : `${fmt(cost)} ${SH}<small>+${n} level${n > 1 ? 's' : ''}</small>`;
    r.btn.disabled = maxed || s.shards < cost;
  }
}

// ---------- gear tab ----------
const statText = it => `+${pct(it.val)} ${STAT_LABEL[it.stat]}`;

function itemTile(it, slotName) {
  if (!it) return el('div', 'item empty', `${em(SLOT_ICON[slotName] || '')}${slotName ? `<em>${slotName}</em>` : ''}`);
  const t = el('button', 'item', `${em(SLOT_ICON[it.slot])}<small>+${pct(it.val)}</small>`);
  t.style.setProperty('--rc', RARITIES[it.rarity].color);
  return t;
}

function showItem(it, equipped) {
  const R = RARITIES[it.rarity], cur = game.s.gear[it.slot];
  let cmp = '';
  if (!equipped && cur) cmp = `<div class="line"><span>Equipped</span><span>${cur.name}: ${statText(cur)}</span></div>`;
  const html = `<h2 style="color:${R.color}">${em(SLOT_ICON[it.slot])} ${it.name}</h2>
    <p>${R.name} ${it.slot} · Zone ${it.zone}</p>
    <div class="line"><span>Bonus</span><b>${statText(it)}</b></div>${cmp}`;
  if (equipped) return modal(html, [{ label: 'Close', cls: 'ghost' }]);
  modal(html, [
    { label: `Salvage<small>+${fmt(it.sell * game.st.shardMult)} ${SH}</small>`, cls: 'ghost', fn: () => { game.salvage(it.id); gearDirty = true; } },
    { label: 'Equip', fn: () => { game.equip(it.id); gearDirty = true; } },
  ]);
}

function renderGear() {
  if (!gearDirty) return;
  gearDirty = false;
  const s = game.s, tab = $('#tab-gear');
  tab.innerHTML = '<h3>Equipped</h3>';
  const slots = el('div', 'slots');
  for (const slot of ['weapon', 'armor', 'charm']) {
    const it = s.gear[slot], tile = itemTile(it, slot);
    if (it) { tile.innerHTML += `<em>${STAT_LABEL[it.stat]}</em>`; tile.onclick = () => showItem(it, true); }
    slots.append(tile);
  }
  tab.append(slots);
  tab.append(el('h3', '', `Bag ${s.bag.length}/${BAG_SIZE}`));
  const tools = el('div', 'gear-tools', '<span>Auto-salvage</span>');
  const sel = el('select');
  sel.innerHTML = '<option value="0">Off</option>' + RARITIES.slice(0, 4).map((r, i) => `<option value="${i + 1}">${r.name} & below</option>`).join('');
  sel.value = s.autoSalvage;
  sel.onchange = () => { s.autoSalvage = +sel.value; game.salvageBelow(s.autoSalvage); gearDirty = true; };
  tools.append(sel);
  tab.append(tools);
  const bag = el('div', 'bag');
  const sorted = [...s.bag].sort((a, b) => b.rarity - a.rarity || b.val - a.val);
  for (const it of sorted) {
    const tile = itemTile(it);
    if (game.isUpgrade(it)) tile.append(el('span', 'up', '▲'));
    tile.onclick = () => showItem(it, false);
    bag.append(tile);
  }
  for (let i = s.bag.length; i < Math.max(10, Math.ceil(s.bag.length / 5) * 5); i++) bag.append(itemTile(null));
  tab.append(bag);
  if (!s.bag.length) { const hint = el('p', '', 'Enemies sometimes drop gear. Faction heroes always do. A full bag salvages new drops for shards.'); hint.style.marginTop = '10px'; tab.append(hint); }
}

// ---------- shatter tab ----------
const sh = {};
function buildShatter() {
  const tab = $('#tab-shatter');
  tab.innerHTML = `<div class="shatter-card"><div>Shatter the world to gain</div><div class="big"><span id="shGain">0</span> ${PR}</div>
    <p id="shInfo"></p><button id="shBtn" class="btn shard wide">Shatter</button></div>
    <p>Shattering resets shards, level, upgrades and your bag. Prisms, relics and equipped gear stay with you.</p><h3>Relics</h3>`;
  sh.gain = $('#shGain'); sh.info = $('#shInfo'); sh.btn = $('#shBtn'); sh.rows = {};
  sh.btn.onclick = () => {
    const gain = prismsFor(game.s.stats.runMaxWave);
    modal(`<h2>Shatter the world?</h2><p>You restart from Zone 1 and gain <b style="color:var(--prism)">${gain} ${PR}</b>. Equipped gear and relics are kept.</p>`, [
      { label: 'Not yet', cls: 'ghost' },
      { label: 'Shatter', cls: 'shard', fn: () => { const g = game.prestige(); gearDirty = relicDirty = true; buildSkills(); save(); toast(`${PR} +${g} prisms`); } },
    ]);
  };
  for (const r of RELICS) {
    const row = el('div', 'row', `<div class="ic">${r.icon}</div><div class="info"><div class="nm">${r.name}<small></small></div><div class="fx"></div></div>`);
    const btn = el('button', 'btn shard');
    btn.onclick = () => { if (game.buyRelic(r.id)) relicDirty = true; };
    row.append(btn);
    tab.append(row);
    sh.rows[r.id] = { lv: row.querySelector('small'), fx: row.querySelector('.fx'), btn };
  }
}

function renderShatter() {
  const s = game.s, gain = prismsFor(s.stats.runMaxWave);
  setText(sh.gain, String(gain));
  setText(sh.info, gain ? `Furthest this run: Zone ${zoneOf(s.stats.runMaxWave)}, wave ${s.stats.runMaxWave}` : `Reach wave ${PRESTIGE_WAVE} to shatter (now ${s.stats.runMaxWave})`);
  sh.btn.disabled = !gain;
  for (const r of RELICS) {
    const row = sh.rows[r.id], L = s.relics[r.id], maxed = L >= r.max, c = relicCost(r, L);
    row.btn.disabled = maxed || s.prisms < c;
    if (!relicDirty) continue;
    row.lv.textContent = r.max === 1 ? '' : `Lv ${L}`;
    row.fx.innerHTML = maxed ? `${r.fx(L)} · MAX` : `${r.fx(L)} → <b>${r.fx(L + 1)}</b>`;
    row.btn.innerHTML = maxed ? 'MAX' : `${fmt(c)} ${PR}`;
  }
  relicDirty = false;
}

// ---------- more tab ----------
const more = {};
function buildMore() {
  const tab = $('#tab-more'), s = game.s;
  tab.innerHTML = `<h3>Hero</h3><div class="stats" id="heroStats"></div>
    <h3>Journey</h3><div class="stats" id="runStats"></div><h3>Settings</h3>`;
  more.hero = $('#heroStats'); more.run = $('#runStats');
  const toggles = [['autoRetry', 'Retry bosses automatically', 'After falling back, push forward again after 20s'], ['dmgNumbers', 'Damage numbers', 'Floating combat text']];
  for (const [key, name, desc] of toggles) {
    const row = el('div', 'row toggle', `<div class="info"><div class="nm">${name}</div><div class="fx">${desc}</div></div>`);
    const b = el('button', 'chip');
    const paint = () => { b.textContent = s.settings[key] ? 'ON' : 'OFF'; b.className = `chip ${s.settings[key] ? 'on' : ''}`; };
    b.onclick = () => { s.settings[key] = !s.settings[key]; paint(); };
    paint(); row.append(b); tab.append(row);
  }
  const mk = (label, cls, fn) => { const b = el('button', `btn wide ${cls}`, label); b.style.marginBottom = '7px'; b.onclick = fn; tab.append(b); };
  mk('Export save', 'ghost', () => {
    const data = btoa(unescape(encodeURIComponent(game.serialize())));
    modal(`<h2>Export save</h2><p>Copy this text and keep it somewhere safe.</p><textarea readonly>${data}</textarea>`, [
      { label: 'Copy', keep: true, fn: () => navigator.clipboard?.writeText(data).then(() => toast('Copied'), () => toast('Select the text to copy it')) },
      { label: 'Close', cls: 'ghost' },
    ]);
  });
  mk('Import save', 'ghost', () => {
    modal('<h2>Import save</h2><p>Paste an exported save. This replaces your current progress.</p><textarea id="impTxt"></textarea>', [
      { label: 'Cancel', cls: 'ghost' },
      { label: 'Import', keep: true, fn: () => {
        try {
          const data = JSON.parse(decodeURIComponent(escape(atob($('#impTxt').value.trim()))));
          if (!data || typeof data.wave !== 'number') throw new Error('bad');
          restart(data); closeModal(); toast('Save imported');
        } catch { toast('That save text is not valid'); }
      } },
    ]);
  });
  mk('Reset all progress', 'danger', () => modal('<h2>Reset everything?</h2><p>This permanently deletes your save, including prisms and relics.</p>', [
    { label: 'Cancel', cls: 'ghost' }, { label: 'Delete save', cls: 'danger', fn: () => restart(null) },
  ]));
  const foot = el('p', '', 'Shardwake v0.1 · progress saves automatically on this device'); foot.style.textAlign = 'center'; tab.append(foot);
}

function renderMore() {
  const s = game.s, st = game.st;
  const grid = rows => rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  const h = grid([['Attack', fmt(st.atk)], ['Health', fmt(st.hp)], ['Attacks / sec', (st.aspd * (s.frenzy > 0 ? 2 : 1)).toFixed(2)],
    ['Crit chance', pct(st.crit)], ['Crit damage', pct(st.critDmg)], ['Shard bonus', '×' + st.shardMult.toFixed(2)], ['XP bonus', '×' + st.xpMult.toFixed(2)], ['Drop chance', pct(st.drop)]]);
  if (more.hero.innerHTML !== h) more.hero.innerHTML = h;
  const r = grid([['Furthest wave ever', s.stats.maxWave], ['Furthest this run', s.stats.runMaxWave], ['Enemies slain', fmt(s.stats.kills)],
    ['Shatters', s.stats.prestiges], ['Prisms earned', fmt(s.stats.totalPrisms)], ['This run', fmtTime(s.stats.runTime)], ['Time played', fmtTime(s.stats.playTime)]]);
  if (more.run.innerHTML !== r) more.run.innerHTML = r;
}

// ---------- frame render ----------
function render() {
  const s = game.s, st = game.st, e = s.enemy;
  setText(dom.shards, fmt(s.shards));
  setText(dom.shardRate, s.rates.shards ? `${fmt(s.rates.shards)}/s` : '');
  setText(dom.prisms, fmt(s.prisms));
  setText(dom.level, String(s.level));
  dom.xpBar.style.width = `${Math.min(100, (s.xp / xpNeed(s.level)) * 100)}%`;
  setText(dom.zone, `${zoneOf(s.wave)} · ${zoneName(s.wave)}`);
  const pos = (s.wave - 1) % 10;
  [...dom.pips.children].forEach((p, i) => { p.classList.toggle('done', i < pos); p.classList.toggle('cur', i === pos); });
  const adv = s.autoAdvance ? '▶ Advancing' : s.retryT > 0 && s.settings.autoRetry ? `⏸ Farming · ${Math.ceil(s.retryT)}s` : '⏸ Farming';
  setText(dom.advance, adv);
  dom.advance.className = `chip ${s.autoAdvance ? 'on' : 'off'}`;

  dom.bossBar.classList.toggle('hidden', !e.boss);
  if (e.boss) { dom.bossBar.firstElementChild.style.width = `${(s.bossT / st.bossTime) * 100}%`; setText(dom.bossBar.lastElementChild, `${Math.max(0, s.bossT).toFixed(1)}s`); }
  dom.heroHp.style.width = `${Math.max(0, (s.hp / st.hp) * 100)}%`;
  setText(dom.heroHpTxt, `${fmt(Math.max(0, s.hp))} / ${fmt(st.hp)}`);
  dom.enemyHp.style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
  setText(dom.enemyHpTxt, fmt(Math.max(0, e.hp)));
  dom.heroSprite.classList.toggle('frenzy', s.frenzy > 0);
  setText(dom.conds, Object.keys(CONDS).filter(k => s.cond[k] > 0).map(k => CONDS[k]).join(' · '));

  for (const b of dom.skills.children) {
    const cool = b.querySelector('.cool');
    if (!cool) continue;
    const sk = SKILLS.find(k => k.id === b.dataset.id), left = s.cd[sk.id];
    cool.style.transform = `scaleY(${left / sk.cd})`;
    b.classList.toggle('ready', left <= 0);
  }

  if (activeTab === 'upgrades') renderUpgrades();
  else if (activeTab === 'gear') renderGear();
  else if (activeTab === 'shatter') renderShatter();
  else renderMore();

  dom.gearBadge.classList.toggle('hidden', !newItems);
  if (newItems) setText(dom.gearBadge, String(newItems));
  const canRelic = RELICS.some(r => s.relics[r.id] < r.max && s.prisms >= relicCost(r, s.relics[r.id]));
  dom.shatterBadge.classList.toggle('hidden', !(canRelic || (!s.stats.prestiges && prismsFor(s.stats.runMaxWave) > 0)));
  requestAnimationFrame(render);
}

// ---------- input ----------
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => {
  activeTab = b.dataset.tab;
  document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === `tab-${activeTab}`));
  if (activeTab === 'gear') { newItems = 0; gearDirty = true; }
  if (activeTab === 'shatter') relicDirty = true;
}));
dom.advance.onclick = () => game.toggleAdvance();
dom.enemyUnit.addEventListener('pointerdown', () => game.tap());

// ---------- lifecycle ----------
function buildAll() {
  shownZone = 0;
  bind(); buildSkills(); buildUpgrades(); buildShatter(); buildMore(); drawEnemy();
  gearDirty = relicDirty = true; newItems = 0;
}

function restart(data) {
  game = new Game(data);
  buildAll(); save();
}

function offline(seconds) {
  const r = game.applyOffline(seconds);
  if (r.shards <= 0 && !r.levels) return;
  modal(`<h2>${em('🌙')} Welcome back</h2><p>You were away for ${fmtTime(r.seconds)}${r.capped ? ` (gains cap at ${fmtTime(r.counted)})` : ''}. Your hero kept fighting at ${pct(game.st.offline)} efficiency.</p>
    <div class="line"><span>Shards</span><b>+${fmt(r.shards)} ${SH}</b></div>${r.levels ? `<div class="line"><span>Levels</span><b>+${r.levels}</b></div>` : ''}`, [{ label: 'Collect' }]);
}

buildAll();
const away = (Date.now() - game.s.lastSeen) / 1000;
if (away > 60) offline(away);

let last = Date.now();
setInterval(() => {
  const now = Date.now(), dt = (now - last) / 1000;
  last = now;
  if (dt > 15) offline(dt); else if (dt > 0) game.update(dt);
}, 50);
setInterval(save, 10000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
requestAnimationFrame(render);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__game = () => game;
