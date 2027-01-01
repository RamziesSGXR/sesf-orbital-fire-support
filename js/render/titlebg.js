// The title screen's view. Behind the menu: the planet below the Super Destroyer. In the big round gunsight beside it (0.65): the
// ground straight down, four Helldivers and whatever is coming for them, drawn with the game's own units. The ship fires by itself;
// click or tap inside the sight and the shell lands there instead. Every so often the shutter closes and opens on another front.
// One canvas, behind the title and campaign screens (the sight is the title's only). It draws only while one of them is showing,
// and holds still for anyone who prefers reduced motion.
import { Noise } from '../util/noise.js';
import { drawEnemyBody, drawAllyBody } from './units.js';
import { drawGiant } from './foes.js';
import { propCols } from './terrain.js';
import { TEAM_COLOR } from '../data/names.js';
const TAU = Math.PI * 2;
let cv = null, ctx = null, raf = 0, W = 0, H = 0, DPR = 1, last = 0, t0 = 0;
let stars = [], tex = null, still = false, back = null, backAt = -9;     // back: the planet on a canvas of its own, drawn a few times a second
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- the planet
// A circle much bigger than the screen, its top edge an arc across the lower part.
function planet() {
  const R = Math.max(W, H) * (W > H ? 1.25 : 1.7), top = H * (W > H ? 0.62 : 0.55);
  return { cx: W * (W > H ? 0.62 : 0.5), cy: top + R, R };
}
const surfaceY = (P, x) => { const dx = x - P.cx; return Math.abs(dx) >= P.R ? Infinity : P.cy - Math.sqrt(P.R * P.R - dx * dx); };

// Flat tones, like a printed chart: deep water, shelf, lowland, upland, ice and cloud. It wraps, and thins out towards the horizon.
const TONES = [[9, 20, 27], [13, 31, 38], [38, 47, 36], [58, 62, 43], [88, 84, 58]];
function build() {
  W = innerWidth; H = innerHeight; DPR = Math.min(COARSE ? 1.5 : 2, devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height; back.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0); backAt = -9;
  stars = Array.from({ length: Math.round((W * H) / 5200) }, () => ({ x: rnd(0, W), y: rnd(0, H), r: Math.random() < 0.08 ? 1.6 : rnd(0.5, 1), a: rnd(0.25, 0.9) }));
  const k = W < 900 ? 1 : 2, tw = Math.round(W * 1.5 / k), th = Math.round(H * 0.6 / k), n = new Noise(2184), blend = Math.round(tw * 0.2);
  tex = document.createElement('canvas'); tex.width = tw; tex.height = th; tex.k = k;
  const g = tex.getContext('2d'), id = g.createImageData(tw, th), d = id.data;
  const S = 1 / 62, land = (x, v) => n.fbm(x * S, v, 5), cloud = (x, v) => n.fbm(x * S * 0.7 + 90, v * 2.4 + 40, 4);
  for (let y = 0; y < th; y++) {
    const u = (y + 1) / th, v = Math.sqrt(u) * th * S * 2.2;
    for (let x = 0; x < tw; x++) {
      let a = land(x, v), c = cloud(x, v);
      if (x > tw - blend) { const q = (x - tw + blend) / blend; a += (land(x - tw, v) - a) * q; c += (cloud(x - tw, v) - c) * q; }
      let T = TONES[a < 0.44 ? 0 : a < 0.5 ? 1 : a < 0.57 ? 2 : a < 0.66 ? 3 : 4];
      if (c > 0.6) T = c > 0.67 ? [92, 106, 108] : T.map((z, i) => z + ([92, 106, 108][i] - z) * 0.4);
      const o = (y * tw + x) * 4; d[o] = T[0]; d[o + 1] = T[1]; d[o + 2] = T[2]; d[o + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
}

function drawPlanet(t) {
  const ctx = back.getContext('2d');
  ctx.fillStyle = '#07090a'; ctx.fillRect(0, 0, W, H);
  const P = planet();
  ctx.fillStyle = '#e6eadc';
  for (const s of stars) { if (s.y > surfaceY(P, s.x) - 4) continue; ctx.globalAlpha = s.a; ctx.fillRect(s.x, s.y, s.r, s.r); }
  ctx.globalAlpha = 1;
  // the air over the horizon, in three flat bands
  for (const [w, a] of [[26, 0.1], [14, 0.16], [5, 0.4]]) { ctx.fillStyle = `rgba(127, 190, 200, ${a})`; ctx.beginPath(); ctx.arc(P.cx, P.cy, P.R + w * Math.min(1, H / 800), 0, TAU); ctx.fill(); }
  ctx.save(); ctx.beginPath(); ctx.arc(P.cx, P.cy, P.R, 0, TAU); ctx.clip();
  const k = tex.k, w = tex.width * k, h = tex.height * k, off = still ? 0 : (t * 5) % w, ty = P.cy - P.R;
  ctx.fillStyle = '#0d1f26'; ctx.fillRect(0, ty, W, H - ty);
  ctx.drawImage(tex, -off, ty, w, h); if (off > w - W) ctx.drawImage(tex, w - off, ty, w, h);
  // night, coming in from the left
  const sh = ctx.createLinearGradient(0, 0, W, 0);
  sh.addColorStop(0, 'rgba(4, 6, 7, 0.9)'); sh.addColorStop(0.5, 'rgba(4, 6, 7, 0.45)'); sh.addColorStop(1, 'rgba(4, 6, 7, 0.05)');
  ctx.fillStyle = sh; ctx.fillRect(0, ty, W, H - ty);
  ctx.restore();
}

// ---------------------------------------------------------------- the gunsight
// Everything in it is measured in the sight's radius (1 = its rim), so it is the same fight at any size.
// (ordinary troops, with at most one special grouping a front: groupings are never mixed)
const FRONTS = [
  { fac: 'bugs', biome: 'desert', col: '#ff8a1f', blood: '120, 74, 12', L: ['L', 'pounce'], M: ['M', 'guard', 'spew'], H: ['H', 'behem'], giant: 'titan' },
  { fac: 'bots', biome: 'ice', col: '#ff4a3d', blood: '26, 22, 22', L: ['L', 'marau', 'mgr', 'brawl'], M: ['M', 'hdev', 'zerk'], H: ['hulk', 'hulkb'], giant: 'factory' },
  { fac: 'squids', biome: 'grass', col: '#b58cff', blood: '46, 60, 110', L: ['vote', 'L'], M: ['M', 'elev', 'mort'], H: ['H', 'gate', 'verac'], giant: null },
];
const SIZE = { L: 0.046, M: 0.066, H: 0.12, G: 0.2 }, SPEED = { L: 0.1, M: 0.066, H: 0.048, G: 0.034 }, LIFE = { L: 3, M: 9, H: 30, G: 90 };
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const ROUND = 21, SHUT = 0.42, FLIGHT = 0.5, BLAST = 0.2, GK = COARSE ? 300 : 440;
let fi = 0, F = null, ground = null, foes = [], squad = [], shells = [], booms = [], tracers = [], clock = 0, nextWave = 0, nextShell = 0, aim = { x: 0.3, y: -0.3 }, mouse = null, handAt = -99, nid = 1, sight = null;

// where the page leaves room for it
function place() {
  const el = $('mm-sight'); sight = null;
  if (!el || !el.offsetParent) return;
  const b = el.getBoundingClientRect(), r = Math.min(b.width, b.height) / 2 - 2;
  if (r >= 56) { sight = { x: b.left + b.width / 2, y: b.top + b.height / 2, r }; paintSight(r); }
}
// what never changes in it, painted once for its size: the glass with its wires, and the steel ring round it
let glass = null, housing = null;
function paintSight(R) {
  const sheet = (half) => { const q = document.createElement('canvas'); q.width = q.height = Math.ceil(half * 2 * DPR); const c = q.getContext('2d'); c.scale(DPR, DPR); c.translate(half, half); return [q, c]; };
  let c; [glass, c] = sheet(R);
  const rim = c.createRadialGradient(0, 0, R * 0.72, 0, 0, R); rim.addColorStop(0, 'rgba(5, 7, 8, 0)'); rim.addColorStop(1, 'rgba(5, 7, 8, 0.72)'); c.fillStyle = rim; c.fillRect(-R, -R, R * 2, R * 2);
  c.fillStyle = 'rgba(12, 14, 13, 0.62)';
  for (let q = 0; q < 4; q++) { c.save(); c.rotate(q * Math.PI / 2); c.fillRect(R * 0.24, -0.75, R * 0.76, 1.5); c.fillRect(R * 0.8, -2, R * 0.2, 4); for (let i = 0; i < 5; i++) c.fillRect(R * (0.32 + i * 0.1), -R * (i % 2 ? 0.014 : 0.026), 1.5, R * (i % 2 ? 0.028 : 0.052)); c.restore(); }
  [housing, c] = sheet(R * 1.05 + 12);
  // the housing: a steel ring with a bolt at each quarter and marks round it
  const w = Math.max(7, R * 0.045);
  c.strokeStyle = '#0b0d0c'; c.lineWidth = w + 5; c.beginPath(); c.arc(0, 0, R + w / 2, 0, TAU); c.stroke();
  c.strokeStyle = '#343a36'; c.lineWidth = w; c.beginPath(); c.arc(0, 0, R + w / 2 - 1, 0, TAU); c.stroke();
  c.strokeStyle = '#e6dfc8'; for (let i = 0; i < 72; i++) { const g = i / 72 * TAU, big = i % 6 === 0; c.lineWidth = big ? 2 : 1; c.globalAlpha = big ? 0.9 : 0.4; c.beginPath(); c.moveTo(Math.cos(g) * (R + 1), Math.sin(g) * (R + 1)); c.lineTo(Math.cos(g) * (R + w * (big ? 0.72 : 0.42)), Math.sin(g) * (R + w * (big ? 0.72 : 0.42))); c.stroke(); }
}

const kept = {};     // each front's bare ground, painted the first time it comes up
function paintGround(biome, seed) {
  if (!kept[biome]) kept[biome] = bareGround(biome, seed);
  const g = document.createElement('canvas'), c = g.getContext('2d'); g.width = g.height = kept[biome].width; c.drawImage(kept[biome], 0, 0);
  ground = { cv: g, c, N: g.width, dark: propCols(biome).dark };
  for (let i = 0; i < 9; i++) scorch(rnd(-0.9, 0.9), rnd(-0.9, 0.9), rnd(0.06, 0.13), 0.5);
}
function bareGround(biome, seed) {
  const q = GK / 520, g = document.createElement('canvas'); g.width = g.height = Math.round(GK * 2.2);
  const c = g.getContext('2d'), N = g.width, n = new Noise(seed), { light, dark } = propCols(biome), h = new Float32Array(N * N);
  const mid = { desert: [132, 92, 54], ice: [112, 142, 168], grass: [52, 84, 42] }[biome], id = c.createImageData(N, N), d = id.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = n.fbm(x / (170 * q), y / (170 * q), 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, a = h[i], lit = a - h[Math.max(0, y - 3) * N + Math.max(0, x - 3)];     // (lit from the north-west)
    const band = a < 0.4 ? -0.34 : a < 0.5 ? -0.14 : a < 0.62 ? 0 : 0.14, k = Math.max(-0.6, Math.min(0.5, band + lit * 7 * q + (Math.random() - 0.5) * 0.05)), to = k < 0 ? dark : light, m = Math.abs(k);
    for (let j = 0; j < 3; j++) d[i * 4 + j] = mid[j] + (to[j] - mid[j]) * m;
    d[i * 4 + 3] = 255;
  }
  c.putImageData(id, 0, 0);
  const rgb = (v, a) => `rgba(${v.join()}, ${a})`;
  for (let i = 0; i < 46; i++) {     // rocks, each with its shadow
    const x = rnd(0, N), y = rnd(0, N), r = rnd(3, i < 8 ? 24 : 9) * q, pts = Array.from({ length: 7 }, (_, j) => [Math.cos(j / 7 * TAU) * r * rnd(0.7, 1.1), Math.sin(j / 7 * TAU) * r * rnd(0.7, 1.1)]);
    if (Math.hypot(x - N / 2, y - N / 2) < 130 * q) continue;
    const poly = (ox, oy, k, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([a, b], j) => (j ? c.lineTo(x + a * k + ox, y + b * k + oy) : c.moveTo(x + a * k + ox, y + b * k + oy))); c.fill(); };
    poly(r * 0.4, r * 0.4, 1.05, rgb(dark, 0.5)); poly(0, 0, 1, rgb(mid.map((v, j) => (v + dark[j]) / 2), 1)); poly(-r * 0.14, -r * 0.14, 0.66, rgb(mid.map((v, j) => (v * 2 + light[j]) / 3), 1));
  }
  return g;
}
function scorch(x, y, r, a = 0.8) {
  const c = ground.c, X = ground.N / 2 + x * GK, Y = ground.N / 2 + y * GK, R = r * GK;
  const star = (k, n, jag, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < n; i++) { const q = i / n * TAU, l = R * k * rnd(1 - jag, 1); c.lineTo(X + Math.cos(q) * l, Y + Math.sin(q) * l); } c.fill(); };
  star(1, 26, 0.5, `rgba(${ground.dark.join()}, ${a * 0.5})`); star(0.55, 14, 0.2, `rgba(${ground.dark.join()}, ${a})`);
}
function stain(x, y, r) {
  const c = ground.c; c.fillStyle = `rgba(${F.blood}, 0.55)`;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(ground.N / 2 + (x + rnd(-r, r) * 0.8) * GK, ground.N / 2 + (y + rnd(-r, r) * 0.8) * GK, r * GK * rnd(0.15, 0.5), 0, TAU); c.fill(); }
}

function startFront(i) {
  fi = i % FRONTS.length; F = FRONTS[fi]; paintGround(F.biome, 77 + fi * 31);
  foes = []; shells = []; booms = []; tracers = []; clock = 0; nextWave = 0; nextShell = 1.6; F.from = rnd(0, TAU); F.sentG = false;
  squad = [[-0.075, -0.06], [0.07, -0.075], [-0.06, 0.08], [0.085, 0.06]].map(([x, y], j) => ({ x, y, hx: x, hy: y, type: 'H', team: j, face: Math.atan2(y, x), next: rnd(0, 0.4) }));
  for (let k = 0; k < 5; k++) wave(0.42 + k * 0.15);
  nextWave = 1;
}
function add(size, n, a, d) {
  const sub = n === size ? '' : n;
  foes.push({ id: nid++, size, kind: size === 'G' ? 'H' : size, n: sub, boss: size === 'G' ? n : null, x: Math.cos(a) * d, y: Math.sin(a) * d, face: a + Math.PI, vx: 1, vy: 0, hp: LIFE[size], maxHp: LIFE[size], r: 1, sway: rnd(0, TAU), turrets: [], firedAt: -9 });
}
function wave(d = 1.12) {
  const a = F.from + pick([0, 0, 0, 2.3, -2.1]) + rnd(-0.25, 0.25), n = 7 + Math.floor(rnd(0, 6)), one = pick(F.L);
  for (let i = 0; i < n; i++) add('L', one, a + rnd(-0.3, 0.3), d + rnd(0, 0.22));
  for (let i = 0; i < 2; i++) if (Math.random() < 0.7) add('M', pick(F.M), a + rnd(-0.3, 0.3), d + rnd(0.05, 0.25));
  if (Math.random() < 0.3) add('H', pick(F.H), a + rnd(-0.2, 0.2), d + 0.15);
}
function hurt(e, v) { e.hp -= v; if (e.hp <= 0) stain(e.x, e.y, SIZE[e.size]); }
function fire(x, y) { shells.push({ x, y, at: clock + FLIGHT }); if (shells.length > 6) shells.shift(); }

// The ship picks the thickest of them, clear of the squad.
function bestSpot() {
  let best = null, top = 0;
  for (const e of foes) {
    const d = Math.hypot(e.x, e.y); if (d > 0.9 || d < BLAST + 0.12) continue;
    let s = 0; for (const o of foes) if (Math.hypot(o.x - e.x, o.y - e.y) < BLAST) s += o.size === 'L' ? 1 : 3;
    if (s > top) { top = s; best = e; }
  }
  return best;
}

function step(dt) {
  clock += dt;
  if (clock > nextWave && clock < ROUND - 3 && foes.length < 44) { wave(); nextWave = clock + rnd(1, 1.7); }
  if (F.giant && !F.sentG && clock > 6) { F.sentG = true; add('G', F.giant, F.from + rnd(-0.2, 0.2), 1.25); }
  for (const e of foes) {
    const d = Math.hypot(e.x, e.y), stop = 0.17 + SIZE[e.size] * (e.size === 'G' ? 1.6 : 0.7), a = Math.atan2(-e.y, -e.x) + Math.sin(clock * 1.3 + e.sway) * 0.35 * Math.min(1, d * 1.5);
    e.face = a; e.vx = d > stop ? 1 : 0;
    if (d > stop) { const v = SPEED[e.size] * (F.fac === 'bots' ? 0.8 : 1); e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; }
    for (const o of foes) { if (o === e) continue; const dx = e.x - o.x, dy = e.y - o.y, q = Math.hypot(dx, dy), m = (SIZE[e.size] + SIZE[o.size]) * 0.8; if (q < m && q > 0.001 && SIZE[e.size] <= SIZE[o.size]) { e.x += dx / q * (m - q) * 0.3; e.y += dy / q * (m - q) * 0.3; } }
  }
  for (const s of squad) {
    s.x = s.hx + Math.sin(clock * 0.7 + s.team * 2) * 0.008; s.y = s.hy + Math.cos(clock * 0.6 + s.team) * 0.008;
    let b = null, bd = 0.62; for (const e of foes) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd && e.hp > 0) { bd = d; b = e; } }
    if (!b) continue;
    const a = Math.atan2(b.y - s.y, b.x - s.x); let q = a - s.face; q = Math.atan2(Math.sin(q), Math.cos(q)); s.face += q * Math.min(1, dt * 9);
    if (clock > s.next && Math.abs(q) < 0.4) { s.next = clock + (Math.random() < 0.12 ? 0.9 : 0.13); hurt(b, 1); tracers.push({ x0: s.x + Math.cos(a) * 0.05, y0: s.y + Math.sin(a) * 0.05, x1: b.x + rnd(-0.015, 0.015), y1: b.y + rnd(-0.015, 0.015), at: clock }); }
  }
  // fire control: by hand for a while after a click, otherwise by itself
  const byHand = clock - handAt < 4;
  if (!byHand) { const b = bestSpot(); if (b) { const k = Math.min(1, dt * 3); aim.x += (b.x - aim.x) * k; aim.y += (b.y - aim.y) * k; if (clock > nextShell && Math.hypot(b.x - aim.x, b.y - aim.y) < 0.05) { fire(aim.x, aim.y); nextShell = clock + rnd(2, 2.8); } } }
  for (const s of shells) if (!s.hit && clock >= s.at) {
    s.hit = true; booms.push({ x: s.x, y: s.y, at: clock, bits: Array.from({ length: 12 }, () => ({ a: rnd(0, TAU), v: rnd(0.12, 0.42) })) }); scorch(s.x, s.y, BLAST * 0.62);
    for (const e of foes) { const d = Math.hypot(e.x - s.x, e.y - s.y) - SIZE[e.size] * 0.6; if (d < BLAST) hurt(e, 40 * (1 - 0.5 * Math.max(0, d) / BLAST)); }
  }
  shells = shells.filter((s) => !s.hit); foes = foes.filter((e) => e.hp > 0); booms = booms.filter((b) => clock - b.at < 1.1); tracers = tracers.filter((b) => clock - b.at < 0.07);
  if (clock > ROUND) { const byH = clock - handAt; startFront(fi + 1); handAt = byH < 4 ? -byH : -99; }
}

function drawSight() {
  const { x: cx, y: cy, r: R } = sight, c = ctx, px = (n) => n;
  c.save(); c.translate(cx, cy);
  c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
  const dx = Math.sin(clock * 0.21) * 0.03 * R, dy = Math.cos(clock * 0.17) * 0.03 * R, k = R / GK, N = ground.N;
  c.translate(dx, dy);
  c.drawImage(ground.cv, -N / 2 * k, -N / 2 * k, N * k, N * k);
  const list = foes.slice().sort((a, b) => SIZE[a.size] - SIZE[b.size]);
  for (const e of list) {
    const r = SIZE[e.size] * R, u = { ...e, x: e.x * R, y: e.y * R, aimUntil: 0 };
    c.fillStyle = 'rgba(0, 0, 0, 0.3)'; c.beginPath(); c.ellipse(u.x + r * 0.3, u.y + r * 0.3, r * 1.1, r * 0.95, e.face, 0, TAU); c.fill();
    if (e.boss) {
      c.save(); c.translate(u.x, u.y); c.rotate(e.face); c.lineJoin = 'round'; c.lineCap = 'round';
      drawGiant(c, u, F.fac, r, { col: F.col, hot: false, lw: (n) => n, px, now: clock, t: clock, pulse: 0.6 + 0.4 * Math.sin(clock * 6), turret: null }, clock);
      c.restore();
    } else drawEnemyBody(c, u, F.fac, r, F.col, clock, px, false, clock);
  }
  c.strokeStyle = '#fff3b0'; c.lineWidth = Math.max(1, R * 0.006); c.lineCap = 'round';
  for (const b of tracers) { c.beginPath(); c.moveTo(b.x0 * R, b.y0 * R); c.lineTo(b.x1 * R, b.y1 * R); c.stroke(); }
  for (const s of squad) { const r = 0.043 * R; c.strokeStyle = TEAM_COLOR[s.team]; c.lineWidth = Math.max(1, R * 0.005); c.beginPath(); c.arc(s.x * R, s.y * R, r * 1.5, 0, TAU); c.stroke(); drawAllyBody(c, { ...s, x: s.x * R, y: s.y * R }, r, '#3da9ff', TEAM_COLOR[s.team], false, clock, px); }
  for (const s of shells) {     // on its way down: the circle closes on where it lands
    const q = Math.max(0, (s.at - clock) / FLIGHT); c.strokeStyle = '#f5d547'; c.lineWidth = 2; c.beginPath(); c.arc(s.x * R, s.y * R, (0.03 + 0.17 * q) * R, 0, TAU); c.stroke();
    c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(s.x * R - q * R * 0.25, s.y * R - q * R * 0.5, (0.008 + 0.014 * q) * R, 0, TAU); c.fill();
  }
  for (const b of booms) {     // flat fire, as a poster would print it
    const a = clock - b.at, q = a / 1.1, x = b.x * R, y = b.y * R;
    const jag = (rad, n, f, o) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < n * 2; i++) { const g = i / n * Math.PI + o, l = rad * (i % 2 ? 0.66 : 1); c.lineTo(x + Math.cos(g) * l, y + Math.sin(g) * l); } c.fill(); };
    const grow = Math.min(1, a / 0.12), gone = Math.max(0, 1 - Math.max(0, a - 0.12) / 0.4);
    if (gone > 0) { jag(BLAST * R * grow * (0.5 + 0.5 * gone), 11, '#e2451f', b.at); jag(BLAST * R * 0.72 * grow * gone, 9, '#f5a623', b.at + 1); jag(BLAST * R * 0.42 * grow * gone, 7, '#fff3c4', b.at + 2); }
    c.strokeStyle = `rgba(255, 243, 196, ${0.7 * (1 - q)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, BLAST * R * (0.6 + 1.1 * Math.sqrt(q)), 0, TAU); c.stroke();
    c.fillStyle = `rgba(20, 16, 12, ${1 - q})`; for (const p of b.bits) { const l = p.v * Math.sqrt(q) * R; c.fillRect(x + Math.cos(p.a) * l - 1.5, y + Math.sin(p.a) * l - 1.5, 3, 3); }
  }
  c.translate(-dx, -dy);
  // the glass: a darker rim, the wires, the range marks
  c.drawImage(glass, -R, -R, R * 2, R * 2);
  // the reticle
  const at = mouse || aim, ax = at.x * R + (mouse ? 0 : dx), ay = at.y * R + (mouse ? 0 : dy), rr = R * 0.055;
  c.strokeStyle = '#f5d547'; c.lineWidth = 2; c.lineCap = 'butt';
  for (let q = 0; q < 4; q++) { const g = q * Math.PI / 2; c.beginPath(); c.arc(ax, ay, rr, g + 0.35, g + Math.PI / 2 - 0.35); c.stroke(); c.beginPath(); c.moveTo(ax + Math.cos(g) * rr * 0.7, ay + Math.sin(g) * rr * 0.7); c.lineTo(ax + Math.cos(g) * rr * 1.5, ay + Math.sin(g) * rr * 1.5); c.stroke(); }
  // the shutter between two fronts
  const sh = still ? 0 : Math.max(0, 1 - clock / SHUT, 1 - (ROUND - clock) / SHUT);
  if (sh > 0) {
    c.fillStyle = '#101312'; c.strokeStyle = '#2b302d'; c.lineWidth = 1.5;
    const open = R * 1.05 * (1 - sh);
    for (let i = 0; i < 8; i++) { const g = i / 8 * TAU + sh * 0.9, p = (l, b) => [Math.cos(g + b) * l, Math.sin(g + b) * l]; c.beginPath(); c.moveTo(...p(open, 0)); c.lineTo(...p(open, TAU / 8)); c.lineTo(...p(R * 1.8, TAU / 8 + 0.5)); c.lineTo(...p(R * 1.8, -0.3)); c.closePath(); c.fill(); c.stroke(); }
  }
  c.restore();
  const M = R * 1.05 + 12; c.drawImage(housing, -M, -M, M * 2, M * 2);
  c.restore();
}

// ---------------------------------------------------------------- the picture, frame by frame
function draw(now) {
  const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  // the planet creeps, so it is drawn five times a second; between those only the gunsight's own square is drawn again
  if (still || t - backAt > 0.2) { backAt = t; drawPlanet(t); ctx.drawImage(back, 0, 0, W, H); }
  else if (sight) { const m = sight.r * 1.05 + 12, x = Math.max(0, Math.floor((sight.x - m) * DPR)), y = Math.max(0, Math.floor((sight.y - m) * DPR)), w = Math.min(cv.width - x, Math.ceil(m * 2 * DPR)), h = Math.min(cv.height - y, Math.ceil(m * 2 * DPR)); ctx.drawImage(back, x, y, w, h, x / DPR, y / DPR, w / DPR, h / DPR); }
  if (!sight) return;
  if (!still) step(dt);
  drawSight();
}
// On a phone or tablet it is drawn 30 times a second, not 60: it looks the same and costs half.
let drawnAt = 0;
function loop(now) {
  raf = 0;
  if (!showing()) return;
  if (!COARSE || now - drawnAt >= 30) { drawnAt = now; draw(now); }
  raf = requestAnimationFrame(loop);
}
const on = (id) => { const e = $(id); return !!e && e.classList.contains('on'); };
const showing = () => on('s-title') || on('s-campaign');
const inSight = (x, y) => { if (!sight) return null; const a = (x - sight.x) / sight.r, b = (y - sight.y) / sight.r; return Math.hypot(a, b) <= 0.97 ? { x: a, y: b } : null; };

// A click or a tap inside the sight puts the next shell there. onBoom: called as it lands.
export function titleAim(x, y) { mouse = COARSE ? null : inSight(x, y); return !!mouse; }
export function titleFire(x, y, onBoom) {
  const p = inSight(x, y); if (!p || still || clock < SHUT) return false;
  aim = { ...p }; handAt = clock; fire(p.x, p.y); if (onBoom) setTimeout(onBoom, FLIGHT * 1000);
  return true;
}
// (for the tests: straight to one of the fronts)
export function titleFront(i) { startFront(i); }
// The menu's layout changed (a language, a saved game to resume): the sight takes the room there is now.
export function titleLayout() { if (!cv) return; place(); if (still && showing()) draw(performance.now()); }

export function startTitleBg() {
  if (!cv) {
    cv = $('title-bg'); if (!cv) return;
    ctx = cv.getContext('2d');
    addEventListener('resize', () => { if (cv && showing()) { build(); titleLayout(); } });
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    still = mq.matches; mq.addEventListener?.('change', (e) => { still = e.matches; if (showing()) startTitleBg(); });
  }
  build(); place(); t0 = last = performance.now(); mouse = null;
  if (!F || still) startFront(fi);
  if (still) { for (let i = 0; i < 150; i++) step(1 / 30); draw(t0); return; }
  if (!raf) raf = requestAnimationFrame(loop);
}
