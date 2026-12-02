// AI rivals: chase a look-ahead point on the centreline, brake for the
// curvature they can see coming, and rubber-band gently so the field stays
// close for the whole race instead of spreading out.

import { pointAhead } from './track.js';

// Small deterministic wobble so rivals do not drive in lockstep.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function driveAi(car, track, dt, playerProgress, rng) {
  const s = car.spec;
  const near = car.sampleHint;
  // Look further ahead the faster the car goes.
  const look = 130 + car.speed * 0.42;
  const target = pointAhead(track, near, look);

  // Steer toward the target point.
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  car.steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Target speed from the sharpest bend visible ahead: a bend you can see
  // coming is a bend you brake for early, which is where races are won.
  let worstBend = 0;
  for (let step = 0; step < 5; step++) {
    const idx = (near + 10 + step * 10) % track.count;
    worstBend = Math.max(worstBend, track.curvature[idx]);
  }
  const cornerSpeed = 620 - worstBend * 2600;
  let targetSpeed = Math.min(s.topSpeed, Math.max(240, cornerSpeed));

  // Rubber-band: a rival far behind the player finds a little extra pace,
  // one far ahead eases off, so the field stays in sight.
  const gap = playerProgress - car.progress;
  if (gap > 700) targetSpeed *= 1.07;
  else if (gap < -900) targetSpeed *= 0.94;

  // The rival's own skill caps how much of the car it can use.
  targetSpeed *= car.skill ?? 1;

  if (car.speed < targetSpeed) {
    car.throttle = 1;
    car.brake = 0;
  } else {
    car.throttle = 0;
    car.brake = car.speed > targetSpeed + 60 ? 0.9 : 0.25;
  }

  // A touch of human wobble on the steering so the line is not robotic.
  car.steer = Math.max(-1, Math.min(1, car.steer + (rng() - 0.5) * 0.05));
}

// Gentle circle repulsion so cars do not drive through each other.
export function separateCars(cars, dt) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 40;
      if (d > 0.01 && d < min) {
        const push = ((min - d) / min) * 260 * dt;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
