# Street Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mattchen1029/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mattchen1029/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Street Strikers** is a fast 5-a-side arcade soccer game: Azure FC (blue, yours) against Crimson FC (red) in a two-minute match on a striped street pitch. Pass, sprint, shoot — and mind your stamina, because a tired striker cannot outrun a defender.

## How it plays

- **Move** with WASD or the arrow keys. The white ring marks the player you control; control switches to the Azure player nearest the ball.
- **Sprint** with Shift — it drains stamina (the bar under your player), and a tired player jogs.
- **Shoot** with Space: hold to charge power (the gold bar above your player), release to shoot. Aim with the mouse — the shot bends toward where you point inside the goal mouth. Hard shots rise off the grass and leave a trail.
- **Pass** with X (best team-mate ahead) or by clicking a spot on the pitch (the team-mate lined up with it).
- **Tackle** by pressing the ball carrier: stay glued to them and the ball pops loose.
- Goalkeepers guard their line, rush out at shots, and clear the ball upfield. The crowd jumps and roars when the ball crosses the line, confetti falls, and the scoreboard and clock sit at the top throughout. The match ends at full time — press R for a rematch.

The other side is no pushover: Crimson's forwards dribble around defenders, pass under pressure, and shoot when they get in range.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — just static files under `game/`.

## Files

- `game/index.html` — the page; `game/src/main.js` runs the match.
- `game/src/config.js` — tuning, teams and formations.
- `game/src/physics.js` — ball and player movement, tackles, goals.
- `game/src/ai.js` — team-mates, opponents and goalkeepers.
- `game/src/render.js` — pitch, players, ball, scoreboard and screens.
- `game/src/audio.js` — whistle, kick, crowd cheer, all synthesised with WebAudio.
- `game/src/input.js` — keyboard and mouse.
- `game/src/random.js` — seeded random for reproducible demo scenes.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

Screenshots in `screenshots/` are real renders of the game: title, mid-match, goal celebration and full time (see `shots.json` for the scene each one shows).

---

<sub>Entered on [make.fun](https://make.fun/?ref=r2d6z7t8&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
