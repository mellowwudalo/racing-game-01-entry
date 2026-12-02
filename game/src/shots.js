// Screenshot staging: ?shot=start|race|finish builds one frozen, repeatable
// scene from the game's own simulation — no hand-placed props, the cars get
// there by driving. The same code path runs the real race; staging only
// chooses the track, the car, the driver (autopilot for the player) and the
// moment to stop the clock.

import { PHASE, startRace, stepRace } from './race.js';
import { SHOT_SEED } from './config.js';

const DT = 1 / 60;
const IDLE_INPUT = { up: false, down: false, left: false, right: false };

// Drive the whole race headlessly until `stopWhen` says the scene is ready.
// Returns how many simulated seconds it took.
function simulateUntil(race, stopWhen, maxSeconds, onStep) {
  let steps = 0;
  const maxSteps = Math.floor(maxSeconds / DT);
  while (steps < maxSteps) {
    stepRace(race, DT, IDLE_INPUT);
    if (onStep) onStep();
    steps++;
    if (stopWhen(race)) break;
  }
  return steps * DT;
}

export function stageShot(race, kind, onStep) {
  // Fresh deterministic race: same seed, same shots, every run.
  race.seed = SHOT_SEED;
  race.rng = (() => {
    let a = SHOT_SEED >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  if (kind === 'start') {
    // The grid at the green light: every car on its slot, the checkered
    // start/finish line right under the field, lap 1, speed 0.
    startRace(race);
    race.phase = PHASE.RACING;
    race.raceMs = 0;
    for (const car of race.cars) car.lapStart = 0;
    return { kind, seconds: 0, note: 'grid at the green light' };
  }

  race.autopilot = true;
  startRace(race);

  if (kind === 'race') {
    // Mid-race on lap 2, just past the start/finish line at full speed:
    // the track, the pack, the lap counter, the speed and the finish line
    // are all in the same frame.
    const track = race.track;
    const seconds = simulateUntil(
      race,
      (r) => r.player.lap === 2 && r.player.progress > track.totalLength
        && r.player.progress < track.totalLength * 1.04,
      90,
      onStep,
    );
    return { kind, seconds, note: `lap 2, just past the finish line (${seconds.toFixed(1)}s simulated)` };
  }

  if (kind === 'finish') {
    // The player takes the chequered flag on the final lap.
    const seconds = simulateUntil(race, (r) => r.player.finished, 150, onStep);
    return { kind, seconds, note: `player finished in ${seconds.toFixed(1)}s simulated` };
  }

  return { kind, seconds: 0, note: 'unknown shot, staged as menu' };
}
