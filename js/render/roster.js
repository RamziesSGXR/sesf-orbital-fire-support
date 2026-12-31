// (0.64) The marks the enemies of the roster put on the map (data/roster.js): what they are about to do, and to whom. How they look: foes.js.
import { rgba, shade, ell, circ, line } from './units.js';
import { t as tr } from '../i18n.js';
const TAU = Math.PI * 2;
// Something coming under the ground: a ridge of thrown earth, open cracks at the front of it. (In the unit's own frame.)
export function drawMound(c, e, r, now, px, big = false) {
  const n = big ? 11 : 6;
  c.fillStyle = 'rgba(48,32,18,0.55)'; ell(c, -0.4 * r, 0, 1.5 * r, 0.75 * r); c.fill();
  for (let i = 0; i < n; i++) {
    const h = Math.abs(Math.sin(i * 12.99 + e.id) * 43758.5) % 1, k = big ? h : (i + (now * 2 + e.id * 0.3) % 1) / n, x = big ? Math.cos(i * 2.4) * r * h : (0.75 - 2.1 * k) * r, y = big ? Math.sin(i * 2.4) * r * h : (h - 0.5) * 1.1 * r;
    c.fillStyle = i % 2 ? 'rgba(134,98,58,0.95)' : 'rgba(98,70,40,0.95)'; circ(c, x, y + Math.sin(now * 18 + i) * px(0.5), r * (0.42 - (big ? 0.12 : 0.24 * k))); c.fill();
  }
  c.strokeStyle = 'rgba(26,16,8,0.9)'; c.lineWidth = Math.max(px(1.3), 0.05); for (const a of [-0.6, 0, 0.6]) line(c, 0.5 * r, a * 0.5 * r, (1.25 - Math.abs(a) * 0.3) * r, a * 1.1 * r);
}

// Over the units: the watcher's stare, the flyer's shield, names and health.
const ring = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
// The line a flyer is about to burn across the ground (its strafing run), brighter as it comes.
export function drawRun(ctx, e, t, now, px) {
  const L = e.runTo;
  if (!L || L.x0 === undefined || t > L.hit) return;
  const f = 0.45 + 0.35 * Math.sin(now * 16);
  ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(255,90,60,0.16)'; ctx.lineWidth = L.w * 1.6; ctx.beginPath(); ctx.moveTo(L.x0, L.y0); ctx.lineTo(L.x1, L.y1); ctx.stroke();
  ctx.strokeStyle = `rgba(255,130,80,${f})`; ctx.lineWidth = px(1.6); ctx.setLineDash([px(7), px(5)]); ctx.lineDashOffset = -now * px(40); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
}
export function drawRosterExtras(ctx, m, e, now, px, labels, scale, col) {
  const r = Math.max(e.r, px(e.kind === 'H' ? 10 : e.kind === 'M' ? 6.5 : 4.2)), d = e.nd;
  if (e.maxShield && e.shield > 0) { ctx.strokeStyle = `rgba(143,233,255,${0.35 + 0.5 * (e.shield / e.maxShield)})`; ctx.lineWidth = px(1.3); ring(ctx, e.x, e.y, r * 1.55); ctx.stroke(); }
  if (d.run) drawRun(ctx, e, m.t, now, px);
  if (d.lead) { ctx.strokeStyle = rgba(col, 0.28 + 0.14 * Math.sin(now * 3)); ctx.lineWidth = px(1.1); ctx.setLineDash([px(3), px(6)]); ring(ctx, e.x, e.y, d.lead.r); ctx.stroke(); ctx.setLineDash([]); }     // (how far its orders carry)
  if (e.ram) { ctx.strokeStyle = 'rgba(255,120,80,0.8)'; ctx.lineWidth = px(1.6); ctx.setLineDash([px(6), px(4)]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.ram.x, e.ram.y); ctx.stroke(); ctx.setLineDash([]); }
  if (e.smokeUntil > m.t) for (let i = 0; i < 5; i++) { const a = i * 1.257 + now * 0.3; ctx.fillStyle = 'rgba(190,192,196,0.34)'; ring(ctx, e.x + Math.cos(a) * r * 0.9, e.y + Math.sin(a) * r * 0.9, r * (1.1 + 0.15 * Math.sin(now * 2 + i))); ctx.fill(); }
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
