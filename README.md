# ember-cup-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Fixmood/ember-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Fixmood/ember-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Ember Cup is an original seven-a-side browser soccer game. Lead Ember FC through a three-match cup run — quarter-final, semi-final, final — against Harbor Tide, Granite Rovers and the Velvet Comets. Shape moves with passes and through balls, press and tackle to win it back, mind your stamina, and hold the shot button to charge a strike for the corner. Three difficulty levels, a live scoreboard and clock, goal celebrations with a reacting crowd, synthesized WebAudio sound, throw-ins, corners, goal kicks, golden goal, and full-time stats. No build step and no network: plain static files under `game/`.

## Controls

- Move: WASD / arrow keys · Sprint: Shift (watch the stamina bar)
- Pass: J / Z · Through ball: L / C · Switch player: Space
- Shoot: hold and release K / X, aiming with movement or the mouse; or click to shoot at the cursor
- Tackle: J / Z when defending · Pause: P · Mute: M · Restart: R

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. `main.ts` is the make.fun hand-in entrypoint: it copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes the dossier with the vendored library in `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
