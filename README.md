# CINDERLINE — Six Seconds to Glory

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Fixmood/ember-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Fixmood/ember-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Cinderline is an original seven-a-side browser soccer game built around one hook: **Ember Overload**. Pass, press, ignite, strike — six seconds of flame-trailed pace and power when the meter fills. It has an ember-lit stadium identity: drifting sparks over the stands, ad boards, a reacting crowd, and a golden trophy waiting at the end of the run. You lead Cinderline FC through a three-match cup — quarter-final, semi-final, final — and every opponent plays differently:

- **Harbor Tide** (quarter-final) are balanced and patient.
- **Granite Rovers** (semi-final) are physical: they recover from tackles faster and lean on you.
- **Velvet Comets** (the final) counter at pace: their carriers run faster and shoot earlier.

## How it plays

Shape moves with passes and through balls — teammates make support runs to open lanes, and a completed pass answers with a ring at the receiver's feet. Defend by pressing: opponents intercept your dribble path rather than chasing your heels, screen passing lanes on Legend, and tackle when you dawdle. Sprinting drains stamina (watch the arc at your player's feet), and holding the shot button charges a strike with an aim line, a filling charge arc, and a power bar — release to fire for the corner. Shots, tackles, saves and goals land with a brief hit-stop slow-motion beat, ember shot trails, grass-kick particles, a bulging net, and a skippable celebration with confetti, the scorer's number, and the new score.

**Ember Overload** is the signature hook: completed passes, tackles won and shots on target stoke the EMBER meter, and at full it ignites for six seconds of extra pace, a flame trail, and heavier shots — a reason to keep the ball moving and press with intent.

The full match frame is here: live scoreboard and 90-minute clock, cup-round HUD, mini radar, throw-ins, corners, goal kicks, diving goalkeepers who hold or parry, posts, golden goal with a fiery vignette when a knockout match is level, and full-time stats (shots, on target, passes, tackles, possession). Win the final and Cinderline FC lift the cup.

## Difficulty

Three levels change behaviour, not just speed. Rookie forgives a heavier first touch and presses with one player; Pro presses in pairs and shoots with intent; Legend adds lane-screening, sharper goalkeeper anticipation, and faster reactions. Match length is selectable (2, 3 or 5 minutes, mapped onto the 90-minute clock).

## Controls

- Move: WASD / arrow keys · Sprint: Shift (mind the stamina arc)
- Pass: J / Z · Through ball: L / C · Switch player: Space
- Shoot: hold and release K / X, aiming with movement or the mouse; or click to shoot at the cursor
- Tackle: J / Z when defending · Press with the mouse: click
- Pause: P · Mute: M · Restart: R · Skip celebration: Enter / Space / J / click

## Under the hood

Plain static files under `game/`, no build step and no network. The code is split by responsibility into small ES modules: `config` (pitch, kits, cup rounds, difficulty), `world` (match state and particles), `input` (keyboard and mouse), `actions` (pass, through ball, shoot, tackle), `ai` (shape, pressing, support runs, goalkeeper anticipation, opponent carrier decisions), `physics` (movement, dribbling, saves, posts, goals, restarts), `render` (pitch, crowd, players, HUD, menus, banners), `audio` (fully synthesized WebAudio: whistle, kicks, posts, saves, crowd, goals), and `main` (game loop, phases, menus, deterministic screenshot scenes). Deterministic scenes for screenshots live behind `?shot=title|play|goal|fulltime&seed=1`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. `main.ts` is the make.fun hand-in entrypoint: it copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes the dossier with the vendored library in `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
