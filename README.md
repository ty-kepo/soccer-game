# Golden Boot Stadium

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ty-kepo/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ty-kepo/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side soccer match under the floodlights. You lead **Golden Boot FC**
(gold shirts) against **Crimson Rovers** on a striped night pitch with two
goals, a live scoreboard and a 90-minute clock that runs in 90 seconds.
Score more before full time — and if the match is level, the **Golden Boot
penalty shootout** decides the trophy: five kicks each, sudden death after,
against a keeper who learns your favourite corner.

## How to play

- **WASD / Arrow keys** — move the highlighted player (gold ring). **SHIFT** sprints.
- **Mouse** — aim passes and shots.
- **Hold SPACE or mouse button** — charge shot power; release to shoot. Gold-zone power flies true; full power risks the woodwork.
- **X** — pass to the best-placed teammate, or tackle when defending.
- **Q** — switch the controlled player. **P** pause · **R** restart · **M** mute.
- Teammates hold formation, make runs and press as a unit; both keepers track the ball, rush loose balls and parry shots. Throw-ins, corners and goal kicks restart play after the ball leaves the pitch.
- **Shootout:** aim over the 9 zones, hold for power, release to shoot — repeat a corner and the keeper starts leaning that way ("The keeper is reading your pattern!"). When you keep goal, watch the shooter's run-up lean and click a zone to dive.
- Three difficulties — **Amateur**, **Professional**, **Legend** — raise AI speed, pressing, keeper reactions and shootout cunning. Win to lift the Golden Boot trophy.

## Run it

Static files, no build step, no network. Serve `game/` with any static server:

```
node serve.ts        # then open http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` to `/output` and writes
`dossier.json` with the vendored make.fun library):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/style.css` — the shell and screen-reader status line.
- `game/src/config.js` — pitch, teams, difficulties, clock formatting.
- `game/src/state.js` — match state, kickoff resets, shootout record, keeper learning.
- `game/src/physics.js` — movement, ball physics, posts, saves, goals, throw-ins, corners, goal kicks.
- `game/src/ai.js` — formation play, pressing, tackling, AI dribbling, passing, shooting, goalkeeping.
- `game/src/shootout.js` — the Golden Boot penalty shootout with a learning keeper and run-up tells.
- `game/src/render.js` — night stadium, striped pitch, players, scoreboard, banners, shootout goal view, trophy.
- `game/src/input.js`, `game/src/sound.js` — keyboard/mouse input and synthesized WebAudio sound.
- `game/src/main.js` — match flow and player control. `game/src/shots.js` — screenshot presets (`?shot=start|play|goal|trophy`).
- `main.ts` — the hand-in program. `serve.ts` — a local static server for play-testing.

All art is drawn with canvas code and all sound is synthesized with WebAudio;
the game loads nothing from the network.

## License

MIT — see `LICENSE`.
