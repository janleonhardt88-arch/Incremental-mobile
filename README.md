# Shardwake

An idle auto-battler RPG for phones, set in the Shardrealms (Splitterreiche), built as a
dependency-free web app (PWA).

Your hero fights through the fourteen factions of the shattered continent. Each zone is ten waves of
one faction and ends with its hero as a timed boss. Factions fight differently: some burn, poison,
slow or weaken, spirits are hard to hit. Shards are the only resource; spend them on upgrades, equip
dropped gear, use skills, and once you reach wave 30 *shatter* the world to restart with prisms for
permanent relics. Progress continues (at reduced efficiency) while the game is closed.

## Run

No build step. Serve the folder over HTTP and open it on a phone or in a mobile-sized browser window:

    npm start        # python3 -m http.server 8080

Hosted on any static host (e.g. GitHub Pages) it can be added to the home screen and played offline.

## Layout

- `js/game.js` – all game rules and balance numbers; no DOM access
- `js/ui.js` – rendering, input, saving (localStorage)
- `css/style.css` – the whole visual theme
- `test/sim.mjs` – headless pacing check (`npm test`)
