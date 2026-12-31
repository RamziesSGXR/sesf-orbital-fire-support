// Unit art, seen from straight above, with a clear front and back. Every unit is drawn in its own frame turned to where it faces
// (+x is the front). Allies: a Helldiver has a helmet and rifle at the front and a backpack (with its IR strobe,
// edged in the squad colour) behind; a SEAF trooper is smaller and plainer. Enemies show their head, eyes or gun at the front; heavies carry a glowing weak spot on the
// back, where hits do the most. All sizes are in metres with a floor in screen pixels (px), so a unit reads at any zoom.
import { CONFIG as C } from '../config.js';
import { elevK } from './relief.js';
import { drawMound } from './roster.js';     // (0.64)
import { drawFoe, drawGiant } from './foes.js';     // (0.64)
const TAU = Math.PI * 2;

export function rgba(hex, a) {
  if (hex.startsWith('rgb')) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU); }
export function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r), 0, TAU); }
export function rect(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); }
export function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }

// ---------------------------------------------------------------- allies
// strobe: whether the IR strobe on the backpack is lit this frame. team: the Helldiver's group colour (null for SEAF).
// (0.61) the slight 3D look is on: the dark halo behind a body is smaller and lighter (renderer.js sets it each frame)
let RELIEF = false;
export function setRelief(v) { RELIEF = v === 2 ? 2 : v ? 1 : false; }
export function drawAllyBody(ctx, a, r, col, team, strobe, now, px, mt = 0) {
  const H = a.type === 'H';
  if (!H) { drawSeafBody(ctx, a, r, col, strobe, now, px, mt); return; }
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.face || 0);
  // dark halo so the shape reads on any ground
  if (RELIEF === 2) { /* raised whole: its own sides are its edge */ } else if (RELIEF) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ell(ctx, -0.15 * r, 0, r * 0.98, r * 0.92); ctx.fill(); }     // (0.61: with the 3D look the shadow and the side do the halo's work)
  else { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ell(ctx, -0.15 * r, 0, r * 1.25, r * 1.05); ctx.fill(); }
  // backpack, with the strobe, edged in the squad colour
  ctx.fillStyle = '#174f86';
  rect(ctx, -0.82 * r, -0.42 * r, -0.28 * r, 0.42 * r); ctx.fill();
  if (team) { ctx.strokeStyle = rgba(team, 0.95); ctx.lineWidth = Math.max(0.12 * r, px(1.2)); ctx.stroke(); }
  ctx.fillStyle = strobe ? '#ffffff' : 'rgba(170,215,255,0.55)';
  circ(ctx, -0.62 * r, 0, Math.max(0.16 * r, px(1.2))); ctx.fill();
  // body and shoulders
  ctx.fillStyle = col; ell(ctx, 0, 0, 0.58 * r, 0.78 * r); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = px(0.7); ctx.stroke();
  // rifle along the right side, pointing ahead
  ctx.strokeStyle = '#dff1ff'; ctx.lineWidth = Math.max(0.22 * r, px(1.4)); ctx.lineCap = 'round';
  line(ctx, 0.05 * r, 0.38 * r, 1.45 * r, 0.3 * r);
  ctx.lineCap = 'butt';
  // helmet, and the visor at the front
  ctx.fillStyle = '#e9f5ff'; circ(ctx, 0.12 * r, 0, 0.42 * r); ctx.fill();
  ctx.fillStyle = '#0b2238';
  ctx.beginPath(); ctx.arc(0.12 * r, 0, 0.42 * r, -0.85, 0.85); ctx.lineTo(0.12 * r + 0.2 * r, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// (0.26) A SEAF trooper, by role. Facing +x, the right side is +y. The Squad Leader: a big radio pack with its antenna, a pad on
// the right shoulder, a mic off the helmet. Riflemen: plain, some with a small pack. The Specialist: the most armour (pads on
// both shoulders, a neck guard), the MG-43 with its ammo box, the EAT-17 tube across the back. The Medic: light grey armour with
// red, a white medical pack with a red cross, a helmet that comes forward over the cheeks; some wear orange. A trooper who is
// down lies on his side, greyed, with a red cross over him (green while a Medic works on him).
function drawSeafBody(ctx, a, r, col, strobe, now, px, mt) {
  const role = a.role || 'rifle', down = !!a.down, lw = (n) => Math.max(px(n), 0.04);
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate((a.face || 0) + (down ? Math.PI / 2 : 0));
  if (down) ctx.globalAlpha *= 0.75;
  if (RELIEF === 2) { /* raised whole: its own sides are its edge */ } else if (RELIEF) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ell(ctx, -0.15 * r, 0, r * 0.98, r * 0.92); ctx.fill(); }     // (0.61: with the 3D look the shadow and the side do the halo's work)
  else { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ell(ctx, -0.15 * r, 0, r * 1.25, r * 1.05); ctx.fill(); }
  const medic = role === 'medic', orange = medic && a.id % 3 === 0;
  const body = down ? '#7f8a92' : medic ? (orange ? '#ff8a2a' : '#d4dbe0') : role === 'spec' ? shade(col, -0.18) : col;
  // what is on the back
  if (role === 'leader') {
    ctx.fillStyle = '#3c4a2c'; rect(ctx, -0.98 * r, -0.48 * r, -0.24 * r, 0.48 * r); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = lw(0.6); ctx.stroke();
    ctx.strokeStyle = '#cfd8c0'; ctx.lineWidth = lw(0.9); line(ctx, -0.85 * r, -0.36 * r, -1.55 * r, -0.95 * r);     // the antenna
    ctx.fillStyle = strobe ? '#ffffff' : '#ff5a4a'; circ(ctx, -1.55 * r, -0.95 * r, Math.max(0.09 * r, px(0.9))); ctx.fill();
  } else if (medic) {
    ctx.fillStyle = '#f1f3f4'; rect(ctx, -0.86 * r, -0.44 * r, -0.26 * r, 0.44 * r); ctx.fill();
    ctx.strokeStyle = '#e0302a'; ctx.lineWidth = Math.max(0.13 * r, px(1.1));
    line(ctx, -0.56 * r, -0.26 * r, -0.56 * r, 0.26 * r); line(ctx, -0.8 * r, 0, -0.32 * r, 0);
  } else if (role === 'spec') {
    ctx.fillStyle = '#1b4a75'; rect(ctx, -0.78 * r, -0.4 * r, -0.3 * r, 0.4 * r); ctx.fill();
    ctx.strokeStyle = '#a9b59a'; ctx.lineWidth = Math.max(0.2 * r, px(1.6)); ctx.lineCap = 'round';
    line(ctx, -0.95 * r, -0.62 * r, -0.2 * r, 0.62 * r);     // the EAT-17 across the back
    ctx.lineCap = 'butt';
  } else if (a.id % 2 === 0) {
    ctx.fillStyle = '#1d5a8f'; rect(ctx, -0.74 * r, -0.34 * r, -0.3 * r, 0.34 * r); ctx.fill();     // a Rifleman's small pack
  }
  if (!medic) { ctx.fillStyle = strobe ? '#ffffff' : 'rgba(170,215,255,0.55)'; circ(ctx, -0.5 * r, 0.12 * r, Math.max(0.12 * r, px(1))); ctx.fill(); }
  // body
  ctx.fillStyle = body; ell(ctx, 0, 0, (role === 'spec' ? 0.64 : 0.58) * r, (role === 'spec' ? 0.84 : 0.78) * r); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = lw(0.7); ctx.stroke();
  if (medic) { ctx.strokeStyle = '#e0302a'; ctx.lineWidth = lw(1); ctx.beginPath(); ctx.ellipse(0, 0, 0.4 * r, 0.62 * r, 0, -0.6, 0.6); ctx.stroke(); }     // red trim
  // shoulder pads: the Squad Leader's on the right, the Specialist's on both (and a neck guard)
  ctx.fillStyle = shade(body, 0.12);
  if (role === 'leader' || role === 'spec') { rect(ctx, -0.18 * r, 0.5 * r, 0.24 * r, 0.82 * r); ctx.fill(); }
  if (role === 'spec') { rect(ctx, -0.18 * r, -0.82 * r, 0.24 * r, -0.5 * r); ctx.fill(); ctx.fillStyle = shade(body, 0.2); rect(ctx, 0.22 * r, -0.2 * r, 0.36 * r, 0.2 * r); ctx.fill(); }
  // the weapon: the Liberator, the MG-43 (longer, heavier, an ammo box), the SMG-37 (short)
  ctx.lineCap = 'round';
  if (!down) {
    if (role === 'spec') {
      ctx.strokeStyle = '#c9d6e0'; ctx.lineWidth = Math.max(0.3 * r, px(1.9)); line(ctx, 0.05 * r, 0.4 * r, 1.6 * r, 0.34 * r);
      ctx.fillStyle = '#5c6b3e'; rect(ctx, 0.2 * r, 0.5 * r, 0.6 * r, 0.82 * r); ctx.fill();
      if (mt < (a.braceUntil || 0)) { ctx.strokeStyle = 'rgba(220,230,240,0.8)'; ctx.lineWidth = lw(0.8); line(ctx, 1.35 * r, 0.36 * r, 1.55 * r, 0.62 * r); line(ctx, 1.35 * r, 0.36 * r, 1.55 * r, 0.1 * r); }     // the bipod down
    } else {
      ctx.strokeStyle = '#dff1ff'; ctx.lineWidth = Math.max((medic ? 0.2 : 0.22) * r, px(1.3)); line(ctx, 0.05 * r, 0.38 * r, (medic ? 0.95 : 1.25) * r, 0.3 * r);
    }
  }
  ctx.lineCap = 'butt';
  // the helmet: the Medic's comes forward over the cheeks, red-striped; the Squad Leader's has a mic
  ctx.fillStyle = medic ? '#e9edf0' : '#cfe4f5'; circ(ctx, 0.12 * r, 0, 0.42 * r); ctx.fill();
  if (medic) {
    ctx.fillStyle = '#e9edf0'; for (const sd of [-1, 1]) { ell(ctx, 0.42 * r, sd * 0.3 * r, 0.16 * r, 0.1 * r); ctx.fill(); }
    ctx.strokeStyle = '#e0302a'; ctx.lineWidth = lw(1); line(ctx, -0.2 * r, 0, 0.3 * r, 0);
  }
  ctx.fillStyle = '#14324f';
  ctx.beginPath(); ctx.arc(0.12 * r, 0, 0.42 * r, -0.85, 0.85); ctx.lineTo(0.32 * r, 0); ctx.closePath(); ctx.fill();
  if (role === 'leader') { ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = lw(0.8); line(ctx, 0.3 * r, -0.3 * r, 0.58 * r, -0.12 * r); }
  ctx.restore();
  if (down) {
    // a red cross over him (green while a Medic is working on him), and how long he has left
    const K = a.down, rev = K.rev > 0, pulse = 0.6 + 0.4 * Math.sin(now * 6);
    const cx = a.x, cy = a.y - r * 1.9, s = r * 0.55;
    ctx.save(); ctx.globalAlpha = rev ? 1 : pulse;
    ctx.strokeStyle = rev ? '#7dff9b' : '#ff4a4a'; ctx.lineWidth = Math.max(0.22 * r, px(1.8));
    line(ctx, cx - s, cy, cx + s, cy); line(ctx, cx, cy - s, cx, cy + s);
    // (0.31) and a ring round the cross that runs down as he bleeds out (or fills as the Medic gets him up)
    const left = rev ? Math.min(1, K.rev / C.medic.reviveSec) : Math.max(0, Math.min(1, (K.until - mt) / C.medic.downSec));
    ctx.globalAlpha = 0.9; ctx.lineWidth = Math.max(0.12 * r, px(1.2));
    ctx.beginPath(); ctx.arc(cx, cy, s * 1.7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
    ctx.restore();
  }
}
export function shade(hex, k) {
  if (!hex || hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c + (k > 0 ? (255 - c) * k : c * k))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------------------------------------------------------------- civilians
export function drawCivBody(ctx, c, now, px) {
  const r = Math.max(1.3, px(2.6));
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.face || 0);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; circ(ctx, 0, 0, r * 1.3); ctx.fill();
  ctx.fillStyle = '#f2efe6'; ell(ctx, -0.1 * r, 0, 0.55 * r, 0.75 * r); ctx.fill();
  ctx.fillStyle = '#ffd9a8'; circ(ctx, 0.25 * r, 0, 0.38 * r); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- enemies
// fac: 'bugs' | 'bots' | 'squids'. kind: 'L' | 'M' | 'H'. col: the faction colour. hot: true for a flash when hit.
export function drawEnemyBody(ctx, e, fac, r, col, now, px, hot, t = 1e9) {     // t: the mission's clock, for what it is charging or has just fired
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.face || 0);
  if (e.under) { drawMound(ctx, e, r, now, px); ctx.restore(); return; }     // (0.64)
  const lw = (n) => Math.max(px(n), 0.05);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const air = e.air || 0;     // (0.54) a leaper in mid-jump: a shadow on the ground, and it grows as it comes up
  if (air > 0) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ell(ctx, -0.1 * r, 0, r * 1.0, r * 0.75); ctx.fill(); ctx.scale(1 + 0.55 * air, 1 + 0.55 * air); }
  // dark halo
  if (RELIEF === 2) { /* raised whole */ } else if (RELIEF) { ctx.fillStyle = 'rgba(0,0,0,0.36)'; ell(ctx, -0.1 * r, 0, r * 1.0, r * 0.9); ctx.fill(); }
  else { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ell(ctx, -0.1 * r, 0, r * 1.25, r * 1.1); ctx.fill(); }
  const pulse = 0.6 + 0.4 * Math.sin(now * 6 + e.id);
  drawFoe(ctx, e, fac, r, { col, hot, lw, px, now, t, pulse });     // (0.64: foes.js)
  ctx.restore();
}

// How big an enemy is drawn: its real size, but never smaller than a few screen pixels.
export function enemyR(e, st, px) {
  const k = elevK(e.x, e.y);     // (0.62.10) a little bigger on high ground, smaller in a hollow
  if (e.sub) return Math.max(e.r, px(8)) * k;
  return Math.max((e.n ? Math.max(st.r, e.r || 0) : st.r) * (e.kind === 'L' ? 1.15 : 1), px(e.kind === 'L' ? 4.2 : e.kind === 'M' ? 6.5 : 10)) * k;
}

// ---------------------------------------------------------------- super heavies
// Drawn bigger than anything else on the map, each with its own silhouette. Like the heavies, the front carries the eyes or guns
// and the back a glowing weak spot. shield: 0..1, the colossus's shield (drawn as a bubble).
// (0.55) an enemy turret (a bot base's, or one on a Factory Strider's back), at (x, y) in the current frame, its gun at angle face: an
// armoured ring, a dome in the faction colour, a twin barrel that kicks back as it fires.
export function drawTurretArt(ctx, x, y, face, r, col, px, hot = false, fired = 9) {
  const lw = (n) => Math.max(px(n), 0.05), kick = fired < 0.15 ? r * 0.3 : 0;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; circ(ctx, 0.3, 0.4, r * 1.25); ctx.fill();
  ctx.fillStyle = '#3d3d3f'; circ(ctx, 0, 0, r * 1.1); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = lw(1.2); ctx.stroke();
  ctx.rotate(face);
  ctx.lineCap = 'butt';
  for (const sd of [-1, 1]) { ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = lw(3); line(ctx, 0, sd * r * 0.28, r * 1.9 - kick, sd * r * 0.28); ctx.strokeStyle = '#b8aaa4'; ctx.lineWidth = lw(1.5); line(ctx, r * 0.2, sd * r * 0.28, r * 1.85 - kick, sd * r * 0.28); }
  ctx.lineCap = 'round';
  ctx.fillStyle = hot ? '#fff' : col; circ(ctx, 0, 0, r * 0.7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = lw(1); ctx.stroke();
  ctx.fillStyle = '#ff3a2a'; circ(ctx, r * 0.35, 0, Math.max(r * 0.15, px(1))); ctx.fill();
  if (fired < 0.08) { ctx.fillStyle = 'rgba(255,220,150,0.9)'; circ(ctx, r * 2.05, 0, r * 0.35); ctx.fill(); }
  ctx.restore();
}
export function bossR(e, px) { return Math.max(e.r * 1.5, px(20)) * elevK(e.x, e.y); }
export function drawBossBody(ctx, e, fac, r, col, now, px, hot, t) {
  if (e.under) { ctx.save(); ctx.translate(e.x, e.y); drawMound(ctx, e, r, now, px, true); ctx.restore(); return; }     // (0.64: a hive lord between two holes)
  ctx.save(); ctx.translate(e.x, e.y);
  const lw = (n) => Math.max(px(n), 0.05), pulse = 0.5 + 0.5 * Math.sin(now * 3.2 + e.id);
  const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.1);     // (0.55) a glow underneath, so it reads as a super heavy at any zoom
  g.addColorStop(0, 'rgba(0,0,0,0.65)'); g.addColorStop(0.55, 'rgba(255,60,40,0.18)'); g.addColorStop(1, 'rgba(255,60,40,0)');
  ctx.fillStyle = g; circ(ctx, 0, 0, r * 2.1); ctx.fill();
  ctx.rotate(e.face || 0);
  const k = 1 + 0.35 * (e.air || 0); ctx.scale(k, k);
  drawGiant(ctx, e, fac, r, { col, hot, lw, px, now, t, pulse, turret: (x, y, face, tr, fired) => drawTurretArt(ctx, x, y, face, tr, col, px, hot, fired) }, t);
  ctx.restore();
}
