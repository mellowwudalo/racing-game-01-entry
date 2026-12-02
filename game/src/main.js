// Ember Ridge Grand Prix — bootstrap: menu, game loop, HUD, sounds and the
// ?shot= staging hook. The loop runs on a fixed 1/60s step so the race
// plays the same on any display.

import { createRace, selectTrack, selectCar, startRace, restartRace, stepRace, positions, playerPosition, formatTime, PHASE } from './race.js';
import { createRenderer, bakeTrackLayer, renderFrame, renderMinimap, addSkid, addParticles, stepParticles } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { TRACKS, CARS, RACE_LAPS, DISPLAY_KMH, COUNTDOWN_MS, SHOT_SEED } from './config.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const renderer = createRenderer(canvas);
const input = createInput();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const race = createRace(shotKind ? SHOT_SEED : undefined);

let lastTime = 0;
let accumulator = 0;
const STEP = 1 / 60;
let frozen = false; // shot mode: render once, then stop the clock

// ---- menu ----

function buildMenu() {
  const trackList = $('track-list');
  trackList.innerHTML = '';
  TRACKS.forEach((t, i) => {
    const card = document.createElement('button');
    card.className = 'card' + (i === race.trackIndex ? ' selected' : '');
    card.innerHTML = `<b>${t.name}</b><span>${t.tag}</span>`;
    card.addEventListener('click', () => {
      audio.unlock();
      selectTrack(race, i);
      bakeTrackLayer(renderer, race.track);
      buildMenu();
    });
    trackList.appendChild(card);
  });
  const carList = $('car-list');
  carList.innerHTML = '';
  CARS.forEach((c, i) => {
    const card = document.createElement('button');
    card.className = 'card' + (i === race.carIndex ? ' selected' : '');
    card.innerHTML = `<b><i class="swatch" style="background:${c.color}"></i>${c.name}</b><span>${c.tag}</span>`;
    card.addEventListener('click', () => {
      audio.unlock();
      selectCar(race, i);
      buildMenu();
    });
    carList.appendChild(card);
  });
}

$('start-btn').addEventListener('click', () => {
  audio.unlock();
  beginRace();
});

function beginRace() {
  $('menu').classList.add('hidden');
  $('results').classList.add('hidden');
  $('hud').classList.remove('hidden');
  startRace(race);
  showBanner('3', 900);
}

input.onKey = (code) => {
  if (code === 'Enter' && race.phase === PHASE.MENU) {
    audio.unlock();
    beginRace();
  }
  if (code === 'KeyR' && (race.phase === PHASE.RACING || race.phase === PHASE.FINISHED)) {
    restartRace(race);
    showBanner('3', 900);
  }
};

// ---- HUD ----

let bannerTimer = null;
function showBanner(text, ms = 1000) {
  const banner = $('banner');
  banner.textContent = text;
  banner.classList.remove('hidden');
  clearTimeout(bannerTimer);
  if (ms > 0) bannerTimer = setTimeout(() => banner.classList.add('hidden'), ms);
}

function updateHud() {
  const player = race.player;
  if (!player) return;
  const lap = Math.min(player.lap, RACE_LAPS);
  $('hud-lap').textContent = `LAP ${lap}/${RACE_LAPS}`;
  const kmh = Math.round(Math.abs(player.speed) * DISPLAY_KMH);
  $('hud-speed').textContent = String(kmh);
  $('hud-pos').textContent = `P${playerPosition(race)}`;
  $('hud-time').textContent = formatTime(race.raceMs - player.lapStart);
  $('hud-best').textContent = `BEST ${formatTime(player.bestLapMs)}`;
  $('hud-track').textContent = `${race.track.def.name.toUpperCase()} · ${player.name}`;
  $('hud-offtrack').classList.toggle('hidden', !player.offTrack);
  renderMinimap($('minimap'), race);
}

function showResults() {
  const order = positions(race);
  const rows = order.map((car, i) => {
    const time = car.finishTime != null ? formatTime(car.finishTime) : 'DNF';
    return `<tr class="${car.isPlayer ? 'you' : ''}"><td>${i + 1}</td><td>${car.name}</td><td>${time}</td><td>${formatTime(car.bestLapMs)}</td></tr>`;
  }).join('');
  $('results-body').innerHTML = rows;
  const place = positions(race).indexOf(race.player) + 1;
  $('results-title').textContent = place === 1 ? '🏆 YOU WIN THE GRAND PRIX' : `FINISH — P${place}`;
  $('results').classList.remove('hidden');
}

// ---- race events -> sound and feedback ----

race.onCount = (beat) => {
  if (beat === 0) {
    showBanner('GO!', 700);
    audio.beep(880, 0.25, 0.2);
  } else {
    showBanner(String(beat), 850);
    audio.beep(440, 0.12, 0.15);
  }
};
race.onLap = (car, lap) => {
  if (car.isPlayer) {
    audio.beep(660, 0.1, 0.12);
    if (lap <= RACE_LAPS) showBanner(`LAP ${lap}`, 800);
  }
};
race.onFinish = (car) => {
  if (car.isPlayer) {
    audio.fanfare();
    showBanner('FINISH!', 1600);
    setTimeout(showResults, 900);
  }
};

// ---- per-frame effects ----

function emitEffects(dt) {
  const player = race.player;
  if (!player) return;
  const rng = renderer.rng;
  for (const car of race.cars) {
    if (car.drifting) {
      const bx = car.x - Math.cos(car.angle) * 14;
      const by = car.y - Math.sin(car.angle) * 14;
      if (car.skidX !== undefined) addSkid(renderer, car.skidX, car.skidY, bx, by);
      car.skidX = bx;
      car.skidY = by;
      if (rng() < 0.5) addParticles(renderer, bx, by, 'smoke', 1);
    } else {
      car.skidX = undefined;
      car.skidY = undefined;
    }
    if (car.scraping && rng() < 0.6) {
      addParticles(renderer, car.x, car.y, 'spark', 2);
    }
    if (car.offTrack && car.speed > 150 && rng() < 0.4) {
      addParticles(renderer, car.x, car.y, 'dust', 1);
    }
  }
  stepParticles(renderer, dt);
}

// ---- main loop ----

function frame(time) {
  if (frozen) return;
  requestAnimationFrame(frame);
  if (!lastTime) lastTime = time;
  let elapsed = (time - lastTime) / 1000;
  lastTime = time;
  if (elapsed > 0.25) elapsed = 0.25; // tab was away; do not spiral
  accumulator += elapsed;
  while (accumulator >= STEP) {
    stepRace(race, STEP, input);
    accumulator -= STEP;
  }
  if (race.phase === PHASE.RACING || race.phase === PHASE.COUNTDOWN) {
    emitEffects(STEP);
    const player = race.player;
    if (player) {
      audio.engine(Math.min(1, Math.abs(player.speed) / 600), input.muted);
      audio.skid(player.drifting ? player.slip : 0, input.muted);
    }
  }
  renderFrame(renderer, race);
  if (race.phase !== PHASE.MENU) updateHud();
  if (race.phase === PHASE.FINISHED && $('results').classList.contains('hidden')) {
    showResults();
  }
}

// ---- boot ----

buildMenu();
bakeTrackLayer(renderer, race.track);

if (shotKind) {
  // Deterministic staged scene for screenshots: run the simulation to the
  // chosen moment, draw one frame, then freeze.
  // In shot mode the finish callbacks must not pop the results panel or the
  // banner over the frozen frame — the frame itself is the finish.
  race.onFinish = null;
  race.onLap = null;
  race.onCount = null;
  const staged = stageShot(race, shotKind, () => emitEffects(STEP));
  $('menu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  // Note: the track layer is already baked above; do not re-bake here, it
  // would wipe the skid marks and particles the staging just laid down.
  if (shotKind === 'finish') {
    // No banner, no results panel: the frame itself is the finish — the
    // pack on the chequered line, LAP 3/3, speed still up.
  } else if (shotKind === 'start') {
    // No banner either: the grid, the line and the HUD carry the shot,
    // and a giant GO! would sit on top of the player's car.
  }
  // Let the staged cars settle one rendered frame, then stop.
  renderFrame(renderer, race);
  updateHud();
  frozen = true;
  document.title = `Ember Ridge Grand Prix — shot ${shotKind}`;
  window.__shot = staged;
} else {
  requestAnimationFrame(frame);
}

// Test and debug hooks (read-only from the outside; no network).
window.__race = race;
window.__renderer = renderer;
window.__input = input;
window.__beginRace = beginRace;
