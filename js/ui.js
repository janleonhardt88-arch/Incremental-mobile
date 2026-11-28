import {
  Game, SAVE_KEY, BAG_SIZE, PRESTIGE_WAVE, UPGRADES, RELICS, SKILLS, RARITIES, STAT_LABEL, SLOT_ICON,
  fmt, fmtTime, upgradeCost, relicCost, xpNeed, shardsFor, zoneName, zoneOf,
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
function rng32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const zoneHue = wave => (210 + zoneOf(wave) * 47) % 360;

function enemySvg(wave, boss) {
  const r = rng32(wave * 7919 + 13), hue = (zoneHue(wave) + 150) % 360;
  const P = (ang, rad, cx = 50, cy = 58) => `${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`;
  const body = Array.from({ length: 8 }, (_, i) => P((i / 8) * Math.PI * 2 + r() * 0.3, 20 + r() * 9)).join(' ');
  let spikes = '';
  const n = 4 + Math.floor(r() * 4) + (boss ? 2 : 0);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI + ((i + 0.5) / n) * Math.PI + (r() - 0.5) * 0.25, len = 34 + r() * 14 + (boss ? 6 : 0), w = 0.2 + r() * 0.12;
    spikes += `<polygon points="${P(a - w, 18)} ${P(a, len)} ${P(a + w, 18)}" fill="url(#eg2)" stroke="hsl(${hue} 90% 80%)" stroke-width=".8"/>`;
  }
  const legs = [-1, 1].map(d => `<polygon points="${50 + d * 8},78 ${50 + d * (16 + r() * 8)},96 ${50 + d * 20},76" fill="url(#eg)"/>`).join('');
  const eye = boss ? '#ffd166' : '#fff';
  return `<svg viewBox="0 0 100 100"><defs>
    <linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 75% 62%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 60% 22%)"/></linearGradient>
    <linearGradient id="eg2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="hsl(${hue} 60% 35%)"/><stop offset="1" stop-color="hsl(${(hue + 320) % 360} 95% 78%)"/></linearGradient></defs>
    ${legs}${spikes}
    <polygon points="${body}" fill="url(#eg)" stroke="hsl(${hue} 90% 82%)" stroke-width="1.2" stroke-linejoin="round"/>
    <polygon points="50,40 62,58 50,76 40,60" fill="#fff" opacity=".12"/>
    <polygon points="38,52 46,55 39,59" fill="${eye}"/><polygon points="62,52 54,55 61,59" fill="${eye}"/>
    ${boss ? '<polygon points="40,36 44,24 48,35 50,20 52,35 56,24 60,36" fill="#ffd166" stroke="#fff3c4" stroke-width=".8"/>' : ''}
  </svg>`;
}

const HERO_SVG = `<svg viewBox="0 0 100 100"><defs>
  <linearGradient id="hc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6d5ae6"/><stop offset="1" stop-color="#231a5c"/></linearGradient>
  <linearGradient id="hs" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3fd9e8"/><stop offset="1" stop-color="#eaffff"/></linearGradient></defs>
  <polygon points="30,96 36,50 50,40 62,52 68,96" fill="url(#hc)" stroke="#a99bff" stroke-width="1.2" stroke-linejoin="round"/>
  <polygon points="36,50 50,40 46,96 30,96" fill="#000" opacity=".22"/>
  <polygon points="38,40 48,20 60,38 50,46" fill="#2b2170" stroke="#a99bff" stroke-width="1.2" stroke-linejoin="round"/>
  <polygon points="46,34 56,36 50,40" fill="#7df9ff"/>
  <polygon points="60,62 66,58 70,66 64,70" fill="#d9c7a3"/>
  <polygon points="64,62 92,22 96,18 94,26 69,67" fill="url(#hs)" stroke="#eaffff" stroke-width=".8"/>
  <polygon points="60,58 72,70 69,73 57,61" fill="#ffd166"/>
</svg>`;

// ---------- static DOM ----------
const dom = {
  gold: $('#gold'), goldRate: $('#goldRate'), shards: $('#shards'), level: $('#level'), xpBar: $('#xpBar'),
  zone: $('#zoneName'), pips: $('#pips'), advance: $('#advance'), bossBar: $('#bossBar'),
  heroSprite: $('#heroSprite'), heroHp: $('#heroHp'), heroHpTxt: $('#heroHpTxt'),
  enemyUnit: $('#enemyUnit'), enemySprite: $('#enemySprite'), enemyName: $('#enemyName'), enemyHp: $('#enemyHp'), enemyHpTxt: $('#enemyHpTxt'),
  fx: $('#fx'), skills: $('#skills'), toasts: $('#toasts'), modal: $('#modal'), sheet: $('#modal .sheet'),
  gearBadge: $('#gearBadge'), shatterBadge: $('#shatterBadge'),
};
dom.heroSprite.innerHTML = HERO_SVG;
for (let i = 0; i < 10; i++) dom.pips.append(el('i', i === 9 ? 'boss' : ''));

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
  d.textContent = text;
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
      case 'kill': floatText('+' + fmt(d.gold) + ' 🪙', 'coin', 'enemy'); break;
      case 'spawn': drawEnemy(); break;
      case 'drop': {
        const R = RARITIES[d.rarity];
        if (activeTab !== 'gear') newItems++;
        gearDirty = true;
        if (d.rarity >= 1) toast(`${SLOT_ICON[d.slot]} <span style="color:${R.color}">${d.name}</span> found`);
        break;
      }
      case 'level': toast(`⬆️ Level ${d}`); break;
      case 'unlock': toast(`${d.icon} New skill: ${d.name}`); buildSkills(); break;
      case 'prestigeReady': toast('💠 Shatter is now available'); break;
      case 'retreat': toast(d === 'death' ? '💀 Defeated — falling back' : '⏳ Out of time — falling back'); break;
    }
  };
}

function drawEnemy() {
  const e = game.s.enemy;
  dom.enemySprite.innerHTML = enemySvg(e.wave, e.boss);
  dom.enemyUnit.classList.toggle('boss', e.boss);
  pulse(dom.enemySprite, 'in');
  dom.enemySprite.classList.remove('hit');
  setText(dom.enemyName, e.name);
  document.documentElement.style.setProperty('--zone-hue', zoneHue(e.wave));
}

// ---------- skills ----------
function buildSkills() {
  dom.skills.innerHTML = '';
  for (const sk of SKILLS) {
    const unlocked = game.skillUnlocked(sk.id);
    const b = el('button', `skill ${unlocked ? '' : 'locked'}`, unlocked
      ? `<span class="si">${sk.icon}</span>${sk.name}<i class="cool"></i>`
      : `🔒 Zone ${zoneOf(sk.unlock)}`);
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

function bulk(def, L, gold, amount) {
  let n = 0, cost = 0;
  const limit = amount === 'max' ? 1e4 : amount;
  while (n < limit && L + n < def.max) {
    const c = upgradeCost(def, L + n);
    if (amount === 'max' && cost + c > gold && n > 0) break;
    cost += c; n++;
    if (amount === 'max' && cost > gold) break;
  }
  return { n, cost };
}

function renderUpgrades() {
  const s = game.s;
  for (const u of UPGRADES) {
    const r = upRows[u.id], L = s.upgrades[u.id], maxed = L >= u.max;
    const { n, cost } = maxed ? { n: 0, cost: 0 } : bulk(u, L, s.gold, s.settings.buyAmount);
    const key = `${L}|${n}|${cost}|${s.gold >= cost}`;
    if (key === r.last) continue;
    r.last = key;
    r.lv.textContent = `Lv ${L}`;
    r.fx.innerHTML = maxed ? `${u.fx(L)} · MAX` : `${u.fx(L)} → <b>${u.fx(L + n)}</b>`;
    r.btn.innerHTML = maxed ? 'MAX' : `${fmt(cost)} 🪙<small>+${n} level${n > 1 ? 's' : ''}</small>`;
    r.btn.disabled = maxed || s.gold < cost;
  }
}

// ---------- gear tab ----------
const statText = it => `+${pct(it.val)} ${STAT_LABEL[it.stat]}`;

function itemTile(it, slotName) {
  if (!it) return el('div', 'item empty', `${SLOT_ICON[slotName] || ''}${slotName ? `<em>${slotName}</em>` : ''}`);
  const t = el('button', 'item', `${SLOT_ICON[it.slot]}<small>+${pct(it.val)}</small>`);
  t.style.setProperty('--rc', RARITIES[it.rarity].color);
  return t;
}

function showItem(it, equipped) {
  const R = RARITIES[it.rarity], cur = game.s.gear[it.slot];
  let cmp = '';
  if (!equipped && cur) cmp = `<div class="line"><span>Equipped</span><span>${cur.name}: ${statText(cur)}</span></div>`;
  const html = `<h2 style="color:${R.color}">${SLOT_ICON[it.slot]} ${it.name}</h2>
    <p>${R.name} ${it.slot} · Zone ${it.zone}</p>
    <div class="line"><span>Bonus</span><b>${statText(it)}</b></div>${cmp}`;
  if (equipped) return modal(html, [{ label: 'Close', cls: 'ghost' }]);
  modal(html, [
    { label: `Salvage<small>+${fmt(it.sell * game.st.goldMult)} 🪙</small>`, cls: 'ghost', fn: () => { game.salvage(it.id); gearDirty = true; } },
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
  if (!s.bag.length) { const hint = el('p', '', 'Enemies sometimes drop gear. Wardens always do. A full bag salvages new drops for gold.'); hint.style.marginTop = '10px'; tab.append(hint); }
}

// ---------- shatter tab ----------
const sh = {};
function buildShatter() {
  const tab = $('#tab-shatter');
  tab.innerHTML = `<div class="shatter-card"><div>Shatter the world to gain</div><div class="big"><span id="shGain">0</span> 💠</div>
    <p id="shInfo"></p><button id="shBtn" class="btn shard wide">Shatter</button></div>
    <p>Shattering resets gold, level, upgrades and your bag. Shards, relics and equipped gear stay with you.</p><h3>Relics</h3>`;
  sh.gain = $('#shGain'); sh.info = $('#shInfo'); sh.btn = $('#shBtn'); sh.rows = {};
  sh.btn.onclick = () => {
    const gain = shardsFor(game.s.stats.runMaxWave);
    modal(`<h2>Shatter the world?</h2><p>You restart from Zone 1 and gain <b style="color:var(--accent)">${gain} 💠</b>. Equipped gear and relics are kept.</p>`, [
      { label: 'Not yet', cls: 'ghost' },
      { label: 'Shatter', cls: 'shard', fn: () => { const g = game.prestige(); gearDirty = relicDirty = true; buildSkills(); save(); toast(`💠 +${g} shards`); } },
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
  const s = game.s, gain = shardsFor(s.stats.runMaxWave);
  setText(sh.gain, String(gain));
  setText(sh.info, gain ? `Furthest this run: Zone ${zoneOf(s.stats.runMaxWave)}, wave ${s.stats.runMaxWave}` : `Reach wave ${PRESTIGE_WAVE} to shatter (now ${s.stats.runMaxWave})`);
  sh.btn.disabled = !gain;
  for (const r of RELICS) {
    const row = sh.rows[r.id], L = s.relics[r.id], maxed = L >= r.max, c = relicCost(r, L);
    row.btn.disabled = maxed || s.shards < c;
    if (!relicDirty) continue;
    row.lv.textContent = r.max === 1 ? '' : `Lv ${L}`;
    row.fx.innerHTML = maxed ? `${r.fx(L)} · MAX` : `${r.fx(L)} → <b>${r.fx(L + 1)}</b>`;
    row.btn.innerHTML = maxed ? 'MAX' : `${fmt(c)} 💠`;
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
  mk('Reset all progress', 'danger', () => modal('<h2>Reset everything?</h2><p>This permanently deletes your save, including shards and relics.</p>', [
    { label: 'Cancel', cls: 'ghost' }, { label: 'Delete save', cls: 'danger', fn: () => restart(null) },
  ]));
  const foot = el('p', '', 'Shardwake v0.1 · progress saves automatically on this device'); foot.style.textAlign = 'center'; tab.append(foot);
}

function renderMore() {
  const s = game.s, st = game.st;
  const grid = rows => rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  const h = grid([['Attack', fmt(st.atk)], ['Health', fmt(st.hp)], ['Attacks / sec', (st.aspd * (s.frenzy > 0 ? 2 : 1)).toFixed(2)],
    ['Crit chance', pct(st.crit)], ['Crit damage', pct(st.critDmg)], ['Gold bonus', '×' + st.goldMult.toFixed(2)], ['XP bonus', '×' + st.xpMult.toFixed(2)], ['Drop chance', pct(st.drop)]]);
  if (more.hero.innerHTML !== h) more.hero.innerHTML = h;
  const r = grid([['Furthest wave ever', s.stats.maxWave], ['Furthest this run', s.stats.runMaxWave], ['Enemies slain', fmt(s.stats.kills)],
    ['Shatters', s.stats.prestiges], ['Shards earned', fmt(s.stats.totalShards)], ['This run', fmtTime(s.stats.runTime)], ['Time played', fmtTime(s.stats.playTime)]]);
  if (more.run.innerHTML !== r) more.run.innerHTML = r;
}

// ---------- frame render ----------
function render() {
  const s = game.s, st = game.st, e = s.enemy;
  setText(dom.gold, fmt(s.gold));
  setText(dom.goldRate, s.rates.gold ? `${fmt(s.rates.gold)}/s` : '');
  setText(dom.shards, fmt(s.shards));
  setText(dom.level, String(s.level));
  dom.xpBar.style.width = `${Math.min(100, (s.xp / xpNeed(s.level)) * 100)}%`;
  setText(dom.zone, `Zone ${zoneOf(s.wave)} · ${zoneName(s.wave)}`);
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
  const canRelic = RELICS.some(r => s.relics[r.id] < r.max && s.shards >= relicCost(r, s.relics[r.id]));
  dom.shatterBadge.classList.toggle('hidden', !(canRelic || (!s.stats.prestiges && shardsFor(s.stats.runMaxWave) > 0)));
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
  bind(); buildSkills(); buildUpgrades(); buildShatter(); buildMore(); drawEnemy();
  gearDirty = relicDirty = true; newItems = 0;
}

function restart(data) {
  game = new Game(data);
  buildAll(); save();
}

function offline(seconds) {
  const r = game.applyOffline(seconds);
  if (r.gold <= 0 && !r.levels) return;
  modal(`<h2>🌙 Welcome back</h2><p>You were away for ${fmtTime(r.seconds)}${r.capped ? ` (gains cap at ${fmtTime(r.counted)})` : ''}. Your hero kept fighting at ${pct(game.st.offline)} efficiency.</p>
    <div class="line"><span>Gold</span><b>+${fmt(r.gold)} 🪙</b></div>${r.levels ? `<div class="line"><span>Levels</span><b>+${r.levels}</b></div>` : ''}`, [{ label: 'Collect' }]);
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
