// Shardwake — core game logic. DOM-free so it can be simulated in Node.

import { ART } from './art.js';

export const SAVE_KEY = 'shardwake-save-v2';
export const BAG_SIZE = 20;
export const PRESTIGE_WAVE = 30;
export const OFFLINE_CAP = 8 * 3600;

export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return Math.floor(n).toString();
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  const e = Math.floor(Math.log10(n) / 3);
  if (e - 1 < units.length) {
    const v = n / 10 ** (e * 3);
    return v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + units[e - 1];
  }
  return n.toExponential(2).replace('+', '');
}

export function fmtTime(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

export const RARITIES = [
  { name: 'Common', color: '#8d8a84', mult: 1, w: 60 },
  { name: 'Uncommon', color: '#7fa672', mult: 1.5, w: 25 },
  { name: 'Rare', color: '#6c9cc4', mult: 2.2, w: 10 },
  { name: 'Epic', color: '#a488c8', mult: 3.2, w: 4 },
  { name: 'Legendary', color: '#d0a94e', mult: 5, w: 1 },
];

export const TIER_SIZE = 25;
const tiered = (base, per, L) => (base + per * L) * 2 ** Math.floor(L / TIER_SIZE);

export const UPGRADES = [
  { id: 'weapon', name: 'Weapons', icon: '⚔️', base: 10, growth: 1.13, max: Infinity,
    unit: 'ATK', fx: L => fmt(tiered(5, 3, L)), note: 'Doubles every 25 levels' },
  { id: 'armor', name: 'Armor', icon: '🛡️', base: 15, growth: 1.13, max: Infinity,
    unit: 'HP', fx: L => fmt(tiered(100, 40, L)), note: 'Doubles every 25 levels' },
  { id: 'haste', name: 'Tempo', icon: '💨', base: 100, growth: 1.35, max: 50,
    fx: L => `${(1 + 0.02 * L).toFixed(2)} attacks / sec` },
  { id: 'crit', name: 'Precision', icon: '🎯', base: 150, growth: 1.3, max: 45,
    fx: L => `${5 + L}% crit chance` },
  { id: 'critdmg', name: 'Ferocity', icon: '💥', base: 200, growth: 1.25, max: 100,
    fx: L => `${150 + 10 * L}% crit damage` },
  { id: 'greed', name: 'Harvesters', icon: '⛏️', base: 50, growth: 1.2, max: Infinity,
    fx: L => `+${5 * L}% shards · ${L} on the crystal field` },
];

export const RELICS = [
  { id: 'might', name: 'Prism of Might', icon: '🔺', base: 1, growth: 1.3, max: Infinity, fx: L => `+${25 * L}% damage` },
  { id: 'vitality', name: 'Prism of Vitality', icon: '💚', base: 1, growth: 1.3, max: Infinity, fx: L => `+${25 * L}% health` },
  { id: 'fortune', name: 'Prism of Fortune', icon: '💰', base: 1, growth: 1.3, max: Infinity, fx: L => `+${25 * L}% shards` },
  { id: 'insight', name: 'Prism of Insight', icon: '📘', base: 1, growth: 1.3, max: Infinity, fx: L => `+${25 * L}% experience` },
  { id: 'luck', name: 'Glinting Eye', icon: '🍀', base: 2, growth: 1.6, max: 10, fx: L => `+${L}% item drop chance` },
  { id: 'hourglass', name: 'Cracked Hourglass', icon: '⏳', base: 3, growth: 2, max: 6, fx: L => `+${5 * L}s boss timer` },
  { id: 'dreamer', name: 'Dreaming Prism', icon: '🌙', base: 2, growth: 2, max: 5, fx: L => `${50 + 10 * L}% offline gains` },
  { id: 'veins', name: 'Deep Veins', base: 2, growth: 2, max: 5, fx: L => `Crystal field holds ${1 + L}h of harvest` },
  { id: 'reflex', name: 'Living Reflex', icon: '🌀', base: 8, growth: 1, max: 1, fx: L => (L ? 'Skills cast automatically' : 'Skills are cast by hand') },
];

export const SKILLS = [
  { id: 'strike', name: 'Shard Strike', icon: '🗡️', cd: 12, unlock: 11, desc: 'Hit for 8× attack' },
  { id: 'mend', name: 'Mend', icon: '✨', cd: 25, unlock: 21, desc: 'Restore 50% health and cleanse ailments' },
  { id: 'frenzy', name: 'Frenzy', icon: '🔥', cd: 30, unlock: 31, desc: 'Double attack speed for 6s' },
  { id: 'brace', name: 'Brace', cd: 25, unlock: 41, desc: 'Take 80% less damage for 4s' },
  { id: 'harvest', name: 'Shard Call', cd: 60, unlock: 51, desc: 'Triple shards for 10s' },
  { id: 'sunder', name: 'Sunder', cd: 30, unlock: 61, desc: 'The enemy takes 50% more damage for 6s' },
];
export const SLOTS = 3; // skills carried into battle

// Oaths: handicaps sworn when shattering, for one run. Each raises the prisms that run pays.
export const OATH_WAVE = 61; // furthest wave ever needed before oaths can be sworn
export const OATHS = [
  { id: 'iron', name: 'Oath of Iron', desc: 'Enemies have 50% more health', bonus: 0.3 },
  { id: 'haste', name: 'Oath of Haste', desc: '10s less to defeat faction heroes', bonus: 0.25 },
  { id: 'poverty', name: 'Oath of Poverty', desc: 'Half the shards', bonus: 0.3 },
  { id: 'silence', name: 'Oath of Silence', desc: 'No skills', bonus: 0.4 },
  { id: 'lone', name: 'Oath of the Lone Blade', desc: 'No boons', bonus: 0.5 },
];
export const oathBonus = ids => ids.reduce((a, id) => a + (OATHS.find(o => o.id === id)?.bonus || 0), 0);

// Stances can be changed in battle (4s between changes).
export const STANCES = {
  assault: { name: 'Assault', desc: '+25% damage dealt, +25% damage taken' },
  guard: { name: 'Guard', desc: '−25% damage dealt, −40% damage taken' },
  plunder: { name: 'Plunder', desc: '+50% shards, experience and drops; −25% damage dealt' },
};

// Every faction hero winds up a signature move every few seconds. Shard Strike during the wind-up breaks it.
export const WINDUP_SECONDS = 2.5;
export const BOSS_MOVES = {
  grotto: { name: 'Call the Horde', type: 'haste' }, gnaw: { name: 'Feeding Frenzy', type: 'haste' }, thorn: { name: 'Blade Storm', type: 'haste' },
  iron: { name: 'Crushing Blow', type: 'heavy' }, march: { name: 'Full Volley', type: 'heavy' }, sky: { name: 'Broadside', type: 'heavy' }, forge: { name: 'Judgement', type: 'heavy' },
  marrow: { name: 'Raise the Fallen', type: 'heal' }, grove: { name: 'Regrowth', type: 'heal' }, blight: { name: 'Second Bloom', type: 'heal' },
  wail: { name: 'Wail of Mourning', type: 'curse' }, pact: { name: 'Dread Oath', type: 'curse' },
  ember: { name: 'Firestorm', type: 'burn' }, sun: { name: 'Solar Flare', type: 'burn' },
};
export const MOVE_TEXT = { haste: 'attacks twice as fast for 5s', heavy: 'a blow of four times the damage', heal: 'heals 12% health', curse: 'weakens and slows you for 6s', burn: 'sets you ablaze for 6s' };

// Gear carries the mark of the faction it was taken from. Two and three pieces of one faction give a bonus.
// Keys are added to the hero's values; taken and cdr are factors.
export const SETS = {
  grotto: { two: { aspd: 0.1 }, three: { momentum: 0.02 }, txt: ['+10% attack speed', '+2% damage per kill in a row'] },
  gnaw: { two: { crit: 0.05 }, three: { twin: 0.15 }, txt: ['+5% crit chance', '15% of attacks strike twice'] },
  iron: { two: { atk: 0.2 }, three: { giant: 0.5 }, txt: ['+20% damage', '+50% damage to faction heroes'] },
  marrow: { two: { hp: 0.2 }, three: { regen: 0.03 }, txt: ['+20% health', 'Double regeneration'] },
  wail: { two: { avoid: 0.08 }, three: { avoid: 0.12 }, txt: ['8% of blows miss you', 'Another 12% of blows miss you'] },
  grove: { two: { hp: 0.2 }, three: { thorns: 0.6 }, txt: ['+20% health', 'When hit, return 60% of your attack'] },
  march: { two: { critDmg: 0.3 }, three: { ambush: 4 }, txt: ['+30% crit damage', 'The first hit on each enemy deals ×5'] },
  blight: { two: { hp: 0.2 }, three: { leech: 0.015 }, txt: ['+20% health', 'Heal 1.5% health per hit'] },
  ember: { two: { atk: 0.2 }, three: { execute: 0.6 }, txt: ['+20% damage', '+60% damage to enemies below 30% health'] },
  sun: { two: { taken: 0.9 }, three: { taken: 0.85 }, txt: ['10% less damage taken', 'Another 15% less damage taken'] },
  thorn: { two: { crit: 0.05 }, three: { critDmg: 0.6 }, txt: ['+5% crit chance', '+60% crit damage'] },
  sky: { two: { cdr: 0.9 }, three: { skillPow: 0.5 }, txt: ['Skills recharge 10% faster', 'Skills hit 50% harder'] },
  pact: { two: { atk: 0.2 }, three: { leech: 0.015 }, txt: ['+20% damage', 'Heal 1.5% health per hit'] },
  forge: { two: { hp: 0.2 }, three: { avoid: 0.1 }, txt: ['+20% health', '10% of blows are blocked'] },
};
export function setCounts(gear) {
  const n = {};
  for (const it of Object.values(gear)) if (it?.set) n[it.set] = (n[it.set] || 0) + 1;
  return n;
}

// One hero per faction, chosen for a run. The first is free; the others can be recruited with prisms once their faction's hero is beaten.
export const START_HERO = 'forge';
export const HEROES = {
  forge: { title: 'Bulwark', desc: '+25% health, and 15% of blows are blocked' },
  grotto: { title: 'Horde Chief', desc: '+35% attack speed, −15% health' },
  gnaw: { title: 'Twin Fangs', desc: '25% of attacks strike twice' },
  iron: { title: 'Brute', desc: '+40% damage, −20% attack speed, crits stagger the enemy' },
  marrow: { title: 'Rise Again', desc: 'A killing blow leaves you at 50% health instead (once every 30s)' },
  wail: { title: 'Spirit', desc: '30% of blows pass through you' },
  grove: { title: 'Heartwood', desc: 'Triple regeneration; thorns return 50% of your attack when hit' },
  march: { title: 'Volley', desc: 'Every 5th attack hits ×4' },
  blight: { title: 'Rot', desc: 'Attacks stack rot: lasting damage that grows through a fight' },
  ember: { title: 'Blaze', desc: '+3% damage per kill, up to +60%; lost when you fall back' },
  sun: { title: 'Scaled Hide', desc: '25% less damage taken, immune to ailments' },
  thorn: { title: 'Bladedance', desc: '+15% crit chance, +50% crit damage, −25% health' },
  sky: { title: 'Firepower', desc: 'Skills hit 50% harder and recharge 30% faster' },
  pact: { title: 'Dread', desc: 'Heal 2% health per hit; +50% attack speed below half health' },
};

// Boons: after each faction hero falls for the first time in a run, pick one of three. Lost on Shatter.
export const BOONS = [
  { id: 'keen', name: 'Keen Edge', max: 99, desc: '+25% damage' },
  { id: 'stout', name: 'Stout Heart', max: 99, desc: '+25% health' },
  { id: 'swift', name: 'Swift Hands', max: 5, desc: '+10% attack speed' },
  { id: 'deadly', name: 'Deadly Aim', max: 5, desc: '+8% crit chance' },
  { id: 'cruel', name: 'Cruelty', max: 99, desc: '+40% crit damage' },
  { id: 'greedy', name: 'Shard Hunger', max: 99, desc: '+30% shards' },
  { id: 'wise', name: 'Hard Lessons', max: 99, desc: '+30% experience' },
  { id: 'leech', name: 'Blood Price', max: 3, desc: 'Heal 1.5% health per hit' },
  { id: 'thorns', name: 'Barbed Plate', max: 3, desc: 'When hit, return 60% of your attack' },
  { id: 'execute', name: 'Mercy Stroke', max: 3, desc: '+60% damage to enemies below 30% health' },
  { id: 'giant', name: 'Hero Slayer', max: 99, desc: '+50% damage to faction heroes' },
  { id: 'tapper', name: 'Guiding Hand', max: 3, desc: 'Your taps hit three times harder' },
  { id: 'echo', name: 'Resonance', max: 3, desc: 'Skills recharge 12% faster' },
  { id: 'scavenger', name: 'Battlefield Picker', max: 3, desc: '+3% item drop chance' },
  { id: 'ward', name: 'Shield Wall', max: 4, desc: '+10% chance to block a blow' },
  { id: 'momentum', name: 'Momentum', max: 2, desc: '+2% damage per kill in a row, up to 25 kills' },
  { id: 'timekeeper', name: 'Borrowed Time', max: 3, desc: '+5s to defeat faction heroes' },
  { id: 'ambush', name: 'First Blood', max: 2, desc: 'The first hit on each enemy deals ×5' },
];

// Veterans: tougher enemies with one special rule; they pay four times as much.
export const AFFIXES = {
  armoured: 'Armoured · hits that are not crits deal half',
  enraged: 'Enraged · attacks faster',
  regen: 'Regenerating · heals in battle',
  volatile: 'Volatile · explodes when slain',
  evasive: 'Evasive · hard to hit',
};
// A beaten faction hero can be won over with prisms; each one costs more than the last.
export const recruitCost = s => Math.ceil(3 * 1.6 ** (s.heroes.length - 1));
export const MASTERY = [50, 250, 1000, 5000, 25000];
export const masteryTier = kills => MASTERY.filter(n => kills >= n).length;

// Trophies pay prisms once.
export const TROPHIES = [
  { id: 'k100', name: 'Blooded', desc: 'Slay 100 enemies', prisms: 1, test: s => s.stats.kills >= 100 },
  { id: 'k10k', name: 'Butcher of the Wake', desc: 'Slay 10,000 enemies', prisms: 5, test: s => s.stats.kills >= 1e4 },
  { id: 'z5', name: 'Past the Dead', desc: 'Reach Zone 5', prisms: 2, test: s => s.stats.maxWave > 40 },
  { id: 'z10', name: 'Deep March', desc: 'Reach Zone 10', prisms: 5, test: s => s.stats.maxWave > 90 },
  { id: 'z15', name: 'All Realms Seen', desc: 'Defeat all fourteen factions', prisms: 10, test: s => s.stats.maxWave > 140 },
  { id: 'z25', name: 'Second Circle', desc: 'Reach Zone 25', prisms: 25, test: s => s.stats.maxWave > 240 },
  { id: 'p1', name: 'Shardbreaker', desc: 'Shatter the world', prisms: 2, test: s => s.stats.prestiges >= 1 },
  { id: 'p10', name: 'Unmaker', desc: 'Shatter the world 10 times', prisms: 10, test: s => s.stats.prestiges >= 10 },
  { id: 'h5', name: 'Warband', desc: 'Win 5 heroes to your side', prisms: 5, test: s => s.heroes.length >= 5 },
  { id: 'h14', name: 'Every Banner', desc: 'Win all 14 heroes to your side', prisms: 25, test: s => s.heroes.length >= 14 },
  { id: 'e50', name: 'Veteran Hunter', desc: 'Slay 50 veterans', prisms: 3, test: s => s.stats.elites >= 50 },
  { id: 'leg', name: 'Primordial', desc: 'Find a legendary item', prisms: 3, test: s => s.stats.legendaries >= 1 },
  { id: 'm3', name: 'Known Enemy', desc: 'Reach mastery 3 against a faction', prisms: 5, test: s => Object.values(s.fkills).some(n => masteryTier(n) >= 3) },
  { id: 'r20', name: 'Renowned', desc: 'Reach 20 renown', prisms: 10, test: s => renownOf(s) >= 20 },
];
// Renown: every 10 waves of each hero's best run. Each point is +2% damage and health for all heroes.
export const renownOf = s => Object.values(s.best).reduce((a, w) => a + Math.floor(w / 10), 0);

// Enemy factions of the Shardrealms, in the order the campaign meets them.
// tpl = sprite template, pal = [body, trim, eye]. cond is inflicted on hit; spirit makes attacks miss.
export const FACTIONS = [
  { id: 'grotto', name: 'Grottofolk', tpl: 'human', pal: ['#56664f', '#8a7f5a', '#d8e06a'], hp: 0.8, dmg: 0.85, interval: 1.3, trait: 'Horde · weak but quick',
    units: ['Cave Goblin', 'Spore Thrower', 'Web Spider'], hero: 'Grotto Chief' },
  { id: 'gnaw', name: 'Gnawswarm', tpl: 'human', pal: ['#5e5248', '#7a6a4a', '#9be06a'], hp: 0.75, dmg: 0.8, interval: 1.15, trait: 'Swarm · relentless attacks',
    units: ['Tunnel Rat', 'Fizzlegunner', 'Misfire Engine'], hero: 'Swarm Tyrant' },
  { id: 'iron', name: 'Ironhewers', tpl: 'beast', pal: ['#5f6b4a', '#7a4a32', '#e06a4a'], hp: 1.05, dmg: 1.25, interval: 1.7, trait: 'Brutal · heavy blows',
    units: ['Scrap Grunt', 'Wolf Rider', 'Stomper'], hero: 'Warboss' },
  { id: 'marrow', name: 'Marrow Legion', tpl: 'construct', pal: ['#b3ad9a', '#6e6a5e', '#7df9ff'], hp: 0.9, dmg: 0.9, interval: 1.4, trait: 'Legion · endless bone',
    units: ['Bone Levy', 'Dust Archer', 'Tomb Construct'], hero: 'Deathlord' },
  { id: 'wail', name: 'Wailing Host', tpl: 'spirit', pal: ['#93a3ab', '#5d6b73', '#e8ffff'], hp: 0.75, dmg: 1, interval: 1.5, spirit: 0.25, trait: 'Spirit · hard to hit',
    units: ['Chain Wraith', 'Keening Widow', 'Scythe Shade'], hero: 'Lord of Mourning' },
  { id: 'grove', name: 'Grovewardens', tpl: 'construct', pal: ['#5a4a36', '#55663a', '#b6e06a'], hp: 1.1, dmg: 0.95, interval: 1.6, cond: 'slow', trait: 'Thorns · slows',
    units: ['Thorn Sprite', 'Briar Stalker', 'Tree Giant'], hero: 'Elder Heartwood' },
  { id: 'march', name: 'Free Marches', tpl: 'human', pal: ['#6d6a5c', '#4d5a6e', '#e0c98a'], hp: 0.95, dmg: 1.45, interval: 2.2, trait: 'Powder · slow, hard volleys',
    units: ['Pikeman', 'Arquebusier', 'Bombard Crew'], hero: 'Marshal of the Marches' },
  { id: 'blight', name: 'Blightgarden', tpl: 'beast', pal: ['#6f7a4a', '#8a6a52', '#c8e04a'], hp: 1.35, dmg: 0.9, interval: 2.2, cond: 'poison', trait: 'Rot · poisons, hard to kill',
    units: ['Rot Tender', 'Bloat Carrier', 'Mulch Hulk'], hero: 'The Merry Gardener' },
  { id: 'ember', name: 'Emberbond', tpl: 'human', pal: ['#6b4636', '#a8843a', '#ff9a3d'], hp: 0.9, dmg: 1.1, interval: 1.5, cond: 'burn', trait: 'Embers · burns',
    units: ['Ash Berserker', 'Goldskin Reaver', 'Lava Beast'], hero: 'Cinder Thane' },
  { id: 'sun', name: 'Sunbrood', tpl: 'beast', pal: ['#5d7a6a', '#a8904a', '#ffe08a'], hp: 1.25, dmg: 1.05, interval: 1.8, trait: 'Scaled · tough hide',
    units: ['Scale Warrior', 'Sun Acolyte', 'Great Saurian'], hero: 'Temple Keeper' },
  { id: 'thorn', name: 'Thorncircle', tpl: 'human', pal: ['#4a3a52', '#7a2f3f', '#ff6a8a'], hp: 0.7, dmg: 0.8, interval: 1.0, trait: 'Blades · frail, lightning fast',
    units: ['Blade Sister', 'Thorn Dancer', 'Blood Priestess'], hero: 'Matron of Thorns' },
  { id: 'sky', name: 'Skyguild', tpl: 'construct', pal: ['#7a6a50', '#4a5560', '#7df9ff'], hp: 1.3, dmg: 1.4, interval: 2.3, trait: 'Armoured · superior firepower',
    units: ['Deck Guard', 'Aether Gunner', 'Gunship'], hero: 'Guild Admiral' },
  { id: 'pact', name: 'Black Pact', tpl: 'human', pal: ['#2f2f36', '#7a2222', '#ff4a3d'], hp: 1.15, dmg: 1.1, interval: 1.6, cond: 'weaken', trait: 'Dread · weakens',
    units: ['Oathbreaker', 'Red Banner Knight', 'Horned Champion'], hero: 'Pact Warlord' },
  { id: 'forge', name: 'Heavenforge', tpl: 'human', pal: ['#8a8f98', '#a8904a', '#bfe8ff'], hp: 1.4, dmg: 1.15, interval: 1.9, trait: 'Plate · few, costly, tough',
    units: ['Oathsworn Footman', 'Storm Lancer', 'Forge Templar'], hero: 'Skylord' },
];
// Names come from the Shardrealms game itself: two line units, the monster, and the hero as boss.
for (const f of FACTIONS) {
  const a = ART.factions[f.id];
  f.name = a.name; f.hero = a.units[3].n;
  f.units = a.units.slice(0, 3).map((u, i) => (i < 2 ? u.n.replace(/men$/, 'man').replace(/([^s])s$/, '$1') : u.n));
  HEROES[f.id].name = f.hero; HEROES[f.id].faction = f.name;
}
export const CONDS = { burn: 'Burning', poison: 'Poisoned', slow: 'Slowed', weaken: 'Weakened' };
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
const ITEM_PREFIX = ['Chipped', 'Polished', 'Resonant', 'Radiant', 'Primordial'];
const ITEM_NOUN = { weapon: ['Shardblade', 'Edge', 'Glaive', 'Fang'], armor: ['Carapace', 'Mantle', 'Aegis', 'Shell'], charm: ['Prism', 'Locket', 'Sigil', 'Lens'] };
export const STAT_LABEL = { atk: 'Attack', hp: 'Health', shards: 'Shards', xp: 'Experience', critDmg: 'Crit Damage', crit: 'Crit Chance', aspd: 'Attack Speed' };
const STAT2 = { atk: 0.4, hp: 0.4, shards: 0.3, xp: 0.3, critDmg: 0.2, crit: 0.06, aspd: 0.12 };
export const SLOT_ICON = { weapon: '🗡️', armor: '🥋', charm: '🔮' };

export const zoneOf = wave => Math.ceil(wave / 10);
export const factionOf = wave => FACTIONS[(zoneOf(wave) - 1) % FACTIONS.length];
export function zoneName(wave) {
  const cycle = Math.floor((zoneOf(wave) - 1) / FACTIONS.length);
  return factionOf(wave).name + (ROMAN[cycle] ?? ` ${cycle + 1}`);
}
const enemyShards = wave => 3 * 1.14 ** (wave - 1);

export function upgradeCost(def, L) { return Math.ceil(def.base * def.growth ** L); }
export function relicCost(def, L) { return Math.ceil(def.base * def.growth ** L); }
export function xpNeed(level) { return Math.ceil(25 * 1.22 ** (level - 1)); }
export function prismsFor(runMaxWave) {
  return runMaxWave < PRESTIGE_WAVE ? 0 : Math.floor((runMaxWave / 10) ** 1.5);
}

function newState() {
  return {
    v: 1, shards: 0, prisms: 0, level: 1, xp: 0, wave: 1, hp: 100,
    autoAdvance: true, retryT: 0, bossT: 0, frenzy: 0,
    upgrades: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
    relics: Object.fromEntries(RELICS.map(r => [r.id, 0])),
    gear: { weapon: null, armor: null, charm: null },
    bag: [], autoSalvage: 0, nextId: 1,
    cd: { strike: 0, mend: 0, frenzy: 0, brace: 0, harvest: 0, sunder: 0 },
    loadout: ['strike', 'mend', 'frenzy'], buff: { brace: 0, harvest: 0, sunder: 0 },
    stance: 'assault', stanceT: 0, loop: false, oaths: [], field: 0, tips: {},
    cond: { burn: 0, poison: 0, slow: 0, weaken: 0, dot: 0 },
    enemy: null,
    hero: START_HERO, heroes: [START_HERO], met: [], best: {}, boons: {}, pendingBoons: 0, boonOffer: null,
    fkills: {}, trophies: {}, streak: 0, fury: 0, volley: 0, reviveT: 0, fightT: 0,
    stats: { maxWave: 1, runMaxWave: 1, kills: 0, prestiges: 0, totalPrisms: 0, playTime: 0, runTime: 0, elites: 0, legendaries: 0 },
    rates: { shards: 0, xp: 0 },
    settings: { autoRetry: true, dmgNumbers: true, sound: true, buyAmount: 1 },
    lastSeen: Date.now(),
  };
}

function merge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  for (const k of Object.keys(extra)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && extra[k] && typeof extra[k] === 'object') merge(base[k], extra[k]);
    else base[k] = extra[k];
  }
  return base;
}

export class Game {
  constructor(saved, rng = Math.random) {
    this.rng = rng;
    this.s = merge(newState(), saved);
    this.listener = () => {};
    this.heroT = 0; this.enemyT = 0;
    this.acc = { shards: 0, xp: 0, t: 0 };
    this.recalc();
    if (!this.s.enemy) { this.s.hp = this.st.hp; this.spawn(); }
    else if (this.s.enemy.v !== 2) this.spawn(); // enemy from an older version of the rules
  }

  emit(type, data) { this.listener(type, data); }

  recalc() {
    const s = this.s, u = s.upgrades, r = s.relics;
    const g = { atk: 0, hp: 0, shards: 0, xp: 0, critDmg: 0, crit: 0, aspd: 0 };
    for (const it of Object.values(s.gear)) if (it) { g[it.stat] += it.val; if (it.stat2) g[it.stat2] += it.val2; }
    // set bonuses
    const x = { atk: 0, hp: 0, aspd: 0, crit: 0, critDmg: 0, avoid: 0, taken: 1, cdr: 1, momentum: 0, twin: 0, giant: 0, regen: 0, thorns: 0, ambush: 0, leech: 0, execute: 0, skillPow: 0 };
    for (const [id, n] of Object.entries(setCounts(s.gear))) {
      for (const part of [n >= 2 && SETS[id].two, n >= 3 && SETS[id].three]) {
        if (part) for (const [k, v] of Object.entries(part)) { if (k === 'taken' || k === 'cdr') x[k] *= v; else x[k] += v; }
      }
    }
    const lv = 1 + 0.05 * (s.level - 1), h = s.hero, B = id => s.boons[id] || 0, sn = s.stance;
    const renown = 1 + 0.02 * renownOf(s), loot = sn === 'plunder' ? 1.5 : 1;
    this.st = {
      atk: tiered(5, 3, u.weapon) * lv * (1 + g.atk) * (1 + 0.25 * r.might) * (1 + 0.25 * B('keen')) * renown * (1 + x.atk)
        * (h === 'iron' ? 1.4 : 1) * (sn === 'assault' ? 1.25 : 0.75),
      hp: tiered(100, 40, u.armor) * lv * (1 + g.hp) * (1 + 0.25 * r.vitality) * (1 + 0.25 * B('stout')) * renown * (1 + x.hp)
        * (h === 'forge' ? 1.25 : h === 'grotto' ? 0.85 : h === 'thorn' ? 0.75 : 1),
      aspd: (1 + 0.02 * u.haste) * (1 + g.aspd + x.aspd + 0.1 * B('swift')) * (h === 'grotto' ? 1.35 : h === 'iron' ? 0.8 : 1),
      crit: 0.05 + 0.01 * u.crit + g.crit + x.crit + 0.08 * B('deadly') + (h === 'thorn' ? 0.15 : 0),
      critDmg: 1.5 + 0.1 * u.critdmg + g.critDmg + x.critDmg + 0.4 * B('cruel') + (h === 'thorn' ? 0.5 : 0),
      shardMult: (1 + 0.05 * u.greed) * (1 + g.shards) * (1 + 0.25 * r.fortune) * (1 + 0.3 * B('greedy')) * loot * (s.oaths.includes('poverty') ? 0.5 : 1),
      xpMult: (1 + g.xp) * (1 + 0.25 * r.insight) * (1 + 0.3 * B('wise')) * loot,
      drop: (0.06 + 0.01 * r.luck + 0.03 * B('scavenger')) * loot,
      bossTime: 30 + 5 * r.hourglass + 5 * B('timekeeper') - (s.oaths.includes('haste') ? 10 : 0),
      // harvesters work the crystal field on their own, also while the game is closed
      fieldRate: 0.01 * u.greed * enemyShards(s.stats.runMaxWave) * (1 + 0.25 * r.fortune),
      fieldCap: 0.01 * u.greed * enemyShards(s.stats.runMaxWave) * (1 + 0.25 * r.fortune) * 3600 * (1 + r.veins),
      offline: 0.5 + 0.1 * r.dreamer,
      avoid: Math.min(0.6, 0.1 * B('ward') + x.avoid + (h === 'forge' ? 0.15 : h === 'wail' ? 0.3 : 0)),
      taken: (h === 'sun' ? 0.75 : 1) * x.taken * (sn === 'assault' ? 1.25 : sn === 'guard' ? 0.6 : 1),
      leech: 0.015 * B('leech') + x.leech + (h === 'pact' ? 0.02 : 0),
      thorns: 0.6 * B('thorns') + x.thorns + (h === 'grove' ? 0.5 : 0),
      regen: (h === 'grove' ? 0.09 : 0.03) + x.regen,
      cdr: (h === 'sky' ? 0.7 : 1) * (1 - 0.12 * B('echo')) * x.cdr,
      skillPow: (h === 'sky' ? 1.5 : 1) + x.skillPow,
      tap: 0.35 * 3 ** B('tapper'),
      twin: (h === 'gnaw' ? 0.25 : 0) + x.twin,
      execute: 0.6 * B('execute') + x.execute, giant: 0.5 * B('giant') + x.giant, ambush: 4 * B('ambush') + x.ambush, momentum: 0.02 * B('momentum') + x.momentum,
      renown: renownOf(s),
    };
    if (s.hp > this.st.hp) s.hp = this.st.hp;
  }

  spawn() {
    const s = this.s, w = s.wave, boss = w % 10 === 0, f = factionOf(w);
    // Veterans appear among the line troops; from the second circle on, faction heroes carry a rule too.
    const ids = Object.keys(AFFIXES);
    const elite = (boss ? w > FACTIONS.length * 10 : w > 5 && this.rng() < 0.12) ? ids[Math.floor(this.rng() * ids.length)] : null;
    const hp = 12 * 1.18 ** (w - 1) * (boss ? 10 : elite ? 2.5 : 1) * f.hp * (s.oaths.includes('iron') ? 1.5 : 1);
    const unit = boss ? 3 : Math.floor(((w - 1) % 10) / 3);
    s.enemy = {
      v: 2, wave: w, boss, hp, maxHp: hp, unit, elite, fresh: true, rot: 0, wind: 0, moveT: 4, hasteT: 0,
      dmg: 3 * 1.175 ** (w - 1) * (boss ? 1.4 : 1) * f.dmg,
      interval: f.interval, cond: f.cond || null, spirit: (f.spirit || 0) + (elite === 'evasive' ? 0.2 : 0),
      name: boss ? f.hero : (elite ? 'Veteran ' : '') + f.units[unit],
      mastery: masteryTier(s.fkills[f.id] || 0),
    };
    s.bossT = boss ? this.st.bossTime : 0;
    s.fightT = 0;
    this.enemyT = 0;
    this.emit('spawn', s.enemy);
  }

  update(dt) {
    dt = Math.min(dt, 30);
    while (dt > 0) { const d = Math.min(0.1, dt); this.step(d); dt -= d; }
  }

  step(d) {
    const s = this.s, st = this.st;
    s.stats.playTime += d; s.stats.runTime += d;
    for (const k in s.cd) if (s.cd[k] > 0) s.cd[k] = Math.max(0, s.cd[k] - d);
    if (s.frenzy > 0) s.frenzy = Math.max(0, s.frenzy - d);
    if (s.relics.reflex) {
      for (const id of ['strike', 'frenzy', 'sunder', 'harvest']) this.cast(id);
      if (s.hp < st.hp * 0.5) { this.cast('mend'); this.cast('brace'); }
    }
    if (!s.autoAdvance && s.settings.autoRetry && s.retryT > 0) {
      s.retryT -= d;
      if (s.retryT <= 0) { s.retryT = 0; s.autoAdvance = true; }
    }
    if (s.reviveT > 0) s.reviveT = Math.max(0, s.reviveT - d);
    if (s.stanceT > 0) s.stanceT = Math.max(0, s.stanceT - d);
    s.field = Math.min(st.fieldCap, s.field + st.fieldRate * d);
    for (const k in s.buff) if (s.buff[k] > 0) s.buff[k] = Math.max(0, s.buff[k] - d);
    s.hp = Math.min(st.hp, s.hp + st.hp * st.regen * d);
    const c = s.cond;
    if (c.burn > 0 || c.poison > 0) {
      s.hp -= c.dot * d;
      if (s.hp <= 0 && this.fall()) return;
    }
    for (const k in CONDS) if (c[k] > 0) c[k] = Math.max(0, c[k] - d);

    this.heroT += d * st.aspd * (s.frenzy > 0 ? 2 : 1) * (c.slow > 0 ? 0.7 : 1) * (s.hero === 'pact' && s.hp < st.hp / 2 ? 1.5 : 1);
    while (this.heroT >= 1) { this.heroT -= 1; this.heroHit(1, 'attack'); }

    let e = s.enemy;
    if (e.rot) { e.hp -= e.rot * 0.08 * st.atk * d; if (e.hp <= 0) { this.kill(); e = s.enemy; } }
    if (e.elite === 'regen') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.03 * d);
    this.enemyT += d;
    if (e.hasteT > 0) e.hasteT -= d;
    const interval = e.interval * (e.elite === 'enraged' ? 0.7 : 1) * (e.boss && e.hp < e.maxHp / 2 ? 0.75 : 1) * (e.hasteT > 0 ? 0.5 : 1);
    if (this.enemyT >= interval) {
      this.enemyT -= interval;
      const hit = this.hurt(e.dmg);
      if (hit === 2) return;
      if (hit) {
        if (e.cond && s.hero !== 'sun' && this.rng() < 0.5) {
          c[e.cond] = e.cond === 'poison' ? 5 : 3;
          if (e.cond === 'burn') c.dot = e.dmg * 0.3;
          if (e.cond === 'poison') c.dot = e.dmg * 0.2;
        }
        if (st.thorns) { e.hp -= st.atk * st.thorns; if (e.hp <= 0) { this.kill(); e = s.enemy; } }
      }
    }
    if (e.boss) {
      if (e.wind > 0) { e.wind -= d; if (e.wind <= 0 && this.bossMove(e)) return; }
      else if ((e.moveT -= d) <= 0) { e.moveT = 7; e.wind = WINDUP_SECONDS; this.emit('windup', BOSS_MOVES[factionOf(e.wave).id]); }
    }
    // a faction hero must fall in time; an ordinary fight that drags on for a minute is broken off too
    s.fightT += d;
    if (e.boss) {
      s.bossT -= d;
      if (s.bossT <= 0) return this.retreat('timeout');
    } else if (s.fightT > 60) return this.retreat('timeout');

    this.acc.t += d;
    if (this.acc.t >= 10) {
      const g = this.acc.shards / this.acc.t, x = this.acc.xp / this.acc.t;
      s.rates.shards = s.rates.shards ? s.rates.shards * 0.6 + g * 0.4 : g;
      s.rates.xp = s.rates.xp ? s.rates.xp * 0.6 + x * 0.4 : x;
      this.acc = { shards: 0, xp: 0, t: 0 };
    }
  }

  heroHit(mult, kind) {
    const s = this.s, st = this.st, e = s.enemy;
    if (kind !== 'skill' && e.spirit && this.rng() < e.spirit) return this.emit('miss');
    const crit = this.rng() < st.crit;
    let m = mult * (crit ? st.critDmg : 1) * (s.cond.weaken > 0 ? 0.75 : 1) * (1 + 0.05 * e.mastery);
    if (e.boss) m *= 1 + st.giant;
    if (e.hp < e.maxHp * 0.3) m *= 1 + st.execute;
    if (e.fresh) { e.fresh = false; m *= 1 + st.ambush; }
    m *= 1 + st.momentum * Math.min(25, s.streak);
    if (s.hero === 'ember') m *= 1 + 0.03 * Math.min(20, s.fury);
    if (e.elite === 'armoured' && !crit) m *= 0.5;
    if (s.buff.sunder > 0) m *= 1.5;
    const volley = kind === 'attack' && s.hero === 'march' && ++s.volley % 5 === 0;
    if (volley) m *= 4;
    if (kind === 'attack' && s.hero === 'blight') e.rot = Math.min(20, e.rot + 1);
    if (crit && s.hero === 'iron') this.enemyT = Math.max(0, this.enemyT - 0.5);
    const dmg = st.atk * m;
    e.hp -= dmg;
    if (st.leech) s.hp = Math.min(st.hp, s.hp + st.hp * st.leech);
    this.emit('hit', { dmg, crit, kind: volley ? 'skill' : kind });
    if (e.hp <= 0) return this.kill();
    if (kind === 'attack' && st.twin && this.rng() < st.twin) this.heroHit(1, 'twin');
  }

  tap() { this.heroHit(this.st.tap, 'tap'); }

  // A blow against the hero: 0 avoided, 1 taken, 2 the fight is over.
  hurt(raw) {
    const s = this.s;
    if (this.rng() < this.st.avoid) { this.emit('block'); return 0; }
    const dmg = raw * this.st.taken * (s.buff.brace > 0 ? 0.2 : 1);
    s.hp -= dmg;
    this.emit('heroHit', { dmg });
    return s.hp <= 0 && this.fall() ? 2 : 1;
  }

  // The wind-up ran out without being broken. Returns true if the fight is over.
  bossMove(e) {
    const s = this.s, mv = BOSS_MOVES[factionOf(e.wave).id], c = s.cond;
    this.emit('bossMove', mv);
    if (mv.type === 'heavy') return this.hurt(e.dmg * 4) === 2;
    if (mv.type === 'heal') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12);
    else if (mv.type === 'haste') e.hasteT = 5;
    else if (s.hero !== 'sun') {
      if (mv.type === 'curse') { c.weaken = 6; c.slow = 6; }
      else { c.burn = 6; c.dot = e.dmg * 0.8; }
    }
    return false;
  }

  setStance(id) {
    const s = this.s;
    if (!STANCES[id] || s.stance === id || s.stanceT > 0) return false;
    s.stance = id; s.stanceT = 4;
    this.recalc();
    return true;
  }

  // Go to the first wave of any zone reached in this run.
  travel(zone) {
    const s = this.s;
    if (zone < 1 || zone > zoneOf(s.stats.runMaxWave)) return false;
    s.wave = (zone - 1) * 10 + 1;
    this.clearConds();
    this.spawn();
    return true;
  }

  setLoadout(slot, id) {
    const s = this.s;
    if (slot < 0 || slot >= SLOTS || !this.skillUnlocked(id) || s.loadout.includes(id)) return false;
    s.loadout[slot] = id;
    return true;
  }

  // The hero is struck down. Returns true if the fight is over (false: risen again).
  fall() {
    const s = this.s;
    if (s.hero === 'marrow' && s.reviveT <= 0) { s.reviveT = 30; s.hp = this.st.hp * 0.5; this.clearConds(); this.emit('revive'); return false; }
    this.retreat('death');
    return true;
  }

  kill() {
    const s = this.s, st = this.st, e = s.enemy, f = factionOf(e.wave);
    const pay = (e.boss ? 8 : e.elite ? 4 : 1) * (1 + 0.05 * e.mastery);
    const shards = enemyShards(e.wave) * pay * st.shardMult * (s.buff.harvest > 0 ? 3 : 1);
    const xp = 4 * 1.13 ** (e.wave - 1) * pay * st.xpMult;
    s.shards += shards; this.acc.shards += shards; this.acc.xp += xp;
    s.stats.kills++; s.streak++; s.fury++;
    if (e.elite && !e.boss) s.stats.elites++;
    const before = masteryTier(s.fkills[f.id] || 0);
    s.fkills[f.id] = (s.fkills[f.id] || 0) + 1;
    if (masteryTier(s.fkills[f.id]) > before) this.emit('mastery', { faction: f, tier: before + 1 });
    this.emit('kill', { shards, boss: e.boss });
    this.gainXp(xp);
    if (e.boss || this.rng() < (e.elite ? 0.35 : st.drop)) this.drop(e.wave, e.boss);
    if (e.elite === 'volatile') { const dmg = Math.min(s.hp - 1, e.dmg * 2 * st.taken); if (dmg > 0) { s.hp -= dmg; this.emit('heroHit', { dmg }); } }
    s.hp = Math.min(this.st.hp, s.hp + this.st.hp * 0.05);
    if (e.boss && !s.met.includes(f.id)) { s.met.push(f.id); if (!s.heroes.includes(f.id)) this.emit('heroMet', HEROES[f.id]); }
    if (s.autoAdvance && s.loop && e.boss) s.wave = e.wave - 9; // holding the zone: back to its first wave
    else if (s.autoAdvance) {
      s.wave++;
      if (s.wave > s.stats.runMaxWave) {
        s.stats.runMaxWave = s.wave;
        if (s.wave > (s.best[s.hero] || 0)) s.best[s.hero] = s.wave;
        this.recalc(); // renown and the crystal field follow the furthest wave
        if (e.boss && !s.oaths.includes('lone')) { s.pendingBoons++; this.emit('boon'); }
      }
      if (s.wave > s.stats.maxWave) {
        s.stats.maxWave = s.wave;
        const sk = SKILLS.find(k => k.unlock === s.wave);
        if (sk) this.emit('unlock', sk);
        if (s.wave === PRESTIGE_WAVE && !s.stats.prestiges) this.emit('prestigeReady');
      }
    }
    this.checkTrophies();
    this.spawn();
  }

  checkTrophies() {
    const s = this.s;
    for (const t of TROPHIES) {
      if (s.trophies[t.id] || !t.test(s)) continue;
      s.trophies[t.id] = 1; s.prisms += t.prisms; s.stats.totalPrisms += t.prisms;
      this.emit('trophy', t);
    }
  }

  collectField() {
    const s = this.s, got = s.field;
    s.shards += got; s.field = 0;
    return got;
  }

  prismGain() { return Math.floor(prismsFor(this.s.stats.runMaxWave) * (1 + oathBonus(this.s.oaths))); }

  // ---- heroes ----
  recruit(id) {
    const s = this.s, c = recruitCost(s);
    if (s.heroes.includes(id) || !s.met.includes(id) || s.prisms < c) return false;
    s.prisms -= c; s.heroes.push(id);
    this.checkTrophies();
    return true;
  }

  // ---- boons ----
  boonOffer() {
    const s = this.s;
    if (!s.pendingBoons) return null;
    if (!s.boonOffer) {
      const pool = BOONS.filter(b => (s.boons[b.id] || 0) < b.max).map(b => b.id);
      s.boonOffer = [];
      while (s.boonOffer.length < 3 && pool.length) s.boonOffer.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    }
    return s.boonOffer.map(id => BOONS.find(b => b.id === id));
  }

  pickBoon(id) {
    const s = this.s;
    if (!this.boonOffer()?.some(b => b.id === id)) return false;
    s.boons[id] = (s.boons[id] || 0) + 1;
    s.pendingBoons--; s.boonOffer = null;
    this.recalc();
    return true;
  }

  gainXp(xp) {
    const s = this.s;
    s.xp += xp;
    let up = false;
    while (s.xp >= xpNeed(s.level)) { s.xp -= xpNeed(s.level); s.level++; up = true; }
    if (up) { this.recalc(); this.emit('level', s.level); }
  }

  retreat(reason) {
    const s = this.s;
    s.wave = Math.max(1, s.wave - 1);
    s.autoAdvance = false; s.retryT = 20;
    s.streak = 0; s.fury = 0;
    s.hp = this.st.hp;
    this.clearConds();
    this.heroT = 0;
    this.emit('retreat', reason);
    this.spawn();
  }

  clearConds() { this.s.cond = { burn: 0, poison: 0, slow: 0, weaken: 0, dot: 0 }; }

  // advancing -> holding the zone (its ten waves in a loop) -> farming one wave -> advancing
  toggleAdvance() {
    const s = this.s;
    if (s.autoAdvance && !s.loop) s.loop = true;
    else if (s.autoAdvance) { s.autoAdvance = false; s.loop = false; }
    else s.autoAdvance = true;
    s.retryT = 0;
  }

  skillUnlocked(id) { return this.s.stats.maxWave >= SKILLS.find(k => k.id === id).unlock; }

  cast(id) {
    const s = this.s, def = SKILLS.find(k => k.id === id);
    if (s.cd[id] > 0 || !s.loadout.includes(id) || !this.skillUnlocked(id) || s.oaths.includes('silence')) return false;
    s.cd[id] = def.cd * this.st.cdr;
    this.emit('cast', def);
    if (id === 'strike') {
      const e = s.enemy;
      if (e.boss && e.wind > 0) { e.wind = 0; this.emit('interrupt', BOSS_MOVES[factionOf(e.wave).id]); }
      this.heroHit(8 * this.st.skillPow, 'skill');
    }
    else if (id === 'mend') { s.hp = Math.min(this.st.hp, s.hp + this.st.hp * 0.5); this.clearConds(); }
    else if (id === 'frenzy') s.frenzy = 6;
    else if (id === 'brace') s.buff.brace = 4;
    else if (id === 'harvest') s.buff.harvest = 10;
    else if (id === 'sunder') s.buff.sunder = 6;
    return true;
  }

  // ---- upgrades ----
  buyUpgrade(id, amount = 1) {
    const s = this.s, def = UPGRADES.find(u => u.id === id);
    let n = 0;
    const limit = amount === 'max' ? 1e4 : amount;
    while (n < limit && s.upgrades[id] < def.max) {
      const c = upgradeCost(def, s.upgrades[id]);
      if (s.shards < c) break;
      s.shards -= c; s.upgrades[id]++; n++;
    }
    if (n) this.recalc();
    return n;
  }

  buyRelic(id) {
    const s = this.s, def = RELICS.find(r => r.id === id);
    const c = relicCost(def, s.relics[id]);
    if (s.relics[id] >= def.max || s.prisms < c) return false;
    s.prisms -= c; s.relics[id]++;
    this.recalc();
    return true;
  }

  // ---- gear ----
  drop(wave, boss) {
    const s = this.s, zone = zoneOf(wave);
    const weights = RARITIES.map((r, i) => (boss && i === 0 ? r.w / 3 : r.w));
    let roll = this.rng() * weights.reduce((a, b) => a + b, 0), rarity = 0;
    for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) { rarity = i; break; } }
    const slot = ['weapon', 'armor', 'charm'][Math.floor(this.rng() * 3)];
    const R = RARITIES[rarity];
    let val = (0.1 + 0.03 * zone) * R.mult * (0.85 + this.rng() * 0.3);
    let stat = slot === 'weapon' ? 'atk' : slot === 'armor' ? 'hp' : ['shards', 'xp', 'critDmg'][Math.floor(this.rng() * 3)];
    if (stat === 'shards' || stat === 'xp') val *= 0.8;
    if (stat === 'critDmg') val *= 0.5;
    const nouns = ITEM_NOUN[slot];
    const item = {
      id: s.nextId++, slot, rarity, stat, set: factionOf(wave).id, val: Math.round(val * 1000) / 1000, zone,
      name: `${ITEM_PREFIX[rarity]} ${nouns[Math.floor(this.rng() * nouns.length)]}`,
      sell: Math.ceil(enemyShards(wave) * 10 * R.mult),
    };
    if (rarity >= 2) {
      const pool = Object.keys(STAT2).filter(k => k !== stat);
      item.stat2 = pool[Math.floor(this.rng() * pool.length)];
      item.val2 = Math.round((0.1 + 0.03 * zone) * R.mult * STAT2[item.stat2] * 1000) / 1000;
    }
    if (rarity === 4) s.stats.legendaries++;
    if (rarity < s.autoSalvage || s.bag.length >= BAG_SIZE) {
      s.shards += item.sell * this.st.shardMult;
      this.emit('salvaged', item);
      return;
    }
    s.bag.push(item);
    this.emit('drop', item);
  }

  equip(id) {
    const s = this.s, i = s.bag.findIndex(it => it.id === id);
    if (i < 0) return;
    const [item] = s.bag.splice(i, 1);
    if (s.gear[item.slot]) s.bag.push(s.gear[item.slot]);
    s.gear[item.slot] = item;
    this.recalc();
  }

  salvage(id) {
    const s = this.s, i = s.bag.findIndex(it => it.id === id);
    if (i < 0) return;
    const [item] = s.bag.splice(i, 1);
    s.shards += item.sell * this.st.shardMult;
  }

  salvageBelow(rarity) {
    const s = this.s;
    for (const it of s.bag.filter(it => it.rarity < rarity)) this.salvage(it.id);
  }

  isUpgrade(item) {
    const cur = this.s.gear[item.slot];
    if (!cur) return true;
    return cur.stat === item.stat ? item.val > cur.val : null;
  }

  // ---- prestige ----
  prestige(hero, oaths = []) {
    const s = this.s, gain = this.prismGain();
    if (!gain) return 0;
    s.prisms += gain; s.stats.totalPrisms += gain; s.stats.prestiges++;
    if (s.heroes.includes(hero)) s.hero = hero;
    s.boons = {}; s.pendingBoons = 0; s.boonOffer = null; s.field = 0;
    s.oaths = s.stats.maxWave >= OATH_WAVE ? OATHS.map(o => o.id).filter(id => oaths.includes(id)) : [];
    s.streak = 0; s.fury = 0; s.volley = 0; s.reviveT = 0;
    this.checkTrophies();
    s.shards = 0; s.level = 1; s.xp = 0; s.wave = 1;
    for (const k in s.upgrades) s.upgrades[k] = 0;
    for (const k in s.cd) s.cd[k] = 0;
    for (const k in s.buff) s.buff[k] = 0;
    s.loop = false; s.stanceT = 0;
    s.bag = []; s.frenzy = 0; s.autoAdvance = true; s.retryT = 0;
    s.stats.runMaxWave = 1; s.stats.runTime = 0;
    s.rates = { shards: 0, xp: 0 };
    this.acc = { shards: 0, xp: 0, t: 0 };
    this.recalc();
    s.hp = this.st.hp;
    this.clearConds();
    this.spawn();
    return gain;
  }

  // ---- offline ----
  applyOffline(seconds) {
    const s = this.s;
    const t = Math.min(seconds, OFFLINE_CAP);
    const shards = s.rates.shards * t * this.st.offline;
    const xp = s.rates.xp * t * this.st.offline;
    const before = s.level;
    const field = Math.min(this.st.fieldCap - s.field, this.st.fieldRate * seconds);
    s.field += field;
    s.shards += shards;
    if (xp > 0) this.gainXp(xp);
    s.hp = this.st.hp;
    return { seconds, counted: t, shards, field, levels: s.level - before, capped: seconds > OFFLINE_CAP };
  }

  serialize() { this.s.lastSeen = Date.now(); return JSON.stringify(this.s); }
}
