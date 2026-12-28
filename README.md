# Button House — a curling club championship

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Vins1206/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Vins1206/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game that runs offline in a desktop browser from its own
static files. You skip the Ember Curling Club against the Frostbite CPU over
four ends, six stones each: guards, draws, freezes and takeouts, with the
hammer passing to whoever did not score.

## How to play

- **Mouse** aims; **arrow keys** nudge the line and weight.
- **Q / E** sets the turn — the stone curls toward that side, more sharply
  as it slows. The dotted preview bends with the curl.
- **Hold mouse or SPACE** to charge weight, **release** to deliver.
  Keys **1 / 2 / 3** preset Guard, Draw and Takeout weight.
- While your stone slides, **hold to sweep**: it travels farther and
  straighter until the brooms tire. Wiggling the mouse sweeps harder.
- Only the team closest to the button scores, one point per stone nearer
  than the opponent's best. A blank end keeps the hammer; a tie after
  four ends goes to an extra end.
- **H** help, **P** pause, **M** sound, **R** restart. Three difficulties:
  Club, Pro and Champion change how straight the CPU throws and how
  cleverly its skip calls the game.

## Run it

Serve `game/` with any static file server, or from this directory:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries: plain ES modules and
canvas, with synthesized rink sounds (granite rumble, broom swish, the
clack of a takeout).

## Layout

- `game/index.html`, `game/style.css` — the page shell.
- `game/src/config.js` — sheet geometry, teams, tuning.
- `game/src/physics.js` — slide, curl, sweeping, collisions, scoring.
- `game/src/ai.js` — the skip's shot selection and aim solver.
- `game/src/render.js` — sheet, house, stones, brush trail, scoreboard.
- `game/src/input.js` — mouse and keyboard.
- `game/src/audio.js` — synthesized sound, no audio files.
- `game/src/main.js` — match flow: ends, hammer, deliveries.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — four staged renders of the game itself
  (`?shot=cover|aim|score|final`).

MIT licensed; see `LICENSE`.
