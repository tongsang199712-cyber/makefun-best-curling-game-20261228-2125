# Aurora Ice — Midnight Curling Club

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/tongsang199712-cyber/makefun-best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/tongsang199712-cyber/makefun-best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game under the northern lights: six ends, eight stones a side,
the hammer passing to whoever did not score, free-guard-zone protection for the
first five stones, hog-line and back-line rules, and an extra end if you are tied.
You skip **EMBER** (red); the Glacier skip (blue) simulates draws, guards,
freezes and take-outs with the same physics you play under, at three difficulties.

![The house at midnight](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in a desktop browser — static files, no network, no build
step — or serve it locally:

```sh
node serve.ts        # http://localhost:8080
```

- **Mouse** aims the skip's broom; the dashed line and gold ghost path show the curl.
- **Hold mouse / Space** to charge the weight (GUARD → DRAW → HACK → CONTROL → PEEL),
  release to deliver. **Q / E** sets in-turn or out-turn; arrow keys fine-aim.
- **Scrub the mouse side to side, or hold S**, to sweep: sweeping cuts drag and
  straightens the curl, and leaves a glossy brush trail on the ice.
- **Shift** fast-forwards a slide, **M** mutes, **R** returns to the title.
- A live house-cam inset keeps the far end readable while you aim and sweep.

## How it is built

Plain ES modules under `game/src/`, one job each: `config.js` (sheet geometry,
weights, teams), `physics.js` (friction, curl, collisions, sweeping),
`rules.js` (hammer, free guard zone, scoring), `ai.js` (the Glacier skip's shot
search), `render.js` (aurora rink, ice, stones, sweepers), `hud.js` (scoreboard
and overlays), `input.js`, `audio.js` (generated WebAudio: ice rumble, granite
clacks, broom swishes), `main.js` (match flow). All art and sound are generated
in code; the game ships no image or audio assets.

`main.ts` (Node 22, standard library only) hands the entry in: it copies `game/`
and `screenshots/` to `/output` and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`. Locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see [LICENSE](LICENSE).
