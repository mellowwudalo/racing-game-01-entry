// Track geometry: smooths a track definition's control points into a sampled
// centreline and answers "where on the track is this point?" queries that the
// cars, the AI and the lap logic all share.

const SAMPLES_PER_SEGMENT = 24;

// Catmull-Rom spline through a closed loop of control points.
export function sampleLoop(control, samplesPerSegment = SAMPLES_PER_SEGMENT) {
  const n = control.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      pts.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  return pts;
}

// Build everything a race needs from a track definition.
export function buildTrack(def) {
  const points = sampleLoop(def.points);
  const count = points.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLength = cum[count];

  // Unit tangents, used for the start line, the AI look-ahead and rendering.
  const tangents = points.map((p, i) => {
    const q = points[(i + 1) % count];
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
  });

  // Local curvature ahead of a sample: the turn angle over a short window.
  // The AI reads this to decide how early to brake.
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const ahead = tangents[(i + 14) % count];
    const here = tangents[i];
    curvature[i] = Math.abs(Math.atan2(
      here.x * ahead.y - here.y * ahead.x,
      here.x * ahead.x + here.y * ahead.y,
    ));
  }

  return {
    def,
    points,
    tangents,
    curvature,
    cum,
    totalLength,
    count,
    halfWidth: def.halfWidth,
  };
}

// Nearest centreline sample to (x, y), searching outward from a hint index
// so the call stays cheap even on a 360-point loop.
export function nearestSample(track, x, y, hint = 0) {
  const { points, count } = track;
  let best = hint % count;
  let bestD = Infinity;
  const window = 48;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % count) + count) % count;
    const dx = points[i].x - x;
    const dy = points[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the hint was stale (teleport / first frame), fall back to a full scan.
  if (bestD > 220 * 220) {
    for (let i = 0; i < count; i++) {
      const dx = points[i].x - x;
      const dy = points[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

// Distance along the track (0..totalLength) at a sample index.
export function alongAt(track, index) {
  return track.cum[((index % track.count) + track.count) % track.count];
}

// Centreline point a given distance ahead of a sample, wrapping the loop.
export function pointAhead(track, index, distance) {
  const target = alongAt(track, index) + distance;
  const wrapped = ((target % track.totalLength) + track.totalLength) % track.totalLength;
  // Binary search the cumulative table.
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const segLen = track.cum[i + 1] - track.cum[i] || 1;
  const t = (wrapped - track.cum[i]) / segLen;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, index: i };
}

// Start/finish pose: sample 0 sits on the start straight.
export function startPose(track) {
  const p = track.points[0];
  const t = track.tangents[0];
  return { x: p.x, y: p.y, angle: Math.atan2(t.y, t.x) };
}

// A grid slot behind the start line: `row` back from the line, `side` -1/1.
export function gridSlot(track, row, side) {
  const back = 46 + row * 62;
  const base = pointAhead(track, 0, -back);
  const i = base.index;
  const t = track.tangents[i];
  const nx = -t.y;
  const ny = t.x;
  const lateral = side * track.halfWidth * 0.42;
  return {
    x: base.x + nx * lateral,
    y: base.y + ny * lateral,
    angle: Math.atan2(t.y, t.x),
  };
}
