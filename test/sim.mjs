// Headless pacing check: plays greedily and prints progress.  node test/sim.mjs
import { Game, UPGRADES, RELICS, upgradeCost, relicCost, prismsFor, fmt } from '../js/game.js';

let seed = 42;
const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const g = new Game(null, rng);
let fails = 0;
g.listener = t => { if (t === 'retreat') fails++; };

function act() {
  for (let guard = 0; guard < 500; guard++) {
    const def = UPGRADES.filter(u => g.s.upgrades[u.id] < u.max)
      .sort((a, b) => upgradeCost(a, g.s.upgrades[a.id]) - upgradeCost(b, g.s.upgrades[b.id]))[0];
    if (!g.buyUpgrade(def.id, 1)) break;
  }
  for (const it of [...g.s.bag]) g.isUpgrade(it) ? g.equip(it.id) : g.salvage(it.id);
  for (const id of ['strike', 'frenzy', 'mend']) g.cast(id);
}

const marks = [1, 5, 10, 20, 30, 60, 90];
let t = 0;
for (let run = 1; run <= 3; run++) {
  const start = t;
  for (const m of marks) {
    while (t - start < m * 60) { g.update(1); act(); t++; }
    console.log(`run ${run} @${String(m).padStart(3)}min wave ${String(g.s.wave).padStart(3)} (max ${g.s.stats.runMaxWave}) lvl ${g.s.level} shards ${fmt(g.s.shards)} retreats ${fails} prestige=${prismsFor(g.s.stats.runMaxWave)}`);
    if (run < 3 && m === 30) break;
  }
  if (run === 3) break;
  console.log(`  -> shatter for ${g.prestige()} prisms`);
  for (let guard = 0; guard < 200; guard++) {
    const def = RELICS.filter(r => g.s.relics[r.id] < r.max)
      .sort((a, b) => relicCost(a, g.s.relics[a.id]) - relicCost(b, g.s.relics[b.id]))[0];
    if (!g.buyRelic(def.id)) break;
  }
}
if (!(g.s.stats.maxWave > 30)) { console.error('FAIL: pacing too slow'); process.exit(1); }
const copy = new Game(JSON.parse(g.serialize()));
if (copy.s.wave !== g.s.wave || copy.st.atk !== g.st.atk) { console.error('FAIL: save roundtrip'); process.exit(1); }
console.log('ok');
