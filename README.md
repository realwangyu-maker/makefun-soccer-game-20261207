# makefun-soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/realwangyu-maker/makefun-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/realwangyu-maker/makefun-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 2-minute five-a-side soccer game — Neon Strikers vs Ember Rovers — played in a desktop browser from static files, no network requests. Two goals, two teams, a ball, a scoreboard and a clock, and a match that ends at full time. Passing, pressing, shooting and stamina; a goal brings a GOAL! banner and a jumping crowd.

## Run it

Serve `game/` with any static server and open it in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
```

Controls: Move: WASD / Arrows · Shoot: Space · Pass: X · Click: pass toward the click (shoot near the goal) · Sprint: Shift (drains stamina) · Pause: P

## Files

- `game/` — the playable game (`index.html` + `src/*.js`), no network requests
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 4 real renders of the game (kickoff, play, goal, full time)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=dtjy6xwd&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
