// Ember Ridge Grand Prix — race configuration.
// Every number below is original tuning for this game: three tracks with
// different shapes and three cars with different handling.

export const WORLD = { width: 2600, height: 1800 };

export const RACE_LAPS = 3;

// Track definitions: a closed loop of control points (world pixels) that a
// Catmull-Rom spline smooths into the centreline. `halfWidth` is half the
// asphalt width. The first point is near the start/finish straight.
export const TRACKS = [
  {
    id: 'ember-ridge',
    name: 'Ember Ridge',
    tag: 'Twisty mountain loop — brake early, carry speed out of the hairpin.',
    halfWidth: 58,
    points: [
      [420, 1250], [700, 1460], [1120, 1500], [1520, 1420], [1880, 1500],
      [2160, 1300], [2210, 1000], [2010, 800], [2110, 520], [1800, 380],
      [1400, 450], [1100, 300], [760, 420], [460, 700], [380, 1000],
    ],
  },
  {
    id: 'harbor-loop',
    name: 'Harbor Loop',
    tag: 'Fast sweeping circuit with a late chicane — flat out, then trust the brakes.',
    halfWidth: 62,
    points: [
      [420, 900], [700, 500], [1150, 420], [1600, 480], [1750, 700],
      [2050, 760], [2200, 1080], [1980, 1420], [1500, 1520], [1000, 1460],
      [560, 1300], [380, 1100],
    ],
  },
  {
    id: 'dune-circuit',
    name: 'Dune Circuit',
    tag: 'Technical S-curves — rhythm matters more than top speed.',
    halfWidth: 54,
    points: [
      [500, 800], [900, 450], [1300, 620], [1520, 920], [1820, 700],
      [2160, 860], [2100, 1250], [1700, 1420], [1300, 1200], [1020, 1520],
      [600, 1400], [400, 1100],
    ],
  },
];

// Cars: same engine, different character. `grip` is how hard the tyres hold
// the heading (low grip = lively tail, more drift); `accel`, `topSpeed`
// and `brake` are in world pixels per second.
export const CARS = [
  {
    id: 'falcon',
    name: 'Falcon GT',
    tag: 'Balanced all-rounder. Forgiving, quick everywhere.',
    color: '#e8442e',
    trim: '#ffd23e',
    topSpeed: 565,
    accel: 430,
    brake: 760,
    grip: 0.90,
    steer: 2.55,
    silhouette: 'coupe',
  },
  {
    id: 'badger',
    name: 'Badger MK-II',
    tag: 'Grippy and planted. Slowest on the straight, fastest out of corners.',
    color: '#2e7de8',
    trim: '#e8f2ff',
    topSpeed: 525,
    accel: 480,
    brake: 820,
    grip: 0.96,
    steer: 2.75,
    silhouette: 'hatch',
  },
  {
    id: 'wasp',
    name: 'Wasp R',
    tag: 'Tail-happy rocket. Highest top speed, slides if you bully it.',
    color: '#f2a007',
    trim: '#26221c',
    topSpeed: 610,
    accel: 410,
    brake: 700,
    grip: 0.78,
    steer: 2.35,
    silhouette: 'wedge',
  },
];

// The AI field: three rivals with distinct pace and aggression.
export const RIVALS = [
  { name: 'Mara', car: 'falcon', color: '#8e44ad', skill: 0.97 },
  { name: 'Juno', car: 'badger', color: '#16a085', skill: 0.93 },
  { name: 'Kip', car: 'wasp', color: '#e67e22', skill: 0.89 },
];

export const COUNTDOWN_MS = 3000;
export const DISPLAY_KMH = 0.5; // world px/s -> displayed km/h

// Deterministic seed used for screenshot staging so a shot is reproducible.
export const SHOT_SEED = 20261202;
