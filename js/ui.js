import {
  Game, SAVE_KEY, BAG_SIZE, PRESTIGE_WAVE, TIER_SIZE, UPGRADES, RELICS, SKILLS, RARITIES, STAT_LABEL,
  CONDS, HEROES, BOONS, STANCES, WINDUP_SECONDS, BOSS_MOVES, MOVE_TEXT, SETS, SLOTS, OATHS, OATH_WAVE, setCounts, AFFIXES, TROPHIES, MASTERY, FACTIONS, masteryTier, recruitCost, factionOf, fmt, fmtTime, upgradeCost, relicCost, xpNeed, prismsFor, zoneName, zoneOf,
} from './game.js';
import { syncAudio, sfx, spoils, bossSilence, shatterSound } from './audio.js';
import { landscapes } from './landscape.js';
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
// Game icons standing in for upgrades, relics and skills.
const ICON = {
  weapon: 'w1', armor: 'a1', haste: 'spell_sky', crit: 'spell_mrk', critdmg: 'spell_eis', greed: 'harv',
  might: 'w2', vitality: 'a2', fortune: 'spell_gil', insight: 'spell_geb', luck: 'spell_dor', hourglass: 'spell_kla', dreamer: 'spell_grt', reflex: 'spell_glu',
  strike: 'spell_ech', mend: 'spell_hai', frenzy: 'spell_pak',
  brace: 'a2', harvest: 'harv', sunder: 'spell_seu', veins: 'harv',
  keen: 'w1', stout: 'a1', swift: 'spell_sky', deadly: 'spell_mrk', cruel: 'spell_eis', greedy: 'harv', wise: 'spell_geb', leech: 'spell_pak', thorns: 'spell_dor',
  execute: 'spell_ech', giant: 'w2', tapper: 'spell_glu', echo: 'spell_gil', scavenger: 'spell_grt', ward: 'a2', momentum: 'spell_nag', timekeeper: 'spell_kla', ambush: 'spell_seu',
};
const ic = id => (id === 'charm' ? '<img class="pic sq" src="art/bg/crystal1.png" alt="">' : `<img class="pic" src="art/ic/${ICON[id]}.png" alt="">`);

// A sprite is one strip of frames; the element shows one frame and is scaled as a whole so pixels stay crisp.
const small = matchMedia('(max-height: 640px)');
function setSprite(box, file, a) {
  const s = box.firstElementChild || box.appendChild(el('i', 'spr'));
  clearInterval(s._t);
  clearTimeout(s._rest);
  box._swing?.cancel();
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
// Damage resolves immediately in Game. Only the presentation waits for the blade.
// A killing blow keeps its target until contact, even though Game spawns synchronously.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let finisher = null;
function swing(box, delay, hold) {
  const sprite = box.firstElementChild, a = sprite._a, first = 1 + (a.walk || 0);
  clearInterval(sprite._t);
  clearTimeout(sprite._rest);
  const frames = range(first, a.atk);
  play(sprite, frames, delay / (frames.length - 1), true);
  sprite._rest = setTimeout(() => { clearInterval(sprite._t); showFrame(sprite, 0); }, delay + hold + 60);
  const sign = box === dom.heroSprite ? 1 : -1;
  const reach = `translate(${sign * 19}px,${-sign * 5}px)`, duration = delay + hold + 105;
  box._swing?.cancel();
  box._swing = box.animate([
    { transform: 'none' }, { transform: `translateX(${-sign * 4}px)`, offset: delay * .55 / duration },
    { transform: reach, offset: delay / duration }, { transform: reach, offset: (delay + hold) / duration },
    { transform: 'none' },
  ], { duration, easing: 'steps(12)' });
}

function strike(d, incoming = false) {
  if (document.hidden) return;
  if (finisher && !incoming) finisher.finish();
  const enemy = game.s.enemy, target = incoming ? dom.heroSprite : dom.enemySprite;
  const tap = d.kind === 'tap', skill = d.kind === 'skill';
  const delay = reduced.matches ? 0 : tap ? 20 : 100, hold = d.crit && !reduced.matches ? 75 : 0;
  if (delay && !tap && !finisher) swing(incoming ? dom.enemySprite : dom.heroSprite, delay, hold);
  const blow = { finish, enemy };
  if (!incoming && enemy.hp <= 0) finisher = blow;
  function valid() { return !document.hidden && (enemy === game.s.enemy || finisher === blow); }
  function finish() {
    if (blow.done) return;
    blow.done = true;
    if (valid() && !d.miss) {
      if (incoming) pulse(target, 'hurt');
      else {
        target.classList.remove('in', 'hit', 'stagger');
        pulse(target, d.crit ? 'stagger' : 'hit');
        if (d.crit && !reduced.matches) sparks(target);
        fx(skill ? `burst_${game.s.hero}` : 'slash', target, skill || d.crit ? 2.8 : 1.6);
      }
    }
    if (finisher === blow) {
      finisher = null;
      reward(blow.kill, enemy.wave);
      drawEnemy();
    }
  }
  setTimeout(() => {
    if (blow.done || !valid()) return finish();
    if (d.miss) floatText('miss', 'miss', 'enemy');
    else if (incoming) { sfx('w_maul1', .17); floatText('-' + fmt(d.dmg), 'hero', 'hero'); }
    else {
      if (skill) sfx('w_zap1', .34);
      else sfx(d.crit ? 'w_smash1' : `w_blade${1 + Math.floor(Math.random()*3)}`, d.crit ? .33 : tap ? .07 : .14);
      floatText(fmt(d.dmg) + (d.crit ? '!' : ''), skill ? 'skill' : d.crit ? 'crit' : '', 'enemy');
    }
    if (hold) setTimeout(finish, hold); else finish();
  }, delay);
}

function sparks(target) {
  const r = target.getBoundingClientRect(), scene = dom.fx.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    const spark = el('i', 'fragment spark');
    spark.style.cssText = `left:${r.left-scene.left+r.width*.45}px;top:${r.top-scene.top+r.height*.54}px;
      --dx:${(i-2.5)*15}px;--dy:${-20-Math.random()*26}px;--turn:${i*22}deg`;
    dom.fx.append(spark);
    setTimeout(() => spark.remove(), 390);
  }
}

function reward(d, wave) {
  if (document.hidden) return;
  floatText('+' + fmt(d.shards) + SH, 'coin', 'enemy');
  scar(wave);
  if (!d.boss) spoils();
  if (d.boss) { fx('boom', dom.enemySprite, 2); sfx('hr_fallfoe', .4); sfx('h_boom1', .3); }
}

function buildScene(id) {
  const [tile, haze, props] = landscapes[id];
  dom.bg.style.backgroundImage = `url(art/bg/ground${tile}.png)`;
  dom.bg.style.setProperty('--haze', haze);
  dom.bg.innerHTML = [...props].sort((a,b) => b[2] - a[2]).map(([name,x,y,w]) =>
    `<img class="${name.startsWith('crystal') ? 'glow' : ''}" src="art/bg/${name}.png" alt="" style="left:${x}%;bottom:${y}%;width:${w}%">`
  ).join('');
  // Leave the original diorama underneath until the painted arena is decoded.
  const arena = new Image();
  arena.className = 'arena';
  arena.alt = '';
  arena.onload = () => {
    if (dom.bg.dataset.faction === id) dom.bg.replaceChildren(arena);
  };
  dom.bg.dataset.faction = id;
  arena.src = `art/arena/${id}.png`;
}

// Effects from the game: a strip of frames played once over a fighter.
function fx(name, box, scale = 2) {
  if (document.hidden || !game.s.settings.dmgNumbers) return;
  const [w, h, n] = ART.fx[name], r = box.getBoundingClientRect(), o = dom.fx.getBoundingClientRect();
  const s = el('i', 'fxs');
  s.style.cssText = `width:${w}px;height:${h}px;left:${r.left - o.left + r.width / 2 - w / 2}px;top:${r.top - o.top + r.height * 0.6 - h / 2}px;background-image:url(art/fx/${name}.png);--k:${scale}`;
  dom.fx.append(s);
  let i = 0;
  const t = setInterval(() => { if (++i >= n) { clearInterval(t); s.remove(); } else s.style.backgroundPositionX = `${-i * w}px`; }, 55);
}

// Mobile browsers require the first audio context to be opened by user input.
const unlockAudio = () => syncAudio(game.s.settings.sound, true);
document.addEventListener('pointerdown', unlockAudio);
document.addEventListener('keydown', unlockAudio);

// The hero strides on to the next enemy.
function walk() {
  const s = dom.heroSprite.firstElementChild, a = s?._a;
  if (!a?.walk || document.hidden || reduced.matches) return;
  clearTimeout(s._rest);
  play(s, [...range(1, a.walk), ...range(1, a.walk)], 70);
}

// One-time hints, shown one after another above the menu.
const TIPS = {
  welcome: 'Your hero fights alone. Tap the enemy to strike as well, and spend shards on upgrades below.',
  retreat: 'Beaten back. Your hero farms the wave before and tries again; buy upgrades meanwhile.',
  drop: 'An item dropped: open Gear to equip it. Two or three items of one faction give a set bonus.',
  stance: 'Stances: Assault hits harder but takes more, Guard is the opposite, Plunder brings more loot. Switch below the battlefield.',
  boon: 'A faction hero fell. Choose one of three boons; it lasts until you shatter the world.',
  windup: 'Faction heroes wind up a special move. Shard Strike during the wind-up breaks it; Guard softens the blow.',
  elite: 'A veteran: tougher, with a rule of its own, and four times the spoils.',
  heroMet: 'A beaten faction hero can be recruited with prisms in the Hero tab. Each one fights by a different rule.',
  prestige: 'You can shatter the world: start over with prisms for permanent relics, and choose who leads the next run.',
  field: 'Harvesters work the crystal field even while the game is closed. Collect it at the top of Upgrades before it is full.',
  travel: 'Tap the zone name to return to an earlier zone. The chip beside it can hold a zone, to farm one faction.',
  skills: 'You now know more skills than you can carry. Choose your three in the Hero tab.',
  oaths: 'Oaths can now be sworn when you shatter: handicaps for one run that pay more prisms.',
};
const tipQueue = [];
function tip(id) {
  if (game.s.tips[id]) return;
  game.s.tips[id] = 1;
  tipQueue.push(id);
  showTip();
}
function showTip() {
  if (!dom.tip.classList.contains('hidden') || !tipQueue.length) return;
  dom.tipTxt.textContent = TIPS[tipQueue.shift()];
  dom.tip.classList.remove('hidden');
}

// ---------- static DOM ----------
const dom = {
  shards: $('#shards'), shardRate: $('#shardRate'), prisms: $('#prisms'), level: $('#level'), xpBar: $('#xpBar'),
  battle: $('#battle'), warning: $('#warning'), rune: $('#rune'),
  zone: $('#zoneName'), pips: $('#pips'), advance: $('#advance'), bossBar: $('#bossBar'),
  heroSprite: $('#heroSprite'), heroHp: $('#heroHp'), heroHpTxt: $('#heroHpTxt'),
  enemyUnit: $('#enemyUnit'), enemySprite: $('#enemySprite'), enemyName: $('#enemyName'), enemyHp: $('#enemyHp'), enemyHpTxt: $('#enemyHpTxt'), emblem: $('#emblem'),
  fx: $('#fx'), bg: $('#bg'), debris: $('#debris'), conds: $('#conds'), trait: $('#trait'), skills: $('#skills'), toasts: $('#toasts'), modal: $('#modal'), sheet: $('#modal .sheet'),
  gearBadge: $('#gearBadge'), shatterBadge: $('#shatterBadge'), heroBadge: $('#heroBadge'), boonBtn: $('#boonBtn'), navHero: $('#navHero'),
  stances: $('#stances'), tip: $('#tip'), tipTxt: $('#tipTxt'), tipBtn: $('#tipBtn'),
};
const emb = id => `<img class="emblem" src="art/em/${id}.png" alt="">`;
function portrait(id) {
  const i = FACTIONS.findIndex(f => f.id === id);
  return `<span class="portrait" aria-hidden="true" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/3}%"></span>`;
}
function figure(id, size = 54) {
  const { w, h } = ART.heroes[id], k = Math.min(size/w, size/h);
  return `<span class="figure" style="width:${size}px;height:${size}px"><i class="spr" style="width:${w}px;height:${h}px;--k:${k};background-image:url(art/u/h_${id}.png)"></i></span>`;
}
function drawHero() {
  setSprite(dom.heroSprite, `h_${game.s.hero}`, ART.heroes[game.s.hero]);
  dom.navHero.innerHTML = portrait(game.s.hero);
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
      case 'hit': strike(d); break;
      case 'heroHit': strike(d, true); break;
      case 'kill':
        if (finisher && finisher.enemy === game.s.enemy) finisher.kill = d;
        else reward(d, game.s.enemy.wave);
        break;
      case 'miss': strike({ miss: true }); break;
      case 'spawn':
        if (!finisher || finisher.spawned) { finisher = null; drawEnemy(); }
        else finisher.spawned = true;
        if (d.elite && !d.boss) tip('elite');
        break;
      case 'windup': sfx('u_spellready', 0.4); toast(`${d.name}: ${MOVE_TEXT[d.type]}`); tip('windup'); break;
      case 'interrupt': breakRune(); floatText('Broken!', 'skill', 'enemy'); break;
      case 'bossMove': floatText(d.name, 'hero', 'hero'); if (d.type === 'heavy') sfx('h_boom1', 0.5); break;
      case 'block': floatText('blocked', 'miss', 'hero'); break;
      case 'revive': toast(`${emb(game.s.hero)} Risen again`); break;
      case 'heroMet': tip('heroMet'); toast(`${emb(FACTIONS.find(f => f.name === d.faction).id)} ${d.name} can now be recruited`); break;
      case 'mastery': toast(`${emb(d.faction.id)} ${d.faction.name}: mastery ${d.tier}`); break;
      case 'trophy': toast(`${PR} Trophy: ${d.name} · +${d.prisms}`); break;
      case 'boon': toast('A boon awaits your choice'); sfx('hr_upgrade', 0.4); tip('boon'); break;
      case 'drop': {
        const R = RARITIES[d.rarity];
        if (activeTab !== 'gear') newItems++;
        gearDirty = true;
        tip('drop');
        if (d.rarity >= 1) toast(`${gearIcon(d)} <span style="color:${R.color}">${d.name}</span> found`);
        break;
      }
      case 'level': toast(`Level ${d}`); fx('levelup', dom.heroSprite, 3); sfx('u_levelup', 0.35); break;
      case 'unlock': toast(`${ic(d.id)} New skill: ${d.name}`); buildSkills(); break;
      case 'prestigeReady': toast(`${PR} Shatter is now available`); tip('prestige'); break;
      case 'retreat': toast(d === 'death' ? 'Defeated — falling back' : 'Out of time — falling back'); sfx('hr_defeat', 0.4); tip('retreat'); break;
    }
  };
}

function drawEnemy() {
  const e = game.s.enemy;
  const f = factionOf(e.wave);
  if (e.boss) bossSilence();
  setSprite(dom.enemySprite, `${f.id}_${e.unit}`, ART.factions[f.id].units[e.unit]);
  walk();
  dom.enemyUnit.classList.toggle('elite', !!e.elite);
  if (zoneOf(e.wave) !== shownZone) { shownZone = zoneOf(e.wave); buildScene(f.id); dom.debris.innerHTML = ''; dom.emblem.src = `art/em/${f.id}.png`; preload(f.id); }
  dom.enemyUnit.classList.toggle('boss', e.boss);
  pulse(dom.enemySprite, 'in');
  dom.enemySprite.classList.remove('hit', 'stagger');
  setText(dom.enemyName, e.name);
}

function scar(wave) {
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
  m.style.cssText = `left:${x - 32 + (Math.random() - 0.5) * 50}px;bottom:${bottom - 6 + Math.random() * 22}px;background-image:url(art/bg/remains_${ART.factions[factionOf(wave).id].remains}.png);background-position-x:${-64 * Math.floor(Math.random() * 5)}px`;
  dom.debris.prepend(m);
  const remains = dom.debris.querySelectorAll('.rem');
  if (remains.length > 4) remains[remains.length - 1].remove();
}

function breakRune() {
  if (document.hidden || reduced.matches) return;
  // Free the fragments from the live unit so they survive a killing Strike.
  const rect = dom.rune.getBoundingClientRect(), scene = dom.fx.getBoundingClientRect();
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * i / 4, bit = el('i', 'fragment');
    bit.style.cssText = `left:${rect.left - scene.left + rect.width * (.5 + .43 * Math.cos(angle))}px;
      top:${rect.top - scene.top + rect.height * (.5 + .4 * Math.sin(angle))}px;
      --dx:${Math.cos(angle)*28}px;--dy:${Math.sin(angle)*20-16}px;--turn:${45*i}deg`;
    dom.fx.append(bit);
    setTimeout(() => bit.remove(), 390);
  }
}

// ---------- skills ----------
function buildStances() {
  dom.stances.innerHTML = '';
  for (const [id, d] of Object.entries(STANCES)) {
    const b = el('button', '', d.name);
    b.dataset.id = id; b.title = d.desc;
    b.onclick = () => { if (game.setStance(id)) { toast(`${d.name}: ${d.desc}`); sfx('u_click', 0.5); } };
    dom.stances.append(b);
  }
}

function buildSkills() {
  dom.skills.innerHTML = '';
  for (const id of game.s.loadout) {
    const sk = SKILLS.find(k => k.id === id), unlocked = game.skillUnlocked(id);
    const b = el('button', `skill ${unlocked ? '' : 'locked'}`, unlocked
      ? `<span class="si">${ic(sk.id)}</span>${sk.name}<i class="cool"></i>`
      : `Zone ${zoneOf(sk.unlock)}`);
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
  const field = el('div', 'row field', `<div class="ic">${ic('greed')}</div><div class="info"><div class="nm">Crystal field</div><div class="bar"><i></i></div><div class="fx"></div></div>`);
  const fbtn = el('button', 'btn shard', 'Collect');
  fbtn.onclick = () => { const got = game.collectField(); if (got > 0) { toast(`${SH} +${fmt(got)} from the crystal field`); sfx('u_cashup', 0.5); } };
  field.append(fbtn);
  tab.append(field);
  upRows.field = { bar: field.querySelector('.bar i'), fx: field.querySelector('.fx'), btn: fbtn };
  for (const u of UPGRADES) {
    const row = el('div', 'row', `<div class="ic">${u.unit ? gearIcon({ slot: u.id, set: game.s.hero }) : ic(u.id)}</div><div class="info"><div class="nm">${u.name}<small></small></div><div class="fx"></div></div>`);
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
  const st = game.st, F = upRows.field, full = st.fieldCap > 0 ? s.field / st.fieldCap : 0;
  F.bar.style.width = `${Math.min(100, full * 100)}%`;
  setText(F.fx, st.fieldRate > 0 ? `${fmt(s.field)} / ${fmt(st.fieldCap)} · ${fmt(st.fieldRate)}/s${full >= 1 ? ' · full' : ''}` : 'Buy Harvesters to work the field, also while you are away');
  F.btn.disabled = s.field < 1;

  for (const u of UPGRADES) {
    const r = upRows[u.id], L = s.upgrades[u.id], maxed = L >= u.max;
    const { n, cost } = maxed ? { n: 0, cost: 0 } : bulk(u, L, s.shards, s.settings.buyAmount);
    const key = `${L}|${n}|${cost}|${s.shards >= cost}`;
    if (key === r.last) continue;
    r.last = key;
    if (u.unit) {
      const remaining = TIER_SIZE - L % TIER_SIZE;
      r.fx.innerHTML = `${u.fx(L)} → <b>${u.fx(L + n)} ${u.unit}</b>
        <div class="tier"><div class="bar"><i style="width:${pct((L % TIER_SIZE) / TIER_SIZE)}"></i></div>
        Lv ${L} / ${L + remaining} · <b>×2 in ${remaining} level${remaining === 1 ? '' : 's'}</b></div>`;
    } else {
      r.lv.textContent = `Lv ${L}`;
      r.fx.innerHTML = maxed ? `${u.fx(L)} · MAX` : `${u.fx(L)} → <b>${u.fx(L + n)}</b>`;
    }
    r.btn.innerHTML = maxed ? 'MAX' : `${fmt(cost)} ${SH}<small>+${n} level${n > 1 ? 's' : ''}</small>`;
    r.btn.disabled = maxed || s.shards < cost;
  }
}

// ---------- gear tab ----------
const pc = v => (v < 0.1 ? `${(v * 100).toFixed(1)}%` : pct(v));
const statText = it => `+${pc(it.val)} ${STAT_LABEL[it.stat]}` + (it.stat2 ? `<br>+${pc(it.val2)} ${STAT_LABEL[it.stat2]}` : '');

function gearIcon(it) {
  const column = FACTIONS.findIndex(f => f.id === it.set);
  if (column < 0) return ic(it.slot); // pre-set saves
  const row = ['weapon', 'armor', 'charm'].indexOf(it.slot);
  return `<i class="gear-art" style="background-position:${column*100/(FACTIONS.length-1)}% ${row*50}%"></i>`;
}

function setChanges(it) {
  const gear = game.s.gear, before = setCounts(gear), after = setCounts({ ...gear, [it.slot]: it });
  const result = [];
  for (const f of FACTIONS) {
    for (const threshold of [2,3]) {
      const was = before[f.id] >= threshold, now = after[f.id] >= threshold;
      if (was !== now) result.push(`<p class="delta ${now ? 'gain' : 'loss'}">${now ? 'Gain' : 'Lose'} · ${f.name} (${threshold}) · ${SETS[f.id].txt[threshold-2]}</p>`);
    }
  }
  return result.join('');
}

function itemTile(it, slotName) {
  if (!it) return el('div', 'item empty', `${slotName ? ic(slotName) : ''}${slotName ? `<em>${slotName}</em>` : ''}`);
  const t = el('button', 'item', `${gearIcon(it)}<small>+${pct(it.val)}</small>${it.set ? `<img class="emblem mini" src="art/em/${it.set}.png" alt="">` : ''}`);
  t.style.setProperty('--rc', RARITIES[it.rarity].color);
  return t;
}

function setInfo(it) {
  if (!it.set) return '';
  const n = setCounts(game.s.gear)[it.set] || 0, S = SETS[it.set], f = FACTIONS.find(x => x.id === it.set);
  return `<div class="line"><span>${emb(it.set)} ${f.name} set</span><span>${n}/3 worn</span></div><p class="setp">2 pieces: ${S.txt[0]}<br>3 pieces: ${S.txt[1]}</p>`;
}

function showItem(it, equipped) {
  const R = RARITIES[it.rarity], cur = game.s.gear[it.slot];
  let cmp = '';
  if (!equipped && cur) cmp = `<div class="line"><span>Equipped</span><span>${cur.name}<br>${statText(cur)}</span></div>`;
  const html = `<h2 style="color:${R.color}">${gearIcon(it)} ${it.name}</h2>
    <p>${R.name} ${it.slot} · Zone ${it.zone}</p>
    <div class="line"><span>Bonus</span><b>${statText(it)}</b></div>${cmp}${setInfo(it)}${equipped ? '' : setChanges(it)}`;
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
  for (const [id, n] of Object.entries(setCounts(s.gear))) {
    if (n < 2) continue;
    tab.append(el('div', 'setline', `${emb(id)}<span>${FACTIONS.find(x => x.id === id).name} ${n}/3: <b>${SETS[id].txt.slice(0, n - 1).join(' · ')}</b></span>`));
  }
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
// Adjacent fragments share their jagged edges. The light shines through the gaps.
function shatter(next, oaths) {
  // Reuse a single decoded texture across the fracture pieces, not eight loading images.
  const arena = dom.bg.querySelector('.arena');
  const old = dom.bg.cloneNode(!arena);
  old.removeAttribute('id');
  old.className = 'old-land';
  if (arena) {
    old.classList.add('painted');
    old.style.backgroundImage = `url("${arena.currentSrc}")`;
  }
  for (const [box, x, y] of [[dom.heroSprite, 25, 10], [dom.enemySprite, 75, 21]]) {
    const unit = box.firstElementChild.cloneNode();
    unit.style.left = x + '%'; unit.style.bottom = y + '%';
    old.append(unit);
  }
  const gain = game.prestige(next, oaths);
  if (!gain) return;
  gearDirty = relicDirty = true;
  drawHero(); buildSkills(); buildUpgrades(); save();
  shatterSound();
  const summary = `${PR} +${gain} prisms · ${HEROES[game.s.hero].name}`;
  if (reduced.matches || document.hidden) { toast(summary); return; }

  const veil = el('button', 'shatter-film', `<span class="skip">Skip ›</span>
    <span class="rift"></span><span class="awakening"></span><span class="fracture"></span>
    <span class="reborn">${figure(game.s.hero, 115)}<strong>${HEROES[game.s.hero].name}</strong>+${gain} prisms</span>`);
  const field = veil.querySelector('.fracture');
  const edges = [
    [[0,0],[22,17],[20,23],[42,37]], [[46,0],[50,15],[46,24],[53,41]],
    [[100,0],[80,21],[74,19],[63,39]], [[100,68],[85,54],[70,58],[67,52]],
    [[100,100],[77,78],[72,79],[64,60]], [[28,100],[38,86],[36,78],[49,61]],
    [[0,100],[11,82],[28,76],[25,71]], [[0,32],[17,46],[30,42],[39,50]],
  ];
  edges.forEach((edge,i) => {
    const nextEdge = edges[(i+1)%edges.length];
    const path = [...edge, [50,50], ...[...nextEdge].reverse()];
    const piece = old.cloneNode(true);
    piece.style.clipPath = `polygon(${path.map(([x,y]) => x+'% '+y+'%').join(',')})`;
    const dx = (edge[0][0]+nextEdge[0][0])/100-1, dy = (edge[0][1]+nextEdge[0][1])/100-1;
    piece.style.setProperty('--x', dx+'px');
    piece.style.setProperty('--y', dy+'px');
    piece.style.setProperty('--spin', (i%2 ? 1 : -1)*(8+3*i)+'deg');
    field.append(piece);
    const splinter = el('i', 'cur');
    splinter.style.cssText = `--x:${dx*dom.bg.clientWidth*.44}px;--y:${dy*95}px;animation-delay:${.64+i*.025}s`;
    field.append(splinter);
  });
  const walker = veil.querySelector('.reborn .spr');
  walker._a = ART.heroes[game.s.hero];
  const step = setTimeout(() => play(walker, range(1,walker._a.walk), 115), 1570);
  const end = setTimeout(() => finish(false), 3100);
  function finish(skip) {
    clearTimeout(step); clearTimeout(end); clearInterval(walker._t);
    veil.remove();
    if (skip) toast(summary);
  }
  veil.onclick = () => finish(true);
  $('#app').append(veil);
  veil.focus({ preventScroll: true });
}
const sh = {};
function buildShatter() {
  const tab = $('#tab-shatter');
  tab.innerHTML = `<div class="shatter-card"><div>Shatter the world to gain</div><div class="big"><span id="shGain">0</span> ${PR}</div>
    <p id="shInfo"></p><button id="shBtn" class="btn shard wide">Shatter</button></div>
    <p>Shattering resets shards, level, upgrades, boons and your bag. Prisms, relics, equipped gear, heroes and renown stay with you, and you may send another hero.</p><h3>Relics</h3>`;
  sh.gain = $('#shGain'); sh.info = $('#shInfo'); sh.btn = $('#shBtn'); sh.rows = {};
  sh.btn.onclick = () => {
    const gain = game.prismGain();
    let next = game.s.hero;
    const sworn = new Set();
    modal(`<h2>Shatter the world?</h2><p>You restart from Zone 1 and gain <b style="color:var(--prism)">${gain} ${PR}</b>. Equipped gear, relics, heroes and renown are kept; boons are lost.</p><h3>Who leads the next run?</h3><div class="pick" id="heroPick"></div><p id="heroPickTxt"></p><div id="oathPick"></div>`, [
      { label: 'Not yet', cls: 'ghost' },
      { label: 'Shatter', cls: 'shard', fn: () => shatter(next, [...sworn]) },
    ]);
    const paint = () => {
      $('#heroPick').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === next));
      $('#heroPickTxt').innerHTML = `<b>${HEROES[next].name}</b> · ${HEROES[next].title}: ${HEROES[next].desc}`;
    };
    for (const id of game.s.heroes) { const b = el('button', '', portrait(id)); b.dataset.id = id; b.setAttribute('aria-label', HEROES[id].name); b.onclick = () => { next = id; paint(); }; $('#heroPick').append(b); }
    paint();
    if (game.s.stats.maxWave >= OATH_WAVE) {
      const box = $('#oathPick');
      box.innerHTML = '<h3>Oaths for the next run</h3>';
      for (const o of OATHS) {
        const b = el('button', 'oath', `<b>${o.name}</b><span>${o.desc}</span><em>+${Math.round(o.bonus * 100)}% ${PR}</em>`);
        b.onclick = () => { sworn.has(o.id) ? sworn.delete(o.id) : sworn.add(o.id); b.classList.toggle('on', sworn.has(o.id)); };
        box.append(b);
      }
    }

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
  const s = game.s, gain = game.prismGain();
  setText(sh.gain, String(gain));
  setText(sh.info, gain ? `Furthest this run: Zone ${zoneOf(s.stats.runMaxWave)}, wave ${s.stats.runMaxWave}${s.oaths.length ? ` · ${s.oaths.length} oath${s.oaths.length > 1 ? 's' : ''} sworn` : ''}` : `Reach wave ${PRESTIGE_WAVE} to shatter (now ${s.stats.runMaxWave})`);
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
  const key = JSON.stringify([s.loadout, zoneOf(s.stats.maxWave), s.hero, s.heroes, s.met, s.boons, s.pendingBoons, s.prisms >= cost, s.best, s.trophies, FACTIONS.map(f => masteryTier(s.fkills[f.id] || 0)), Math.floor(s.stats.playTime / 5)]);
  if (key === heroKey) return;
  heroKey = key;
  const tab = $('#tab-hero'), h = HEROES[s.hero], top = $('#panel').scrollTop;
  tab.innerHTML = `<div class="row herocard">${portrait(s.hero)}<div class="info"><div class="nm">${h.name}<small>${h.faction}</small></div><div class="fx"><b>${h.title}</b> · ${h.desc}</div></div></div>
    <div class="line"><span>Renown ${game.st.renown}</span><b>+${game.st.renown * 2}% damage and health</b></div>
    <p>Every 10 waves of each hero's best run is one renown, so every hero you take far makes all of them stronger.</p>
    <h3>Boons of this run</h3>`;
  const mine = BOONS.filter(b => s.boons[b.id]);
  if (s.pendingBoons) { const b = el('button', 'btn shard wide', 'Choose a boon'); b.onclick = chooseBoon; b.style.marginBottom = '7px'; tab.append(b); }
  for (const b of mine) tab.append(el('div', 'row', `<div class="ic">${ic(b.id)}</div><div class="info"><div class="nm">${b.name}<small>×${s.boons[b.id]}</small></div><div class="fx">${b.desc}</div></div>`));
  if (!mine.length && !s.pendingBoons) tab.append(el('p', '', 'Each faction hero you defeat for the first time in a run lets you choose one of three boons.'));

  tab.append(el('h3', '', `Skills ${SLOTS} carried`));
  for (const sk of SKILLS) {
    const carried = s.loadout.includes(sk.id), known = game.skillUnlocked(sk.id);
    const row = el('div', `row ${known ? '' : 'dimmed'}`, `<div class="ic">${ic(sk.id)}</div><div class="info"><div class="nm">${sk.name}<small>${Math.round(sk.cd * game.st.cdr)}s</small></div><div class="fx">${sk.desc}</div></div>`);
    if (carried) row.append(el('span', 'tag', 'Carried'));
    else if (!known) row.append(el('span', 'tag', `Zone ${zoneOf(sk.unlock)}`));
    else {
      const b = el('button', 'btn', 'Carry');
      b.onclick = () => modal(`<h2>${sk.name}</h2><p>Which skill does it replace?</p>`, [
        ...s.loadout.map((old, slot) => ({ label: SKILLS.find(k => k.id === old).name, fn: () => { game.setLoadout(slot, sk.id); buildSkills(); heroKey = ''; } })),
        { label: 'Cancel', cls: 'ghost' },
      ]);
      row.append(b);
    }
    tab.append(row);
  }

  tab.append(el('h3', '', `Heroes ${s.heroes.length}/${FACTIONS.length}`));
  tab.append(el('p', '', 'Defeat a faction hero, then win them over with prisms. You choose who leads when you shatter the world.'));
  for (const f of FACTIONS) {
    const d = HEROES[f.id], own = s.heroes.includes(f.id), met = s.met.includes(f.id);
    const row = el('div', `row ${own ? '' : 'dimmed'}`, `${own || met ? portrait(f.id) : emb(f.id)}<div class="info"><div class="nm">${own || met ? d.name : '???'}<small>${f.name}</small></div><div class="fx">${own || met ? `<b>${d.title}</b> · ${d.desc}` : 'Defeat the hero of this faction first'}</div></div>`);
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
  const toggles = [['autoRetry', 'Retry bosses automatically', 'After falling back, push forward again after 20s'], ['dmgNumbers', 'Damage numbers', 'Floating combat text'], ['sound', 'Sound', 'Ash wind, weapon hits and signals']];
  for (const [key, name, desc] of toggles) {
    const row = el('div', 'row toggle', `<div class="info"><div class="nm">${name}</div><div class="fx">${desc}</div></div>`);
    const b = el('button', 'chip');
    const paint = () => { b.textContent = s.settings[key] ? 'ON' : 'OFF'; b.className = `chip ${s.settings[key] ? 'on' : ''}`; };
    b.onclick = () => { s.settings[key] = !s.settings[key]; if (key === 'sound') unlockAudio(); paint(); };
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
  const s = game.s, st = game.st, e = finisher?.enemy || s.enemy;
  setText(dom.shards, fmt(s.shards));
  setText(dom.shardRate, s.rates.shards ? `${fmt(s.rates.shards)}/s` : '');
  setText(dom.prisms, fmt(s.prisms));
  setText(dom.level, String(s.level));
  dom.xpBar.style.width = `${Math.min(100, (s.xp / xpNeed(s.level)) * 100)}%`;
  setText(dom.zone, `${zoneOf(e.wave)} · ${zoneName(e.wave)}`);
  const pos = (e.wave - 1) % 10;
  [...dom.pips.children].forEach((p, i) => { p.classList.toggle('done', i < pos); p.classList.toggle('cur', i === pos); });
  const adv = s.autoAdvance && s.loop ? '↻ Holding zone' : s.autoAdvance ? '▶ Advancing' : s.retryT > 0 && s.settings.autoRetry ? `⏸ Farming · ${Math.ceil(s.retryT)}s` : '⏸ Farming';
  setText(dom.advance, adv);
  dom.advance.className = `chip ${s.autoAdvance ? 'on' : 'off'}`;
  const wind = !finisher && e.boss && e.wind > 0, mv = e.boss ? BOSS_MOVES[factionOf(e.wave).id] : null;
  setText(dom.trait, e.boss ? `Move: ${mv.name}` : e.elite ? AFFIXES[e.elite] : factionOf(e.wave).trait);
  dom.enemyUnit.classList.toggle('windup', wind);
  dom.warning.classList.toggle('hidden', !wind);
  if (wind) {
    setText(dom.warning, `⚠ ${mv.name} · ${e.wind.toFixed(1)}s`);
    dom.rune.style.setProperty('--charge', pct(1 - e.wind / WINDUP_SECONDS));
  }
  for (const b of dom.stances.children) { b.classList.toggle('on', b.dataset.id === s.stance); b.disabled = s.stanceT > 0 || b.dataset.id === s.stance; }
  if (s.wave >= 6) tip('stance');
  if (s.upgrades.greed > 0) tip('field');
  if (s.stats.runMaxWave > 20) tip('travel');
  if (s.stats.maxWave >= 41) tip('skills');
  if (s.stats.maxWave >= OATH_WAVE) tip('oaths');


  dom.bossBar.classList.toggle('hidden', !e.boss || !!finisher);
  if (e.boss && !finisher) { dom.bossBar.firstElementChild.style.width = `${(s.bossT / st.bossTime) * 100}%`; setText(dom.bossBar.lastElementChild, `${Math.max(0, s.bossT).toFixed(1)}s`); }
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
    const ready = left <= 0 && !s.oaths.includes('silence');
    b.classList.toggle('ready', ready);
    b.classList.toggle('counter', wind && ready && sk.id === 'strike');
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
  dom.battle.classList.toggle('compact', ['gear', 'hero', 'shatter'].includes(activeTab));
  document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === `tab-${activeTab}`));
  if (activeTab === 'gear') { newItems = 0; gearDirty = true; }
  if (activeTab === 'shatter') relicDirty = true;
}));
dom.advance.onclick = () => game.toggleAdvance();
dom.boonBtn.onclick = chooseBoon;
dom.tipBtn.onclick = () => { dom.tip.classList.add('hidden'); showTip(); };
dom.zone.onclick = () => {
  const s = game.s, max = zoneOf(s.stats.runMaxWave);
  modal('<h2>Travel</h2><p>Return to any zone reached in this run. Hold a zone with the chip beside its name to farm that faction for mastery and its set.</p>', [{ label: 'Close', cls: 'ghost' }]);
  for (let z = max; z >= 1; z--) {
    const f = factionOf(z * 10), t = masteryTier(s.fkills[f.id] || 0);
    const row = el('button', 'row boon', `${emb(f.id)}<div class="info"><div class="nm">${z} · ${zoneName(z * 10)}</div><div class="fx">Mastery ${t} · set: ${SETS[f.id].txt[0]}</div></div>`);
    row.onclick = () => { game.travel(z); closeModal(); };
    dom.sheet.insertBefore(row, dom.sheet.lastElementChild);
  }
};

dom.enemyUnit.addEventListener('pointerdown', () => game.tap());

// ---------- lifecycle ----------
function buildAll() {
  finisher = null;
  shownZone = 0;
  heroKey = '';
  syncAudio(game.s.settings.sound);
  bind(); drawHero(); buildStances(); buildSkills(); buildUpgrades(); buildShatter(); buildMore(); drawEnemy();
  gearDirty = relicDirty = true; newItems = 0;
}

function restart(data) {
  game = new Game(data);
  buildAll(); save();
}

function offline(seconds) {
  const r = game.applyOffline(seconds);
  if (r.shards <= 0 && !r.levels && game.s.field < 1) return;
  // applyOffline has already credited combat. The field includes any unclaimed earlier harvest.
  const field = game.s.field, fullness = game.st.fieldCap ? field/game.st.fieldCap : 0;
  const crystals = Array.from({length: 8}, (_, i) =>
    `<img src="art/bg/crystal${1+i%2}.png" alt="" style="height:${Math.round((27+(i*17)%19)*Math.min(1, .2+fullness*1.6))}px;opacity:${i < fullness * 8 ? 1 : .22}">`
  ).join('');
  modal(`<h2>Field report · ${fmtTime(r.seconds)} away</h2>
    <div class="report">${portrait(game.s.hero)}<div><strong>+${fmt(r.shards)} ${SH}</strong>
    <div>${HEROES[game.s.hero].name} · ${pct(game.st.offline)} efficiency</div>
    ${r.levels ? `+${r.levels} hero levels` : ''}${r.capped ? `<p>Battle gains capped at ${fmtTime(r.counted)}</p>` : ''}</div></div>
    ${field > 0 ? `<div class="harvest">${crystals}</div>
    <div class="line"><span>Crystal field · ${pct(fullness)}</span><b>${fmt(field)} ${SH}</b></div>
    <p>${r.field > 0 ? `+${fmt(r.field)} grown while away` : 'Field ready to harvest'}</p>` : ''}`,
    [{ label: 'Collect all', cls: 'shard', fn: () => {
      game.collectField();
      save();
      sfx('u_cashup', .32);
    } }]);
}

buildAll();
tip('welcome');
const away = (Date.now() - game.s.lastSeen) / 1000;
if (away > 60) offline(away);

let last = Date.now();
setInterval(() => {
  const now = Date.now(), dt = (now - last) / 1000;
  last = now;
  if (dt > 15) offline(dt); else if (dt > 0) game.update(dt);
}, 50);
setInterval(save, 10000);
document.addEventListener('visibilitychange', () => { syncAudio(game.s.settings.sound); if (document.hidden) save(); });
window.addEventListener('pagehide', save);
requestAnimationFrame(render);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__game = () => game;
