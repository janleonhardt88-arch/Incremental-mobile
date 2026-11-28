// Headless pacing check: plays greedily and prints progress.  node test/sim.mjs
import { Game, UPGRADES, RELICS, HEROES, BOONS, SETS, OATHS, upgradeCost, relicCost, prismsFor, renownOf, fmt } from '../js/game.js';

const fail = msg => { console.error('FAIL: ' + msg); process.exit(1); };
const lcg = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

// A greedy player: cheapest upgrade first, equips better gear, casts everything, takes the first boon offered.
function act(g, boon = offer => offer[0]) {
  for (let guard = 0; guard < 500; guard++) {
    const def = UPGRADES.filter(u => g.s.upgrades[u.id] < u.max)
      .sort((a, b) => upgradeCost(a, g.s.upgrades[a.id]) - upgradeCost(b, g.s.upgrades[b.id]))[0];
    if (!g.buyUpgrade(def.id, 1)) break;
  }
  for (const it of [...g.s.bag]) g.isUpgrade(it) ? g.equip(it.id) : g.salvage(it.id);
  // fights with judgement: plunder while farming, the strike is kept to break a faction hero's wind-up
  g.setStance(g.s.autoAdvance ? 'assault' : 'plunder');
  const e = g.s.enemy;
  if (!e.boss || e.wind > 0) g.cast('strike');
  g.cast('frenzy'); if (g.s.hp < g.st.hp * 0.5) g.cast('mend');
  if (g.s.field >= g.st.fieldCap * 0.5) g.collectField();
  while (g.s.pendingBoons) g.pickBoon(boon(g.boonOffer()).id);
}
const play = (g, minutes, boon) => { for (let t = 0; t < minutes * 60; t++) { g.update(1); act(g, boon); } };
const buyRelics = g => {
  for (const h of g.s.met) g.recruit(h);
  for (let guard = 0; guard < 200; guard++) {
    const def = RELICS.filter(r => g.s.relics[r.id] < r.max)
      .sort((a, b) => relicCost(a, g.s.relics[a.id]) - relicCost(b, g.s.relics[b.id]))[0];
    if (!g.buyRelic(def.id)) break;
  }
};

// 1. A journey: five runs, switching to a new hero whenever one has joined.
const g = new Game(null, lcg(42));
let fails = 0, trophies = 0;
const seen = {};
g.listener = t => { seen[t] = (seen[t] || 0) + 1; if (t === 'retreat') fails++; if (t === 'trophy') trophies++; };
for (let run = 1; run <= 5; run++) {
  for (const [from, to] of [[0, 5], [5, 15], [15, 30]]) {
    play(g, to - from);
    console.log(`run ${run} ${g.s.hero.padEnd(6)} @${String(to).padStart(2)}min wave ${String(g.s.wave).padStart(3)} (max ${g.s.stats.runMaxWave}) lvl ${g.s.level} boons ${Object.values(g.s.boons).reduce((a, b) => a + b, 0)} retreats ${fails}`);
  }
  if (run === 5) break;
  buyRelics(g);
  const next = g.s.heroes.find(h => !g.s.best[h]) || g.s.heroes[run % g.s.heroes.length];
  console.log(`  -> shatter for ${g.prestige(next)} prisms, heroes ${g.s.heroes.length}, renown ${renownOf(g.s)}, trophies ${trophies}`);
  if (Object.keys(g.s.boons).length || g.s.hero !== next) fail('shatter must clear boons and switch hero');
  buyRelics(g);
}
if (!(g.s.stats.maxWave > 30)) fail('pacing too slow');
if (g.s.heroes.length < 3) fail('heroes are not joining');
if (!trophies) fail('no trophy earned');
if (!g.s.stats.elites) fail('no veterans met');
for (const ev of ['windup', 'bossMove', 'interrupt', 'block']) if (!seen[ev]) fail('never happened: ' + ev);
console.log(`faction hero moves: ${seen.windup} wound up, ${seen.interrupt} broken, ${seen.bossMove} landed`);
const copy = new Game(JSON.parse(g.serialize()));
if (copy.s.wave !== g.s.wave || copy.st.atk !== g.st.atk || copy.s.hero !== g.s.hero) fail('save roundtrip');

// 2. A save from before heroes and boons still loads and plays.
const old = new Game({ wave: 12, shards: 500, upgrades: { weapon: 20, armor: 20 }, enemy: { wave: 12, boss: false, hp: 50, maxHp: 50, unit: 0, dmg: 5, interval: 1.5, name: 'x' }, stats: { maxWave: 12, runMaxWave: 12 } }, lcg(1));
play(old, 2);
if (!isFinite(old.s.hp) || !isFinite(old.s.shards) || old.s.stats.runMaxWave <= 12) fail('old save does not play');

// 3. Every hero from the same start, 20 minutes: none may be hopeless or run away.
const reach = {};
for (const h of Object.keys(HEROES)) {
  let sum = 0;
  for (const seed of [7, 8, 9]) { const x = new Game({ hero: h, heroes: [h] }, lcg(seed)); play(x, 20); sum += x.s.stats.runMaxWave; if (!isFinite(x.s.hp)) fail(`${h}: broken numbers`); }
  reach[h] = Math.round(sum / 3);
}
console.log('heroes after 20 min:', Object.entries(reach).map(([h, w]) => `${h} ${w}`).join(', '));
const waves = Object.values(reach), lo = Math.min(...waves), hi = Math.max(...waves);
if (hi - lo > 15) fail(`heroes too far apart (${lo}..${hi})`);

// 4. Boons matter: always taking damage versus always taking the last offer.
const first = new Game(null, lcg(3)), keen = new Game(null, lcg(3));
play(first, 30, o => o[o.length - 1]);
play(keen, 30, o => o.find(b => b.id === 'keen') || o.find(b => b.id === 'stout') || o[0]);
console.log(`boon choice after 30 min: last offered ${first.s.stats.runMaxWave}, damage first ${keen.s.stats.runMaxWave} (${BOONS.length} boons)`);
// 5. Sets, zone travel, holding a zone, oaths, the crystal field.
{
  const x = new Game(null, lcg(5));
  play(x, 10);
  const base = x.st.hp, item = slot => ({ id: 900 + slot.length, slot, rarity: 0, stat: slot === 'weapon' ? 'atk' : 'hp', val: 0, set: 'marrow', name: 'x', sell: 1, zone: 1 });
  for (const slot of ['weapon', 'armor', 'charm']) x.s.gear[slot] = item(slot);
  const gearless = (x.s.gear.weapon = null, x.s.gear.armor = null, x.s.gear.charm = null, x.recalc(), x.st);
  const hp0 = gearless.hp, regen0 = gearless.regen;
  for (const slot of ['weapon', 'armor', 'charm']) x.s.gear[slot] = item(slot);
  x.recalc();
  if (!(x.st.hp > hp0 * 1.19 && x.st.regen > regen0) || !base) fail('set bonus not applied');
  if (Object.keys(SETS).length !== Object.keys(HEROES).length) fail('a faction has no set');
  if (!x.travel(1) || x.s.wave !== 1 || x.travel(99)) fail('zone travel');
  x.s.autoAdvance = true; x.s.loop = true;
  play(x, 2);
  if (x.s.wave > 10) fail('holding a zone must stay inside it');
  x.toggleAdvance(); x.toggleAdvance();
  if (!x.s.autoAdvance || x.s.loop) fail('advance toggle');
  if (!(x.s.field > 0) || !(x.collectField() > 0) || x.s.field !== 0) fail('crystal field');
  const away = x.applyOffline(7200);
  if (!(away.field > 0) || x.s.field > x.st.fieldCap + 1e-6) fail('crystal field offline');
  // oaths raise the pay and bite
  const o = new Game({ stats: { maxWave: 80, runMaxWave: 40 } }, lcg(6));
  const plain = o.prismGain();
  o.prestige('forge', OATHS.map(q => q.id));
  if (o.s.oaths.length !== OATHS.length) fail('oaths not sworn');
  o.s.stats.runMaxWave = 40;
  if (!(o.prismGain() > plain * 2)) fail('oaths do not pay');
  if (o.cast('strike')) fail('oath of silence');
  play(o, 5);
  if (o.s.pendingBoons || Object.keys(o.s.boons).length) fail('oath of the lone blade');
  console.log(`under all oaths: wave ${o.s.stats.runMaxWave} after 5 min`);
}
console.log('ok');
