// Renderer: draws the world on a canvas. The track, grass, curbs and
// decoration are pre-rendered once per track onto an offscreen layer; each
// frame only paints the visible slice, the cars, the skid marks, the
// particles and the start/finish line.

import { WORLD } from './config.js';
import { makeRng } from './ai.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const state = {
    canvas,
    ctx,
    layer: null, // offscreen canvas holding the whole track
    track: null,
    skidMarks: [], // {x1,y1,x2,y2,life}
    particles: [], // {x,y,vx,vy,life,maxLife,color,size}
    camera: { x: 0, y: 0, zoom: 1 },
    rng: makeRng(987654321),
  };
  return state;
}

// Pre-render the static world for a track: grass, asphalt, curbs, runoff,
// trees, a grandstand by the start straight and the tyre wall.
export function bakeTrackLayer(state, track) {
  const layer = document.createElement('canvas');
  layer.width = WORLD.width;
  layer.height = WORLD.height;
  const g = layer.getContext('2d');
  const rng = makeRng(1234 + track.def.points.length);

  // Grass with mowing stripes and speckle.
  g.fillStyle = '#4a8f3c';
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  g.fillStyle = '#448636';
  for (let y = 0; y < WORLD.height; y += 120) {
    g.fillRect(0, y, WORLD.width, 60);
  }
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.045)';
    g.fillRect(rng() * WORLD.width, rng() * WORLD.height, 3, 3);
  }

  // Runoff ring: a lighter gravel band just outside the asphalt.
  strokeCentreline(g, track, track.halfWidth + 26, '#b9a06a');
  // Asphalt.
  strokeCentreline(g, track, track.halfWidth, '#3d3d46');
  strokeCentreline(g, track, track.halfWidth - 8, '#43434d');
  // Centre dashes.
  g.setLineDash([26, 34]);
  strokeCentreline(g, track, 1.5, 'rgba(255,255,255,0.55)');
  g.setLineDash([]);

  // Red/white curbs on the edge: short alternating segments.
  drawCurbs(g, track, '#e8e8e8');
  drawCurbs(g, track, '#d23b2e', 26);

  // Trees and bushes scattered clear of the track.
  for (let i = 0; i < 90; i++) {
    const x = 60 + rng() * (WORLD.width - 120);
    const y = 60 + rng() * (WORLD.height - 120);
    if (distanceToCentreline(track, x, y) < track.halfWidth + 90) continue;
    drawTree(g, x, y, 14 + rng() * 16, rng);
  }

  // Grandstand beside the start straight.
  const start = track.points[0];
  const t = track.tangents[0];
  const nx = -t.y;
  const ny = t.x;
  const gx = start.x + nx * (track.halfWidth + 130);
  const gy = start.y + ny * (track.halfWidth + 130);
  drawGrandstand(g, gx, gy, Math.atan2(t.y, t.x));

  state.layer = layer;
  state.track = track;
  state.skidMarks = [];
  state.particles = [];
}

function strokeCentreline(g, track, width, color) {
  g.beginPath();
  const pts = track.points;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.lineWidth = width * 2;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = color;
  g.stroke();
}

function drawCurbs(g, track, color, dashOffset = 0) {
  const pts = track.points;
  const half = track.halfWidth + 2;
  g.strokeStyle = color;
  g.lineWidth = 7;
  g.setLineDash([26, 26]);
  g.lineDashOffset = dashOffset;
  // Left edge.
  g.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const t = track.tangents[i];
    const x = pts[i].x + -t.y * half;
    const y = pts[i].y + t.x * half;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.stroke();
  // Right edge.
  g.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const t = track.tangents[i];
    const x = pts[i].x - -t.y * half;
    const y = pts[i].y - t.x * half;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.stroke();
  g.setLineDash([]);
}

function distanceToCentreline(track, x, y) {
  let best = Infinity;
  for (let i = 0; i < track.count; i += 4) {
    const dx = track.points[i].x - x;
    const dy = track.points[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function drawTree(g, x, y, r, rng) {
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath();
  g.ellipse(x + 4, y + 5, r, r * 0.75, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f6b2a';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3a7d33';
  g.beginPath();
  g.arc(x - r * 0.25, y - r * 0.25, r * 0.6, 0, Math.PI * 2);
  g.fill();
}

function drawGrandstand(g, x, y, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = '#5b5f6b';
  g.fillRect(-110, -34, 220, 68);
  g.fillStyle = '#7a7f8d';
  for (let row = 0; row < 4; row++) {
    g.fillRect(-104 + row * 4, -28 + row * 15, 208 - row * 8, 10);
  }
  // Crowd dots.
  const rng = makeRng(777);
  const colors = ['#ffd23e', '#e8442e', '#2e7de8', '#f2f2f2', '#16a085'];
  for (let i = 0; i < 70; i++) {
    g.fillStyle = colors[Math.floor(rng() * colors.length)];
    g.fillRect(-100 + rng() * 200, -26 + rng() * 52, 4, 4);
  }
  g.restore();
}

// The checkered start/finish line across the asphalt at sample 0.
export function drawFinishLine(state) {
  const { ctx, track } = state;
  const p = track.points[0];
  const t = track.tangents[0];
  const nx = -t.y;
  const ny = t.x;
  const half = track.halfWidth;
  const rows = 2;
  const cols = 12;
  const cellW = (half * 2) / cols;
  const cellH = 9;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(t.y, t.x));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(-half + c * cellW, -cellH + r * cellH, cellW + 0.5, cellH);
    }
  }
  ctx.restore();
}

export function addSkid(state, x1, y1, x2, y2) {
  state.skidMarks.push({ x1, y1, x2, y2, life: 1 });
  if (state.skidMarks.length > 420) state.skidMarks.splice(0, state.skidMarks.length - 420);
}

export function addParticles(state, x, y, kind, count) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 40 + state.rng() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 1,
      maxLife: 0.4 + state.rng() * 0.5,
      color: kind === 'spark' ? '#ffd23e' : kind === 'smoke' ? '#cfcfcf' : '#b9a06a',
      size: kind === 'spark' ? 2.5 : 4 + state.rng() * 5,
    });
  }
}

export function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt / p.maxLife;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const m of state.skidMarks) m.life -= dt * 0.05;
  state.skidMarks = state.skidMarks.filter((m) => m.life > 0);
}

// One frame: camera follows the player, zooms out slightly with speed.
export function renderFrame(state, race) {
  const { ctx, canvas } = state;
  const player = race.player;
  const track = race.track;
  const w = canvas.width;
  const h = canvas.height;

  const zoom = 1.05 - Math.min(0.28, (player ? player.speed : 0) / 2400);
  const lookX = player ? Math.cos(player.angle) * 60 : 0;
  const lookY = player ? Math.sin(player.angle) * 60 : 0;
  const cx = (player ? player.x : WORLD.width / 2) + lookX;
  const cy = (player ? player.y : WORLD.height / 2) + lookY;
  state.camera = { x: cx, y: cy, zoom };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#4a8f3c';
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(
    zoom, 0, 0, zoom,
    w / 2 - cx * zoom,
    h / 2 - cy * zoom,
  );

  if (state.layer) {
    ctx.drawImage(state.layer, 0, 0);
  }
  drawFinishLine(state);

  // Skid marks.
  ctx.lineCap = 'round';
  for (const m of state.skidMarks) {
    ctx.strokeStyle = `rgba(20,20,20,${0.5 * m.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }

  // Cars, furthest first so the player draws on top in a pack.
  const cars = race.cars.slice().sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of cars) drawCar(ctx, car);

  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Off-track warning vignette handled by the HUD layer; reset transform.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawCar(ctx, car) {
  const L = 38;
  const W = 20;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 7);
  ctx.fill();
  ctx.rotate(car.angle);
  const spec = car.spec;
  // Body by silhouette: coupe (sleek nose), hatch (short tail), wedge (sharp nose + spoiler).
  ctx.fillStyle = car.color;
  if (spec.silhouette === 'wedge') {
    ctx.beginPath();
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 10, -W / 2);
    ctx.lineTo(-L / 2 + 4, -W / 2);
    ctx.lineTo(-L / 2, 0);
    ctx.lineTo(-L / 2 + 4, W / 2);
    ctx.lineTo(L / 2 - 10, W / 2);
    ctx.closePath();
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = '#1c1c22';
    ctx.fillRect(-L / 2 - 3, -W / 2 - 2, 5, W + 4);
  } else if (spec.silhouette === 'hatch') {
    roundRect(ctx, -L / 2, -W / 2, L, W, 9);
    ctx.fill();
  } else {
    roundRect(ctx, -L / 2, -W / 2, L, W, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 8, -W / 2 + 2);
    ctx.lineTo(L / 2 - 8, W / 2 - 2);
    ctx.closePath();
    ctx.fill();
  }
  // Roof and windshield.
  ctx.fillStyle = spec.trim;
  roundRect(ctx, -6, -W / 2 + 4, 14, W - 8, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,30,50,0.85)';
  roundRect(ctx, 6, -W / 2 + 4, 7, W - 8, 2);
  ctx.fill();
  // Headlights.
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(L / 2 - 2, -W / 2 + 2, 2, 4);
  ctx.fillRect(L / 2 - 2, W / 2 - 6, 2, 4);
  // Number plate on the roof, readable from above.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.isPlayer ? '1' : car.name[0], 1, 0);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Minimap: track outline plus one dot per car, drawn on a small canvas.
export function renderMinimap(mapCanvas, race) {
  const ctx = mapCanvas.getContext('2d');
  const w = mapCanvas.width;
  const h = mapCanvas.height;
  ctx.clearRect(0, 0, w, h);
  const track = race.track;
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const x = p.x * sx;
    const y = p.y * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : car.color;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car.isPlayer ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}
