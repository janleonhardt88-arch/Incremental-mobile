# Handover: Shardwake (Shardrealms idle RPG)

State as of 2026-11-28. Repo `janleonhardt88-arch/Incremental-mobile`, branch `ccr-1aeaa839-dij8q4`
(no PR opened, nothing on a default branch yet).

## Update from the PC session (2026-11-28, committed locally, not pushed)

The look now uses the real Shardrealms art. `node tools/import-art.cjs <path to OpenAOS>` copies it into
`art/` (about 2.9 MB) and writes `js/art.js`; re-run it when the game art changes. This replaces what
"The next task" and "Where the look lives" below describe.

- Enemies: per faction the game's `inf1`, `inf2`, `mon` and the hero as boss, facing west, with attack and
  death frames. Faction and unit names come from the game's English texts (`js/game.js` reads them from
  `js/art.js`), so the invented names are gone. Team colour (green in the sheets) is recoloured per faction.
- Player: the Heavenforge hero (`sky_hero`) in blue, facing east. This is a stand-in until the owner decides
  who the player is. Zone 14 fights the same hero in red.
- Battlefield: painted ground, scenery props, crystals and remains from the game (`buildScene`, `scar` in `js/ui.js`).
- Interface: slate plaques, Pirata One font (OFL, licence in `art/font/`), faction emblems, game icons for
  upgrades, relics and skills (`ICON` in `js/ui.js`; several are stand-ins picked by eye).
- Still placeholder: a few toast emojis, the "More" menu glyph, the app icon.
- Checked only in an emulated phone browser (375x812 and 360x620). `npm test` ends with "ok".

## Depth and replay value (PC session, 2026-11-28)

Added because the loop was one line without decisions (always buy the cheapest upgrade). All rules are in
`js/game.js`, the new "Hero" tab is `renderHero` in `js/ui.js`.

- Heroes (`HEROES`): one per faction, each with one rule of its own. The run starts with the Heavenforge hero;
  beating a faction hero makes it recruitable for prisms (`recruitCost`, rising). The hero for the next run is
  chosen when shattering. Player sprites: `art/u/h_<faction>.png`, facing east, in blue.
  This answers open question 1 provisionally; the owner has not confirmed it.
- Renown: every 10 waves of each hero's best run gives +2% damage and health to all heroes.
- Boons (`BOONS`, 18): the first kill of a faction hero in a run offers one of three; they last until the next shatter.
- Veterans (`AFFIXES`): 12% of line enemies carry one rule and pay four times as much; faction heroes go into a
  frenzy below half health and carry a rule from the second circle on.
- Mastery per faction from kills (`MASTERY`), trophies that pay prisms once (`TROPHIES`), rare and better gear has a second stat.
- Pacing: enemy growth was raised (health 1.18, damage 1.175 per wave). The simulation's first run reaches wave 30
  after 5 minutes and wave 60 after 30; each further run gets about 10 waves deeper.
- `npm test` now also plays every hero for 20 minutes (they must stay within 15 waves of each other), loads a
  save from before these systems, and compares two ways of choosing boons.
- Not done: the four sides, buildings, harvesters as their own system. Hero rules are balanced by simulation
  only, nobody has played them by hand for long.

## Second depth pass and phone polish (PC session, 2026-11-28, evening)

The owner asked twice for real depth and then for "everything" on the list of improvements. Added:

- Stances (`STANCES`): Assault, Guard, Plunder, switched in battle (4s between changes).
- Faction hero moves (`BOSS_MOVES`): every faction hero winds up a signature move every 7s (2.5s warning in red).
  Shard Strike during the wind-up breaks it. Faction heroes now have 10x health and 1.4x damage so fights last.
- Six skills for three slots (`SKILLS`, `SLOTS`, loadout in the Hero tab): Brace, Shard Call, Sunder are new.
- Sets (`SETS`): every item carries the faction it dropped from; 2 and 3 pieces of one faction give a bonus.
- Zone travel (tap the zone name) and holding a zone (the chip cycles advancing / holding zone / farming wave).
- Crystal field: the Harvesters upgrade also fills a field that keeps filling while the game is closed (1h, relic
  Deep Veins up to 6h) and is collected by hand.
- Oaths (`OATHS`): from wave 61 ever reached, handicaps can be sworn at a shatter for more prisms.
- One-time hints (`TIPS` in `js/ui.js`), singular enemy names, no emojis left in messages.
- Sound (14 files in `art/sfx`, from the game's audio folder: weapon hits come from its three CC0 packs, the
  interface sounds are synthesised by the game's own scripts; no voice or death recordings were taken) with a
  setting to switch it off, effects from the game (`art/fx`), the hero walks on between enemies.
- App icon: a shard crystal (the mod's own icon is still the engine default). The service worker now stores
  all art at install (`art-files.js`, written by the import script), so new zones work offline.
- `npm test` also checks sets, travel, holding a zone, the crystal field, oaths and that hero moves happen.

Open: none of this was played by hand for long, and not on a real phone. Names of stances, moves, sets, oaths
and skills are invented in English and unreviewed. The four sides and buildings are still not built.

## What this is

A mobile idle auto-battler set in the owner's own world, Shardrealms (German: Splitterreiche).
Dependency-free web app / PWA, English in-game text, portrait layout, max width 480px.
"Shardwake" is a working title; the owner has not confirmed it.

## The next task

**Match the visual style to the real Shardrealms game.** The owner said the current look must be
adapted to the game and that the assets live on their PC in a folder called **"open AOS"**
(earlier also referred to as `splitterreiche/shardrealms`). The cloud session could never reach that
folder, so everything visual so far was built from a text description only.

In the PC session:
1. Find the Shardrealms assets in "open AOS": unit and hero sprites, ground and crystal tiles,
   palette, UI elements, font. Ask the owner where they are if it is not obvious.
2. Replace the generated placeholder art with the real assets (see "Where the look lives").
3. Check the result in a phone-sized browser window.

## Run and test

    npm start     # python3 -m http.server 8080, then open http://localhost:8080
    npm test      # headless pacing simulation, prints waves reached, must end with "ok"

No build step, no dependencies. ES modules, so it must be served over HTTP, not opened as a file.
For debugging in the browser console, `window.__game()` returns the live game object.

## Files

- `js/game.js` – all rules and balance numbers, no DOM access. Faction data is `FACTIONS`.
- `js/ui.js` – rendering, input, saving, and all generated graphics.
- `css/style.css` – the whole theme (colours are variables at the top).
- `index.html`, `manifest.webmanifest`, `sw.js` (network-first cache), `icons/`.
- `test/sim.mjs` – greedy-player simulation used as the pacing check.

## What is implemented

- Zones of 10 waves; wave 10 is a timed boss (30s). On death or timeout the hero falls back one
  wave, farms, and retries after 20s (setting). Tapping the enemy deals extra damage.
- Shards are the single resource (kills drop them, all upgrades cost them).
- Six upgrades: Weapons, Armor, Tempo, Precision, Ferocity, Harvesters; buy x1 / x10 / Max.
- Hero level from experience; three skills unlocked by furthest wave ever (11, 21, 31):
  Shard Strike, Mend (heals and cleanses), Frenzy.
- Gear drops in three slots and five rarities, 20-slot bag, auto-salvage.
- Prestige ("Shatter") from wave 30: resets shards, level, upgrades, bag; keeps equipped gear.
  Pays prisms, spent on eight permanent relics.
- Each zone is one of the 14 factions (order in `FACTIONS`, then the cycle repeats stronger).
  Three unit names per faction plus its hero as boss. Faction traits: stat multipliers, attack
  interval, a condition on hit (burn, poison, slow, weaken) or spirit evasion (attacks miss).
- Offline gains up to 8h at 50% (relic raises it), autosave to localStorage key
  `shardwake-save-v2`, export/import, reset.

## Where the look lives (all placeholder, all in `js/ui.js` unless noted)

- `HERO_MAP` / `HERO_COLORS`: hand-typed 16x16 pixel hero.
- `TEMPLATES` + `enemySvg()`: enemies are four mirrored 16x16 templates (human, beast, spirit,
  construct) tinted per faction from `pal` in `FACTIONS` (`js/game.js`). Not real unit art.
- `sceneSvg()`: generated battlefield (dead trees, ruins, mud, glowing crystals). Side view; the
  real game is pixel art seen obliquely from above.
- `scar()` and `.scar` CSS: bones, craters and scorch marks left by kills.
- Menu icons are emojis turned grey with a CSS filter (`.em, .ic, .si`); currency icons are CSS
  shapes (`.cur`, `.cur.pr`).
- App icon: `icons/icon.svg`, PNGs rendered from it.

## Known gaps

- Only ever tested in an emulated phone browser (Playwright, Pixel 7). Not tested on a real phone;
  home-screen install and offline use are untested.
- Early pacing is fast: the simulation reaches wave 40 in 5 minutes and stalls around wave 70-80
  after 30 minutes of a first run.
- Many unit and hero names were invented in English (e.g. "Lord of Mourning", "Cinder Thane");
  the owner has not reviewed them.
- Not built yet from the lore: the four sides (Covenant, Grave, Blight, Havoc), three ranks with
  veteran names, hero aura, buildings, harvesters as their own system.
- Not hosted anywhere. GitHub Pages on this branch would work; the owner has to enable it.

## Open questions for the owner

1. Does the player choose a faction and play its hero, or stay a nameless lone fighter?
2. Which faction belongs to which of the four sides?
3. Keep the title "Shardwake", or put "Shardrealms" in the name?

## Rules from the owner's brief

Own world, grimdark-light: no names, characters or symbols from other game worlds. Ash-grey muddy
land, dead trees, ruins, bones; crystals are the only cold glowing accent. Figures heroic, not cute:
closed helmets, masks, worn steel, torn cloaks, no friendly faces. Pixel art.
