// Race state: menu, countdown, racing, finished. Owns lap counting, race
// timing, positions and the grid, and hands the renderer everything it draws.

import { buildTrack, gridSlot, alongAt, nearestSample } from './track.js';
import { makeCar, placeCar, stepCar } from './car.js';
import { driveAi, separateCars, makeRng } from './ai.js';
import { CARS, RIVALS, RACE_LAPS, COUNTDOWN_MS, TRACKS } from './config.js';

export const PHASE = {
  MENU: 'menu',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

export function createRace(seed = (Date.now() % 2147483647)) {
  const rng = makeRng(seed);
  const race = {
    seed,
    rng,
    phase: PHASE.MENU,
    trackIndex: 0,
    carIndex: 0,
    track: null,
    cars: [],
    player: null,
    countdownLeft: 0,
    raceMs: 0,
    results: [],
    onFinish: null, // callback(car) when a car crosses the line
    onLap: null, // callback(car, lap) when a car starts a new lap
    onCount: null, // callback(number) on each countdown beat
  };
  selectTrack(race, 0);
  return race;
}

export function selectTrack(race, index) {
  race.trackIndex = index;
  race.track = buildTrack(TRACKS[index]);
  race.cars = [];
  race.player = null;
  race.phase = PHASE.MENU;
  race.results = [];
  race.raceMs = 0;
}

export function selectCar(race, index) {
  race.carIndex = index;
}

function buildField(race) {
  const track = race.track;
  const cars = [];
  const playerSpec = CARS[race.carIndex];
  const player = makeCar(playerSpec, playerSpec.color, 'You');
  player.isPlayer = true;
  cars.push(player);
  RIVALS.forEach((rival, i) => {
    const spec = CARS.find((c) => c.id === rival.car);
    const car = makeCar(spec, rival.color, rival.name);
    car.skill = rival.skill;
    cars.push(car);
  });
  // Grid: player at the back (row 1), rivals ahead — a race to fight through.
  const slots = [
    { row: 1, side: 0 },
    { row: 0, side: -1 },
    { row: 0, side: 1 },
    { row: 1, side: 1 },
  ];
  // Player starts last so every overtake is earned; shuffle the rivals.
  const order = [cars[1], cars[2], cars[3]];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(race.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const grid = [order[0], order[1], order[2], player];
  grid.forEach((car, i) => {
    placeCar(car, gridSlot(track, slots[i].row, slots[i].side));
    car.sampleHint = nearestSample(track, car.x, car.y, 0).index;
    car.progress = alongAt(track, car.sampleHint) - track.totalLength;
    car.lastAlong = alongAt(track, car.sampleHint);
    car.lap = 1;
  });
  race.cars = cars;
  race.player = player;
  race.results = [];
  race.raceMs = 0;
}

export function startRace(race) {
  buildField(race);
  race.phase = PHASE.COUNTDOWN;
  race.countdownLeft = COUNTDOWN_MS;
  race.lastCount = 4;
}

export function restartRace(race) {
  startRace(race);
}

// Advance the race by dt seconds. `input` is the player's {up, down, left,
// right} state; during the countdown and after the finish the cars hold.
export function stepRace(race, dt, input) {
  if (race.phase === PHASE.COUNTDOWN) {
    race.countdownLeft -= dt * 1000;
    const beat = Math.ceil(race.countdownLeft / 1000);
    if (beat !== race.lastCount && beat >= 0) {
      race.lastCount = beat;
      if (race.onCount) race.onCount(beat);
    }
    if (race.countdownLeft <= 0) {
      race.phase = PHASE.RACING;
      race.raceMs = 0;
      for (const car of race.cars) {
        car.lapStart = 0;
        car.lastAlong = alongAt(race.track, car.sampleHint);
      }
    }
    return;
  }
  if (race.phase !== PHASE.RACING) return;

  race.raceMs += dt * 1000;
  const track = race.track;
  const player = race.player;

  // Player inputs — or the autopilot when the game stages a screenshot.
  if (race.autopilot) {
    driveAi(player, track, dt, player.progress, race.rng);
  } else {
    player.throttle = input.up ? 1 : 0;
    player.brake = input.down ? 1 : 0;
    player.steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  }

  // Rivals drive themselves.
  for (const car of race.cars) {
    if (!car.isPlayer && !car.finished) {
      driveAi(car, track, dt, player.progress, race.rng);
    }
  }

  for (const car of race.cars) {
    if (car.finished) continue;
    stepCar(car, dt, track);
    updateProgress(race, car);
  }
  separateCars(race.cars, dt);

  if (race.cars.every((c) => c.finished)) {
    race.phase = PHASE.FINISHED;
  }
}

// Lap and progress bookkeeping for one car.
function updateProgress(race, car) {
  const track = race.track;
  const along = alongAt(track, car.sampleHint);
  let delta = along - car.lastAlong;
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  else if (delta > track.totalLength / 2) delta -= track.totalLength;
  car.lastAlong = along;
  // Ignore the first wobble off the line and any backward drift.
  if (Math.abs(delta) > 400) return;
  car.progress += delta;
  const lap = Math.floor(car.progress / track.totalLength) + 1;
  if (lap > car.lap) {
    const now = race.raceMs;
    car.lastLapMs = now - car.lapStart;
    if (!car.bestLapMs || car.lastLapMs < car.bestLapMs) car.bestLapMs = car.lastLapMs;
    car.lap = lap;
    car.lapStart = now;
    if (race.onLap) race.onLap(car, lap);
  }
  if (lap > RACE_LAPS && !car.finished) {
    car.finished = true;
    car.finishTime = race.raceMs;
    race.results.push(car);
    if (race.onFinish) race.onFinish(car);
  }
}

// Current running order, best progress first; finished cars keep their
// finishing order at the front.
export function positions(race) {
  const done = race.results.slice();
  const racing = race.cars
    .filter((c) => !c.finished)
    .sort((a, b) => b.progress - a.progress);
  return [...done, ...racing];
}

export function playerPosition(race) {
  return positions(race).indexOf(race.player) + 1;
}

export function formatTime(ms) {
  if (ms == null) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const rem = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}
