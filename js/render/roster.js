// (0.64) How the fifteen newer enemies look (data/roster.js), from straight above in each one's own frame (+x is the front), and the
// marks they put on the map. Each has a silhouette of its own, so it can be told from the rest of its side at the size it is on a
// phone: outline first, one lit detail that says what it does, and little else.
import { rgba, shade, ell, circ, rect, line } from './units.js';
import { t as tr } from '../i18n.js';
const TAU = Math.PI * 2, BONE = '#fff3d0', LIT = '#8fe9ff', PALE = '#ffd6c8', INK = 'rgba(0,0,0,0.6)';
const poly = (ctx, r, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r))); ctx.closePath(); };
const both = (f) => { f(-1); f(1); };

const DRAW = {
  // ---------------------------------------------------------------- bugs
  // all wing: two long blades beating either side of a thin body, a barbed tail
  shriek(c, e, r, S) {
    const b = Math.sin(S.now * 17 + e.id) * 0.22, k = e.dive ? 0.55 : 1;
    both((s) => {
      c.fillStyle = S.hot ? '#fff' : rgba(S.col, 0.72);
      c.beginPath(); c.moveTo(0.25 * r, s * 0.12 * r); c.quadraticCurveTo(0.5 * r * k, s * (0.9 + b) * r * k, -0.35 * r / k, s * (1.6 + b) * r * k);
      c.quadraticCurveTo(-0.35 * r, s * 0.6 * r, -0.3 * r, s * 0.1 * r); c.closePath(); c.fill();
      c.strokeStyle = BONE; c.lineWidth = S.lw(0.8); c.beginPath(); c.moveTo(0.2 * r, s * 0.15 * r); c.lineTo(-0.35 * r / k, s * (1.55 + b) * r * k); c.stroke();
    });
    c.fillStyle = S.body; ell(c, 0, 0, 0.62 * r, 0.2 * r); c.fill();
    c.strokeStyle = S.body; c.lineWidth = S.lw(1.4); line(c, -0.5 * r, 0, -1.25 * r, 0);
    c.strokeStyle = BONE; c.lineWidth = S.lw(1.2); line(c, 0.55 * r, 0, 1.05 * r, 0);
  },
  // low, long and blade-armed; a ghost of itself until it strikes
  stalk(c, e, r, S) {
    c.strokeStyle = S.body; c.lineWidth = S.lw(1.5);
    both((s) => {
      for (const [x, y, a, b] of [[-0.35, 0.85, -0.95, 1.2], [0, 0.95, -0.1, 1.35]]) { c.beginPath(); c.moveTo(x * r * 0.5, s * 0.2 * r); c.lineTo(x * r, s * y * r); c.lineTo(a * r, s * b * r); c.stroke(); }
    });
    c.fillStyle = S.body; poly(c, r, [[0.75, 0], [0.35, -0.34], [-0.35, -0.3], [-1.25, 0], [-0.35, 0.3], [0.35, 0.34]]); c.fill();
    c.strokeStyle = INK; c.lineWidth = S.lw(0.8); c.stroke();
    c.strokeStyle = BONE; c.lineWidth = S.lw(1.9);     // the scythes
    both((s) => { c.beginPath(); c.moveTo(0.3 * r, s * 0.3 * r); c.lineTo(0.75 * r, s * 0.85 * r); c.lineTo(1.45 * r, s * 0.3 * r); c.stroke(); });
    c.fillStyle = '#ffffff'; both((s) => { circ(c, 0.5 * r, s * 0.12 * r, Math.max(0.07 * r, S.px(0.7))); c.fill(); });
  },
  // the big mother: heavy forearms, a crown of horns. Headless, a stump and a trail
  brood(c, e, r, S) {
    c.strokeStyle = rgba(S.col, 0.95); c.lineWidth = S.lw(1.8);
    for (let i = -1; i <= 1; i++) both((s) => { const sw = Math.sin(S.now * 10 + i * 2 + e.id) * 0.1 * r; c.beginPath(); c.moveTo((-0.35 + i * 0.25) * r, s * 0.3 * r); c.lineTo((-0.45 + i * 0.5) * r + sw, s * 1.15 * r); c.stroke(); });
    c.fillStyle = S.body; ell(c, -0.5 * r, 0, 0.7 * r, 0.6 * r); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.9); c.stroke();
    for (const x of [-0.8, -0.5, -0.2]) { c.beginPath(); c.moveTo(x * r, -0.42 * r); c.quadraticCurveTo((x - 0.16) * r, 0, x * r, 0.42 * r); c.stroke(); }
    c.fillStyle = S.body; ell(c, 0.25 * r, 0, 0.42 * r, 0.52 * r); c.fill(); c.stroke();
    c.strokeStyle = BONE; c.lineWidth = S.lw(2.2);
    both((s) => { c.beginPath(); c.moveTo(0.35 * r, s * 0.45 * r); c.quadraticCurveTo(1.05 * r, s * 0.95 * r, 1.35 * r, s * 0.35 * r); c.stroke(); });
    if (e.rageUntil) { c.fillStyle = '#b8ff6a'; circ(c, 0.62 * r, 0, 0.2 * r * (1 + 0.3 * S.pulse)); c.fill(); return; }
    c.fillStyle = S.hot ? '#fff' : shade(S.col, 0.25); poly(c, r, [[0.5, -0.34], [0.98, -0.16], [0.98, 0.16], [0.5, 0.34]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.8); c.stroke();
    c.strokeStyle = BONE; c.lineWidth = S.lw(1.2); for (const y of [-0.3, 0, 0.3]) line(c, 0.55 * r, y * r, 0.2 * r, y * 1.7 * r);
  },
  // nearly all belly, and the belly is lit from inside
  spew(c, e, r, S) {
    c.strokeStyle = rgba(S.col, 0.9); c.lineWidth = S.lw(1.5);
    for (let i = -1; i <= 1; i++) both((s) => { c.beginPath(); c.moveTo((0.2 + i * 0.2) * r, s * 0.3 * r); c.lineTo((0.25 + i * 0.4) * r, s * 1.05 * r); c.stroke(); });
    const w = 1 + 0.05 * Math.sin(S.now * 3 + e.id);
    c.fillStyle = S.body; ell(c, -0.4 * r, 0, 0.88 * r * w, 0.84 * r * w); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.9); c.stroke();
    c.fillStyle = `rgba(190,255,110,${0.6 + 0.35 * S.pulse})`;
    for (const [x, y, q] of [[-0.6, 0.02, 0.36], [-0.12, -0.42, 0.2], [-0.15, 0.42, 0.18], [-0.95, -0.4, 0.13], [-0.92, 0.42, 0.14]]) { circ(c, x * r, y * r, q * r * w); c.fill(); }
    c.fillStyle = S.body; circ(c, 0.62 * r, 0, 0.28 * r); c.fill(); c.strokeStyle = BONE; c.lineWidth = S.lw(1.2); both((s) => line(c, 0.75 * r, s * 0.14 * r, 1.05 * r, s * 0.07 * r));
  },
  // a wedge of plate with its face in the ground, tentacles bunched behind the jaw
  impale(c, e, r, S) {
    c.strokeStyle = rgba(S.col, 0.95); c.lineWidth = S.lw(2.2);
    both((s) => { for (const [x, y] of [[-0.9, 1.05], [-0.2, 1.2], [0.4, 1.05]]) line(c, x * 0.5 * r, s * 0.4 * r, x * r, s * y * r); });
    c.fillStyle = `rgba(255,240,170,${0.5 + 0.4 * S.pulse})`; ell(c, -0.95 * r, 0, 0.38 * r, 0.34 * r); c.fill();     // the soft end
    c.fillStyle = S.body; ell(c, -0.3 * r, 0, 0.72 * r, 0.58 * r); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(1); c.stroke();
    c.fillStyle = S.hot ? '#fff' : shade(S.col, 0.12); poly(c, r, [[-0.1, -0.85], [0.7, -0.55], [1.15, 0], [0.7, 0.55], [-0.1, 0.85], [0.15, 0]]); c.fill(); c.strokeStyle = INK; c.stroke();
    c.strokeStyle = BONE; c.lineWidth = S.lw(1.5); c.beginPath(); c.moveTo(0.1 * r, -0.72 * r); c.lineTo(0.82 * r, 0); c.lineTo(0.1 * r, 0.72 * r); c.stroke();
    if (e.dug) { c.fillStyle = 'rgba(40,26,14,0.75)'; ell(c, 1.12 * r, 0, 0.3 * r, 0.6 * r); c.fill(); c.strokeStyle = S.body; c.lineWidth = S.lw(1.8); for (const y of [-0.32, 0, 0.32]) line(c, 0.85 * r, y * r, 1.2 * r, y * 1.25 * r); }
  },
  // ---------------------------------------------------------------- bots
  // four sprinting legs, a wedge of a head, one red eye and a spine of cable
  hound(c, e, r, S) {
    const g = Math.sin(S.now * 16 + e.id) * 0.3;
    c.strokeStyle = PALE; c.lineWidth = S.lw(1.4);
    both((s) => { line(c, 0.4 * r, s * 0.22 * r, (0.75 + g * s) * r, s * 0.5 * r); line(c, -0.6 * r, s * 0.22 * r, (-0.95 - g * s) * r, s * 0.5 * r); });
    c.fillStyle = S.body; poly(c, r, [[0.6, -0.26], [0.6, 0.26], [-0.1, 0.18], [-0.85, 0.3], [-0.85, -0.3], [-0.1, -0.18]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.8); c.stroke();
    c.fillStyle = S.hot ? '#fff' : shade(S.col, -0.35); poly(c, r, [[0.5, -0.24], [1.25, -0.1], [1.25, 0.1], [0.5, 0.24]]); c.fill();
    c.fillStyle = '#ffffff'; circ(c, 0.85 * r, 0, Math.max(0.1 * r, S.px(0.9))); c.fill();
  },
  // a trooper with twin jets; the pack is the thing to notice
  jet(c, e, r, S) {
    const up = (e.air || 0) > 0.05;
    both((s) => {
      c.fillStyle = S.hot ? '#fff' : shade(S.col, -0.45); poly(c, r, [[-0.3, s * 0.12], [-0.3, s * 0.62], [-1.05, s * 0.72], [-1.05, s * 0.18]]); c.fill(); c.strokeStyle = PALE; c.lineWidth = S.lw(0.7); c.stroke();
      c.fillStyle = up ? '#fff2c0' : `rgba(255,150,70,${0.4 + 0.4 * S.pulse})`; ell(c, (up ? -1.4 : -1.1) * r, s * 0.45 * r, (up ? 0.5 : 0.14) * r, 0.17 * r); c.fill();
    });
    c.fillStyle = S.body; rect(c, -0.35 * r, -0.62 * r, 0.32 * r, 0.62 * r); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.8); c.stroke();
    c.fillStyle = S.hot ? '#fff' : rgba(S.col, 1); rect(c, 0.08 * r, -0.24 * r, 0.52 * r, 0.24 * r); c.fill(); c.stroke();
    c.strokeStyle = PALE; c.lineWidth = S.lw(1.4); line(c, 0.15 * r, 0.5 * r, 1.15 * r, 0.42 * r);
    c.fillStyle = '#ffffff'; circ(c, 0.44 * r, 0, Math.max(0.09 * r, S.px(0.8))); c.fill();
  },
  // two saws out in front of a hunched body
  zerk(c, e, r, S) {
    const ang = S.now * 22;
    c.fillStyle = `rgba(255,200,140,${0.35 + 0.35 * S.pulse})`; rect(c, -0.7 * r, -0.25 * r, -0.4 * r, 0.25 * r); c.fill();
    c.fillStyle = S.body; poly(c, r, [[0.35, -0.5], [0.1, -0.95], [-0.45, -0.7], [-0.5, 0.7], [0.1, 0.95], [0.35, 0.5]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.9); c.stroke();
    both((s) => {
      c.strokeStyle = S.hot ? '#fff' : shade(S.col, -0.3); c.lineWidth = S.lw(2.4); line(c, 0.1 * r, s * 0.72 * r, 0.75 * r, s * 0.5 * r);
      c.save(); c.translate(1.05 * r, s * 0.44 * r); c.rotate(s * ang);
      c.fillStyle = '#e8edf0'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, q = (i % 2 ? 0.27 : 0.4) * r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill();
      c.fillStyle = '#5a1414'; circ(c, 0, 0, 0.1 * r); c.fill(); c.restore();
    });
    c.fillStyle = S.hot ? '#fff' : rgba(S.col, 1); circ(c, 0.22 * r, 0, 0.3 * r); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.8); c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = S.lw(1.5); line(c, 0.42 * r, -0.14 * r, 0.42 * r, 0.14 * r);
  },
  // a slab of an airframe between two big fans
  gunship(c, e, r, S) {
    both((s) => {
      c.strokeStyle = S.hot ? '#fff' : shade(S.col, -0.3); c.lineWidth = S.lw(2.6); line(c, -0.05 * r, 0, -0.1 * r, s * 0.9 * r);
      c.fillStyle = 'rgba(20,8,8,0.75)'; circ(c, -0.1 * r, s * 1.02 * r, 0.46 * r); c.fill(); c.strokeStyle = S.body; c.lineWidth = S.lw(1.6); c.stroke();
      c.strokeStyle = 'rgba(255,214,200,0.55)'; c.lineWidth = S.lw(1);
      for (let i = 0; i < 3; i++) { const a = S.now * 26 * s + (i * TAU) / 3; line(c, -0.1 * r, s * 1.02 * r, -0.1 * r + Math.cos(a) * 0.42 * r, s * 1.02 * r + Math.sin(a) * 0.42 * r); }
    });
    c.fillStyle = S.body; poly(c, r, [[1.05, -0.12], [1.05, 0.12], [0.5, 0.4], [-0.75, 0.3], [-1.15, 0.45], [-1.15, -0.45], [-0.75, -0.3], [0.5, -0.4]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(1); c.stroke();
    c.fillStyle = '#ff9a4a'; both((s) => { circ(c, 0.55 * r, s * 0.26 * r, Math.max(0.09 * r, S.px(0.8))); c.fill(); });
    c.fillStyle = '#ffffff'; circ(c, 0.85 * r, 0, Math.max(0.09 * r, S.px(0.9))); c.fill();
  },
  // a walking furnace: boxed shoulders, a claw on the left, the burner on the right, the vent on its back
  hulk(c, e, r, S) {
    c.fillStyle = `rgba(255,190,90,${0.55 + 0.4 * S.pulse})`; rect(c, -1.02 * r, -0.4 * r, -0.7 * r, 0.4 * r); c.fill();
    c.strokeStyle = 'rgba(60,20,10,0.9)'; c.lineWidth = S.lw(1); for (const y of [-0.2, 0, 0.2]) line(c, -1.02 * r, y * r, -0.7 * r, y * r);
    c.fillStyle = S.body; poly(c, r, [[0.45, -0.55], [0.3, -0.98], [-0.6, -0.95], [-0.72, 0], [-0.6, 0.95], [0.3, 0.98], [0.45, 0.55]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(1.1); c.stroke();
    c.fillStyle = S.hot ? '#fff' : shade(S.col, -0.28); both((s) => { rect(c, -0.4 * r, s * 0.8 * r - 0.22 * r, 0.3 * r, s * 0.8 * r + 0.22 * r); c.fill(); });
    c.strokeStyle = PALE; c.lineWidth = S.lw(2.2);     // the claw
    line(c, 0.2 * r, -0.8 * r, 0.85 * r, -0.7 * r); c.lineWidth = S.lw(1.6); line(c, 0.85 * r, -0.7 * r, 1.25 * r, -0.92 * r); line(c, 0.85 * r, -0.7 * r, 1.25 * r, -0.5 * r);
    c.strokeStyle = '#3a2420'; c.lineWidth = S.lw(4); c.lineCap = 'butt'; line(c, 0.2 * r, 0.78 * r, 1.1 * r, 0.66 * r); c.lineCap = 'round';     // the burner
    c.fillStyle = '#ffb347'; circ(c, 1.16 * r, 0.65 * r, Math.max(0.12 * r, S.px(1)) * (e.flameUntil ? 1.3 : 1)); c.fill();
    c.fillStyle = S.hot ? '#fff' : rgba(S.col, 1); rect(c, 0.1 * r, -0.26 * r, 0.6 * r, 0.26 * r); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(1); c.stroke();
    c.fillStyle = '#ffffff'; rect(c, 0.46 * r, -0.16 * r, 0.56 * r, 0.16 * r); c.fill();
  },
  // ---------------------------------------------------------------- squids
  // a stooped body, arms out, rags for a back: nothing about it is armoured
  vote(c, e, r, S) {
    const w = Math.sin(S.now * 5 + e.id * 1.3) * 0.14;
    c.strokeStyle = S.hot ? '#fff' : shade(S.col, 0.35); c.lineWidth = S.lw(1.5);
    both((s) => { c.beginPath(); c.moveTo(0.05 * r, s * 0.42 * r); c.quadraticCurveTo(0.5 * r, s * (0.65 + w * s) * r, 1.1 * r, s * (0.3 + w) * r); c.stroke(); });
    c.fillStyle = S.hot ? '#fff' : shade(S.col, -0.2); poly(c, r, [[0.25, -0.4], [0.25, 0.4], [-0.3, 0.55], [-0.75, 0.25], [-0.5, 0.05], [-0.8, -0.2], [-0.3, -0.55]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.7); c.stroke();
    c.fillStyle = S.body; circ(c, 0.28 * r, w * 0.6 * r, 0.27 * r); c.fill(); c.stroke();
    c.fillStyle = LIT; circ(c, 0.42 * r, w * 0.6 * r, Math.max(0.08 * r, S.px(0.7))); c.fill();
  },
  // an eye on a ring of vanes
  watch(c, e, r, S) {
    c.save(); c.rotate(S.now * 0.9); c.fillStyle = S.body;
    for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); poly(c, r, [[0.45, -0.18], [1.25, -0.06], [1.05, 0.2], [0.45, 0.18]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.7); c.stroke(); }
    c.restore();
    c.fillStyle = 'rgba(18,9,34,0.95)'; circ(c, 0, 0, 0.55 * r); c.fill(); c.strokeStyle = S.body; c.lineWidth = S.lw(1.5); c.stroke();
    c.fillStyle = e.seen ? '#ff6a6a' : LIT; circ(c, 0.16 * r, 0, 0.27 * r); c.fill(); c.fillStyle = '#ffffff'; circ(c, 0.22 * r, 0, 0.1 * r); c.fill();
  },
  // an overseer riding two thrusters, staff levelled
  elev(c, e, r, S) {
    both((s) => {
      c.fillStyle = `rgba(143,233,255,${0.35 + 0.35 * S.pulse})`; ell(c, -1.1 * r, s * 0.5 * r, 0.42 * r, 0.14 * r); c.fill();
      c.fillStyle = S.hot ? '#fff' : shade(S.col, -0.35); poly(c, r, [[0.05, s * 0.22], [-0.25, s * 0.78], [-0.95, s * 0.66], [-0.7, s * 0.3]]); c.fill(); c.strokeStyle = LIT; c.lineWidth = S.lw(0.8); c.stroke();
    });
    c.fillStyle = S.body; poly(c, r, [[0.5, 0], [0.2, -0.5], [-0.35, -0.4], [-0.6, 0], [-0.35, 0.4], [0.2, 0.5]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.9); c.stroke();
    c.strokeStyle = S.hot ? '#fff' : shade(S.col, 0.5); c.lineWidth = S.lw(1.6); line(c, -0.35 * r, 0.45 * r, 1.25 * r, 0.32 * r); c.fillStyle = LIT; circ(c, 1.25 * r, 0.32 * r, Math.max(0.12 * r, S.px(1))); c.fill();
    c.fillStyle = 'rgba(18,9,34,0.95)'; circ(c, 0.28 * r, 0, 0.24 * r); c.fill(); c.strokeStyle = LIT; c.lineWidth = S.lw(1.3); c.beginPath(); c.arc(0.28 * r, 0, 0.2 * r, -0.9, 0.9); c.stroke();
  },
  // too many joints, all of them sprung
  wretch(c, e, r, S) {
    const j = (e.air || 0) > 0.05 ? 1.35 : 1, tw = Math.sin(S.now * 9 + e.id) * 0.08;
    c.strokeStyle = S.hot ? '#fff' : shade(S.col, 0.2); c.lineWidth = S.lw(1.5);
    both((s) => { for (const [a, b, d, f] of [[0.55, 1.1, 1.3, 0.75], [-0.25, 1.15, 0.1, 1.55], [-0.75, 0.8, -1.45, 0.95]]) { c.beginPath(); c.moveTo(0, s * 0.12 * r); c.lineTo(a * r, s * (b + tw) * r); c.lineTo(d * r * j, s * f * r / j); c.stroke(); } });
    c.fillStyle = S.body; poly(c, r, [[0.5, 0], [0.1, -0.28], [-0.75, -0.14], [-0.95, 0], [-0.75, 0.14], [0.1, 0.28]]); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(0.8); c.stroke();
    c.strokeStyle = LIT; c.lineWidth = S.lw(1.2); line(c, -0.7 * r, 0, 0.15 * r, 0); c.fillStyle = '#ffffff'; circ(c, 0.32 * r, 0, Math.max(0.1 * r, S.px(0.8))); c.fill();
  },
  // a wall that walks: fists the size of its head, seams that glow as it knits itself together
  crush(c, e, r, S) {
    const st = Math.sin(S.now * 3 + e.id) * 0.16, heal = e.hp < e.maxHp && (S.now * 2) % 1;
    both((s) => {
      c.strokeStyle = S.hot ? '#fff' : shade(S.col, -0.3); c.lineWidth = S.lw(4.5); line(c, 0, s * 0.72 * r, (0.7 + st * s) * r, s * 0.82 * r);
      c.fillStyle = S.hot ? '#fff' : shade(S.col, 0.2); circ(c, (0.85 + st * s) * r, s * 0.8 * r, 0.32 * r); c.fill(); c.strokeStyle = INK; c.lineWidth = S.lw(1); c.stroke();
    });
    c.fillStyle = S.body; c.beginPath(); c.moveTo(0.45 * r, 0); c.bezierCurveTo(0.55 * r, -0.7 * r, 0.1 * r, -1.05 * r, -0.4 * r, -0.85 * r); c.bezierCurveTo(-1.0 * r, -0.6 * r, -1.0 * r, 0.6 * r, -0.4 * r, 0.85 * r); c.bezierCurveTo(0.1 * r, 1.05 * r, 0.55 * r, 0.7 * r, 0.45 * r, 0); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = S.lw(1.1); c.stroke();
    c.strokeStyle = heal ? `rgba(170,255,220,${1 - heal * 0.6})` : rgba(LIT, 0.5); c.lineWidth = S.lw(heal ? 2 : 1.3);
    c.beginPath(); c.moveTo(0.2 * r, -0.65 * r); c.lineTo(-0.15 * r, -0.2 * r); c.lineTo(-0.6 * r, -0.35 * r); c.moveTo(-0.15 * r, -0.2 * r); c.lineTo(-0.2 * r, 0.35 * r); c.lineTo(0.2 * r, 0.62 * r); c.moveTo(-0.2 * r, 0.35 * r); c.lineTo(-0.7 * r, 0.3 * r); c.stroke();
    c.fillStyle = 'rgba(18,9,34,0.95)'; circ(c, 0.38 * r, 0, 0.2 * r); c.fill(); c.fillStyle = LIT; circ(c, 0.45 * r, 0, Math.max(0.08 * r, S.px(0.9))); c.fill();
  },
};

export function drawRosterBody(ctx, e, r, col, body, lw, now, px, pulse) {
  const f = DRAW[e.n];
  if (!f) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (e.n === 'stalk' && e.nd && e.showUntil !== undefined && !e.tgt) ctx.globalAlpha *= 0.6;
  f(ctx, e, r, { col, body, hot: body !== col, lw, now, px, pulse });
}

// Over the units: the watcher's stare, the flyer's shield, names and health.
const ring = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
export function drawRosterExtras(ctx, m, e, now, px, labels, scale, col) {
  const r = Math.max(e.r, px(e.kind === 'H' ? 10 : e.kind === 'M' ? 6.5 : 4.2)), d = e.nd;
  if (e.maxShield && e.shield > 0) { ctx.strokeStyle = `rgba(143,233,255,${0.35 + 0.5 * (e.shield / e.maxShield)})`; ctx.lineWidth = px(1.3); ring(ctx, e.x, e.y, r * 1.55); ctx.stroke(); }
  if (d.callSec && e.seen && !e.seen.dead) {
    const f = Math.min(1, (e.watchT || 0) / d.callSec), a = Math.atan2(e.seen.y - e.y, e.seen.x - e.x), D = Math.hypot(e.seen.x - e.x, e.seen.y - e.y), w = 5 * (1 - 0.7 * f);
    ctx.fillStyle = `rgba(255,90,110,${0.1 + 0.2 * f})`; ctx.beginPath(); ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(a) * D - Math.sin(a) * w, e.y + Math.sin(a) * D + Math.cos(a) * w); ctx.lineTo(e.x + Math.cos(a) * D + Math.sin(a) * w, e.y + Math.sin(a) * D - Math.cos(a) * w); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff6a6a'; ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(e.x, e.y, r * 1.8, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke();     // (full circle: the call goes out)
  }
  if (e.vis >= 2 && (e.kind !== 'L' || d.callSec)) {
    labels.push({ bars: e.hp < e.maxHp ? [{ f: e.hp / e.maxHp, col, h: 3 }] : null, x: e.x, y: e.y, dy: -r * scale * 1.4 - 8, text: tr(`kind.${m.faction.id}.${e.n}`), col, pri: 1 });
  }
}
// The impaler's tentacles, seen or not: the ground cracks where they are coming, then they are through it.
export function drawSpikes(ctx, m, now, px, col) {
  for (const s of m.spikes || []) {
    const u = m.t - s.at;
    if (u > 1) continue;
    if (u < 0) {
      const f = Math.max(0, Math.min(1, (m.t - s.t0) / Math.max(0.1, s.at - s.t0)));
      ctx.strokeStyle = `rgba(30,18,8,${0.35 + 0.5 * f})`; ctx.lineWidth = px(1.6);
      for (let i = 0; i < 7; i++) { const a = i * 0.898 + s.x, q = s.r * (0.5 + 0.5 * f) * (0.7 + 0.3 * Math.sin(i * 5)); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a + 0.25) * q * 0.5, s.y + Math.sin(a + 0.25) * q * 0.5); ctx.lineTo(s.x + Math.cos(a) * q, s.y + Math.sin(a) * q); ctx.stroke(); }
      ctx.strokeStyle = rgba(col, 0.35 + 0.5 * f); ctx.lineWidth = px(1.2); ring(ctx, s.x, s.y, s.r); ctx.stroke();
      continue;
    }
    const h = u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + s.y, q = s.r * 0.75 * h, w = 0.5 * h + px(0.6), bx = Math.sin(u * 9 + i) * 0.5;
      ctx.fillStyle = i % 2 ? col : shade(col, -0.25); ctx.beginPath(); ctx.moveTo(s.x - Math.sin(a) * w, s.y + Math.cos(a) * w);
      ctx.quadraticCurveTo(s.x + Math.cos(a) * q * 0.6 - Math.sin(a) * bx, s.y + Math.sin(a) * q * 0.6 + Math.cos(a) * bx, s.x + Math.cos(a) * q, s.y + Math.sin(a) * q);
      ctx.lineTo(s.x + Math.sin(a) * w, s.y - Math.cos(a) * w); ctx.closePath(); ctx.fill();
    }
  }
}
