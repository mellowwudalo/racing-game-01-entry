// Car physics: an arcade bicycle-ish model with a velocity vector that the
// tyres pull toward the heading. Low grip lets the tail step out — that is
// the drift — and the game draws tyre marks and smoke from it.

import { nearestSample as nearestOnTrack } from './track.js';

export function makeCar(spec, color, name) {
  return {
    spec,
    color,
    name,
    // Pose and motion.
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    // Inputs, set every tick by the player or the AI.
    throttle: 0, // 0..1
    brake: 0, // 0..1
    steer: 0, // -1..1
    // Feel state the renderer reads.
    drifting: false,
    offTrack: false,
    scraping: false,
    slip: 0,
    // Race bookkeeping, maintained by race.js.
    lap: 1,
    progress: 0,
    lastAlong: 0,
    sampleHint: 0,
    finished: false,
    finishTime: null,
    lapStart: 0,
    lastLapMs: null,
    bestLapMs: null,
  };
}

export function placeCar(car, pose) {
  car.x = pose.x;
  car.y = pose.y;
  car.angle = pose.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.throttle = 0;
  car.brake = 0;
  car.steer = 0;
  car.drifting = false;
  car.offTrack = false;
  car.scraping = false;
  car.slip = 0;
}

const OFFTRACK_DRAG = 0.55; // how much of the top speed survives off the asphalt
const WALL_MARGIN = 26; // past this the car scrapes the barrier

export function stepCar(car, dt, track) {
  const s = car.spec;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);

  // Longitudinal speed along the heading.
  let along = car.vx * forwardX + car.vy * forwardY;

  // Throttle, brakes, reverse and rolling drag.
  if (car.throttle > 0) along += s.accel * car.throttle * dt;
  if (car.brake > 0) {
    if (along > 12) along -= s.brake * car.brake * dt;
    else along -= 260 * car.brake * dt; // reverse, capped below
  }
  along -= along * 0.35 * dt; // drag
  if (along > s.topSpeed) along = s.topSpeed;
  if (along < -140) along = -140;

  // Steering bites harder the slower you go; at a standstill nothing turns.
  const speedFactor = Math.min(1, Math.abs(along) / 240);
  const turn = car.steer * s.steer * speedFactor * (along >= 0 ? 1 : -1);
  car.angle += turn * dt;

  // The tyres pull the velocity toward the heading. Grip near 1 = glued;
  // lower grip = the tail hangs out and the car slides.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const lateralX = car.vx - (car.vx * nx + car.vy * ny) * nx;
  const lateralY = car.vy - (car.vx * nx + car.vy * ny) * ny;
  const lateralSpeed = Math.hypot(lateralX, lateralY);
  const gripPull = 1 - Math.exp(-s.grip * 9 * dt);
  car.vx = nx * along + lateralX * (1 - gripPull);
  car.vy = ny * along + lateralY * (1 - gripPull);
  car.speed = Math.hypot(car.vx, car.vy);

  // Drift reads: sliding sideways at speed, steering hard.
  const hardSteer = Math.abs(car.steer) > 0.72;
  car.drifting = car.speed > 260 && lateralSpeed > 90 && hardSteer;
  car.slip = Math.min(1, lateralSpeed / 260);

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track limits: find the nearest centreline sample, slow off the asphalt,
  // and scrape the barrier rather than leaving the world.
  const near = nearestOnTrack(track, car.x, car.y, car.sampleHint);
  car.sampleHint = near.index;
  const half = track.halfWidth;
  car.offTrack = near.distance > half;
  car.scraping = false;
  if (near.distance > half + WALL_MARGIN) {
    const p = track.points[near.index];
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = near.distance - (half + WALL_MARGIN);
    car.x -= (dx / d) * push;
    car.y -= (dy / d) * push;
    // Kill the outward velocity component and bleed speed: a scrape costs time.
    const outX = dx / d;
    const outY = dy / d;
    const outward = car.vx * outX + car.vy * outY;
    if (outward > 0) {
      car.vx -= outX * outward * 1.4;
      car.vy -= outY * outward * 1.4;
    }
    car.vx *= 0.985;
    car.vy *= 0.985;
    car.scraping = true;
  }
  if (car.offTrack) {
    const cap = s.topSpeed * OFFTRACK_DRAG;
    if (car.speed > cap) {
      const k = cap / car.speed;
      car.vx *= k;
      car.vy *= k;
      car.speed = cap;
    }
  }
  return near;
}
