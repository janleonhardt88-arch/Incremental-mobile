# Shardwake

An idle auto-battler RPG for phones, built as a dependency-free web app (PWA).

Your hero fights through zones of ten waves, each ending in a timed Warden boss. Spend gold on
upgrades, equip dropped gear, use skills, and once you reach wave 30 *shatter* the world to restart
with permanent relics. Progress continues (at reduced efficiency) while the game is closed.

## Run

No build step. Serve the folder over HTTP and open it on a phone or in a mobile-sized browser window:

    npm start        # python3 -m http.server 8080

Hosted on any static host (e.g. GitHub Pages) it can be added to the home screen and played offline.

## Layout

- `js/game.js` – all game rules and balance numbers; no DOM access
- `js/ui.js` – rendering, input, saving (localStorage)
- `css/style.css` – the whole visual theme
- `test/sim.mjs` – headless pacing check (`npm test`)
