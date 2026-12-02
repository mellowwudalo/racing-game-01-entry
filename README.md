# Ember Ridge Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/mellowwudalo/racing-game-01-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/mellowwudalo/racing-game-01-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Three laps, three AI rivals, three tracks and three cars that handle differently. Brake early for the corners — the rivals do, and the race is won on the way out.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Drive with **WASD or arrow keys**, **R** restarts, **M** mutes. Pick a track and a car on the menu, then fight from the back of the grid to the front over 3 laps.

- **3 tracks** — Ember Ridge (twisty mountain loop), Harbor Loop (fast sweepers and a late chicane), Dune Circuit (technical S-curves).
- **3 cars** — Falcon GT (balanced), Badger MK-II (grippy, best out of corners), Wasp R (highest top speed, tail-happy).
- **A field that stays close** — rivals brake for the bends they can see coming and rubber-band gently, so the pack never spreads out.
- **Feel** — drift with visible tyre marks and smoke, sparks and speed loss when you scrape the barrier, dust and drag off the asphalt, a countdown start, live lap/speed/position HUD, best-lap timing and a results table.
- **Sound** — fully synthesised engine and skid noise (WebAudio, no audio files).

## Layout

- `game/index.html` — the page; `game/src/` holds one job per file (`track.js` geometry, `car.js` physics, `ai.js` rivals, `race.js` state and laps, `render.js` drawing, `input.js`, `audio.js`, `shots.js` screenshot staging, `main.js` bootstrap).
- `main.ts` — the make.fun hand-in program; `vendor/makefun-game.ts` is the kit's library, unchanged.
- `screenshots/` — real renders of the game, staged deterministically with `?shot=start|race|finish`.

## Screenshots

The game stages its own screenshots: open `http://localhost:8080/?shot=start` (grid at the green light), `?shot=race` (lap 2, just past the finish line at speed) or `?shot=finish` (taking the chequered flag) and capture the frozen frame.

## License

MIT — see [LICENSE](LICENSE).
