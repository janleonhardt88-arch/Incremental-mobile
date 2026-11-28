import {
  Game, SAVE_KEY, BAG_SIZE, PRESTIGE_WAVE, UPGRADES, RELICS, SKILLS, RARITIES, STAT_LABEL,
  CONDS, HEROES, BOONS, AFFIXES, TROPHIES, MASTERY, FACTIONS, masteryTier, recruitCost, factionOf, fmt, fmtTime, upgradeCost, relicCost, xpNeed, prismsFor, zoneName, zoneOf,
} from './game.js';
import { ART } from './art.js';

const $ = q => document.querySelector(q);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const setText = (node, t) => { if (node.textContent !== t) node.textContent = t; };
const pct = v => `${Math.round(v * 100)}%`;

function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
let game = new Game(loadSave());
const save = () => { try { localStorage.setItem(SAVE_KEY, game.serialize()); } catch { /* storage unavailable */ } };

// ---------- sprites (real Shardrealms art, imported by tools/import-art.cjs) ----------
const SH = '<i class="cur"></i>', PR = '<i class="cur pr"></i>';
const em = x => `<span class="em">${x}</span>`;
function rng32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Game icons standing in for upgrades, relics and skills.
const ICON = {
  weapon: 'w1', armor: 'a1', haste: 'spell_sky', crit: 'spell_mrk', critdmg: 'spell_eis', greed: 'harv',
  might: 'w2', vitality: 'a2', fortune: 'spell_gil', insight: 'spell_geb', luck: 'spell_dor', hourglass: 'spell_kla', dreamer: 'spell_grt', reflex: 'spell_glu',
  strike: 'spell_ech', mend: 'spell_hai', frenzy: 'spell_pak',
  keen: 'w1', stout: 'a1', swift: 'spell_sky', deadly: 'spell_mrk', cruel: 'spell_eis', greedy: 'harv', wise: 'spell_geb', leech: 'spell_pak', thorns: 'spell_dor',
  execute: 'spell_ech', giant: 'w2', tapper: 'spell_glu', echo: 'spell_gil', scavenger: 'spell_grt', ward: 'a2', momentum: 'spell_nag', timekeeper: 'spell_kla', ambush: 'spell_seu',
};
const ic = id => (id === 'charm' ? '<img class="pic sq" src="art/bg/crystal1.png" alt="">' : `<img class="pic" src="art/ic/${ICON[id]}.png" alt="">`);

// A sprite is one strip of frames; the element shows one frame and is scaled as a whole so pixels stay crisp.
const small = matchMedia('(max-height: 640px)');
function setSprite(box, file, a) {
  const s = box.firstElementChild || box.appendChild(el('i', 'spr'));
  clearInterval(s._t);
  s._a = a;
  s.style.cssText = `width:${a.w}px;height:${a.h}px;background-image:url(art/u/${file}.png);--k:${a.k * (small.matches ? 0.8 : 1)}`;
  return s;
}
// Fetch a zone's four sprites up front, so a new enemy never appears as an empty spot while its image loads.
const preload = fid => { for (let i = 0; i < 4; i++) new Image().src = `art/u/${fid}_${i}.png`; };
const showFrame = (s, i) => { s.style.backgroundPositionX = `${-i * s._a.w}px`; };
function play(s, frames, ms, hold) {
  clearInterval(s._t);
  let i = 0;
  showFrame(s, frames[0]);
  s._t = setInterval(() => {
    if (++i < frames.length) return showFrame(s, frames[i]);
    clearInterval(s._t);
    if (!hold) showFrame(s, 0);
  }, ms);
}
const range = (from, n) => Array.from({ length: n }, (_, i) => from + i);
function attack(box) {
  const s = box.firstElementChild, a = s?._a;
  if (!a || document.hidden) return;
  const frames = range(1 + (a.walk || 0), a.atk);
  play(s, [...frames, frames[frames.length - 1]], 90);
}

// Ashen battlefield seen from above: real ground, dead trees, ruins, bones, and crystals as the only light.
const FAR = ['dead1', 'dead2', 'dead3', 'ruin1', 'ruin2', 'ruin3', 'rock2', 'rock3', 'carcass', 'dead1', 'dead3'];
const NEAR = ['bones1', 'bones2', 'stones', 'stump', 'rock1'];
function buildScene(zone) {
  const r = rng32(zone * 31 + 5), items = [];
  const put = (name, x, bottom, cls = '') => items.push({ bottom, html: `<img class="${cls}" src="art/bg/${name}.png" alt="" style="left:${x}%;bottom:${bottom}%;width:${ART.props[name][0]}px">` });
  const used = new Set();
  for (let i = 0; i < 5; i++) {
    let name; do name = FAR[Math.floor(r() * FAR.length)]; while (used.has(name));
    used.add(name);
    put(name, 4 + i * 19 + r() * 10, 60 + r() * 16);
  }
  // the fighters stand left and right, so loose debris and the crystals keep to the middle and the far edge
  for (let i = 0; i < 4; i++) put(NEAR[Math.floor(r() * NEAR.length)], 38 + r() * 24, 3 + r() * 40);
  put('crystal1', 42 + r() * 16, 28 + r() * 24, 'glow');
  put('crystal2', 10 + r() * 80, 66 + r() * 10, 'glow');
  items.sort((a, b) => b.bottom - a.bottom);
  dom.bg.style.backgroundImage = `url(art/bg/ground${zone % 4}.png)`;
  dom.bg.innerHTML = items.map(i => i.html).join('');
}

// ---------- static DOM ----------
const dom = {
  shards: $('#shards'), shardRate: $('#shardRate'), prisms: $('#prisms'), level: $('#level'), xpBar: $('#xpBar'),
  zone: $('#zoneName'), pips: $('#pips'), advance: $('#advance'), bossBar: $('#bossBar'),
  heroSprite: $('#heroSprite'), heroHp: $('#heroHp'), heroHpTxt: $('#heroHpTxt'),
  enemyUnit: $('#enemyUnit'), enemySprite: $('#enemySprite'), enemyName: $('#enemyName'), enemyHp: $('#enemyHp'), enemyHpTxt: $('#enemyHpTxt'), emblem: $('#emblem'),
  fx: $('#fx'), bg: $('#bg'), debris: $('#debris'), conds: $('#conds'), trait: $('#trait'), skills: $('#skills'), toasts: $('#toasts'), modal: $('#modal'), sheet: $('#modal .sheet'),
  gearBadge: $('#gearBadge'), shatterBadge: $('#shatterBadge'), heroBadge: $('#heroBadge'), boonBtn: $('#boonBtn'), navHero: $('#navHero'),
};
const emb = id => `<img class="emblem" src="art/em/${id}.png" alt="">`;
function drawHero() {
  setSprite(dom.heroSprite, `h_${game.s.hero}`, ART.heroes[game.s.hero]);
  dom.navHero.src = `art/em/${game.s.hero}.png`;
}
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
        if (d.kind !== 'tap') { pulse(dom.heroSprite, 'lunge'); attack(dom.heroSprite); }
        pulse(dom.enemySprite, 'hit');
        floatText(fmt(d.dmg) + (d.crit ? '!' : ''), d.kind === 'skill' ? 'skill' : d.crit ? 'crit' : '', 'enemy');
        break;
      case 'heroHit': attack(dom.enemySprite); pulse(dom.heroSprite, 'hurt'); floatText('-' + fmt(d.dmg), 'hero', 'hero'); break;
      case 'kill': floatText('+' + fmt(d.shards) + SH, 'coin', 'enemy'); scar(); break;
      case 'miss': if (!document.hidden) { pulse(dom.heroSprite, 'lunge'); attack(dom.heroSprite); floatText('miss', 'miss', 'enemy'); } break;
      case 'spawn': drawEnemy(); break;
      case 'block': floatText('blocked', 'miss', 'hero'); break;
      case 'revive': toast(`${emb(game.s.hero)} Risen again`); break;
      case 'heroMet': toast(`${emb(FACTIONS.find(f => f.name === d.faction).id)} ${d.name} can now be recruited`); break;
      case 'mastery': toast(`${emb(d.faction.id)} ${d.faction.name}: mastery ${d.tier}`); break;
      case 'trophy': toast(`${PR} Trophy: ${d.name} · +${d.prisms}`); break;
      case 'boon': toast('A boon awaits your choice'); break;
      case 'drop': {
        const R = RARITIES[d.rarity];
        if (activeTab !== 'gear') newItems++;
        gearDirty = true;
        if (d.rarity >= 1) toast(`${ic(d.slot)} <span style="color:${R.color}">${d.name}</span> found`);
        break;
      }
      case 'level': toast(`${em('⬆️')} Level ${d}`); break;
      case 'unlock': toast(`${ic(d.id)} New skill: ${d.name}`); buildSkills(); break;
      case 'prestigeReady': toast(`${PR} Shatter is now available`); break;
      case 'retreat': toast(d === 'death' ? `${em('💀')} Defeated — falling back` : `${em('⏳')} Out of time — falling back`); break;
    }
  };
}

function drawEnemy() {
  const e = game.s.enemy;
  const f = factionOf(e.wave);
  setSprite(dom.enemySprite, `${f.id}_${e.unit}`, ART.factions[f.id].units[e.unit]);
  setText(dom.trait, e.elite ? AFFIXES[e.elite] : f.trait);
  dom.enemyUnit.classList.toggle('elite', !!e.elite);
  if (zoneOf(e.wave) !== shownZone) { shownZone = zoneOf(e.wave); buildScene(shownZone); dom.debris.innerHTML = ''; dom.emblem.src = `art/em/${f.id}.png`; preload(f.id); }
  dom.enemyUnit.classList.toggle('boss', e.boss);
  pulse(dom.enemySprite, 'in');
  dom.enemySprite.classList.remove('hit');
  setText(dom.enemyName, e.name);
}

function scar() {
  const live = dom.enemySprite.firstElementChild, a = live?._a;
  if (!a || document.hidden) return;
  const r = live.getBoundingClientRect(), box = dom.debris.getBoundingClientRect();
  const x = r.left - box.left + r.width / 2, bottom = box.bottom - r.bottom;
  const c = el('i', 'spr corpse');
  c._a = a;
  c.style.cssText = live.style.cssText + `;left:${x}px;bottom:${bottom}px`;
  dom.debris.append(c);
  play(c, range(1 + a.atk, a.die), 110, true);
  setTimeout(() => c.classList.add('gone'), 700);
  setTimeout(() => c.remove(), 1700);
  const m = el('i', 'rem');
  m.style.cssText = `left:${x - 32 + (Math.random() - 0.5) * 50}px;bottom:${bottom - 6 + Math.random() * 22}px;background-image:url(art/bg/remains_${ART.factions[factionOf(game.s.enemy.wave).id].remains}.png);background-position-x:${-64 * Math.floor(Math.random() * 5)}px`;
  dom.debris.prepend(m);
  if (dom.debris.querySelectorAll('.rem').length > 14) dom.debris.querySelector('.rem:last-of-type')?.remove();
}

// ---------- skills ----------
function buildSkills() {
  dom.skills.innerHTML = '';
  for (const sk of SKILLS) {
    const unlocked = game.skillUnlocked(sk.id);
    const b = el('button', `skill ${unlocked ? '' : 'locked'}`, unlocked
      ? `<span class="si">${ic(sk.id)}</span>${sk.name}<i class="cool"></i>`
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
    const row = el('div', 'row', `<div class="ic">${ic(u.id)}</div><div class="info"><div class="nm">${u.name}<small></small></div><div class="fx"></div></div>`);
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
const pc = v => (v < 0.1 ? `${(v * 100).toFixed(1)}%` : pct(v));
const statText = it => `+${pc(it.val)} ${STAT_LABEL[it.stat]}` + (it.stat2 ? `<br>+${pc(it.val2)} ${STAT_LABEL[it.stat2]}` : '');

function itemTile(it, slotName) {
  if (!it) return el('div', 'item empty', `${slotName ? ic(slotName) : ''}${slotName ? `<em>${slotName}</em>` : ''}`);
  const t = el('button', 'item', `${ic(it.slot)}<small>+${pct(it.val)}</small>`);
  t.style.setProperty('--rc', RARITIES[it.rarity].color);
  return t;
}

function showItem(it, equipped) {
  const R = RARITIES[it.rarity], cur = game.s.gear[it.slot];
  let cmp = '';
  if (!equipped && cur) cmp = `<div class="line"><span>Equipped</span><span>${cur.name}<br>${statText(cur)}</span></div>`;
  const html = `<h2 style="color:${R.color}">${ic(it.slot)} ${it.name}</h2>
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
    <p>Shattering resets shards, level, upgrades, boons and your bag. Prisms, relics, equipped gear, heroes and renown stay with you, and you may send another hero.</p><h3>Relics</h3>`;
  sh.gain = $('#shGain'); sh.info = $('#shInfo'); sh.btn = $('#shBtn'); sh.rows = {};
  sh.btn.onclick = () => {
    const gain = prismsFor(game.s.stats.runMaxWave);
    let next = game.s.hero;
    modal(`<h2>Shatter the world?</h2><p>You restart from Zone 1 and gain <b style="color:var(--prism)">${gain} ${PR}</b>. Equipped gear, relics, heroes and renown are kept; boons are lost.</p><h3>Who leads the next run?</h3><div class="pick" id="heroPick"></div><p id="heroPickTxt"></p>`, [
      { label: 'Not yet', cls: 'ghost' },
      { label: 'Shatter', cls: 'shard', fn: () => { const g = game.prestige(next); gearDirty = relicDirty = true; drawHero(); buildSkills(); save(); toast(`${PR} +${g} prisms`); } },
    ]);
    const paint = () => {
      $('#heroPick').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === next));
      $('#heroPickTxt').innerHTML = `<b>${HEROES[next].name}</b> · ${HEROES[next].title}: ${HEROES[next].desc}`;
    };
    for (const id of game.s.heroes) { const b = el('button', '', emb(id)); b.dataset.id = id; b.onclick = () => { next = id; paint(); }; $('#heroPick').append(b); }
    paint();
  };
  for (const r of RELICS) {
    const row = el('div', 'row', `<div class="ic">${ic(r.id)}</div><div class="info"><div class="nm">${r.name}<small></small></div><div class="fx"></div></div>`);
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

// ---------- hero tab: the hero of this run, boons, the roster, mastery, trophies ----------
function chooseBoon() {
  const offer = game.boonOffer();
  if (!offer) return;
  modal('<h2>Choose a boon</h2><p>Spoils of a fallen faction hero. It lasts until you shatter the world.</p>', [{ label: 'Later', cls: 'ghost' }]);
  for (const b of offer) {
    const have = game.s.boons[b.id] || 0;
    const row = el('button', 'row boon', `<div class="ic">${ic(b.id)}</div><div class="info"><div class="nm">${b.name}${have ? `<small>×${have} → ×${have + 1}</small>` : ''}</div><div class="fx">${b.desc}</div></div>`);
    row.onclick = () => { game.pickBoon(b.id); closeModal(); if (game.s.pendingBoons) chooseBoon(); };
    dom.sheet.insertBefore(row, dom.sheet.lastElementChild);
  }
}

let heroKey = '';
function renderHero() {
  const s = game.s, cost = recruitCost(s);
  const key = JSON.stringify([s.hero, s.heroes, s.met, s.boons, s.pendingBoons, s.prisms >= cost, s.best, s.trophies, FACTIONS.map(f => masteryTier(s.fkills[f.id] || 0)), Math.floor(s.stats.playTime / 5)]);
  if (key === heroKey) return;
  heroKey = key;
  const tab = $('#tab-hero'), h = HEROES[s.hero], top = $('#panel').scrollTop;
  tab.innerHTML = `<div class="row herocard">${emb(s.hero)}<div class="info"><div class="nm">${h.name}<small>${h.faction}</small></div><div class="fx"><b>${h.title}</b> · ${h.desc}</div></div></div>
    <div class="line"><span>Renown ${game.st.renown}</span><b>+${game.st.renown * 2}% damage and health</b></div>
    <p>Every 10 waves of each hero's best run is one renown, so every hero you take far makes all of them stronger.</p>
    <h3>Boons of this run</h3>`;
  const mine = BOONS.filter(b => s.boons[b.id]);
  if (s.pendingBoons) { const b = el('button', 'btn shard wide', 'Choose a boon'); b.onclick = chooseBoon; b.style.marginBottom = '7px'; tab.append(b); }
  for (const b of mine) tab.append(el('div', 'row', `<div class="ic">${ic(b.id)}</div><div class="info"><div class="nm">${b.name}<small>×${s.boons[b.id]}</small></div><div class="fx">${b.desc}</div></div>`));
  if (!mine.length && !s.pendingBoons) tab.append(el('p', '', 'Each faction hero you defeat for the first time in a run lets you choose one of three boons.'));

  tab.append(el('h3', '', `Heroes ${s.heroes.length}/${FACTIONS.length}`));
  tab.append(el('p', '', 'Defeat a faction hero, then win them over with prisms. You choose who leads when you shatter the world.'));
  for (const f of FACTIONS) {
    const d = HEROES[f.id], own = s.heroes.includes(f.id), met = s.met.includes(f.id);
    const row = el('div', `row ${own ? '' : 'dimmed'}`, `${emb(f.id)}<div class="info"><div class="nm">${own || met ? d.name : '???'}<small>${f.name}</small></div><div class="fx">${own || met ? `<b>${d.title}</b> · ${d.desc}` : 'Defeat the hero of this faction first'}</div></div>`);
    if (own) row.append(el('span', 'tag', f.id === s.hero ? 'Leading' : s.best[f.id] ? `Wave ${s.best[f.id]}` : 'Ready'));
    else if (met) { const b = el('button', 'btn shard', `${fmt(cost)} ${PR}`); b.disabled = s.prisms < cost; b.onclick = () => { if (game.recruit(f.id)) toast(`${emb(f.id)} ${d.name} joins you`); }; row.append(b); }
    tab.append(row);
  }

  tab.append(el('h3', '', 'Mastery'));
  tab.append(el('p', '', 'Kills against a faction raise your mastery: +5% damage against it and +5% spoils from it per level.'));
  const grid = el('div', 'mastery');
  for (const f of FACTIONS) {
    const n = s.fkills[f.id] || 0, t = masteryTier(n);
    grid.append(el('div', n ? '' : 'dimmed', `${emb(f.id)}<b>${t}</b><small>${t < MASTERY.length ? `${fmt(n)}/${fmt(MASTERY[t])}` : 'max'}</small>`));
  }
  tab.append(grid);

  tab.append(el('h3', '', `Trophies ${Object.keys(s.trophies).length}/${TROPHIES.length}`));
  for (const t of TROPHIES) tab.append(el('div', `row ${s.trophies[t.id] ? 'done' : 'dimmed'}`, `<div class="info"><div class="nm">${t.name}</div><div class="fx">${t.desc}</div></div><span class="tag">${s.trophies[t.id] ? 'Done' : `+${t.prisms} ${PR}`}</span>`));
  $('#panel').scrollTop = top;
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
  const foot = el('p', 'foot', '<img src="art/ui/logo.png" alt="Shardrealms"><br>Shardwake v0.1 · progress saves automatically on this device'); foot.style.textAlign = 'center'; tab.append(foot);
}

function renderMore() {
  const s = game.s, st = game.st;
  const grid = rows => rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  const h = grid([['Attack', fmt(st.atk)], ['Health', fmt(st.hp)], ['Attacks / sec', (st.aspd * (s.frenzy > 0 ? 2 : 1)).toFixed(2)],
    ['Crit chance', pct(st.crit)], ['Crit damage', pct(st.critDmg)], ['Shard bonus', '×' + st.shardMult.toFixed(2)], ['XP bonus', '×' + st.xpMult.toFixed(2)], ['Drop chance', pct(st.drop)], ['Blows avoided', pct(st.avoid)], ['Renown', `${st.renown} · +${st.renown * 2}%`]]);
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
    cool.style.transform = `scaleY(${Math.min(1, left / (sk.cd * st.cdr))})`;
    b.classList.toggle('ready', left <= 0);
  }

  if (activeTab === 'upgrades') renderUpgrades();
  else if (activeTab === 'gear') renderGear();
  else if (activeTab === 'shatter') renderShatter();
  else if (activeTab === 'hero') renderHero();
  else renderMore();

  dom.boonBtn.classList.toggle('hidden', !s.pendingBoons);
  if (s.pendingBoons) setText(dom.boonBtn, s.pendingBoons > 1 ? `Choose a boon (${s.pendingBoons})` : 'Choose a boon');
  const canRecruit = s.met.some(id => !s.heroes.includes(id)) && s.prisms >= recruitCost(s);
  dom.heroBadge.classList.toggle('hidden', !(s.pendingBoons || canRecruit));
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
dom.boonBtn.onclick = chooseBoon;
dom.enemyUnit.addEventListener('pointerdown', () => game.tap());

// ---------- lifecycle ----------
function buildAll() {
  shownZone = 0;
  heroKey = '';
  bind(); drawHero(); buildSkills(); buildUpgrades(); buildShatter(); buildMore(); drawEnemy();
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
