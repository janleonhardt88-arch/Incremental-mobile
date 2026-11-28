// Headless pacing check: plays greedily and prints progress.  node test/sim.mjs
import { Game, UPGRADES, RELICS, HEROES, BOONS, upgradeCost, relicCost, prismsFor, renownOf, fmt } from '../js/game.js';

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
  for (const id of ['strike', 'frenzy', 'mend']) g.cast(id);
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
g.listener = t => { if (t === 'retreat') fails++; if (t === 'trophy') trophies++; };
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
console.log('ok');
