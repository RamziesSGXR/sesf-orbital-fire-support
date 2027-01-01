// (0.64) Every enemy from straight above, each in its own frame (+x is the front, lengths in its radius), after the look of its
// namesake in Helldivers 2: the outline first, then its armour, then what glows. All of it is drawn here in code. A body is mixed
// with the faction's colour (T), so the colour-blind palettes and the black-hot view still tell friend from foe.
//   bug()   a Terminid: abdomen, bladed legs, claws, a head shield; wings, antlers or bristles for those that have them
//   mech()  an Automaton on two feet: feet, torso, shoulders, head, and whatever its hands are
//   alien() an Illuminate on two feet
import { shade } from './units.js';
import { CONFIG as CFG } from '../config.js';
const TAU = Math.PI * 2, INK = 'rgba(10,6,4,0.8)', RED = '#ff4a34', CYAN = '#8fe9ff';

// ---------------------------------------------------------------- the pen
let c, r, S, fine;     // the canvas, the radius, the unit's look, and whether it is big enough on screen for the small details
const MIX = new Map(), MULS = { bugs: 0.62, bots: 0.45, squids: 0.62 };
let MUL = 1;     // how much of the faction's colour goes into a body
const chan = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function T(hex, k = 0.3) {
  if (S.hot) return '#ffffff';
  k *= MUL;
  const key = hex + S.col + k; let v = MIX.get(key);
  if (!v) { if (MIX.size > 900) MIX.clear(); if (S.col[0] !== '#' || S.col.length !== 7) v = hex; else { const a = chan(hex), b = chan(S.col); v = `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join()})`; } MIX.set(key, v); }
  return v;
}
const glow = (rgb, a) => (S.hot ? '#ffffff' : `rgba(${rgb},${a})`);
function fill(f, edge = INK, w = 0.8) { c.fillStyle = f; c.fill(); if (edge) { c.strokeStyle = S.hot ? '#ffffff' : edge; c.lineWidth = S.lw(w); c.stroke(); } }
function path(p) { c.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? c.lineTo(p[i] * r, p[i + 1] * r) : c.moveTo(p[0] * r, p[1] * r)); c.closePath(); }
// the same shape on both sides of the middle: the points of the left half, nose to tail
function sym(p) { c.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? c.lineTo(p[i] * r, -p[i + 1] * r) : c.moveTo(p[0] * r, -p[1] * r)); for (let i = p.length - 2; i >= 0; i -= 2) c.lineTo(p[i] * r, p[i + 1] * r); c.closePath(); }
const oval = (x, y, a, b, t = 0) => { c.beginPath(); c.ellipse(x * r, y * r, Math.max(0.01, a * r), Math.max(0.01, b * r), t, 0, TAU); };
const box = (x0, y0, x1, y1) => { c.beginPath(); c.rect(x0 * r, y0 * r, (x1 - x0) * r, (y1 - y0) * r); };
const seg = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0 * r, y0 * r); c.lineTo(x1 * r, y1 * r); c.stroke(); };
const pen = (col, w, min = 0.6) => { c.strokeStyle = S.hot ? '#ffffff' : col; c.lineWidth = Math.max(w * r, S.lw(min)); };
const dot = (x, y, a, f, min = 0.8) => { c.fillStyle = f; c.beginPath(); c.arc(x * r, y * r, Math.max(a * r, S.px(min)), 0, TAU); c.fill(); };
// a tapering blade: broad a little way from where it starts, a point at the other end
function blade(x0, y0, x1, y1, w, f, edge = INK) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w, mx = x0 + dx * 0.28, my = y0 + dy * 0.28;
  c.beginPath(); c.moveTo(x0 * r, y0 * r); c.lineTo((mx + nx) * r, (my + ny) * r); c.lineTo(x1 * r, y1 * r); c.lineTo((mx - nx) * r, (my - ny) * r); c.closePath(); fill(f, edge, 0.6);
}
const rot = (x, y, a, f) => { c.save(); c.translate(x * r, y * r); c.rotate(a); f(); c.restore(); };

// ---------------------------------------------------------------- Terminids
// The shells and what is under them, by strain.
const SHELL = {
  '': ['#b8803c', '#7a4a22', '255,170,60'], pale: ['#a89a70', '#6b4a2c', '255,120,50'], dark: ['#7a4426', '#4a1d12', '255,70,40'], stone: ['#8d8788', '#5a4a48', '255,190,90'],
  pred: ['#5c6272', '#33384a', '220,60,40'], spore: ['#b39a98', '#7c3a3a', '255,80,70'], rupt: ['#3a2c2c', '#241a1c', '255,70,40'], caust: ['#5d6244', '#3b3f2a', '190,255,60'], nox: ['#6c6e74', '#3c3b40', '214,150,80'],
};
const LEGS = {     // hip, knee, foot of the front and the back walking legs
  std: [0.18, 0.28, 0.34, 0.74, 0.86, 1.4, -0.3, 0.3, -0.5, 0.78, -1.12, 1.4],
  wide: [0.22, 0.34, 0.36, 0.84, 0.72, 1.62, -0.35, 0.36, -0.5, 0.88, -1.06, 1.58],
  thick: [0.3, 0.42, 0.5, 0.86, 1.02, 1.28, -0.45, 0.4, -0.66, 0.84, -1.2, 1.2],
  long: [0.2, 0.2, 0.42, 0.66, 1.1, 1.32, -0.25, 0.22, -0.52, 0.7, -1.42, 1.28],
};
// o: shell, legs, lw (how broad the leg blades are), ab [x, length, width] the abdomen, sac: what shows at the tail, head: the head
// shield's left half, spikes on its edge, claws, wings, horns (antlers), hair (bristles at the tail), tusks, plates down the back
function bug(e, o) {
  const [A, B, G0] = SHELL[o.shell || ''], G = o.glow || G0, top = T(A, 0.34), low = T(B, 0.3), g = S.now * 13 + e.id, run = S.walk, L = LEGS[o.legs || 'std'], air = (e.air || 0) > 0.05;
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) {
    const k = i * 6, sw = Math.sin(g + i * 2.4 + (s > 0 ? 3.1 : 0)) * 0.14 * run, ax = air ? (i ? -0.25 : 0.2) : 0;
    pen(low, 0.12, 1.1); c.beginPath(); c.moveTo(L[k] * r, s * L[k + 1] * r); c.lineTo((L[k + 2] + sw * 0.6) * r, s * L[k + 3] * r); c.stroke();
    blade(L[k + 2] + sw * 0.6, s * L[k + 3], L[k + 4] + sw + ax, s * L[k + 5] * (air ? 0.8 : 1), o.lw || 0.11, o.tip ? T(o.tip, 0.2) : top);
  }
  if (o.wings) for (const s of [-1, 1]) wing(o.wings, s, G, top, air);
  const [ax, al, aw] = o.ab || [-0.55, 0.62, 0.42];
  if (o.sac) { const w = 1 + 0.05 * Math.sin(S.now * 3 + e.id); oval(ax, 0, al * w, aw * w); fill(glow(G, 0.75 + 0.2 * S.pulse)); if (fine && o.eggs) for (const [x, y, q] of EGGS) { oval(ax + x * al, y * aw, q * aw, q * aw); fill(glow('255,214,110', 0.9), 'rgba(120,50,10,0.7)', 0.6); } }
  else { oval(ax, 0, al, aw); fill(low); }
  // plates lapped down the back, over the abdomen
  const n = o.plates ?? 3, cover = o.cover ?? 0.92;
  for (let i = n - 1; i >= 0; i--) { const x = ax + al * (0.85 - (i / n) * 1.5 * (o.sac ? cover : 1)), w = aw * (1.02 - Math.abs(i - 0.6) * 0.13) * cover; c.beginPath(); c.moveTo((x + 0.02) * r, -w * r); c.quadraticCurveTo((x - al * 0.62) * r, -w * 0.5 * r, (x - al * 0.66) * r, 0); c.quadraticCurveTo((x - al * 0.62) * r, w * 0.5 * r, (x + 0.02) * r, w * r); c.closePath(); fill(i % 2 ? top : T(A, 0.24), INK, 0.6); }
  if (o.hair) { pen(T(B, 0.5), 0.035, 0.7); for (let i = -2; i <= 2; i++) seg(ax - al * 0.7, i * 0.08, ax - al * 1.35 - 0.05 * Math.abs(i), i * 0.17); }
  oval(0.14, 0, 0.34, 0.36); fill(low);
  // the small arms in front, a claw at the end of each
  if (o.claws !== 0) for (const s of [-1, 1]) { const w = (o.claws || 1), q = Math.sin(S.now * 5 + e.id + s) * 0.06; pen(low, 0.09, 1); seg(0.28, s * 0.28, 0.72, s * 0.5 * w); blade(0.72, s * 0.5 * w, 0.8 + 0.48 * w, s * (0.2 + q), 0.07 * w, o.claw ? T(o.claw, 0.1) : top); }
  if (o.tusks) { pen(T('#f1e6c8', 0.05), 0.06, 1); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.72 * r, s * 0.24 * r); c.quadraticCurveTo(1.12 * r, s * 0.34 * r, 1.22 * r, s * 0.06 * r); c.stroke(); } }
  // the head shield, its keel lit
  sym(o.head || [1.0, 0, 0.72, 0.24, 0.3, 0.36, 0.02, 0.5, -0.02, 0.16]); fill(top, INK, 1);
  if (o.crown) { path([-0.02, 0, 0.9, -0.05, 0.9, 0.05]); fill(T(A, 0.1), null); }
  if (fine) { c.strokeStyle = 'rgba(255,240,215,0.45)'; c.lineWidth = S.lw(0.8); seg(0.05, 0, (o.head ? o.head[0] : 1) * 0.9, 0); }
  if (o.ridge) { pen(T(o.ridge, 0.2), 0.05, 0.9); for (const y of [-0.3, 0, 0.3]) seg(0.5 - Math.abs(y) * 0.5, y, -0.12, y * 1.7); }
  if (o.horns) { pen(T('#a83a34', 0.2), 0.06, 1); for (const s of [-1, 1]) for (const [x, y, u, v] of ANTLER) { seg(x, s * y, u, s * v); if (fine) seg((x + u) / 2, s * (y + v) / 2, u + 0.16, s * (v - 0.12)); } }
  const hx = o.eye || 0.74; for (const s of [-1, 1]) dot(hx, s * 0.13, 0.05, glow(o.eyes || G, 1), 0.7);
}
const EGGS = [[-0.5, 0, 0.34], [0.05, -0.45, 0.26], [0.05, 0.45, 0.24], [-0.85, -0.42, 0.2], [-0.8, 0.46, 0.2]], ANTLER = [[0.4, 0.2, 0.62, 0.72], [0.12, 0.3, 0.12, 0.88], [-0.12, 0.26, -0.36, 0.78]];
// k: small (a hunter's fans) or a pair of fans laid along the back (stalkers)
function wing(k, s, G, rib, air) {
  const back = k === 'fan' ? [[-0.95, 1.25], [-0.55, 1.45], [-0.1, 1.3]] : [[-1.35, 0.42], [-1.2, 0.72], [-0.75, 0.82]], q = air ? 1.25 : 1;
  c.beginPath(); c.moveTo(0.05 * r, s * 0.2 * r); for (const [x, y] of back) { c.lineTo(x * q * r, s * y * q * r); c.lineTo(x * 0.72 * q * r, s * y * 0.86 * q * r); } c.lineTo(0.05 * r, s * 0.42 * r); c.closePath(); fill(glow(G, 0.62), null);
  pen(rib, 0.04, 0.8); for (const [x, y] of back) seg(0.02, s * 0.28, x * q, s * y * q);
}
const HIVE = [1.02, 0, 0.95, 0.34, 0.6, 0.62, 0.42, 0.78, 0.2, 0.84, -0.12, 0.66, 0, 0.3], WAR = [1.02, 0, 0.86, 0.2, 0.62, 0.34, 0.5, 0.52, 0.28, 0.5, 0.04, 0.62, -0.06, 0.2];
const SCAV = [0.92, 0, 0.62, 0.34, 0.5, 0.56, 0.3, 0.48, 0.05, 0.62, -0.1, 0.2], RAM = [1.18, 0, 1.08, 0.36, 0.85, 0.68, 0.62, 0.66, 0.45, 0.86, 0.12, 0.8, 0.08, 0.3], SLIM = [1.02, 0, 0.66, 0.17, 0.4, 0.26, 0.05, 0.32, -0.02, 0.1];
const HORN = [1.12, 0, 0.8, 0.22, 0.55, 0.3, 0.1, 0.92, 0.12, 0.44, -0.1, 0.16];
const ruptHead = [1.0, 0, 0.9, 0.3, 0.6, 0.5, 0.2, 0.56, -0.05, 0.42, -0.1, 0.1];
// a charger or its kin: bulk, armoured forelegs, a ram for a face, the soft end behind
const ram = (shell, o = {}) => (e) => {
  bug(e, { shell, legs: 'thick', lw: 0.2, ab: [-0.62, 0.62, 0.52], sac: true, cover: 0.8, plates: 3, claws: 0, head: RAM, ...o });
  if (fine) { pen('rgba(20,12,8,0.6)', 0.03, 0.7); for (const s of [-1, 1]) { seg(0.5, s * 0.1, 1.0, s * 0.28); seg(0.35, s * 0.35, 0.72, s * 0.62); } }
};
const spewer = (shell, o = {}) => (e) => bug(e, { shell, legs: 'std', lw: 0.12, ab: [-0.48, 0.9, 0.8], sac: true, cover: 0.62, plates: 4, claws: 0.7, head: [0.95, 0, 0.8, 0.2, 0.5, 0.36, 0.25, 0.4, 0.2, 0.1], ...o });

const BUGS = {
  L: (e) => bug(e, { head: SCAV, ab: [-0.45, 0.5, 0.36], plates: 2, lw: 0.09 }),
  M: (e) => bug(e, { shell: 'pale', legs: 'wide', head: WAR, hair: true, lw: 0.12, claws: 1.15 }),
  H: ram('stone'),
  guard: (e) => bug(e, { shell: 'pale', legs: 'wide', lw: 0.13, head: HIVE, tip: '#56665a', ab: [-0.6, 0.52, 0.4], claws: 0.8, eyes: '255,70,50', ridge: '#dfe6d2' }),
  leap: (e) => bug(e, { shell: 'pale', legs: 'long', lw: 0.08, head: SLIM, wings: 'fan', ab: [-0.5, 0.52, 0.26], plates: 2 }),
  pounce: (e) => bug(e, { shell: 'spore', legs: 'std', lw: 0.08, head: [0.72, 0, 0.5, 0.3, 0.2, 0.36, 0, 0.3, -0.05, 0.1], wings: 'fan', ab: [-0.42, 0.42, 0.34], plates: 2, claws: 0.8 }),
  // all wing: two long hooked sails either side of a small body, its legs trailing
  shriek(e) {
    const b = Math.sin(S.now * 17 + e.id) * 0.2, k = e.dive ? 0.62 : 1, W = T('#ffc46a', 0.35), rib = T('#6e6258', 0.2);
    pen(rib, 0.07, 1); for (const s of [-1, 1]) seg(-0.4, s * 0.06, -1.25, s * 0.16);
    for (const s of [-1, 1]) {
      const y = (v) => s * v * k * (1 + b * v * 0.25), x = (v) => v - (1 - k) * 0.5;
      path([0.2, s * 0.12, x(0.62), y(0.72), x(0.35), y(1.95), x(0.02), y(1.62), x(-0.12), y(1.74), x(-0.28), y(1.3), x(-0.5), y(1.34), x(-0.48), y(0.86), x(-0.72), y(0.72), -0.45, s * 0.12]); fill(S.hot ? '#fff' : W, null);
      pen(rib, 0.06, 1.1); c.beginPath(); c.moveTo(0.2 * r, s * 0.12 * r); c.lineTo(x(0.62) * r, y(0.72) * r); c.lineTo(x(0.35) * r, y(1.95) * r); c.stroke();
      if (fine) { pen(rib, 0.03, 0.6); for (const [u, v] of [[-0.12, 1.74], [-0.5, 1.34], [-0.72, 0.72]]) seg(x(0.62), y(0.72), x(u), y(v)); }
    }
    oval(-0.08, 0, 0.5, 0.17); fill(rib); sym([0.78, 0, 0.5, 0.16, 0.2, 0.2, 0.15, 0]); fill(T('#b9a88a', 0.3)); for (const s of [-1, 1]) dot(0.55, s * 0.08, 0.05, glow('255,120,50', 1), 0.7);
  },
  spew: spewer('', { sac: true, eggs: true, cover: 0.42, plates: 2 }),
  // long and low, striped, a frill at its neck and wings folded down its back
  stalk(e) {
    bug(e, { shell: 'pale', legs: 'long', lw: 0.09, tip: '#cfc3a4', wings: 'lay', ab: [-0.7, 0.75, 0.24], plates: 4, claws: 1.5, claw: '#dcd2b8', head: [1.12, 0, 0.8, 0.14, 0.5, 0.18, 0.1, 0.24, 0, 0.1], hair: true });
    for (const s of [-1, 1]) { path([0.42, s * 0.12, 0.5, s * 0.52, 0.28, s * 0.56, 0.12, s * 0.42, 0.2, s * 0.12]); fill(glow('255,96,40', 0.85), INK, 0.6); }
    if (fine) { pen('rgba(20,24,34,0.8)', 0.05, 0.9); for (const x of [-0.9, -0.65, -0.4, -0.12]) seg(x, -0.17, x, 0.17); }
  },
  brood(e) {
    bug(e, { shell: 'dark', legs: 'wide', lw: 0.15, head: e.rageUntil ? [0.42, 0, 0.36, 0.3, 0.05, 0.5, -0.05, 0.2] : HIVE, claws: 1.4, tusks: !e.rageUntil, ridge: e.rageUntil ? null : '#e3bf72', hair: true, ab: [-0.66, 0.66, 0.46], plates: 4 });
    if (e.rageUntil) { dot(0.5, 0, 0.17 * (1 + 0.25 * S.pulse), glow('190,255,106', 1)); }     // (headless, and still coming)
  },
  alphaw(e) { bug(e, { shell: 'dark', legs: 'wide', lw: 0.12, tip: '#93402a', head: e.rageUntil ? [0.4, 0, 0.3, 0.3, 0, 0.4, -0.05, 0.1] : WAR, tusks: !e.rageUntil, hair: true, claws: 1.3 }); if (e.rageUntil) dot(0.46, 0, 0.14, glow('190,255,106', 1)); },
  alphac(e) { bug(e, { shell: 'dark', legs: 'wide', lw: 0.15, tip: '#d39a52', head: e.rageUntil ? [0.4, 0, 0.3, 0.3, 0, 0.4, -0.05, 0.1] : HORN, tusks: !e.rageUntil, hair: true, claws: 1.5, ab: [-0.66, 0.66, 0.4], plates: 4 }); if (e.rageUntil) dot(0.46, 0, 0.16, glow('190,255,106', 1)); },
  // a great wedge of a head, driven into the ground when it fights
  impale(e) {
    bug(e, { shell: 'stone', legs: 'thick', lw: 0.19, ab: [-0.62, 0.58, 0.46], sac: true, cover: 0.86, claws: 0, head: [1.4, 0, 1.1, 0.34, 0.72, 0.62, 0.3, 0.78, -0.08, 0.72, 0.05, 0.3], eye: 0.2 });
    pen('rgba(235,232,232,0.5)', 0.04, 1); for (const y of [-0.42, -0.2, 0.2, 0.42]) seg(0.05, y * 1.2, 1.12 - Math.abs(y) * 0.7, y * 0.7);
    if (e.dug) { oval(1.3, 0, 0.3, 0.6); fill('rgba(46,30,16,0.8)', null); pen(T('#7a4436', 0.4), 0.11, 1.6); for (const y of [-0.34, 0, 0.34]) seg(0.95, y, 1.35, y * 1.4); }
  },
  behem: ram('pale', { lw: 0.24, tusks: true, head: [1.2, 0, 1.12, 0.42, 0.86, 0.8, 0.6, 0.78, 0.4, 1.02, 0.08, 0.92, 0.05, 0.3], ab: [-0.66, 0.66, 0.6], ridge: '#efe6c8' }),
  phunt: (e) => bug(e, { shell: 'pred', legs: 'long', lw: 0.08, head: SLIM, wings: 'fan', ab: [-0.5, 0.52, 0.24], plates: 3, tip: '#7f8794', eyes: '255,70,50' }),
  pstalk(e) {
    bug(e, { shell: 'rupt', legs: 'long', lw: 0.09, tip: '#c24a1c', ab: [-0.72, 0.74, 0.22], plates: 4, claws: 1.6, claw: '#d86a24', head: [1.1, 0, 0.8, 0.15, 0.5, 0.2, 0.1, 0.24, 0, 0.1], hair: true, eyes: '255,170,60' });
    for (const s of [-1, 1]) { path([0.1, s * 0.16, -0.2, s * 0.5, -0.8, s * 0.72, -1.2, s * 0.5, -0.9, s * 0.2]); fill(glow('224,190,84', 0.75), T('#5a3a14', 0.1), 0.9); if (fine) { pen('rgba(60,40,10,0.8)', 0.03, 0.6); seg(0, s * 0.22, -1.1, s * 0.48); seg(0, s * 0.22, -0.75, s * 0.68); } }
  },
  sscav: (e) => bug(e, { shell: 'spore', head: SCAV, ab: [-0.45, 0.5, 0.36], sac: true, plates: 2, lw: 0.09, horns: true }),
  shunt: (e) => bug(e, { shell: 'spore', legs: 'long', lw: 0.08, head: SLIM, wings: 'fan', ab: [-0.5, 0.52, 0.26], plates: 3, hair: true, horns: true }),
  swarr: (e) => bug(e, { shell: 'spore', legs: 'wide', head: WAR, lw: 0.12, claws: 1.2, horns: true, hair: true }),
  rwarr: (e) => bug(e, { shell: 'rupt', legs: 'wide', lw: 0.14, tip: '#a8321e', claws: 1.6, claw: '#8c2c1c', head: ruptHead, ridge: '#c4442c', hair: true }),
  rspew: spewer('rupt', { glow: '205,235,70', cover: 0.8, plates: 4, ridge: '#c4442c', eyes: '200,255,70', head: [1.0, 0, 0.9, 0.3, 0.55, 0.5, 0.2, 0.5, 0.1, 0.1] }),
  rcharge(e) { ram('rupt', { sac: false, tip: '#a8321e', lw: 0.26, plates: 4, cover: 0.98, ridge: '#c4442c' })(e); for (const s of [-1, 1]) { path([1.25, s * 0.06, 1.1, s * 0.5, 0.5, s * 0.72, 0.3, s * 0.4, 0.72, s * 0.2]); fill(T('#5e211a', 0.3)); } },     // (shovels for claws)
  cspit: (e) => bug(e, { shell: 'caust', head: [0.96, 0, 0.8, 0.22, 0.45, 0.3, 0.1, 0.42, 0, 0.12], ab: [-0.62, 0.72, 0.36], sac: true, cover: 0.7, plates: 3, lw: 0.08, hair: true, claws: 0.8 }),
  cwarr: (e) => bug(e, { shell: 'caust', legs: 'wide', head: WAR, lw: 0.12, claws: 1.15, sac: true, cover: 0.76, hair: true }),
  cspew: spewer('caust', { cover: 0.66, hair: true }),
  ccharge(e) { ram('caust', { cover: 0.76 })(e); for (const [x, y] of [[0.55, 0.3], [0.7, -0.22], [0.3, -0.5], [0.42, 0.56], [-0.05, 0.62], [-0.1, -0.6]]) dot(x, y, 0.09, glow('190,240,60', 0.95), 0.8); },
  nscav: (e) => bug(e, { shell: 'nox', legs: 'long', lw: 0.08, ab: [-0.5, 0.62, 0.48], sac: true, cover: 0.84, plates: 4, head: [0.98, 0, 0.7, 0.2, 0.4, 0.34, 0.05, 0.4, 0, 0.1], tusks: true }),
  nspew(e) { spewer('nox', { cover: 0.72, tusks: true })(e); oval(-0.42, 0, 0.2, 0.15); fill(T('#7c4326', 0.2)); dot(-0.38, 0, 0.09, 'rgba(20,8,4,0.95)'); },     // (the hump that throws the web)
};

// ---------------------------------------------------------------- Automatons
// p: [plate, trim, skull or helmet]. Black iron, red trim, red eyes; the Jet Brigade is chromed, the Incineration Corps white and red.
const IRON = { '': ['#4a4848', '#8c2c24', '#c9c4ba'], jet: ['#52606c', '#2c3a46', '#b8bcc0'], fire: ['#cbbfa8', '#a83a28', '#8c2c24'], cyb: ['#4c2c26', '#a23c22', '#6a3428'] };
const gear = (x, y, q, f, n = 9) => rot(x, y, 0, () => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI, k = q * (i % 2 ? 0.76 : 1) * r; c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.closePath(); fill(f, INK, 0.6); });
const gun = (x, y, L, w, f) => { box(x, y - w, x + L * 0.5, y + w); fill(f, INK, 0.6); box(x + L * 0.5, y - w * 0.45, x + L, y + w * 0.45); fill(f, INK, 0.5); };
const hotBlade = (x, y, L, a = 0) => rot(x, y, a, () => { path([0, -0.09, L * 0.8, -0.08, L, 0, L * 0.8, 0.08, 0, 0.09]); fill(glow('255,150,60', 1), glow('255,70,30', 1), 0.9); });
function packs(e) {     // the jump pack: two burners behind, and the flame while it is up
  const up = (e.air || 0) > 0.05;
  for (const s of [-1, 1]) { oval(up ? -1.25 : -0.98, s * 0.3, up ? 0.5 : 0.14, 0.13); fill(up ? '#fff0b8' : glow('255,150,60', 0.4 + 0.4 * S.pulse), null); path([-0.3, s * 0.08, -0.3, s * 0.52, -0.92, s * 0.58, -0.92, s * 0.12]); fill(T('#38444e', 0.1), T('#cfd8de', 0.2), 0.8); }
}
// the thin ones: skull, narrow shoulders, bare struts for arms
function trooper(e, o = {}) {
  const [P, K, H] = IRON[o.p || ''], st = Math.sin(S.now * 10 + e.id) * 0.3 * S.walk;
  for (const s of [-1, 1]) { oval(0.05 + st * s, s * 0.26, 0.24, 0.12); fill(T(P, 0.2)); }
  if (o.jet) packs(e); else if (o.pack !== 0) { box(-0.62, -0.26, -0.3, 0.26); fill(T(P, 0.1)); dot(-0.46, 0, 0.09, glow('255,90,50', 0.5 + 0.4 * S.pulse)); }
  sym([0.26, 0, 0.24, 0.34, 0.06, 0.6, -0.3, 0.5, -0.36, 0.2, -0.36, 0]); fill(T(P, 0.32), S.col, 0.9);
  for (const s of [-1, 1]) { path([0.2, s * 0.4, 0.12, s * (o.wide ? 0.95 : 0.78), -0.24, s * (o.wide ? 1.0 : 0.76), -0.3, s * 0.42]); fill(T(K, 0.25)); }
  pen(T(P, 0.45), 0.13, 1.3);
  if (o.arms !== 0) { seg(0.02, 0.66, 0.5, 0.5); seg(0.02, -0.66, 0.62, -0.16); }
  if (o.hand) o.hand(e);
  oval(0.2, 0, 0.26, 0.22); fill(T(o.helmet || H, 0.12), INK, 0.8);
  for (const s of [-1, 1]) dot(0.36, s * 0.09, 0.06, glow('255,70,50', 1), 0.7);
}
// a devastator: a barrel of armour, slabs for shoulders, the head sunk in the front of it
function devastator(e, o = {}) {
  const [P, K] = IRON[o.p || ''], st = Math.sin(S.now * 7 + e.id) * 0.22 * S.walk, B = T(P, 0.26), D = T(P, 0.12), R = T(K, 0.22);
  for (const s of [-1, 1]) { box(-0.2 + st * s, s * 0.36 - 0.17, 0.4 + st * s, s * 0.36 + 0.17); fill(D); }
  if (o.jet) packs(e);
  if (o.gear !== 0) gear(-0.5, 0, 0.36, D);
  sym([0.52, 0, 0.46, 0.34, 0.2, 0.56, -0.36, 0.56, -0.52, 0.3, -0.52, 0]); fill(B, S.col, 1);
  if (fine) { pen('rgba(0,0,0,0.45)', 0.03, 0.7); seg(-0.3, -0.5, -0.3, 0.5); seg(0.12, -0.54, 0.12, 0.54); }
  if (o.under) o.under(e, B, D);
  for (const s of [-1, 1]) { path([0.34, s * 0.52, 0.28, s * 0.98, -0.34, s * 1.04, -0.42, s * 0.56]); fill(R); if (fine) { pen('rgba(255,235,225,0.65)', 0.05, 0.8); seg(-0.12, s * 0.66, -0.12, s * 0.9); } }
  if (o.arms) o.arms(e, B, D);
  oval(0.42, 0, 0.19, 0.17); fill('rgba(12,8,8,0.95)', INK, 0.6); for (const s of [-1, 1]) dot(0.5, s * 0.07, 0.055, glow('255,70,50', 1), 0.8);
}
const fist = (s, D) => { pen(D, 0.2, 2); seg(0.05, s * 0.86, 0.58, s * 0.8); oval(0.68, s * 0.78, 0.15, 0.13); fill(D); };
const twin = (s, D) => { pen(D, 0.2, 2); seg(0.05, s * 0.86, 0.5, s * 0.78); for (const o of [-0.08, 0.08]) { box(0.45, s * 0.76 + o - 0.05, 1.18, s * 0.76 + o + 0.05); fill(D, INK, 0.5); } };
const shield = (f, trim) => { path([0.98, -1.12, 1.14, -1.02, 1.14, -0.08, 0.98, 0.04, 0.88, -0.06, 0.88, -1.02]); fill(f, trim, 1.3); gear(1.01, -0.54, 0.16, trim, 8); };
// a hulk: a boiler on legs. The vents at its back are the way in
function hulk(e, o = {}) {
  const [P, K] = IRON[o.p || ''], st = Math.sin(S.now * 4 + e.id) * 0.18 * S.walk, B = T(P, 0.26), D = T(P, 0.1), R = T(K, 0.22);
  for (const s of [-1, 1]) { path([0.55 + st * s, s * 0.3, 0.55 + st * s, s * 0.66, -0.15 + st * s, s * 0.7, -0.15 + st * s, s * 0.26]); fill(D); }
  if (o.jet) packs(e);
  box(-0.98, -0.36, -0.66, 0.36); fill(glow('255,170,70', 0.6 + 0.35 * S.pulse)); pen('rgba(40,14,8,0.9)', 0.05, 0.9); for (const y of [-0.18, 0, 0.18]) seg(-0.98, y, -0.66, y);
  sym([0.68, 0, 0.6, 0.3, 0.36, 0.56, -0.4, 0.64, -0.74, 0.44, -0.74, 0]); fill(B, S.col, 1.1);
  sym([0.6, 0, 0.5, 0.24, -0.05, 0.3, -0.12, 0]); fill(T(P, 0.38), INK, 0.7);
  if (o.p === 'fire') { sym([0.62, 0, 0.52, 0.12, -0.3, 0.12, -0.34, 0]); fill(R, null); }
  for (const s of [-1, 1]) { dot(-0.5, s * 0.46, 0.1, 'rgba(14,10,10,0.95)'); dot(-0.5, s * 0.46, 0.05, glow('255,120,60', 0.5 + 0.4 * S.pulse)); }     // the stacks
  if (o.spikes) { pen(T('#5a4c48', 0.2), 0.07, 1); for (const [x, y] of [[0.1, 0.72], [-0.1, 0.8], [-0.35, 0.78]]) for (const s of [-1, 1]) seg(x, s * y, x - 0.16, s * (y + 0.42)); }
  else for (const s of [-1, 1]) { path([0.4, s * 0.58, 0.34, s * 1.02, -0.36, s * 1.1, -0.46, s * 0.62]); fill(R); if (fine) { pen('rgba(255,235,225,0.65)', 0.05, 0.9); seg(-0.02, s * 0.7, -0.02, s * 0.94); } }
  if (o.spikes) for (const s of [-1, 1]) { oval(-0.02, s * 0.78, 0.34, 0.24); fill(D); }
  if (o.arms) o.arms(e, B, D);
  if (o.flag) { box(-0.7, -0.34, -0.6, 0.34); fill(glow('224,40,30', 1)); gear(-0.65, 0, 0.09, '#f4ded6', 7); }
  box(0.3, -0.1, 0.5, 0.1); fill('rgba(14,6,6,0.95)', INK, 0.6); dot(0.42, 0, 0.075, glow('255,60,40', 1), 1.1);
}
const cannon = (s, D, L = 0.75) => { pen(D, 0.26, 2.4); seg(0.1, s * 0.86, 0.55, s * 0.8); box(0.42, s * 0.8 - 0.15, 0.42 + L * 0.55, s * 0.8 + 0.15); fill(D); box(0.42 + L * 0.55, s * 0.8 - 0.09, 0.42 + L, s * 0.8 + 0.09); fill('#2a2424'); dot(0.42 + L, s * 0.8, 0.07, glow('255,120,60', 0.9)); };
const burner = (s, D, e) => { pen(D, 0.26, 2.4); seg(0.1, s * 0.86, 0.6, s * 0.76); box(0.5, s * 0.76 - 0.13, 1.08, s * 0.76 + 0.13); fill(T('#7a5a2c', 0.2)); dot(1.12, s * 0.76, e.flameUntil ? 0.16 : 0.1, glow('255,196,90', 1), 1.1); };
const saw = (s, D, q = 0.34) => { pen(D, 0.26, 2.4); seg(0.1, s * 0.86, 0.7, s * 0.84); rot(0.98, s * 0.84, S.now * 16 * s, () => { c.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, k = (i % 2 ? q * 0.74 : q) * r; c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.closePath(); fill(T('#b9b4b0', 0.12), INK, 0.6); }); dot(0.98, s * 0.84, 0.08, '#3a2220'); };
// a tank: two tracks, a wedge of a hull, engine grilles behind
function hull(D, B, w = 0.72) {
  for (const s of [-1, 1]) { path([1.02, s * (w - 0.3), 1.02, s * w, -0.98, s * w, -0.98, s * (w - 0.3)]); fill('#242222', S.col, 0.9); pen('rgba(190,170,160,0.4)', 0.03, 0.7); if (fine) for (let i = 0; i < 9; i++) { const x = -0.95 + ((i + (S.now * 2 * S.walk) % 1) / 9) * 1.94; seg(x, s * (w - 0.29), x, s * (w - 0.02)); } }
  sym([0.9, 0, 0.82, w - 0.32, -0.92, w - 0.28, -0.96, 0]); fill(D, INK, 0.9); sym([0.55, 0, 0.5, w - 0.36, -0.86, w - 0.34, -0.88, 0]); fill(B, INK, 0.7);
  for (const y of [-0.24, 0, 0.24]) { box(-0.92, y - 0.07, -0.66, y + 0.07); fill(glow('255,170,80', 0.55 + 0.4 * S.pulse), null); }
}
const aimed = (e, x, f) => rot(x, 0, e.tgt && !e.tgt.dead ? Math.atan2(e.tgt.y - e.y, e.tgt.x - e.x) - (e.face || 0) : 0, f);
const recoil = (e) => (e.firedAt !== undefined && S.t - e.firedAt < 0.15 ? 0.12 : 0);
// a scout strider: the plate it hides behind, two legs bent back, and nothing at all behind the driver
function strider(e, heavy) {
  const [P, K, H] = IRON[''], st = Math.sin(S.now * 5 + e.id) * 0.3 * S.walk, B = T(P, 0.3), R = T(K, 0.25);
  for (const s of [-1, 1]) { pen(T(P, 0.15), 0.17, 1.8); c.beginPath(); c.moveTo(-0.1 * r, s * 0.35 * r); c.lineTo((-0.5 + st * s) * r, s * 0.72 * r); c.lineTo((0.28 + st * s) * r, s * 0.86 * r); c.stroke(); box(0.12 + st * s, s * 0.86 - 0.12, 0.56 + st * s, s * 0.86 + 0.12); fill(R); }
  box(-0.42, -0.36, 0.2, 0.36); fill(T(P, 0.1)); 
  oval(-0.12, 0, 0.2, 0.3); fill(T(P, 0.4)); oval(-0.06, 0, 0.17, 0.15); fill(T(H, 0.1)); dot(0.05, -0.06, 0.05, glow('255,70,50', 1), 0.7); dot(0.05, 0.06, 0.05, glow('255,70,50', 1), 0.7);
  sym(heavy ? [0.62, 0, 0.58, 0.44, 0.3, 0.56, -0.5, 0.54, -0.5, 0.4, 0.24, 0.4, 0.26, 0] : [0.62, 0, 0.58, 0.4, 0.3, 0.52, 0.12, 0.5, 0.18, 0.36, 0.24, 0]); fill(B, S.col, 1);
  for (const o of [-0.07, 0.07]) { box(0.5 - recoil(e), o - 0.045, 1.2 - recoil(e), o + 0.045); fill(T('#9a9492', 0.15), INK, 0.6); }
  if (heavy) for (const s of [-1, 1]) for (const o of [0, 0.15]) { box(-0.3, s * (0.62 + o) - 0.06, 0.34, s * (0.62 + o) + 0.06); fill(R, INK, 0.5); dot(0.36, s * (0.62 + o), 0.06, glow('255,150,70', 1)); }
}
const BOTS = {
  L: (e) => trooper(e, { hand: () => gun(0.34, 0.12, 0.92, 0.1, T('#5a5250', 0.2)) }),
  mgr: (e) => trooper(e, { wide: true, helmet: '#8c2c24', hand: () => { gun(0.3, 0.14, 1.25, 0.1, T('#5a5250', 0.2)); pen(T('#8c2c24', 0.2), 0.06, 1); seg(0.4, 0.22, -0.4, 0.5); } }),
  marau: (e) => trooper(e, { wide: true, helmet: '#8c2c24', hand: () => gun(0.3, 0.06, 0.85, 0.13, T('#5a5250', 0.2)) }),
  brawl: (e) => trooper(e, { arms: 0, hand() { const q = Math.sin(S.now * 9 + e.id) * 0.2; pen(T('#4a4848', 0.45), 0.13, 1.3); for (const s of [-1, 1]) seg(0.02, s * 0.66, 0.42, s * 0.6); hotBlade(0.4, 0.6, 0.9, -0.2 + q); hotBlade(0.4, -0.6, 0.9, 0.2 + q); } }),
  rraid: (e) => trooper(e, { hand() { box(-0.62, 0.3, 0.86, 0.56); fill(T('#5a3a34', 0.2)); dot(0.88, 0.43, 0.12, glow('255,80,50', 1)); box(0.2, 0.26, 0.4, 0.6); fill(T('#8c2c24', 0.3)); } }),
  comm: (e) => trooper(e, { arms: 0, wide: true, hand() { pen(T('#4a4848', 0.45), 0.13, 1.3); seg(0.02, 0.66, 0.78, 0.42); seg(0.02, -0.66, 0.36, -0.66); gun(0.72, 0.42, 0.42, 0.09, T('#3a3634', 0.1)); hotBlade(0.34, -0.66, 1.0, 0.12); } }),
  araid: (e) => trooper(e, { p: 'jet', jet: true, arms: 0, hand() { pen(T('#52606c', 0.45), 0.13, 1.3); seg(0.02, 0.66, 0.7, 0.44); seg(0.02, -0.66, 0.36, -0.62); gun(0.62, 0.44, 0.42, 0.09, T('#2c3036', 0.1)); hotBlade(0.34, -0.62, 0.95, 0.1); } }),
  M: (e) => devastator(e, { arms(q, B, D) { twin(1, D); fist(-1, D); } }),
  hdev: (e) => devastator(e, { gear: 0, under() { box(-0.86, -0.34, -0.46, 0.34); fill(T('#4a4848', 0.12)); }, arms(q, B, D) { pen(D, 0.2, 2); seg(0.05, 0.86, 0.45, 0.74); gun(0.36, 0.72, 0.98, 0.14, D); dot(1.34, 0.72, 0.06, glow('255,120,60', 1)); pen(D, 0.18, 1.8); seg(0.05, -0.86, 0.9, -0.6); shield(T('#4a4848', 0.34), T('#8c2c24', 0.4)); } }),
  rkt: (e) => devastator(e, { gear: 0, arms(q, B, D) { twin(1, D); fist(-1, D); for (const s of [-1, 1]) { box(-0.62, s * 0.52 - 0.24, 0.16, s * 0.52 + 0.24); fill(T('#5c5a48', 0.2), S.col, 0.9); for (const y of [-0.13, 0.13]) for (const x of [0.12, -0.02]) dot(x, s * 0.52 + y, 0.08, glow('255,170,80', q.vol ? 1 : 0.75)); } } }),
  zerk(e) {
    devastator(e, { gear: 0, arms(q, B, D) { for (const s of [-1, 1]) { pen(D, 0.2, 2); seg(0.05, s * 0.86, 0.6, s * 0.7); rot(0.55, s * 0.68, s * (-0.22 + 0.1 * Math.sin(S.now * 8 + q.id + s)), () => { box(0, -0.13, 0.98, 0.13); fill(T('#a49c98', 0.15), INK, 0.7); pen('#2a1614', 0.05, 0.9); for (let i = 0; i < 7; i++) { const x = ((i + (S.now * 9) % 1) / 7) * 0.98; seg(x, -0.18, x, -0.1); seg(x, 0.1, x, 0.18); } }); } } });
    pen(T('#5a4640', 0.25), 0.06, 1); for (const s of [-1, 1]) for (const [x, y, u, v] of [[-0.2, 0.7, -0.62, 1.2], [0.05, 0.85, -0.05, 1.35], [-0.35, 0.4, -0.88, 0.62]]) seg(x, s * y, u, s * v);
    for (const y of [-0.24, 0.02, 0.26]) { oval(-0.3, y, 0.12, 0.1); fill(T('#d8d0c0', 0.1), INK, 0.5); }     // (its trophies)
  },
  strid: (e) => strider(e, false), rstrid: (e) => strider(e, true),
  // a slab with an engine at each corner and a red slit for a face
  gunship(e) {
    const B = T('#4a4848', 0.24), D = T('#4a4848', 0.1), R = T('#8c2c24', 0.2);
    pen(D, 0.2, 2); seg(0.38, -0.75, 0.38, 0.75); seg(-0.72, -0.62, -0.72, 0.62);
    for (const [x, y, w] of [[0.38, 0.8, 0.36], [-0.72, 0.66, 0.28]]) for (const s of [-1, 1]) { oval(x - w - 0.12, s * y, 0.24, 0.1); fill(glow('255,214,110', 0.5 + 0.4 * S.pulse), null); path([x + w, s * (y - 0.16), x + w * 0.7, s * (y + 0.2), x - w, s * (y + 0.2), x - w, s * (y - 0.18)]); fill(R, S.col, 0.9); box(x - 0.1, s * y - 0.12, x + 0.12, s * y + 0.12); fill(D, null); }
    sym([1.12, 0, 1.04, 0.22, 0.6, 0.38, -0.2, 0.34, -0.5, 0.2, -1.12, 0.18, -1.14, 0]); fill(B, S.col, 1);
    box(-0.3, -0.18, 0.42, 0.18); fill(D, INK, 0.7); box(-0.12, -0.05, 0.1, 0.05); fill(T('#8a8482', 0.1)); box(0.86, -0.15, 0.96, 0.15); fill(glow('255,60,40', 1), null);
  },
  hulk: (e) => hulk(e, { spikes: true, arms(q, B, D) { saw(-1, D); burner(1, D, q); } }),
  hulkb: (e) => hulk(e, { arms(q, B, D) { cannon(1, D, 0.95); cannon(-1, D, 0.7); } }),
  hulko: (e) => hulk(e, { flag: true, arms(q, B, D) { for (const s of [-1, 1]) { pen(D, 0.26, 2.4); seg(0.1, s * 0.86, 0.5, s * 0.8); box(0.36, s * 0.8 - 0.2, 0.98, s * 0.8 + 0.2); fill(D); for (const y of [-0.1, 0.1]) dot(0.98, s * 0.8 + y, 0.075, glow('255,150,70', 1)); } } }),
  H(e) {
    const B = T('#4a4848', 0.26), D = T('#4a4848', 0.12); hull(D, B);
    aimed(e, -0.12, () => { const k = recoil(e); box(0.3 - k, -0.09, 1.5 - k, 0.09); fill(D, S.col, 0.8); box(1.34 - k, -0.14, 1.6 - k, 0.14); fill('#2a2626'); sym([0.52, 0, 0.42, 0.34, -0.3, 0.42, -0.52, 0.3, -0.52, 0]); fill(T('#4a4848', 0.38), S.col, 1); box(-0.4, -0.2, -0.05, 0.02); fill(D, null); dot(0.34, -0.2, 0.05, glow('255,60,40', 1), 0.9); });
  },
  shred(e) {
    const D = T('#4a4848', 0.12); hull(D, T('#5a3430', 0.26));
    aimed(e, -0.1, () => { const k = recoil(e); for (const y of [-0.3, -0.12, 0.12, 0.3]) { box(0.2 - k * (y > 0 ? 1 : 0), y - 0.05, 1.12 - k * (y > 0 ? 1 : 0), y + 0.05); fill(T('#8a7a76', 0.15), INK, 0.6); dot(1.12, y, 0.05, glow('255,90,60', 1)); } sym([0.5, 0, 0.4, 0.44, -0.4, 0.5, -0.5, 0]); fill(T('#6a3a34', 0.3), S.col, 1); box(-0.3, -0.24, 0.1, 0.24); fill(D, INK, 0.6); });
  },
  barra(e) {
    const D = T('#4a4848', 0.12), k = recoil(e); hull(D, T('#4a4848', 0.26));
    aimed(e, -0.05, () => { box(-0.72 - k, -0.46, 0.8 - k, 0.46); fill(T('#4a4848', 0.36), S.col, 1.1); pen('rgba(0,0,0,0.5)', 0.03, 0.7); for (const x of [-0.4, -0.05, 0.3]) seg(x, -0.46, x, 0.46); box(0.62 - k, -0.46, 0.84 - k, 0.46); fill(T('#c9bba8', 0.1)); for (let i = 0; i < 6; i++) dot(0.73 - k, -0.37 + i * 0.148, 0.05, '#1c1210', 0.6); });
  },
  // two stout legs under a wide armoured brow, a cannon at each end of it, launchers on the roof
  warst(e) {
    const B = T('#403c3c', 0.24), D = T('#403c3c', 0.1), R = T('#8c2c24', 0.18), st = Math.sin(S.now * 3.4 + e.id) * 0.24 * S.walk, k = recoil(e);
    for (const s of [-1, 1]) { path([0.4 + st * s, s * 0.42, 0.44 + st * s, s * 0.88, -0.42 + st * s, s * 0.88, -0.42 + st * s, s * 0.42]); fill(R); path([0.62 + st * s, s * 0.5, 0.62 + st * s, s * 0.8, 0.36 + st * s, s * 0.84, 0.36 + st * s, s * 0.46]); fill(D); }
    for (const s of [-1, 1]) { box(0.1 - k, s * 0.98 - 0.13, 0.7 - k, s * 0.98 + 0.13); fill(D, S.col, 0.8); box(0.7 - k, s * 0.98 - 0.08, 1.2 - k, s * 0.98 + 0.08); fill('#2a2424'); dot(1.2 - k, s * 0.98, 0.07, glow('255,90,60', 1)); }
    sym([0.62, 0, 0.56, 0.34, 0.4, 0.92, -0.2, 0.96, -0.5, 0.5, -0.56, 0]); fill(B, S.col, 1.1); path([0.6, -0.34, 0.6, 0.34, 0.28, 0.44, 0.28, -0.44]); fill(R, INK, 0.7);
    box(-0.36, -0.2, 0.2, 0.2); fill(D); for (const s of [-1, 1]) { box(-0.44, s * 0.6 - 0.17, 0.06, s * 0.6 + 0.17); fill(D); for (const x of [-0.32, -0.08]) dot(x, s * 0.6, 0.08, glow('255,170,90', 0.85)); }
    dot(0.56, 0, 0.08, glow('255,50,34', 1), 1.2);
  },
  jet: (e) => trooper(e, { p: 'jet', jet: true, hand: () => gun(0.34, 0.12, 0.85, 0.1, T('#2c3036', 0.15)) }),
  jmgr: (e) => trooper(e, { p: 'jet', jet: true, wide: true, hand: () => gun(0.3, 0.14, 1.22, 0.1, T('#2c3036', 0.15)) }),
  jcomm: (e) => trooper(e, { p: 'jet', jet: true, wide: true, arms: 0, hand() { pen(T('#52606c', 0.45), 0.13, 1.3); seg(0.02, 0.66, 0.6, 0.8); seg(0.02, -0.66, 0.6, -0.42); box(0.56, 0.7, 0.82, 0.92); fill(glow('255,120,120', 1)); gun(0.56, -0.42, 0.46, 0.09, T('#2c3036', 0.1)); } }),
  jdev: (e) => devastator(e, { p: 'jet', jet: true, arms(q, B, D) { twin(1, D); twin(-1, D); } }),
  jhulkb: (e) => hulk(e, { p: 'jet', jet: true, arms(q, B, D) { cannon(1, D, 0.95); cannon(-1, D, 0.7); } }),
  jhulks: (e) => hulk(e, { p: 'jet', jet: true, spikes: true, arms(q, B, D) { saw(-1, D); burner(1, D, q); } }),
  pyro: (e) => trooper(e, { p: 'fire', wide: true, helmet: '#7a2a20', pack: 0, hand() { for (const y of [-0.16, 0.16]) { oval(-0.5, y, 0.24, 0.13); fill(T('#a83a28', 0.2)); } box(0.28, -0.02, 0.8, 0.26); fill(T('#6e5a44', 0.2)); dot(0.86, 0.12, 0.12, glow('255,190,80', 1)); } }),
  irock: (e) => trooper(e, { p: 'fire', helmet: '#7a2a20', hand() { box(-0.6, 0.3, 0.86, 0.56); fill(T('#a89a86', 0.2)); dot(0.88, 0.43, 0.12, glow('255,170,70', 1)); } }),
  imgd: (e) => devastator(e, { p: 'fire', gear: 0, arms(q, B, D) { pen(D, 0.2, 2); seg(0.05, 0.86, 0.45, 0.74); gun(0.36, 0.72, 1.0, 0.14, T('#3a3432', 0.1)); dot(1.38, 0.72, 0.09, glow('255,170,70', 1)); pen(D, 0.18, 1.8); seg(0.05, -0.86, 0.9, -0.6); shield(T('#d8ccb8', 0.14), T('#a83a28', 0.2)); } }),
  cdev: (e) => devastator(e, { p: 'fire', arms(q, B, D) { twin(1, T('#4a3a34', 0.1)); dot(1.2, 0.76, 0.1, glow('255,160,70', 1)); pen(D, 0.18, 1.8); seg(0.05, -0.86, 0.9, -0.6); shield(T('#5a504c', 0.2), T('#a83a28', 0.2)); } }),
  fbomb: (e) => hulk(e, { p: 'fire', flag: true, arms(q, B, D) { burner(1, D, q); pen(D, 0.26, 2.4); seg(0.1, -0.86, 0.5, -0.8); oval(0.66, -0.8, 0.26, 0.2); fill(T('#a83a28', 0.15)); dot(0.86, -0.8, 0.1, glow('255,150,60', 1)); } }),
  // four sprinting legs, a slab of a head all teeth and eyes, a stub of a tail
  hound(e) {
    const g = Math.sin(S.now * 16 + e.id) * 0.32 * S.walk, B = T('#4a201c', 0.36), D = T('#2e1a1a', 0.25);
    for (const s of [-1, 1]) { pen(D, 0.17, 1.6); seg(0.32, s * 0.26, 0.62 + g * s, s * 0.52); seg(-0.6, s * 0.28, -0.72 - g * s, s * 0.56); oval(0.72 + g * s, s * 0.54, 0.15, 0.1); fill(D); oval(-0.66 - g * s, s * 0.6, 0.15, 0.1); fill(D); }
    pen(D, 0.1, 1.2); seg(-0.9, 0, -1.25, 0.12 * Math.sin(S.now * 8 + e.id));
    sym([0.5, 0, 0.42, 0.34, 0.05, 0.36, -0.3, 0.22, -0.62, 0.34, -0.95, 0.2, -0.98, 0]); fill(B, S.col, 1); pen('rgba(255,90,60,0.6)', 0.05, 0.9); seg(-0.85, 0, 0.3, 0);
    sym([1.2, 0, 1.14, 0.26, 0.72, 0.36, 0.42, 0.3, 0.4, 0]); fill(T('#5a2620', 0.3), INK, 0.9); for (const s of [-1, 1]) { path([0.6, s * 0.2, 0.42, s * 0.46, 0.4, s * 0.2]); fill(D); box(0.72, s * 0.18 - 0.08, 0.86, s * 0.18 + 0.08); fill(glow('255,70,50', 1), null); }
    if (fine) { pen('#e9dcd0', 0.03, 0.7); for (const y of [-0.18, -0.06, 0.06, 0.18]) seg(1.02, y, 1.2, y); }
  },
  // more man than machine: bare shoulders, one arm a plasma gun, the other a fist
  radic(e) {
    const st = Math.sin(S.now * 11 + e.id) * 0.3 * S.walk, B = T('#8a4a34', 0.24), D = T('#3a2622', 0.25);
    for (const s of [-1, 1]) { oval(0.05 + st * s, s * 0.26, 0.28, 0.14); fill(D); }
    sym([0.3, 0, 0.26, 0.3, 0.12, 0.66, -0.2, 0.62, -0.36, 0.3, -0.36, 0]); fill(B, S.col, 1); if (fine) { pen('rgba(20,8,6,0.5)', 0.04, 0.8); seg(-0.3, 0, 0.1, 0); }
    pen(B, 0.2, 2); seg(0, -0.68, 0.5, -0.6); oval(0.6, -0.56, 0.15, 0.14); fill(D); pen(D, 0.24, 2.2); seg(0, 0.68, 0.5, 0.52); box(0.34, 0.34, 1.0, 0.64); fill(D); dot(1.0, 0.49, 0.12, glow('255,170,80', 1));
    oval(0.2, 0, 0.22, 0.2); fill(B); path([0.3, -0.16, 0.42, 0, 0.3, 0.16, 0.24, 0]); fill('#2a1816', null); for (const s of [-1, 1]) dot(0.34, s * 0.08, 0.05, glow('255,80,50', 1), 0.7);
  },
  // the one giving the orders: heavy plate, a bucket of a helmet lit by three bars, its right arm a cannon
  agit(e) {
    const st = Math.sin(S.now * 7 + e.id) * 0.22 * S.walk, B = T('#6a3826', 0.26), D = T('#3e2620', 0.2);
    for (const s of [-1, 1]) { box(-0.16 + st * s, s * 0.32 - 0.15, 0.36 + st * s, s * 0.32 + 0.15); fill(D); }
    sym([0.42, 0, 0.36, 0.36, 0.1, 0.62, -0.32, 0.56, -0.46, 0.26, -0.46, 0]); fill(B, S.col, 1); if (fine) { pen('rgba(20,8,6,0.5)', 0.04, 0.8); for (const x of [-0.24, -0.04]) seg(x, -0.48, x, 0.48); }
    for (const s of [-1, 1]) { oval(-0.04, s * 0.74, 0.32, 0.24); fill(T('#7a4630', 0.2)); } fist(-1, D); pen(D, 0.24, 2.2); seg(0.05, 0.8, 0.5, 0.66); box(0.4, 0.5, 1.12, 0.84); fill(D); dot(1.12, 0.67, 0.13, glow('255,190,110', 0.7 + 0.3 * S.pulse));
    box(-0.02, -0.2, 0.42, 0.2); fill(T('#4a3a36', 0.15), INK, 0.9); for (const y of [-0.12, 0, 0.12]) { box(0.3, y - 0.035, 0.44, y + 0.035); fill(glow('255,90,60', 1), null); }
  },
  // straight-winged with the tips turned back, engines slung under, a twin tail far behind
  straf(e) {
    const B = T('#4a4644', 0.22), D = T('#4a4644', 0.08), R = T('#7a3228', 0.2);
    for (const s of [-1, 1]) {
      box(0.02, s * 0.44 - 0.12, 0.66, s * 0.44 + 0.12); fill(D); oval(-0.05, s * 0.44, 0.14, 0.08); fill(glow('255,80,50', 0.5 + 0.4 * S.pulse), null); box(0.1, s * 1.12 - 0.05, 0.72, s * 1.12 + 0.05); fill(D);
      path([0.42, s * 0.14, 0.3, s * 0.86, 0.02, s * 1.72, -0.18, s * 1.76, -0.16, s * 1.5, -0.12, s * 0.8, -0.2, s * 0.14]); fill(B, S.col, 1); path([0.42, s * 0.2, 0.3, s * 0.86, 0.02, s * 1.72, -0.03, s * 1.6, 0.18, s * 0.86, 0.26, s * 0.2]); fill(R, null);
      path([-0.95, s * 0.06, -1.0, s * 0.62, -1.24, s * 0.68, -1.22, s * 0.06]); fill(B, S.col, 0.9);
    }
    sym([1.0, 0, 0.92, 0.15, 0.4, 0.2, -0.4, 0.14, -1.24, 0.1, -1.26, 0]); fill(D, S.col, 1); sym([0.98, 0, 0.9, 0.14, 0.55, 0.16, 0.5, 0]); fill(R); box(0.74, -0.09, 0.82, 0.09); fill(glow('255,70,50', 1), null);
  },
};

// ---------------------------------------------------------------- Illuminate
const SLATE = '#46506a', BONE = '#a8a6b4', FLESH = '#8a7a86', BRONZE = '#8a6a44';
// an overseer's body: great round shoulders, a crested helm, three-toed feet
function alien(e, o = {}) {
  const st = Math.sin(S.now * 6 + e.id) * 0.26 * S.walk, B = T(SLATE, 0.3), D = T('#2a3048', 0.26), Lt = T('#6a7896', 0.3);
  if (!o.fly) for (const s of [-1, 1]) { pen(D, 0.17, 1.8); seg(-0.12, s * 0.26, 0.12 + st * s, s * 0.38); pen(D, 0.06, 1); for (const q of [-0.5, 0, 0.5]) seg(0.12 + st * s, s * 0.38, 0.36 + st * s, s * 0.38 + q * 0.2); }
  sym([0.32, 0, 0.3, 0.32, 0.1, 0.56, -0.26, 0.5, -0.56, 0.2, -0.6, 0]); fill(B, S.col, 1);
  for (const s of [-1, 1]) { oval(0, s * 0.62, 0.33, 0.25, s * 0.35); fill(Lt); }
  if (o.arms) o.arms(e, B, D, Lt);
  sym([0.52, 0, 0.36, 0.14, 0.12, 0.2, -0.16, 0.1, -0.44, 0]); fill(D, S.col, 0.9); path([-0.4, 0, 0.12, -0.07, 0.3, 0, 0.12, 0.07]); fill(Lt, null);     // the helm and its crest
  box(0.32, -0.09, 0.42, 0.09); fill(glow('143,233,255', 1), null);
}
function drawLegs3(e, len, col, w, sp) {     // three long legs; the front pair, then the one behind
  [-0.95, 0.95, Math.PI].forEach((a, i) => {
    const st = Math.sin(S.now * sp + i * 2.1 + e.id) * S.walk * 0.1, k = a + st, kx = Math.cos(k) * len * 0.52, ky = Math.sin(k) * len * 0.52, fx = Math.cos(k + st) * len, fy = Math.sin(k + st) * len;
    pen('rgba(8,8,16,0.7)', w * 1.7, 2.6); c.beginPath(); c.moveTo(Math.cos(a) * 0.25 * r, Math.sin(a) * 0.25 * r); c.lineTo(kx * r, ky * r); c.stroke(); pen(col, w, 1.6); c.stroke();
    blade(kx, ky, fx, fy, w * 0.75, col); oval(kx, ky, w, w * 0.8); fill(T('#c9c8d4', 0.2), INK, 0.6);
  });
}
// the bent-over walkers: an arch of a back on three legs, arms like cranes, the pilot in a bubble slung under the front
function walker(e, bronze, arms) {
  const M = T(bronze ? BRONZE : '#4c566c', 0.26), D = T(bronze ? '#4a3622' : '#2c3448', 0.22);
  drawLegs3(e, 1.22, D, 0.13, 3.2);
  arms(M, D);
  oval(0.62, 0, 0.3, 0.26); fill(glow('110,220,255', 0.6 + 0.25 * S.pulse), 'rgba(210,245,255,0.9)', 1); oval(0.62, 0, 0.12, 0.1); fill('rgba(20,40,60,0.75)', null);
  sym([0.48, 0, 0.42, 0.4, 0.16, 0.66, -0.26, 0.52, -0.62, 0.22, -0.66, 0]); fill(M, S.col, 1.1); pen(D, 0.06, 1); for (const x of [-0.42, -0.22, 0]) seg(x, -0.3 - x * 0.2, x, 0.3 + x * 0.2);
  for (const x of [-0.45, -0.25, -0.05, 0.15]) { box(x, -0.06, x + 0.1, 0.06); fill(glow('143,233,255', 0.5 + 0.4 * S.pulse), null); }
}
const SQUIDS = {
  // a star of four fins round a lens
  L(e) {
    const B = T('#3a4058', 0.3), w = Math.sin(S.now * 3 + e.id) * 0.05;
    for (const [a, L] of [[0.02 + w, 1.12], [Math.PI / 2 + w, 1.2], [-Math.PI / 2 + w, 1.2], [Math.PI + w, 1.3]]) rot(0, 0, a, () => { path([0.1, -0.26, 0.5, -0.17, L, 0, 0.5, 0.17, 0.1, 0.26]); fill(B, S.col, 0.9); if (fine) { path([0.36, -0.06, L * 0.72, 0, 0.36, 0.06]); fill(glow('190,220,255', 0.7), null); } });
    oval(0, 0, 0.4, 0.4); fill(T('#20243a', 0.2)); oval(0.05, 0, 0.27, 0.27); fill(glow('143,215,255', 0.75 + 0.25 * S.pulse), null); dot(0.09, 0, 0.1, '#ffffff', 0.9);
  },
  M: (e) => alien(e, { arms(q, B, D, Lt) { pen(B, 0.17, 1.8); seg(0.04, 0.68, 0.5, 0.5); seg(0.04, -0.68, 0.36, -0.36); pen(D, 0.08, 1.4); seg(-0.55, 0.62, 1.15, 0.42); path([1.02, 0.42, 1.24, 0.24, 1.5, 0.28, 1.36, 0.42, 1.5, 0.52, 1.24, 0.6]); fill(Lt); dot(1.12, 0.42, 0.11, glow('143,233,255', 0.7 + 0.3 * S.pulse)); } }),
  // a small head on three very long legs, two tall fins, one eye
  H(e) {
    const B = T(BONE, 0.22), D = T('#5a586a', 0.22), ch = e.ch ? Math.max(0, Math.min(1, (S.t - e.ch.t0) / Math.max(0.1, e.ch.dur))) : 0;
    drawLegs3(e, 1.42, B, 0.12, 2.4);
    sym([0.72, 0, 0.6, 0.24, 0.2, 0.42, -0.3, 0.34, -0.6, 0.14, -0.62, 0]); fill(B, S.col, 1.1); sym([0.42, 0, 0.3, 0.16, -0.34, 0.12, -0.4, 0]); fill(T('#cfcddb', 0.16), INK, 0.6);
    for (const s of [-1, 1]) { path([0.62, s * 0.16, 0.34, s * 0.3, -0.12, s * 0.62, 0.02, s * 0.32]); fill(D); for (let i = 0; i < 3; i++) dot(0.4 - i * 0.18, s * (0.27 + i * 0.09), 0.035, glow('143,200,255', 0.9), 0.6); }
    dot(0.6, 0, 0.13 + 0.08 * ch, glow(ch > 0 ? '235,250,255' : '110,180,255', 0.8 + 0.2 * S.pulse), 1.4); if (ch > 0) { oval(0.7, 0, 0.42 * ch, 0.42 * ch); fill(`rgba(200,240,255,${0.25 * ch})`, null); }
    if (e.shield > 0 && e.maxShield && !e.bubR) { oval(0, 0, 1.2, 1.05); fill(`rgba(150,225,255,0.08)`, 'rgba(190,240,255,0.35)', 1.3); }
  },
  // bodies run together: one great clawed arm, a small one, faces wherever there was room
  soak(e) {
    const B = T('#4a3a44', 0.3), D = T('#2c2230', 0.24), q = Math.sin(S.now * 2.6 + e.id) * 0.1;
    for (const s of [-1, 1]) { oval(-0.45 + 0.12 * Math.sin(S.now * 4 + e.id + s) * S.walk, s * 0.5, 0.3, 0.24); fill(D); }
    pen(B, 0.3, 3); c.beginPath(); c.moveTo(0.1 * r, -0.5 * r); c.quadraticCurveTo(0.7 * r, (-1.0 + q) * r, 1.02 * r, (-0.5 + q) * r); c.stroke(); for (const [x, y] of [[1.4, -0.62], [1.44, -0.42], [1.3, -0.24]]) blade(1.0, -0.5 + q, x, y + q, 0.06, D);
    pen(B, 0.22, 2.4); seg(0.15, 0.55, 0.82, 0.62 - q); for (const y of [0.5, 0.64, 0.78]) blade(0.8, 0.62 - q, 1.12, y - q, 0.045, D);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4, w = 0.03 * Math.sin(S.now * 2.2 + i * 1.7); oval(Math.cos(a) * 0.32 - 0.05, Math.sin(a) * 0.36, 0.42 + w, 0.36 - w, a); fill(i % 2 ? B : T('#5a4650', 0.3), INK, 0.7); }
    oval(-0.05, 0, 0.44, 0.42); fill(B, null); for (const [x, y] of [[0.5, -0.12], [0.44, 0.2], [0.2, 0.46], [0.12, -0.4], [-0.3, 0.2]]) { oval(x, y, 0.16, 0.14); fill(D, INK, 0.6); for (const o of [-0.05, 0.05]) dot(x + 0.08, y + o, 0.035, glow('120,200,255', 1), 0.7); }
  },
  mort: (e) => alien(e, { arms(q, B, D, Lt) { pen(B, 0.17, 1.8); seg(0.04, -0.68, 0.3, -0.42); pen(D, 0.1, 1.2); c.beginPath(); c.arc(-0.55 * r, -0.1 * r, 0.2 * r, 0, TAU); c.stroke(); dot(-0.55, -0.1, 0.1, glow('143,233,255', 0.6 + 0.3 * S.pulse)); path([-0.5, 0.34, 0.2, 0.22, 1.0, 0.34, 1.28, 0.3, 1.2, 0.5, 1.28, 0.7, 1.0, 0.68, 0.2, 0.84, -0.5, 0.7]); fill(D, S.col, 1); path([0, 0.46, 0.96, 0.46, 0.96, 0.56, 0, 0.56]); fill(glow('143,233,255', q.atk < 0.6 ? 1 : 0.55), null); dot(1.22, 0.5, 0.09, glow('200,245,255', 1)); } }),
  // somebody's neighbour, once: shirt-sleeves, clawed hands out in front, eyes lit
  vote(e) {
    const w = Math.sin(S.now * 6 + e.id * 1.3) * 0.12, F = T(FLESH, 0.26), V = T('#2c2a3a', 0.2), hues = ['#2c2a3a', '#54463a', '#3a4a4c'];
    for (const s of [-1, 1]) { oval(-0.05 + s * w * 2, s * 0.22, 0.22, 0.12); fill(T('#221e22', 0.15)); }
    pen(F, 0.17, 1.6); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, s * 0.46 * r); c.quadraticCurveTo(0.42 * r, s * (0.66 + w * s) * r, 0.82 * r, s * (0.34 + w) * r); c.stroke(); }
    pen(F, 0.05, 0.8); for (const s of [-1, 1]) for (const q of [-0.12, 0, 0.12]) seg(0.82, s * (0.34 + w), 1.08, s * (0.3 + w) + q);
    sym([0.22, 0, 0.18, 0.36, 0, 0.54, -0.26, 0.46, -0.34, 0]); fill(S.hot ? '#fff' : T(hues[e.id % 3], 0.24) || V, S.col, 0.8); oval(0.18, w * 0.5, 0.22, 0.19); fill(F); for (const s of [-1, 1]) dot(0.33, w * 0.5 + s * 0.08, 0.055, glow('143,220,255', 1), 0.7);
  },
  // a blade of a thing standing on its edge: thin from above, a lens at the front and its light swinging ahead
  watch(e) {
    const B = T('#34405a', 0.3), a = Math.sin(S.now * 1.3 + e.id) * 0.3;
    rot(0.4, 0, a, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(1.7 * r, -0.62 * r); c.lineTo(1.7 * r, 0.62 * r); c.closePath(); c.fillStyle = e.seen ? 'rgba(255,90,90,0.3)' : 'rgba(143,215,255,0.2)'; c.fill(); });
    for (const s of [-1, 1]) { path([0.2, s * 0.16, 0.02, s * 1.15, -0.26, s * 1.2, -0.22, s * 0.6, -0.34, s * 0.14]); fill(B, S.col, 0.9); if (fine) { pen(glow('143,215,255', 0.8), 0.04, 0.8); seg(0.04, s * 0.3, -0.08, s * 0.95); } }
    sym([0.5, 0, 0.36, 0.2, -0.3, 0.2, -0.8, 0.04, -0.82, 0]); fill(T('#20283e', 0.22), S.col, 1); dot(0.3, 0, 0.2, e.seen ? '#ff6a6a' : glow('143,220,255', 1), 1.4); dot(0.35, 0, 0.08, '#ffffff', 0.7);
  },
  elev: (e) => alien(e, { fly: true, arms(q, B, D, Lt) { for (const s of [-1, 1]) { oval(-0.98, s * 0.42, 0.4, 0.11); fill(glow('255,170,150', 0.4 + 0.35 * S.pulse), null); path([-0.1, s * 0.2, -0.2, s * 0.66, -0.76, s * 0.62, -0.7, s * 0.24]); fill(D, S.col, 0.9); } pen(B, 0.17, 1.8); seg(0.04, 0.68, 0.4, 0.5); seg(0.04, -0.68, 0.42, -0.3); box(0.1, 0.2, 0.62, 0.62); fill(D, S.col, 0.8); box(0.62, 0.28, 1.2, 0.54); fill(D); box(0.3, 0.38, 1.18, 0.45); fill(glow('143,233,255', 0.9), null); dot(1.22, 0.41, 0.09, glow('255,190,170', 0.8)); } }),
  // a broad pale wing, two round holes in it, an engine at each tip
  sting(e) {
    const B = T(BONE, 0.2), D = T('#3a3a4c', 0.18);
    for (const s of [-1, 1]) {
      path([0.5, s * 0.12, 0.55, s * 0.5, 0.3, s * 1.2, 0.05, s * 1.5, -0.45, s * 1.5, -0.4, s * 1.1, -0.72, s * 0.6, -0.5, s * 0.1]); fill(B, S.col, 1);
      oval(0.02, s * 0.62, 0.23, 0.2); fill('rgba(12,14,24,0.95)', D, 1.2); if (fine) for (let i = 0; i < 6; i++) { const a = i * 1.047 + S.now * 3; dot(0.02 + Math.cos(a) * 0.15, s * 0.62 + Math.sin(a) * 0.13, 0.025, glow('180,225,255', 1), 0.5); }
      path([0.42, s * 1.32, 0.42, s * 1.6, -0.62, s * 1.66, -0.62, s * 1.36]); fill(D, S.col, 0.9); box(-0.5, s * 1.5 - 0.07, 0.26, s * 1.5 + 0.07); fill(glow('110,200,255', 0.65 + 0.35 * S.pulse), null);
    }
    sym([1.02, 0, 0.8, 0.12, 0.5, 0.26, -0.3, 0.22, -0.62, 0.1, -0.64, 0]); fill(D, S.col, 1); pen(B, 0.05, 1); for (const x of [-0.3, -0.12, 0.06, 0.24]) seg(x, -0.16, x, 0.16); dot(0.78, 0, 0.07, glow('143,233,255', 1));
  },
  // on all fours, too long in the neck, two horn blades reaching over its shoulders
  wretch(e) {
    const F = T('#a08c92', 0.24), D = T('#6a5058', 0.24), j = (e.air || 0) > 0.05 ? 1.3 : 1, g = Math.sin(S.now * 11 + e.id) * 0.18 * S.walk;
    pen(F, 0.13, 1.4); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.18 * r, s * 0.22 * r); c.lineTo((0.36 + g * s) * r, s * 0.66 * r); c.lineTo((0.86 * j + g * s) * r, s * 0.56 * r); c.stroke(); c.beginPath(); c.moveTo(-0.5 * r, s * 0.16 * r); c.lineTo((-0.36 - g * s) * r, s * 0.66 * r); c.lineTo((-0.98 * j - g * s) * r, s * 0.6 * r); c.stroke(); }
    sym([0.36, 0, 0.26, 0.26, -0.1, 0.2, -0.5, 0.22, -0.68, 0]); fill(F, S.col, 0.9); if (fine) { pen(D, 0.04, 0.8); for (const x of [-0.5, -0.36, -0.22, -0.08, 0.06]) seg(x, -0.1, x, 0.1); }
    for (const s of [-1, 1]) { pen(D, 0.11, 1.3); seg(0.12, s * 0.22, -0.12, s * 0.88); blade(-0.12, s * 0.88, 1.2, s * (0.86 - 0.1 * Math.sin(S.now * 5 + e.id)), 0.09, T('#d8b878', 0.08)); }
    pen(F, 0.13, 1.4); seg(0.3, 0, 0.62, 0); oval(0.74, 0, 0.18, 0.15); fill(F); for (const s of [-1, 1]) dot(0.84, s * 0.07, 0.05, glow('180,235,255', 1), 0.7);
  },
  // long-boned and huge, hair or a hood for a face, dragging a red iron club
  crush(e) {
    const F = T('#5c5a66', 0.26), D = T('#34323e', 0.22), st = Math.sin(S.now * 3 + e.id) * 0.22 * S.walk, heal = e.hp < e.maxHp && (S.now * 2) % 1, sw = e.atk > 1 ? 0.5 : 0;
    for (const s of [-1, 1]) { oval(0.05 + st * s, s * 0.34, 0.34, 0.17); fill(D); }
    pen(F, 0.22, 2.4); c.beginPath(); c.moveTo(0, -0.66 * r); c.lineTo(0.5 * r, -0.86 * r); c.lineTo(0.86 * r, -0.56 * r); c.stroke(); for (const y of [-0.66, -0.54, -0.42]) blade(0.84, -0.56, 1.14, y, 0.035, D);
    sym([0.3, 0, 0.28, 0.34, 0.12, 0.76, -0.22, 0.72, -0.46, 0.3, -0.48, 0]); fill(F, S.col, 1.1); pen(heal ? `rgba(170,255,220,${1 - heal * 0.6})` : 'rgba(150,60,60,0.7)', 0.05, heal ? 1.8 : 0.9); for (const [x, y, u, v] of [[0.16, 0.5, -0.3, 0.2], [0.16, -0.5, -0.3, -0.2], [-0.36, 0, 0.1, 0]]) seg(x, y, u, v);
    pen(F, 0.22, 2.4); seg(0, 0.66, 0.42, 0.72);
    rot(0.36, 0.72, 0.15 - sw, () => { box(-0.75, -0.06, 0.4, 0.06); fill(T('#3a3034', 0.12)); path([0.35, -0.09, 0.95, -0.24, 1.22, -0.14, 1.22, 0.14, 0.95, 0.24, 0.35, 0.09]); fill(T('#a02a24', 0.08), INK, 1); });
    oval(0.18, 0, 0.27, 0.23); fill(T('#2a2228', 0.15), INK, 0.9); path([0.42, 0, 0.1, -0.16, -0.14, 0, 0.1, 0.16]); fill(T('#6a5e58', 0.15), null); dot(0.38, 0, 0.04, glow('200,240,255', 1), 0.7);
  },
  verac(e) { walker(e, true, (M, D) => { const q = e.ram ? 0.5 : 0.12 * Math.sin(S.now * 4 + e.id); for (const s of [-1, 1]) { pen(D, 0.24, 2.4); c.beginPath(); c.moveTo(0.1 * r, s * 0.6 * r); c.lineTo(0.45 * r, s * 1.1 * r); c.stroke(); pen(M, 0.27, 2.6); seg(0.45, s * 1.1, 1.0, s * (0.72 - q)); if (fine) { pen(glow('143,233,255', 0.9), 0.06, 1); seg(0.6, s * (1.0 - q * 0.3), 0.8, s * (0.86 - q * 0.6)); } for (const y of [-0.16, 0, 0.16]) blade(1.0, s * (0.72 - q) + y * 0.5, 1.36, s * (0.66 - q) + y, 0.07, D); } }); },
  gate(e) { walker(e, false, (M, D) => { const k = S.t - (e.firedAt ?? -9) < 0.3 ? 0.1 : 0; for (const s of [-1, 1]) { pen(D, 0.24, 2.4); c.beginPath(); c.moveTo(0.05 * r, s * 0.6 * r); c.lineTo(0.3 * r, s * 0.98 * r); c.stroke(); box(0.2 - k, s * 0.98 - 0.17, 0.72 - k, s * 0.98 + 0.17); fill(M, S.col, 0.9); for (const x of [0.28, 0.42, 0.56]) { box(x - k, s * 0.98 - 0.15, x + 0.07 - k, s * 0.98 + 0.15); fill(glow('143,233,255', 0.7 + 0.3 * S.pulse), null); } for (const o of [-0.11, 0, 0.11]) { box(0.72 - k, s * 0.98 + o - 0.04, 1.36 - k, s * 0.98 + o + 0.04); fill(D, INK, 0.5); } dot(1.36, s * 0.98, 0.08, glow('200,240,255', k ? 1 : 0.6)); } }); for (const s of [-1, 1]) { pen(glow('143,200,255', 0.9), 0.06, 1.1); seg(-0.2, s * 0.44, -0.5, s * 0.74); } },
};

const SETS = { bugs: BUGS, bots: BOTS, squids: SQUIDS };
export const drawn = (fac, id) => !!(SETS[fac][id] || GIANTS[id]);
// look: { col, hot, lw, px, now, t, pulse }. The frame is already the unit's own: moved, turned and lifted (units.js).
export function drawFoe(ctx, e, fac, R, look) {
  c = ctx; r = R; S = look; fine = R > S.px(9); S.walk = Math.hypot(e.vx || 0, e.vy || 0) > 0.3 ? 1 : 0.15;
  c.lineJoin = 'round'; c.lineCap = 'round';
  MUL = MULS[fac] * (fine ? 1 : 1.7);     // (a speck a few pixels across has to say whose it is before it says what it is)
  const f = SETS[fac][e.n || e.sub || e.v || e.kind] || SETS[fac][e.kind];
  f(e);
}

// ---------------------------------------------------------------- the giants
const limb = (p, w, f, joint) => {
  for (const [q, k] of [['rgba(0,0,0,0.75)', 1.5], [f, 1]]) { pen(q, w * k, 2); c.beginPath(); c.moveTo(p[0] * r, p[1] * r); c.lineTo(p[2] * r, p[3] * r); c.stroke(); }
  blade(p[2], p[3], p[4], p[5], w * 0.85, joint, INK);
};
function bile(e, spore) {     // four legs like ladders, the belly slung between them, a small armoured head
  const [A, B] = SHELL[spore ? 'spore' : 'caust'], top = T(A, 0.24), low = T(B, 0.2), g = S.now * 2.6 * S.walk;
  for (const [x, y, i] of [[1, 1, 0], [1, -1, 1], [-1, 1, 1], [-1, -1, 0]]) { const st = Math.sin(g + i * Math.PI) * 0.12; limb([x * 0.28, y * 0.26, x * (0.5 + st), y * 0.92, x * (1.12 + st * 1.6), y * 2.05], 0.13, low, top); if (fine) { pen(top, 0.03, 0.9); for (const k of [0.3, 0.5, 0.7]) { const X = x * (0.5 + 0.62 * k), Y = y * (0.92 + 1.13 * k); seg(X, Y, X + x * 0.12, Y - y * 0.04); } } }
  const w = 1 + 0.05 * S.pulse; oval(-0.62, 0, 0.62 * w, 0.42 * w); fill(glow(spore ? '255,110,80' : '204,240,70', 0.85)); oval(-0.72, 0, 0.3, 0.2); fill(`rgba(255,255,210,${0.25 + 0.35 * S.pulse})`, null);
  for (let i = 3; i >= 0; i--) { const x = 0.12 - i * 0.26, W = 0.46 - i * 0.055; c.beginPath(); c.moveTo((x + 0.1) * r, -W * r); c.lineTo((x - 0.18) * r, -W * 0.55 * r); c.lineTo((x - 0.3) * r, 0); c.lineTo((x - 0.18) * r, W * 0.55 * r); c.lineTo((x + 0.1) * r, W * r); c.closePath(); fill(i % 2 ? top : T(A, 0.12), INK, 1); }
  pen(low, 0.05, 1.2); for (const s of [-1, 0, 1]) seg(-1.12, s * 0.08, -1.5, s * 0.2);
  for (const s of [-1, 1]) blade(0.5, s * 0.3, 1.12, s * 0.34, 0.07, top);
  sym([1.12, 0, 0.94, 0.2, 0.6, 0.38, 0.28, 0.5, 0.14, 0.3, 0.12, 0]); fill(top, INK, 1.4); pen('rgba(255,245,215,0.5)', 0.03, 1); seg(0.2, 0, 1.0, 0);
  if (spore) { pen(T('#a83a34', 0.15), 0.06, 1.6); for (const s of [-1, 1]) for (const [x, y, u, v] of [[0.6, 0.3, 0.86, 0.72], [0.25, 0.4, 0.3, 0.92], [-0.2, 0.36, -0.5, 0.82]]) { seg(x, s * y, u, s * v); seg((x + u) / 2, s * (y + v) / 2, u + 0.18, s * (v - 0.12)); } }
  dot(1.04, 0, 0.1, glow(spore ? '255,90,60' : '200,255,70', 1), 1.6); for (const s of [-1, 1]) dot(0.86, s * 0.16, 0.05, glow('255,190,80', 1), 1.1);
}
const GIANTS = {
  titan: (e) => bile(e, false), stitan: (e) => bile(e, true),
  // two pairs of ragged sails, the fore pair vast, a spiny back, fire in its throat
  dragon(e) {
    const top = T('#8f8a58', 0.24), W = glow('240,150,60', 0.72), rib = T('#5a5a34', 0.16), b = Math.sin(S.now * (e.runTo ? 3 : 6) + e.id) * 0.1, lit = !!e.runTo;
    for (const [x, L, q] of [[-0.35, 1.25, 0.7], [0.2, 2.1, 1]]) for (const s of [-1, 1]) {
      const y = (v) => s * v * (1 + b);
      path([x + 0.12, s * 0.2, x + 0.42 * q, y(L * 0.5), x + 0.1 * q, y(L), x - 0.16 * q, y(L * 0.8), x - 0.22 * q, y(L * 0.86), x - 0.42 * q, y(L * 0.55), x - 0.52 * q, y(L * 0.58), x - 0.55 * q, y(L * 0.28), x - 0.3, s * 0.18]); fill(W, null);
      pen(rib, 0.07, 1.8); c.beginPath(); c.moveTo((x + 0.12) * r, s * 0.2 * r); c.lineTo((x + 0.42 * q) * r, y(L * 0.5) * r); c.lineTo((x + 0.1 * q) * r, y(L) * r); c.stroke(); pen(rib, 0.03, 1); for (const [u, v] of [[-0.22 * q, 0.86], [-0.52 * q, 0.58]]) seg(x + 0.42 * q, y(L * 0.5), x + u, y(L * v));
    }
    pen(rib, 0.08, 1.6); for (const s of [-1, 1]) for (const [x, u, v] of [[0.35, 0.7, 0.55], [0, 0.05, 0.7], [-0.3, -0.62, 0.6]]) seg(x, s * 0.2, u, s * v);
    oval(-0.62, 0, 0.62, 0.3); fill(glow('255,200,60', 0.85)); for (let i = 4; i >= 0; i--) { const x = 0.42 - i * 0.3, w = 0.34 - i * 0.035; path([x + 0.1, -w, x - 0.2, -w * 0.5, x - 0.3, 0, x - 0.2, w * 0.5, x + 0.1, w]); fill(i % 2 ? top : T('#a8a272', 0.18), INK, 1); }
    pen('#efe8cc', 0.04, 1.1); for (let i = 0; i < 5; i++) seg(0.4 - i * 0.28, 0, 0.18 - i * 0.28, 0);
    sym([1.1, 0, 0.98, 0.18, 0.72, 0.3, 0.42, 0.34, 0.4, 0]); fill(top, INK, 1.3); for (const s of [-1, 1]) { blade(0.95, s * 0.16, 1.36, s * 0.06, 0.05, '#efe0b4'); dot(0.84, s * 0.15, 0.05, glow('255,120,40', 1), 1.2); } dot(1.12, 0, lit ? 0.16 : 0.09, glow('255,190,70', 1), 1.6);
  },
  // the front end of something far longer: rings of plate coming up out of a hole, a flower of horns round a lit throat
  hive(e) {
    const top = T('#8a5e34', 0.24), low = T('#4c5a34', 0.18), sway = Math.sin(S.now * 1.1 + e.id) * 0.1;
    oval(-0.62, 0, 0.86, 0.8); fill('rgba(24,16,8,0.85)', 'rgba(120,88,50,0.9)', 3);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.4; dot(-0.62 + Math.cos(a) * 0.95, Math.sin(a) * 0.88, 0.1 + 0.05 * (i % 3), i % 2 ? '#7a5a36' : '#5c4226'); }
    for (let i = 6; i >= 0; i--) {
      const x = 0.42 - i * 0.19, y = sway * (1 - i / 6), w = 0.5 - i * 0.012;
      if (i % 2 === 0) for (const s of [-1, 1]) blade(x - 0.02, y + s * w * 0.8, x - 0.3, y + s * (w + 0.32), 0.09, low);
      c.beginPath(); c.moveTo((x + 0.12) * r, (y - w) * r); c.quadraticCurveTo((x - 0.2) * r, (y - w * 0.6) * r, (x - 0.22) * r, y * r); c.quadraticCurveTo((x - 0.2) * r, (y + w * 0.6) * r, (x + 0.12) * r, (y + w) * r); c.closePath(); fill(i % 2 ? top : T('#a87a48', 0.2), INK, 1.4);
    }
    const op = 0.12 * S.pulse; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.39; blade(0.6 + Math.cos(a) * 0.26, sway + Math.sin(a) * 0.26, 0.62 + Math.cos(a) * (0.72 + op), sway + Math.sin(a) * (0.72 + op), 0.12, i % 2 ? low : top); }
    oval(0.6, sway, 0.36, 0.36); fill(low, INK, 1.4); oval(0.62, sway, 0.24 + 0.03 * S.pulse, 0.24 + 0.03 * S.pulse); fill(glow('130,255,80', 0.75 + 0.25 * S.pulse)); dot(0.62, sway, 0.1, '#f2ffd8', 1.6);
  },
  // a barracks on four legs: turret on the roof, chin guns, the door under its belly
  factory(e, col, fac, t) {
    const B = T('#3c3a3a', 0.2), D = T('#3c3a3a', 0.06), R = T('#8c2c24', 0.15), g = S.now * 2.4 * S.walk;
    for (const [x, y, i] of [[1, 1, 0], [1, -1, 1], [-1, 1, 1], [-1, -1, 0]]) { const st = Math.sin(g + i * Math.PI) * 0.12, X = x * 0.68 + st; path([X + 0.26, y * 0.5, X + 0.3, y * 1.02, X - 0.26, y * 1.02, X - 0.26, y * 0.5]); fill(B, S.col, 1.2); path([X + 0.36, y * 0.94, X + 0.36, y * 1.32, X - 0.3, y * 1.32, X - 0.3, y * 0.94]); fill(D, S.col, 1.1); box(X - 0.12, y * 0.74 - 0.1, X + 0.14, y * 0.74 + 0.1); fill(R, null); box(X - 0.02, y * 1.12 - 0.04, X + 0.1, y * 1.12 + 0.04); fill(glow('255,70,50', 0.9), null); }
    const due = e.deployAt ? Math.max(0, Math.min(1, 1 - (e.deployAt - t) / 8)) : 0; if (due > 0) { oval(0, 0, 1.0, 0.78); fill(`rgba(255,50,30,${0.35 * due})`, null); }
    for (const s of [-1, 1]) for (const o of [-0.04, 0.04]) { box(0.95, s * 0.22 + o - 0.025, 1.36, s * 0.22 + o + 0.025); fill('#2a2626', INK, 0.6); }     // the chin guns
    sym([1.14, 0, 1.08, 0.3, 0.84, 0.36, 0.78, 0.56, -0.86, 0.6, -1.0, 0.4, -1.0, 0]); fill(B, S.col, 1.6); sym([1.1, 0, 1.04, 0.26, 0.74, 0.3, 0.7, 0]); fill(R, INK, 1); sym([0.56, 0, 0.5, 0.42, -0.74, 0.46, -0.8, 0]); fill(D, INK, 1);
    pen('rgba(230,220,215,0.35)', 0.02, 0.9); for (const x of [-0.6, -0.36, 0.36]) seg(x, -0.42, x, 0.42); for (const s of [-1, 1]) { box(-0.96, s * 0.28 - 0.1, -0.78, s * 0.28 + 0.1); fill(glow('255,140,70', 0.5 + 0.4 * S.pulse)); dot(0.98, s * 0.15, 0.045, glow('255,50,34', 1), 1.3); }
    if (S.turret) for (const q of e.turrets || CFG.boss.bots.turrets.map(([ox, oy]) => ({ ox, oy, face: e.face }))) S.turret(q.ox * r, q.oy * r, (q.face ?? e.face) - (e.face || 0), 0.15 * r, t - (q.firedAt ?? -9));
    const aim = t < (e.aimUntil || 0) ? (e.aimA || 0) - (e.face || 0) : 0, rec = t - (e.firedAt ?? -9) < 0.25 ? 0.12 : 0;
    rot(0.08, 0, aim, () => { for (const s of [-1, 1]) { box(0.24 - rec, s * 0.1 - 0.055, 1.12 - rec, s * 0.1 + 0.055); fill('#4a4442', S.col, 0.9); } sym([0.36, 0, 0.3, 0.24, -0.28, 0.3, -0.36, 0]); fill(T('#5a5654', 0.24), S.col, 1.2); box(-0.2, -0.1, 0.08, 0.1); fill(D, null); });
  },
  // a pulpit on tracks: armoured treads, a tower of a body, cannon in both arms, loudspeakers, searchlights
  vox(e, col, fac, t) {
    const B = T('#40302c', 0.2), D = T('#2e2624', 0.08), R = T('#8c2c24', 0.12), rec = t - (e.firedAt ?? -9) < 0.25 ? 0.12 : 0;
    for (const s of [-1, 1]) { const a = Math.sin(S.now * 0.9 + s) * 0.4; rot(0.8, s * 0.55, a, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(1.5 * r, -0.36 * r); c.lineTo(1.5 * r, 0.36 * r); c.closePath(); c.fillStyle = 'rgba(255,224,80,0.2)'; c.fill(); }); }
    for (const [x0, x1] of [[0.12, 1.12], [-1.12, -0.12]]) for (const s of [-1, 1]) { path([x1, s * 0.42, x1 - 0.12, s * 1.06, x0 + 0.12, s * 1.06, x0, s * 0.42]); fill(D, S.col, 1.3); pen('rgba(200,180,170,0.35)', 0.025, 1); for (let i = 0; i < 6; i++) { const x = x0 + 0.14 + ((i + (S.now * 1.4 * S.walk) % 1) / 6) * (x1 - x0 - 0.28); seg(x, s * 0.84, x, s * 1.04); } path([x1 - 0.06, s * 0.44, x1 - 0.14, s * 0.78, x0 + 0.14, s * 0.78, x0 + 0.06, s * 0.44]); fill(B, INK, 1); }
    sym([1.0, 0, 0.9, 0.42, -0.9, 0.46, -1.0, 0]); fill(B, S.col, 1.4); for (const s of [-1, 1]) dot(0.84, s * 0.55, 0.08, glow('255,232,110', 1), 1.6);
    const aim = t < (e.aimUntil || 0) ? (e.aimA || 0) - (e.face || 0) : 0;
    rot(-0.05, 0, aim, () => {
      for (const s of [-1, 1]) { box(0.2 - rec, s * 0.74 - 0.07, 1.28 - rec, s * 0.74 + 0.07); fill('#3a302e', S.col, 0.9); box(-0.3, s * 0.72 - 0.19, 0.34, s * 0.72 + 0.19); fill(R, S.col, 1.1); box(-0.56, s * 0.42 - 0.17, -0.1, s * 0.42 + 0.17); fill(D); for (const x of [-0.45, -0.3, -0.18]) for (const y of [-0.08, 0.08]) dot(x, s * 0.42 + y, 0.04, glow('255,170,90', 0.85), 0.9); }
      sym([0.5, 0, 0.42, 0.36, 0.1, 0.52, -0.5, 0.5, -0.62, 0]); fill(B, S.col, 1.5); gear(-0.18, 0, 0.24, T('#6a5a54', 0.1), 12); oval(-0.18, 0, 0.12, 0.12); fill(D);
      for (const y of [-0.26, 0, 0.26]) { box(0.36, y - 0.08, 0.5, y + 0.08); fill(glow('255,60,40', 0.7 + 0.3 * S.pulse), INK, 0.8); } for (const s of [-1, 1]) { box(-0.62, s * 0.16 - 0.08, -0.5, s * 0.16 + 0.08); fill(glow('255,210,70', 0.7 + 0.3 * S.pulse)); }
    });
  },
  // a warship shaped like something from the sea floor: a broad prow with tines, ribs of plate, fins swept back, a spike of a tail
  levi(e) {
    const B = T('#7c7a8c', 0.24), D = T('#46445a', 0.2), Lt = T('#a8a6b8', 0.2), w = Math.sin(S.now * 1.4 + e.id), ch = e.ch ? Math.min(1, (S.t - e.ch.t0) / Math.max(0.1, e.ch.dur)) : 0;
    pen(D, 0.07, 2); seg(-1.1, 0, -1.75, w * 0.06);
    for (let i = 3; i >= 0; i--) for (const s of [-1, 1]) { const x = 0.25 - i * 0.36, L = 1.08 - i * 0.17, q = 0.06 * Math.sin(S.now * 1.6 - i * 0.7 + e.id); c.beginPath(); c.moveTo((x + 0.16) * r, s * 0.3 * r); c.quadraticCurveTo((x + 0.02) * r, s * L * 0.8 * r, (x - 0.46) * r, s * (L + q) * r); c.quadraticCurveTo((x - 0.26) * r, s * L * 0.5 * r, (x - 0.2) * r, s * 0.26 * r); c.closePath(); fill(i % 2 ? B : Lt, S.col, 1.2); if (fine) { pen(D, 0.02, 0.9); seg(x - 0.04, s * 0.36, x - 0.34, s * L * 0.86); } }
    for (let i = 4; i >= 0; i--) { const x = 0.3 - i * 0.32, W = 0.42 - i * 0.055; c.beginPath(); c.moveTo((x + 0.16) * r, -W * r); c.quadraticCurveTo((x - 0.2) * r, -W * r, (x - 0.24) * r, 0); c.quadraticCurveTo((x - 0.2) * r, W * r, (x + 0.16) * r, W * r); c.closePath(); fill(i % 2 ? D : B, INK, 1.2); }
    for (const s of [-1, 1]) { path([0.86, s * 0.2, 1.42, s * 0.34, 1.5, s * 0.44, 1.2, s * 0.56, 0.7, s * 0.62]); fill(B, S.col, 1.2); pen(D, 0.03, 1.2); for (const y of [0.36, 0.44, 0.5]) seg(1.4, s * y, 1.62, s * (y + 0.03)); }
    sym([1.06, 0, 0.98, 0.34, 0.6, 0.6, 0.2, 0.56, 0.06, 0]); fill(Lt, S.col, 1.5); sym([0.84, 0, 0.74, 0.2, 0.3, 0.24, 0.24, 0]); fill(B, INK, 1);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) dot(0.8 - i * 0.14, s * (0.36 + i * 0.045), 0.045, glow('110,150,255', 0.55 + 0.45 * Math.sin(S.now * 5 - i)), 1.2);
    const k = e.walk ? 1 : ch; dot(1.02, 0, 0.1 + 0.12 * k, glow(k > 0 ? '235,245,255' : '130,190,255', 0.9), 2); if (k > 0) { oval(1.05, 0, 0.42 * k, 0.42 * k); fill(`rgba(190,220,255,${0.3 * k})`, null); }
  },
};
export function drawGiant(ctx, e, fac, R, look, t) {
  c = ctx; r = R; S = look; fine = true; S.t = t; S.walk = Math.hypot(e.vx || 0, e.vy || 0) > 0.2 ? 1 : 0.2; c.lineJoin = 'round'; c.lineCap = 'round';
  MUL = MULS[e.boss] || MULS[fac] || 0.6;
  GIANTS[e.bk || 'titan'](e, S.col, '', t);
}
