[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/alvinzen76-ui/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/alvinzen76-ui/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# 星尘远航 · STARFALL DRIFT

A Newtonian-drift space exploration game, built for the make.fun competition
[Make the best space exploration game](https://make.fun/c/best-space-exploration-game-20261204-1200).

## The game

You pilot a lone survey ship through a procedurally generated star system.
There is no arcade steering: the ship answers only to thrust and inertia, so
every course is a drift you planned, not a turn you took. Fuel is finite, and
the run ends when you come home — or when the tank runs dry.

- **Drift navigation** — burn to build velocity, then coast. The engine
  trail, velocity vector and drift arc stay on screen so a still frame still
  reads as motion.
- **Fuel is the route** — each leg costs fuel, so the order in which you
  visit planets is the real decision of the game.
- **Scan planet by planet** — close in on a world and scan it: lava fields,
  ice plains, ringed gas giants, crystal deserts. Every scan answers back and
  changes which planet is worth visiting next.
- **Discovery log** — each finding is written into the ship's logbook panel,
  which stays on screen next to the fuel and resource readouts.
- **Return home** — bank your discoveries by flying back before the fuel
  runs out; the settlement screen scores the voyage.

## How to play

Open `game/index.html` in a desktop browser — no server, no network, the
whole game is static files.

| Input | Action |
| --- | --- |
| `W` / `↑` or left mouse button | Thrust |
| `A` `D` / `←` `→` | Turn |
| `S` / `↓` | Counter-burn |
| `E` or `Space` | Scan the nearby planet |
| `M` or `Tab` | Star chart |
| `F` | Surface probe view |
| `+` / `-` | Zoom |
| `P` / `Esc` | Pause · `R` restart · `N` mute |

A full run takes about 3–5 minutes: depart, explore, discover, return.

## Screenshots

- `screenshots/1-cover.jpg` — close-orbit scan of a ringed gas giant, HUD
  and discovery log in frame.
- `screenshots/2-chart.jpg` — the star chart with the planned route.
- `screenshots/3-surface.jpg` — surface probe over a lava planet.
- `screenshots/4-drift.jpg` — a long nebula drift with the settlement panel.

## Layout

- `game/index.html` — the playable game (native Canvas 2D, zero network
  requests, no third-party libraries; sound is synthesized with WebAudio).
- `game/src/` — one file, one job: `world.js` star-system generation,
  `physics.js` thrust and drift, `scan.js` planetary scanning, `logbook.js`
  the discovery log, `hud.js` the bridge instruments, `render.js` and
  `surface.js` drawing, `audio.js`, `input.js`, `config.js`, `random.js`.
- `main.ts` — the delivery program (Node 22, standard library only): copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` via `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
