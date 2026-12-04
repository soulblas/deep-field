# DEEP FIELD

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/soulblas/deep-field/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/soulblas/deep-field/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**A survey run in the Kestrel Reach.** Fourteen sites, one relay, and a drift storm eating the map
behind you. Fly the skiff with real thrust and drift, hold the survey beam on a site, bank the lumen
it answers with, and spend it at the relay on fuel and hull before the storm takes the reach. Chart
every site and dock again to map the field; run out of fuel or hull and the run closes on what you
banked.

An original game built for make.fun's *Make the best space exploration game* bounty: its own idea,
names, charts, procedural art and synthesised sound. No image file, no audio file, no font file, no
network request — every planet, ring, hulk and comet is drawn in canvas, and every sound is WebAudio,
from the files under `game/`.

## Play

```
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. The game is static files under `game/`: any static
server serves it, with no build step and nothing loaded over the network.

| key | what it does |
| --- | --- |
| `W A S D` / arrows | thrust, with inertia and drag |
| `Space` | boost burn, costs fuel |
| `Shift` | brake |
| mouse | aims the survey beam |
| `E` / left click | hold 1.2 s to survey the site under the beam |
| `Q` | drop a beacon, costs fuel |
| `D` | dock at the Kestrel Relay (within its ring) |
| `P` / `M` | pause / mute |

Fuel drains with thrust; the storm closes one ring a day and deletes the sites it swallows. The
relay sells fuel and hull patches for lumen. The log records every survey, every hull bite and every
ring the storm takes.

## Layout

```
game/index.html          the page: one canvas, one module script, nothing else
game/src/config.js       every tuning number, colour, site class and control
game/src/random.js       mulberry32 and the seeded helpers a reach is built from
game/src/input.js        keyboard and mouse, edges cleared each frame
game/src/audio.js        WebAudio: thruster noise, survey ping, storm thunder, relay blips
game/src/starfield.js    tiled parallax stars and nebula haze, all procedural
game/src/survey.js       the beam's target, its hold, and the roll a finished survey makes
game/src/world.js        the rules: thrust and drift, sites, storm rings, the relay's economy, log
game/src/render.js       the chart screen: sites, storm front, relay, ship, beam, HUD, log
game/src/overlays.js     the title card, the dock, the profit screen, the pause card
game/src/shots.js        the ?shot= scenes, staged by playing the real rules forward
game/src/main.js         the loop, the screens and the wiring
vendor/makefun-game.ts   make.fun's dossier library, copied from the kit unchanged
main.ts                  hands the game in: copies game/ and screenshots/ to $MAKEFUN_OUTPUT_DIR,
                         writes dossier.json with buildDossier
screenshots/             four real renders of the game in Chromium
```

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node.js 22.18 or later; `main.ts` runs its TypeScript as it is. The output holds `game/`,
`screenshots/` and `dossier.json`, which is what `buildDossier` from `vendor/makefun-game.ts`
writes from both.

## License

MIT. See [LICENSE](LICENSE).
