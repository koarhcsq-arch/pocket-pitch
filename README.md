# Pocket Pitch

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/koarhcsq-arch/pocket-pitch/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/koarhcsq-arch/pocket-pitch/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Pocket Pitch** is a five-a-side arcade football game that plays in a desktop browser,
fully offline, from static files. Two teams of five, a striped pitch with two goals, a
scoreboard and a two-minute match clock: most goals when the whistle goes wins.

- **You versus the CPU.** You defend the left goal and attack the right one. Your player
  is the one with the yellow ring — control switches to whoever is nearest the ball.
- **Dribbling, passing, pressing, shooting.** The ball rides at the carrier's feet,
  defenders can nick it, goalkeepers guard their line and rush a loose ball in the box,
  and team-mates hold a formation that leans toward the play.
- **Stamina matters.** Sprinting drains the meter; an empty meter means no sprint, so
  shape the move instead of chasing everything.
- **Goals feel like goals.** A flash, confetti, a roaring crowd (synthesised with
  WebAudio — no audio files), then the conceding team kicks off.
- **A match that ends.** Two minutes on the clock, a full-time whistle, a result screen
  (win, draw or loss) and one key to play again.

## Controls

| Action | Keys |
| --- | --- |
| Move | Arrow keys or WASD |
| Sprint | Hold Shift |
| Shoot | Hold Space to charge the power meter, release to fire |
| Pass | J or X — or click the pitch where the pass should go |
| Pause | P or Escape |
| Start / play again | Enter, R, or click |

## Run it

Serve `game/` with any static file server and open it in a desktop browser, e.g.:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080/
```

No install, no build step, no network: every script the page loads is a file under
`game/`, and all sound is synthesised in the browser.

## How the entry is packed

`main.ts` at the repository root is the entry program: it copies `game/` and
`screenshots/` into an output folder and writes `dossier.json` there with
`buildDossier` from `vendor/makefun-game.ts` (the kit's library, unchanged).

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (constants), `random.js` (seeded RNG), `physics.js` (ball physics and
  goals), `ai.js` (the brains for both teams), `world.js` (the match step),
  `input.js`, `sound.js` (WebAudio synth), `render.js` (canvas drawing),
  `shots.js` (the staged screenshot scenes) and `main.js` (boot and loop).
- `screenshots/` — four real renders of the game at 1280×800, taken with headless
  Chrome from the `?shot=` scenes in `shots.json`: title, open play, a goal, full time.
- `LICENSE` — MIT.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
