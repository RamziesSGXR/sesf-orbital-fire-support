// World-space drawing: stratagem markers, zones, placed assets, objectives, heavy-enemy telegraphs, points of interest,
// enemy breaches, UAV circles and Helldiver pings. (SEAF squads and the pelican are in squads.js.)
// Every function draws in world space (meters). px(n) converts screen pixels to meters at the current zoom.
import { drawRosterExtras, drawRun } from './roster.js';
import { jellyModel, drawJelly, drawJellyShadow, jellyFoot } from './jelly.js';
import { VIEW } from './view.js';
import { raise } from './relief.js';
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { STRATS } from '../data/strat.js';
import { seafTargets } from './squads.js';
import { TEAM_COLOR } from '../data/names.js';
import { drawPoiArt, drawNukeSite, drawCrash, drawPad, drawLootArt, drawOilSite, drawDome, drawDomeHit, drawHellbomb } from './sites.js';
import { pelicanBody, pelicanDetail } from './squads.js';
import { sentryArt } from './posts.js';
import { drawCarrier, carrierShadow, underCarrier } from './carrier.js';
import { drawVehicle, drawSuit, drawPack, drawDog } from './gear.js';
import { drawDamage, drawWreckCrater } from './sideart.js';

const TAU = Math.PI * 2;
const O = C.objective;

function ring(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function hpBar(ctx, x, y, w, h, f, col) {
  if (document.body.classList.contains('hide-ui')) return;     // (0.54) Hide UI: no health bars
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - w / 2, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), h);
}
function rgba(hex, a) {
  if (hex.startsWith('rgb')) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- zones: fire, gas, EMS, smoke ----------
// (0.53) The planetary defence gun: a round armoured base, a turret ring and a long barrel aimed up at the sky; while it charges,
// coils glow along the barrel; a shot is a column of light. (0.53.5) The mothership over it is the Illuminate's jellyfish
// (render/jelly.js), tipped toward the camera, its shadow across the city; it is drawn over everything else (drawGunSky), its
// shadow here on the ground. Every shot cracks it; it burns and falls when the last one lands.
let jellyAt = -1, jellyM = null;
function carrierView(m, o, now) {
  const sh = o.ship, fall = o.done ? Math.min(1, (m.t - (o.doneAt ?? m.t)) / 7) : 0;
  return fall >= 1 ? null : { x: sh.x + Math.sin(now * 0.07) * 6 - fall * 60, y: sh.y + fall * 46, ang: -0.16 + Math.sin(now * 0.05) * 0.02 - fall * 0.35, s: 0.8 * (1 - fall * 0.18), hits: o.shots, of: o.need, burn: o.done ? 0.5 + fall * 0.5 : 0, fall };
}
function shipView(m, o, now) {
  const sh = o.ship;
  if (!sh || sh.kind === 'carrier') return null;
  const fall = o.done ? Math.min(1, (m.t - (o.doneAt ?? m.t)) / 6) : 0;
  if (fall >= 1) return null;
  if (jellyAt !== now) { jellyAt = now; jellyM = jellyModel(now); }
  const s = 0.75, x = sh.x, y = sh.y - 60 + fall * 160;
  return { M: jellyM, fall, o: { x, y, s, th: 0.78 + fall * 0.45, yaw: now * 0.08 + fall * 2, t: now, cracks: o.shots, burn: o.done ? 0.4 + fall * 0.6 : 0 },
    shadow: { s, yaw: now * 0.08 + fall * 2, gx: x, gy: y + 150, A: 420 - fall * 300, lx: 0.45, lz: 0.25, alpha: 0.38 * (1 - fall) } };
}
// The mothership and the gun's shots at it: over every unit (it fades back while anyone is under it, so the fight there shows).
const RAISE_L = { wall: 0.56, live: true };     // (0.62.1) for what moves: its top painted every frame (relief.js)
export function drawGunSky(ctx, m, now, px) {
  for (const o of m.objectives) {
    if (o.type !== 'gun') continue;
    if (o.ship && o.ship.kind === 'carrier') {     // (0.64)
      const v = carrierView(m, o, now), sh = o.ship; if (!v) continue;
      const busy = m.alive.some((a) => !a.dead && underCarrier(v, a.x, a.y)) || m.enemies.some((e) => !e.dead && e.vis > 0 && underCarrier(v, e.x, e.y));
      const dt = Math.min(0.1, Math.max(0, now - (sh._fadeAt ?? now))); sh._fadeAt = now;
      sh._fade = (sh._fade ?? 1) + ((busy ? 0.4 : 0.96) - (sh._fade ?? 1)) * Math.min(1, dt * 4);
      drawCarrier(ctx, { ...v, alpha: sh._fade * (1 - v.fall * 0.9) }, now);
      if (m.t - o.gun.firedAt < 1.2) gunBolt(ctx, o.gun, [v.x, v.y], 1 - (m.t - o.gun.firedAt) / 1.2, px);
      continue;
    }
    const v = shipView(m, o, now);
    if (!v) continue;
    const sh = o.ship, f = jellyFoot(v.o);
    const under = (a) => { const dx = (a.x - f.x) / f.rx, dy = (a.y - f.y) / f.ry; return dx * dx + dy * dy < 1 || (Math.abs(a.x - f.tip[0]) < 50 && a.y > f.y && a.y < f.tip[1]); };
    const busy = m.alive.some((a) => !a.dead && under(a)) || m.enemies.some((e) => !e.dead && under(e));
    const dt = Math.min(0.1, Math.max(0, now - (sh._fadeAt ?? now))); sh._fadeAt = now;
    sh._fade = (sh._fade ?? 1) + ((busy ? 0.42 : 0.94) - (sh._fade ?? 1)) * Math.min(1, dt * 4);
    drawJelly(ctx, v.M, { ...v.o, alpha: sh._fade * (1 - v.fall * 0.85) });
    const g = o.gun, since = m.t - g.firedAt;
    if (since < 1.2) {
      gunBolt(ctx, g, f.tip, 1 - since / 1.2, px);
    }
  }
}
// one shot of the gun: a column of light from it to where it strikes (a: 1 fading to 0)
function gunBolt(ctx, g, tip, a, px) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(160,230,255,${a})`; ctx.lineWidth = px(10) * a + 2; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = px(3) * a + 1; ctx.stroke();
  const fr = 14 + 40 * a, gr = ctx.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], fr);
  gr.addColorStop(0, `rgba(255,240,255,${a})`); gr.addColorStop(1, 'rgba(200,150,255,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(tip[0], tip[1], fr, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(200,240,255,${0.5 * a})`; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + 10 * (1 - a), 0, TAU); ctx.fill();
  ctx.lineCap = 'butt';
}
function drawGun(ctx, m, o, now, px) {
  const g = o.gun;
  const v = shipView(m, o, now);
  if (o.ship && o.ship.kind === 'carrier') { const c = carrierView(m, o, now); if (c) carrierShadow(ctx, { ...c, x: c.x + 60 * (1 - c.fall), y: c.y + 120 * (1 - c.fall), alpha: 0.34 * (1 - c.fall) }); }
  if (v) drawJellyShadow(ctx, v.M, v.shadow);     // (the shadow on the ground, under everything)
  // the gun
  ctx.save(); ctx.translate(g.x, g.y);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(1.2, 1.2, g.r + 1.5, 0, TAU); ctx.fill();
  ctx.fillStyle = g.dead ? '#2a2a2a' : '#5b616a'; ctx.beginPath(); ctx.arc(0, 0, g.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffe600'; ctx.lineWidth = Math.max(0.3, px(1.6)); ctx.beginPath(); ctx.arc(0, 0, g.r - 1, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#3a3f46'; ctx.beginPath(); ctx.arc(0, 0, g.r * 0.6, 0, TAU); ctx.fill();
  ctx.rotate(g.aim);
  ctx.fillStyle = '#2b2f35'; ctx.fillRect(0, -1.6, g.r * 2.2, 3.2);
  if (!g.dead && o.state === 'fire') for (let k = 0; k < 5; k++) { const on = g.charge * 5 > k; ctx.fillStyle = on ? `rgba(120,220,255,${0.6 + 0.4 * Math.sin(now * 8 + k)})` : 'rgba(60,80,90,0.8)'; ctx.fillRect(g.r * 0.4 + k * g.r * 0.34, -2.2, g.r * 0.2, 4.4); }
  ctx.restore();
}
export function drawZones(ctx, m, now, px) {
  const t = m.t;
  for (const z of m.zones) {
    const left = z.until - t, fade = Math.min(1, left / 2.5), age = Math.min(1, (t - z.born) / 0.6);
    const a = fade * age;
    if (z.kind === 'fire' || z.kind === 'burner') {     // (0.64: a stone burner's is blue)
      const B = z.kind === 'burner', c0 = B ? '215,240,255' : '255,245,210', c1 = B ? '70,150,255' : '255,170,60', c2 = B ? '30,60,255' : '255,90,0', c3 = B ? '190,225,255' : '255,235,170';
      const g = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r);
      g.addColorStop(0, `rgba(${c0},${0.55 * a})`); g.addColorStop(0.6, `rgba(${c1},${0.32 * a})`); g.addColorStop(1, `rgba(${c2},0)`);
      ctx.fillStyle = g; ring(ctx, z.x, z.y, z.r); ctx.fill();
      for (let i = 0; i < 7; i++) {
        const ang = i * 2.4 + z.x, d = (0.2 + 0.7 * ((i * 0.37 + 0.13) % 1)) * z.r, fl = 0.5 + 0.5 * Math.sin(now * 11 + i * 3);
        ctx.fillStyle = `rgba(${c3},${0.5 * a * fl})`;
        ring(ctx, z.x + Math.cos(ang) * d, z.y + Math.sin(ang) * d, Math.max(1, z.r * 0.1 * (0.6 + fl))); ctx.fill();
      }
    } else if (z.kind === 'gas') {
      ctx.fillStyle = `rgba(190,255,120,${0.14 * a})`; ring(ctx, z.x, z.y, z.r); ctx.fill();
      ctx.strokeStyle = `rgba(200,255,140,${0.55 * a})`; ctx.lineWidth = px(1.4); ctx.setLineDash([px(3), px(4)]); ctx.lineDashOffset = -now * px(8);
      ring(ctx, z.x, z.y, z.r); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      for (let i = 0; i < 5; i++) {
        const ang = now * 0.5 + i * 1.26, d = z.r * (0.25 + 0.5 * ((i * 0.31) % 1));
        ctx.fillStyle = `rgba(210,255,150,${0.18 * a})`; ring(ctx, z.x + Math.cos(ang) * d, z.y + Math.sin(ang) * d, z.r * 0.22); ctx.fill();
      }
    } else if (z.kind === 'ems') {
      const pulse = 0.5 + 0.5 * Math.sin(now * 9);
      ctx.fillStyle = `rgba(150,200,255,${0.1 * a})`; ring(ctx, z.x, z.y, z.r); ctx.fill();
      ctx.strokeStyle = `rgba(190,225,255,${(0.4 + 0.4 * pulse) * a})`; ctx.lineWidth = px(1.6); ring(ctx, z.x, z.y, z.r); ctx.stroke();
      ctx.lineWidth = px(1); ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const ang = now * 3 + k * 1.57; let x = z.x, y = z.y;
        ctx.moveTo(x, y);
        for (let s = 1; s <= 4; s++) { const d = (s / 4) * z.r * 0.9, j = Math.sin(now * 40 + k * 7 + s * 5) * z.r * 0.1; x = z.x + Math.cos(ang) * d - Math.sin(ang) * j; y = z.y + Math.sin(ang) * d + Math.cos(ang) * j; ctx.lineTo(x, y); }
      }
      ctx.stroke();
    } else if (z.kind === 'smoke') {
      const g = ctx.createRadialGradient(z.x, z.y, z.r * 0.2, z.x, z.y, z.r);
      g.addColorStop(0, `rgba(135,150,142,${0.62 * a})`); g.addColorStop(0.75, `rgba(120,135,128,${0.4 * a})`); g.addColorStop(1, 'rgba(110,125,118,0)');
      ctx.fillStyle = g; ring(ctx, z.x, z.y, z.r); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const ang = now * 0.12 + i * 1.05, d = z.r * (0.2 + 0.45 * ((i * 0.29) % 1));
        ctx.fillStyle = `rgba(90,105,98,${0.28 * a})`; ring(ctx, z.x + Math.cos(ang) * d, z.y + Math.sin(ang) * d, z.r * 0.3); ctx.fill();
      }
    }
  }
}

// ---------- strike footprints: which strip of ground a line strike will hit, and which way the aircraft comes from ----------
// A bomb or strafing line: a corridor with chevrons marching in the direction of the run.
function drawCorridor(ctx, mk, mx, my, now, px, col, pulse) {
  const ux = mk.ux, uy = mk.uy, nx = -uy, ny = ux, W = Math.max(mk.rad, px(5)), L = mk.len / 2 + W * 0.6;
  const ax = mx - ux * L, ay = my - uy * L, bx = mx + ux * L, by = my + uy * L;
  ctx.beginPath();
  ctx.moveTo(ax + nx * W, ay + ny * W); ctx.lineTo(bx + nx * W, by + ny * W); ctx.lineTo(bx - nx * W, by - ny * W); ctx.lineTo(ax - nx * W, ay - ny * W); ctx.closePath();
  ctx.fillStyle = `rgba(${col},${0.07 + 0.05 * pulse})`; ctx.fill();
  ctx.strokeStyle = `rgba(${col},${0.55 + pulse * 0.35})`; ctx.lineWidth = px(1.6); ctx.setLineDash([px(7), px(5)]); ctx.lineDashOffset = -now * px(12); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  // chevrons point along the run
  const n = Math.max(3, Math.round((2 * L) / Math.max(px(14), W * 1.6))), ph = (now * 0.9) % 1, cs = Math.max(W * 0.55, px(4));
  ctx.strokeStyle = `rgba(${col},0.85)`; ctx.lineWidth = px(1.8);
  for (let i = 0; i < n; i++) {
    const s = -L + ((i + ph) / n) * 2 * L, cx = mx + ux * s, cy = my + uy * s, f = Math.sin(((i + ph) / n) * Math.PI);
    ctx.globalAlpha = 0.25 + 0.75 * f;
    ctx.beginPath(); ctx.moveTo(cx - ux * cs + nx * cs, cy - uy * cs + ny * cs); ctx.lineTo(cx + ux * cs * 0.4, cy + uy * cs * 0.4); ctx.lineTo(cx - ux * cs - nx * cs, cy - uy * cs - ny * cs); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // bars at the start and the end of the strip
  ctx.lineWidth = px(2.4); ctx.strokeStyle = `rgba(${col},0.95)`;
  ctx.beginPath(); ctx.moveTo(ax + nx * W * 1.25, ay + ny * W * 1.25); ctx.lineTo(ax - nx * W * 1.25, ay - ny * W * 1.25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + nx * W * 1.25, by + ny * W * 1.25); ctx.lineTo(bx - nx * W * 1.25, by - ny * W * 1.25); ctx.stroke();
}
// The aircraft's approach: a long dashed lane with arrowheads from the side it comes from, ending at the footprint.
function drawApproach(ctx, mk, mx, my, now, px, col, ext, active) {
  const ux = mk.ux, uy = mk.uy, nx = -uy, ny = ux, far = ext + Math.max(px(70), 44), near = ext + px(4);
  const x0 = mx - ux * far, y0 = my - uy * far, x1 = mx - ux * near, y1 = my - uy * near;
  ctx.strokeStyle = `rgba(${col},${active ? 0.55 : 0.3})`; ctx.lineWidth = px(1.5); ctx.setLineDash([px(3), px(6)]); ctx.lineDashOffset = -now * px(14);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  const n = 3, ph = (now * 0.7) % 1, hs = Math.max(px(6), 5);
  ctx.fillStyle = `rgba(${col},0.9)`;
  for (let i = 0; i < n; i++) {
    const f = (i + ph) / n, cx = x0 + (x1 - x0) * f, cy = y0 + (y1 - y0) * f;
    ctx.globalAlpha = 0.3 + 0.7 * f;
    ctx.beginPath(); ctx.moveTo(cx + ux * hs, cy + uy * hs); ctx.lineTo(cx - ux * hs * 0.7 + nx * hs * 0.8, cy - uy * hs * 0.7 + ny * hs * 0.8); ctx.lineTo(cx - ux * hs * 0.7 - nx * hs * 0.8, cy - uy * hs * 0.7 - ny * hs * 0.8); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The stratagem beacon a Helldiver throws: a light on the ground with a column above it.
function hexRgb(hex) { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; }
function beacon(ctx, x, y, now, px, col) {
  const pulse = 0.5 + 0.5 * Math.sin(now * 9);
  ctx.strokeStyle = `rgba(${col},0.55)`; ctx.lineWidth = px(2.4);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - Math.max(30, px(70))); ctx.stroke();
  ctx.fillStyle = `rgba(${col},${0.6 + 0.4 * pulse})`; ring(ctx, x, y, Math.max(1.2, px(3.5))); ctx.fill();
  ctx.strokeStyle = `rgba(${col},${0.8 * (1 - ((now * 1.5) % 1))})`; ctx.lineWidth = px(1.4); ring(ctx, x, y, Math.max(3, px(6)) * (1 + ((now * 1.5) % 1) * 2)); ctx.stroke();
}

// (0.26) A call that is not the player's (the Helldivers' stratagems, a SEAF leader's radio strike): no strike circle, only the
// red stratagem beacon where it was thrown (a glowing dot and its beam) and a call-out with what is coming.
const RED = '255,48,36';
function redBeacon(ctx, x, y, now, px, scale, live) {
  const pulse = 0.5 + 0.5 * Math.sin(now * 10), h = Math.max(px(38), 3);      // (a short beam: the same height on screen at any zoom)
  const g = ctx.createLinearGradient(x, y, x, y - h);
  g.addColorStop(0, `rgba(${RED},${live ? 0.75 : 0.35})`); g.addColorStop(1, `rgba(${RED},0)`);
  ctx.strokeStyle = g; ctx.lineWidth = Math.max(px(2.6), 0.6);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  const r = Math.max(1, px(3.4)), glow = r * (2.6 + 1.2 * pulse);
  const gl = ctx.createRadialGradient(x, y, 0, x, y, glow);
  gl.addColorStop(0, `rgba(${RED},${live ? 0.55 : 0.25})`); gl.addColorStop(1, `rgba(${RED},0)`);
  ctx.fillStyle = gl; ring(ctx, x, y, glow); ctx.fill();
  ctx.fillStyle = `rgba(255,${live ? 70 + 60 * pulse : 70},${live ? 50 + 40 * pulse : 50},1)`; ring(ctx, x, y, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,220,0.9)'; ring(ctx, x, y, r * 0.4); ctx.fill();
  return h * scale;
}
function callout(labels, x, y, lift, text) { labels.push({ x, y, dy: -lift - 8, text, col: '#ff5a4a', pri: 2 }); }

// ---------- markers: stratagem calls, pods, rail / barrage / laser / nuke warnings ----------
export function drawMarkers(ctx, m, now, px, labels, scale, outlines = true) {
  const t = m.t;
  for (const mk of m.markers) {
    let mx = mk.x, my = mk.y;
    if (mk.lock && !mk.lock.dead) { mx = mk.lock.x; my = mk.lock.y; }
    const pulse = 0.5 + 0.5 * Math.sin(now * 12);
    if (mk.type === 'strat' && mk.by !== 'player') {
      // (0.26) the beacon stays where it landed (a locked strike's beacon rides on its target)
      const left = Math.max(0, (mk.impact ?? mk.end) - t), name = String(mk.id || '').toUpperCase();
      const lift = redBeacon(ctx, mx, my, now, px, scale, left > 0);
      callout(labels, mx, my, lift, left > 0 ? `${name} ${left.toFixed(0)}S` : name);
      continue;
    }
    if (mk.type === 'pod' && !mk.util) {
      // (0.26) a Helldiver's drop: the red beacon, the pod coming down on it, and a call-out
      const f = Math.max(0, Math.min(1, (mk.end - t) / (mk.end - mk.start)));
      const lift = redBeacon(ctx, mx, my, now, px, scale, true);
      ctx.strokeStyle = `rgba(${RED},0.8)`; ctx.lineWidth = px(2); ctx.beginPath(); ctx.moveTo(mx, my - 120 * f); ctx.lineTo(mx, my - 120 * f + Math.max(6, px(16))); ctx.stroke();
      ctx.fillStyle = '#ff5a4a'; ctx.fillRect(mx - px(3), my - 120 * f - px(3), px(6), px(6));
      callout(labels, mx, my, lift, `${(STRATS[mk.id]?.name || tr('lab.supplyDrop')).toUpperCase()} ${Math.max(0, mk.end - t).toFixed(0)}S`);
      continue;
    }
    if (mk.type === 'strat') {
      const first = mk.impact ?? mk.end, left = Math.max(0, first - t);
      // a Helldiver's call is in his group's colour; the player's own strikes in yellow
      const tc = mk.team >= 0 ? TEAM_COLOR[mk.team] : null;
      const col = left > 0 ? (tc ? hexRgb(tc) : '255,230,0') : '255,170,40';
      if (tc && left > 0) beacon(ctx, mx, my, now, px, col);
      const corridor = (mk.pat === 'line' || mk.pat === 'walk') && mk.ux !== undefined;
      // (0.61.4) the player's own strikes (the ship's and the Eagles') always show where they will land; only these reach here
      const own = outlines || mk.by === 'player' || mk.by === undefined;
      if (!own) { /* (0.58) where it will land is not drawn: the blast is what shows */ }
      else if (corridor) drawCorridor(ctx, mk, mx, my, now, px, col, pulse);
      else {
        ctx.strokeStyle = `rgba(${col},${0.5 + pulse * 0.4})`; ctx.lineWidth = px(1.8);
        ctx.setLineDash([px(6), px(5)]); ctx.lineDashOffset = -now * px(10);
        ring(ctx, mx, my, Math.max(mk.r, px(8))); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = `rgba(${col},0.05)`; ring(ctx, mx, my, Math.max(mk.r, px(8))); ctx.fill();
      }
      if (own && mk.fly && mk.ux !== undefined) drawApproach(ctx, mk, mx, my, now, px, col, corridor ? mk.len / 2 + mk.rad : Math.max(mk.r, px(8)), left > 0);
      ctx.fillStyle = `rgba(${col},0.95)`; ctx.beginPath(); ctx.moveTo(mx, my - px(5)); ctx.lineTo(mx + px(4), my + px(3)); ctx.lineTo(mx - px(4), my + px(3)); ctx.closePath(); ctx.fill();
      labels.push({ x: mx, y: my, dy: -Math.max(mk.r * scale, 8) - 6, text: left > 0 ? `${mk.id.toUpperCase()} ${left.toFixed(0)}S` : mk.id.toUpperCase(), col: '#ffe600' , pri: 2, own: true });
    } else if (mk.type === 'pod') {
      const total = mk.end - mk.start, f = Math.max(0, Math.min(1, (mk.end - t) / total));
      if (mk.team >= 0) beacon(ctx, mx, my, now, px, hexRgb(TEAM_COLOR[mk.team]));
      if (mk.util) {      // a ship utility on its way down: a blue ring the size of what it will cover
        ctx.strokeStyle = 'rgba(127,216,255,0.9)'; ctx.fillStyle = 'rgba(127,216,255,0.08)'; ctx.lineWidth = px(2); ctx.setLineDash([px(6), px(5)]); ctx.lineDashOffset = -now * px(10);
        ring(ctx, mx, my, mk.r); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;     // (0.61.4: the player's own, always shown)
        ctx.lineWidth = px(2.5); ctx.beginPath(); ctx.moveTo(mx, my - 120 * f); ctx.lineTo(mx, my - 4); ctx.stroke();
        ctx.fillStyle = '#7fd8ff'; ctx.fillRect(mx - px(3), my - 120 * f - px(3), px(6), px(6));
        labels.push({ x: mx, y: my, dy: mk.r * scale + 14, text: `${(STRATS[mk.id]?.name || tr('lab.utility')).toUpperCase()} ${Math.max(0, mk.end - t).toFixed(1)}S`, col: '#7fd8ff', pri: 2, own: true });
        continue;
      }
      ctx.strokeStyle = '#ffe600'; ctx.lineWidth = px(2); ctx.setLineDash([px(4), px(4)]);
      ring(ctx, mx, my, mk.r + 3); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = px(2.5); ctx.beginPath(); ctx.moveTo(mx, my - 120 * f); ctx.lineTo(mx, my - 4); ctx.stroke();
      ctx.fillStyle = '#ffe600'; ctx.fillRect(mx - px(3), my - 120 * f - px(3), px(6), px(6));
      labels.push({ x: mx, y: my, dy: 22, text: (STRATS[mk.id]?.name || tr('lab.supplyDrop')).toUpperCase(), col: '#ffe600' , pri: 1 });
    } else if (mk.type === 'bridge') {
      // (0.22) a light bridge coming down from the ship: its span, dashed, filling in as it comes
      const sp = mk.span, f = Math.max(0, Math.min(1, (t - mk.start) / (mk.end - mk.start)));
      ctx.strokeStyle = `rgba(127,216,255,${0.45 + 0.4 * pulse})`; ctx.lineWidth = Math.max(px(3), 6); ctx.setLineDash([px(8), px(6)]); ctx.lineDashOffset = -now * px(12);
      ctx.beginPath(); ctx.moveTo(sp.x1, sp.y1); ctx.lineTo(sp.x2, sp.y2); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      ctx.strokeStyle = 'rgba(200,240,255,0.9)'; ctx.lineWidth = Math.max(px(2), 3);
      ctx.beginPath(); ctx.moveTo(sp.x1, sp.y1); ctx.lineTo(sp.x1 + (sp.x2 - sp.x1) * f, sp.y1 + (sp.y2 - sp.y1) * f); ctx.stroke();
      labels.push({ x: mx, y: my, dy: -14, text: tr('lab.bridgeIn', { n: Math.max(0, mk.end - t).toFixed(0) }), col: '#7fd8ff', pri: 2 });
    } else if (mk.type === 'nuke') {
      const left = Math.max(0, mk.end - t);
      ctx.strokeStyle = `rgba(255,60,40,${0.55 + pulse * 0.45})`; ctx.lineWidth = px(2.5); ctx.setLineDash([px(10), px(7)]); ctx.lineDashOffset = -now * px(16);
      ring(ctx, mx, my, mk.r); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      ctx.fillStyle = `rgba(255,60,40,${0.05 + 0.05 * pulse})`; ring(ctx, mx, my, mk.r); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.7})`; ctx.lineWidth = px(1.5); ring(ctx, mx, my, mk.r * (0.15 + 0.85 * (1 - left / (mk.end - mk.start)))); ctx.stroke();
      labels.push({ x: mx, y: my, dy: -8, text: tr('lab.nukeIn', { n: left.toFixed(0) }), col: '#ff6a4a' , pri: 3 });
    } else {
      ctx.strokeStyle = `rgba(255,70,70,${0.55 + pulse * 0.4})`; ctx.lineWidth = px(2);
      ctx.setLineDash([px(6), px(5)]);
      ring(ctx, mx, my, mk.type === 'rail' ? Math.max(5, px(14)) : mk.r); ctx.stroke(); ctx.setLineDash([]);
      if (mk.type === 'rail') {
        const p = Math.min(1, (t - mk.start) / (mk.end - mk.start));
        ring(ctx, mx, my, Math.max(5, px(14)) * (1.6 - 0.6 * p)); ctx.stroke();
      }
    }
  }
}

// ---------- objectives ----------
export function drawObjectives(ctx, m, now, px, labels, scale, pal) {
  const pulse = 0.5 + 0.5 * Math.sin(now * 4);
  for (const o of m.objectives) {
    const active = !o.done && o === m.objectives.find((q) => !q.done);
    const col = o.done ? 'rgba(125,255,155,0.55)' : active ? '#ffe600' : 'rgba(255,230,0,0.45)';
    if (o.type === 'nuke') {
      const r = o.r;
      raise(ctx, o, o.x, o.y, o.r * 1.5 + 6, 2.2, (c) => drawNukeSite(c, o, now, px), RAISE_L);
      // (0.62.25) no ring round the site and no trefoil beside it: the pad is the mark. Armed, the ground it will take pulses red.
      if (o.state === 'armed') { ctx.strokeStyle = `rgba(255,70,50,${0.5 + 0.5 * pulse})`; ctx.lineWidth = px(2.2); ring(ctx, o.x, o.y, r); ctx.stroke(); }
      if (!o.done && (o.state === 'hold' || o.state === 'armed')) {
        const f = o.state === 'armed' ? 1 : o.holdT / O.nuke.holdSec;
        ctx.strokeStyle = o.state === 'armed' ? '#ff5a3a' : '#7dff9b'; ctx.lineWidth = px(4);
        ctx.beginPath(); ctx.arc(o.x, o.y, r + px(6), -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke();
      }
      const txt = o.done ? tr('hud.w.launched') : o.state === 'armed' ? tr('lab.armedIn', { n: Math.max(0, Math.ceil(o.armedAt + O.nuke.armedSec - m.t)) }) : o.state === 'inbound' ? tr('lab.inbound') : o.state === 'hold' ? tr('lab.holdFor', { n: Math.max(0, Math.ceil(O.nuke.holdSec - o.holdT)) }) : tr('lab.launchSite');
      labels.push({ x: o.x, y: o.y, dy: -Math.max(r * scale, 12) - 6, text: txt, col: o.state === 'armed' ? '#ff6a4a' : o.done ? '#7dff9b' : '#ffe600' , pri: 2 });
    } else if (o.type === 'vip') {
      const v = o.vip;
      raise(ctx, o, o.x, o.y, 14, 1.3, (c) => drawCrash(c, o.x, o.y, (o.x * 7 + o.y) | 0, now, px), RAISE_L);
      drawPad(ctx, o.dx, o.dy, o.state === 'carry' || o.state === 'deliver', now, px);
      if (!o.done) {
        // crash site (until picked up) and the pickup point
        if (v.state !== 'carried') {
          ctx.strokeStyle = col; ctx.lineWidth = px(1.6); ctx.setLineDash([px(5), px(5)]); ring(ctx, v.x, v.y, O.vip.pickR); ctx.stroke(); ctx.setLineDash([]);
          if (o.state === 'pick') { ctx.strokeStyle = '#7dff9b'; ctx.lineWidth = px(4); ctx.beginPath(); ctx.arc(v.x, v.y, O.vip.pickR + px(5), -Math.PI / 2, -Math.PI / 2 + TAU * (o.pickT / O.vip.pickSec)); ctx.stroke(); }
        }
        const dcol = o.state === 'carry' || o.state === 'deliver' ? '#ffe600' : 'rgba(255,230,0,0.4)';
        ctx.strokeStyle = dcol; ctx.lineWidth = px(1.8); ctx.setLineDash([px(8), px(6)]); ctx.lineDashOffset = -now * px(6); ring(ctx, o.dx, o.dy, O.vip.dropR); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = dcol; ctx.beginPath(); ctx.moveTo(o.dx - px(7), o.dy + px(5)); ctx.lineTo(o.dx + px(7), o.dy + px(5)); ctx.lineTo(o.dx, o.dy - px(7)); ctx.closePath(); ctx.fill();
        if (o.state === 'deliver') { ctx.strokeStyle = '#7dff9b'; ctx.lineWidth = px(4); ctx.beginPath(); ctx.arc(o.dx, o.dy, O.vip.dropR + px(6), -Math.PI / 2, -Math.PI / 2 + TAU * (o.delT / O.vip.deliverSec)); ctx.stroke(); }
        labels.push({ x: o.dx, y: o.dy, dy: -Math.max(O.vip.dropR * scale, 12) - 6, text: o.state === 'deliver' ? tr('lab.shuttleIn', { n: Math.max(0, Math.ceil(O.vip.deliverSec - o.delT)) }) : tr('lab.pickupPoint'), col: dcol , pri: 2 });
      }
      // The VIP
      const vr = Math.max(3.4, px(5));
      ctx.fillStyle = v.state === 'safe' ? '#7dff9b' : '#fff'; ctx.strokeStyle = '#ffe600'; ctx.lineWidth = px(1.6);
      ctx.beginPath(); ctx.moveTo(v.x, v.y - vr * 1.4); ctx.lineTo(v.x + vr, v.y); ctx.lineTo(v.x, v.y + vr * 1.4); ctx.lineTo(v.x - vr, v.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!o.done) labels.push({ x: v.x, y: v.y, dy: v.state === 'carried' ? -16 : -Math.max(O.vip.pickR * scale, 12) - 6, text: v.state === 'carried' || (v.state === 'down' && o.state !== 'travel') ? tr('lab.vip') : tr('lab.crash'), col: '#ffe600' , pri: 2 });
    } else if (o.type === 'fortress' && !o.done) {
      labels.push({ x: o.x, y: o.y, dy: -o.base.r * scale - 20, text: tr('lab.citadelOf', { base: m.faction.baseName }).toUpperCase(), col: pal.enemy , pri: 2 });
      const hb = m.hellbomb;
      if (hb && hb.o === o) {
        drawHellbomb(ctx, hb, O.hellbomb, now, px, m.t);
        if (hb.state === 'landed') labels.push({ x: hb.x, y: hb.y, dy: -14, text: tr('lab.hbArm'), col: '#7dff9b', pri: 3 });
        if (hb.state === 'armed') labels.push({ x: hb.x, y: hb.y, dy: -14, text: tr('lab.hbRun', { n: Math.max(0, Math.ceil(hb.fuseAt - m.t)) }), col: '#ff6a4a', pri: 3 });
      }
    } else if (o.type === 'gun') {
      drawGun(ctx, m, o, now, px);
      ctx.strokeStyle = col; ctx.lineWidth = px(active ? 2.2 : 1.4);
      ctx.setLineDash([px(8), px(6)]); ctx.lineDashOffset = -now * px(8); ring(ctx, o.x, o.y, o.r); if (!VIEW.quiet) ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      const g = o.gun;
      if (!o.done && o.state === 'fire') { ctx.strokeStyle = '#7de0ff'; ctx.lineWidth = px(4); ctx.beginPath(); ctx.arc(o.x, o.y, o.r + px(6), -Math.PI / 2, -Math.PI / 2 + TAU * g.charge); ctx.stroke(); }
      if (g.hp < g.maxHp && !g.dead && !document.body.classList.contains('hide-ui')) { const w = Math.max(14, px(40)), f = Math.max(0, g.hp / g.maxHp); ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(o.x - w / 2, o.y + o.r + px(10), w, px(4)); ctx.fillStyle = f > 0.4 ? '#7dff9b' : '#ff4a4a'; ctx.fillRect(o.x - w / 2, o.y + o.r + px(10), w * f, px(4)); }
      const txt = o.done ? tr('lab.gunDone') : o.state === 'fire' ? tr('lab.gunFire', { n: o.shots + 1, of: o.need, p: Math.round(g.charge * 100) }) : tr('lab.gun');
      labels.push({ x: o.x, y: o.y, dy: -Math.max(o.r * scale, 12) - 6, text: txt, col: o.done ? '#7dff9b' : g.hp < g.maxHp * 0.4 ? '#ff6a4a' : '#ffe600', pri: 2 });
    } else if (o.type === 'oil') {
      raise(ctx, o, o.x, o.y, o.r * 1.5 + 6, 2.4, (c) => drawOilSite(c, o, now, px), RAISE_L);
      ctx.strokeStyle = col; ctx.lineWidth = px(active ? 2.2 : 1.4);
      ctx.setLineDash([px(8), px(6)]); ctx.lineDashOffset = -now * px(8); ring(ctx, o.x, o.y, o.r); if (!VIEW.quiet) ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      if (!o.done && o.state !== 'travel' && o.state !== 'setup') {
        ctx.strokeStyle = o.onPump ? '#ff6a4a' : '#7dff9b'; ctx.lineWidth = px(4);
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r + px(6), -Math.PI / 2, -Math.PI / 2 + TAU * (o.state === 'load' ? 1 : o.fill)); ctx.stroke();
      }
      // the pelican coming for the tank: in, down on the pad, away
      if (o.pel) {
        const K = O.oil, k = m.t - o.pel.at, sx = o.px - 140, sy = o.py - 90;
        let x = o.px, y = o.py, alt = 0;
        if (o.pel.state === 'in') { const u = Math.min(1, k / K.inSec), e = 1 - (1 - u) * (1 - u); x = sx + (o.px - sx) * e; y = sy + (o.py - sy) * e; alt = 1 - e; }
        else if (o.pel.state === 'out') { const u = Math.min(1, k / K.outSec), e = u * u; x = o.px + 160 * e; y = o.py - 110 * e; alt = e; }
        const s = 14 * (1 + 0.3 * alt), off = 4 + alt * 26, ang = Math.atan2(o.py - sy, o.px - sx);
        ctx.fillStyle = 'rgba(0,0,0,0.38)'; pelicanBody(ctx, x + off * 1.05, y + off * 0.76, ang, s * 0.92); ctx.fill();
        pelicanDetail(ctx, x, y, ang, s, now, 1, 1, null);
        pelicanBody(ctx, x, y, ang, s); ctx.fillStyle = '#d8e8f2'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = px(2); ctx.stroke();
        pelicanDetail(ctx, x, y, ang, s, now, 0, 1, null);
      }
      const K = O.oil;
      const txt = o.done ? tr('lab.oilDone') : o.state === 'load' ? tr('lab.oilLoad', { n: o.trips + 1, of: K.trips }) : o.state === 'pump' ? tr('lab.oilPump', { p: Math.round(o.fill * 100), n: o.trips + 1, of: K.trips }) : tr('lab.oil');
      labels.push({ x: o.x, y: o.y, dy: -Math.max(o.r * scale, 12) - 6, text: txt, col: o.onPump ? '#ff6a4a' : o.done ? '#7dff9b' : '#ffe600', pri: 2 });
    } else if (o.type === 'dome') {
      drawDome(ctx, o, pal.enemy, now, px);
      drawDomeHit(ctx, o.dome, m.t, px);
      if (!o.done) labels.push({ x: o.x, y: o.y, dy: -o.dome.r * scale - 8, text: o.dome.up ? tr('lab.domeUp', { n: o.nodes.filter((b) => !b.destroyed).length }) : tr('lab.domeDown', { n: o.bases.filter((b) => !b.destroyed).length }), col: o.dome.up ? '#a9dcff' : '#ffe600', pri: 2 });
    }
  }
}

// ---------- placed assets and what the Helldivers carry ----------
export function drawAssets(ctx, m, now, px, labels, scale, pal) {
  const t = m.t, ac = pal.ally;
  for (const s of m.assets) {
    if (s.dead) continue;
    const hit = t - s.hurtAt < 0.12;
    if (s.kind === 'turret') {
      let r = 0; raise(ctx, s, s.x, s.y, Math.max(5, px(22)), 1.1, (c) => { r = sentryArt(c, s, now, px, hit, ac); s._r = r; }, { wall: 0.56, live: true, sig: Math.round((s.face || 0) * 12) * 2 + (hit ? 1 : 0) + (s.manned ? 1000 : 0) + (s.p.heat ? Math.round((s.hot ? 1 : s.heat || 0) * 8) * 2000 : 0) }); r = r || s._r || Math.max(2, px(8));
      const f = s.hp / s.maxHp;
      if (f < 0.999) hpBar(ctx, s.x, s.y + r * 2 + px(2), r * 2.6, px(2.4), f, f > 0.35 ? '#7dff9b' : '#ff4a4a');
      labels.push({ x: s.x, y: s.y, dy: -r * 1.8 * scale - 8, text: tr(`strat.${s.sid}.tag`), col: ac , pri: 0 });
    } else if (s.kind === 'mines') {
      ctx.strokeStyle = s.d && s.d.gas ? 'rgba(190,255,120,0.75)' : s.d && s.d.fire ? 'rgba(255,160,70,0.75)' : s.d && s.d.heavyOnly ? 'rgba(255,230,0,0.75)' : 'rgba(61,169,255,0.55)'; ctx.lineWidth = px(1);     // (0.65: its colour says which mine)
      for (const mn of s.mines) {
        if (mn.dead) continue;
        const r = Math.max(0.9, px(2));
        ctx.beginPath(); ctx.moveTo(mn.x - r, mn.y - r); ctx.lineTo(mn.x + r, mn.y + r); ctx.moveTo(mn.x + r, mn.y - r); ctx.lineTo(mn.x - r, mn.y + r); ctx.stroke();
      }
    } else if (s.kind === 'shield') {
      const f = Math.max(0, s.shield / s.maxShield);
      ctx.fillStyle = `rgba(120,200,255,${(0.05 + 0.1 * f) + (hit ? 0.12 : 0)})`; ring(ctx, s.x, s.y, s.r); ctx.fill();
      ctx.strokeStyle = `rgba(170,225,255,${0.35 + 0.5 * f})`; ctx.lineWidth = px(1.6); ring(ctx, s.x, s.y, s.r); ctx.stroke();
      const r = Math.max(2.4, px(4)); ctx.fillStyle = '#bfe4ff'; ring(ctx, s.x, s.y, r); ctx.fill();
      hpBar(ctx, s.x, s.y + s.r + px(3), s.r * 1.2, px(3), f, '#8fd0ff');
    } else if (s.kind === 'dog') {
      drawDog(ctx, s, now, px, hit, ac);
    } else if (s.kind === 'vehicle') {
      const L = drawVehicle(ctx, s, now, px, hit, ac) * 2;
      hpBar(ctx, s.x, s.y + L * 0.5 + 2, L * 1.2, px(3), s.hp / s.maxHp, s.hp > s.maxHp * 0.3 ? '#7dff9b' : '#ff4a4a');
      labels.push({ x: s.x, y: s.y, dy: -L * 0.5 * scale - 12, text: s.wreck ? tr('lab.burning') : tr('lab.vehicle', { name: String(s.name).toUpperCase(), n: s.seats.length }), col: ac , pri: 0 });
    }
  }
  // Support weapons and exosuits on the Helldivers
  for (const a of m.hdAlive) {
    if (a.mounted) continue;
    const r = Math.max(4, px(4.5));
    if (a.mech && a.mech.hp > 0) {
      const mc = a.mech, R = drawSuit(ctx, a, now, px, t - a.hurtAt < 0.12, '#ffb020');
      hpBar(ctx, a.x, a.y + R + px(2), R * 2.4, px(3), mc.hp / mc.maxHp, '#7dff9b');
      hpBar(ctx, a.x, a.y + R + px(6), R * 2.4, px(2), mc.gat / mc.gatMax, '#ffe600');
      if (mc.rktMax) hpBar(ctx, a.x, a.y + R + px(9), R * 2.4, px(2), mc.rkt / mc.rktMax, '#ff7a4a');
      labels.push({ x: a.x, y: a.y, dy: -R * scale - 6, text: (STRATS[mc.id]?.name || tr('lab.exosuit')).toUpperCase(), col: '#ffb020' , pri: 0 });
    } else if (a.sw) {
      ctx.strokeStyle = '#ffe600'; ctx.lineWidth = px(1.4);
      ctx.beginPath(); ctx.moveTo(a.x - r * 0.3, a.y + r * 0.4); ctx.lineTo(a.x + r * 2.2, a.y - r * 0.8); ctx.stroke();
      const hotW = !!a.sw.heat && (a.sw.hot || 0) > 0, f = a.sw.heat ? 1 - (a.sw.hot || 0) : a.sw.left / a.sw.ammo;     // (0.64: for a laser, how cool it is)
      ctx.strokeStyle = hotW && a.sw.cooling ? '#ff4a4a' : f > 0.25 ? '#ffe600' : '#ff4a4a'; ctx.lineWidth = px(2);
      ctx.beginPath(); ctx.arc(a.x, a.y, r * 2.1, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, f)); ctx.stroke();
    }
    if (a.pack && !(a.mech && a.mech.hp > 0)) drawPack(ctx, m, a, now, px);     // (0.64)
    if (a.sw && a.sw.flag) {     // (0.64) the flag, flying
      const h = Math.max(4, px(11)); ctx.strokeStyle = '#d8e3dc'; ctx.lineWidth = px(1.4); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, a.y - h); ctx.stroke();
      ctx.fillStyle = '#ffe600'; ctx.beginPath(); ctx.moveTo(a.x, a.y - h); for (let k = 1; k <= 5; k++) ctx.lineTo(a.x + k * h * 0.17, a.y - h + Math.sin(now * 6 + k) * h * 0.05); for (let k = 5; k >= 0; k--) ctx.lineTo(a.x + k * h * 0.17, a.y - h * 0.55 + Math.sin(now * 6 + k) * h * 0.05); ctx.closePath(); ctx.fill();
    }
    if (a.hp < a.maxHp) hpBar(ctx, a.x, a.y - r * 2.4, r * 2.6, px(2.4), a.hp / a.maxHp, a.hp > a.maxHp * 0.35 ? '#7dff9b' : '#ff4a4a');
    // a stim: a green pulse while the speed boost lasts, and a rising plus while it heals
    if (t < a.stimUntil) {
      const f = (a.stimUntil - t) / C.hd.stimBoostSec;
      ctx.strokeStyle = `rgba(125,255,155,${0.3 + 0.5 * f})`; ctx.lineWidth = px(1.4);
      ring(ctx, a.x, a.y, r * (2.5 + 0.35 * Math.sin(now * 8))); ctx.stroke();
      if (a.heal > 0.5) {
        const k = (now * 1.6) % 1, hy = a.y - r * (1.6 + 1.6 * k);
        ctx.strokeStyle = `rgba(150,255,175,${1 - k})`; ctx.lineWidth = px(1.6);
        ctx.beginPath(); ctx.moveTo(a.x - r * 0.6, hy); ctx.lineTo(a.x + r * 0.6, hy); ctx.moveTo(a.x, hy - r * 0.6); ctx.lineTo(a.x, hy + r * 0.6); ctx.stroke();
      }
    }
    // a dodge: speed lines behind the dive
    if (a.dv && t - a.diveAt < 0.4) {
      const sp = Math.hypot(a.dv.vx, a.dv.vy) || 1, ux = a.dv.vx / sp, uy = a.dv.vy / sp;
      ctx.strokeStyle = 'rgba(235,245,255,0.8)'; ctx.lineWidth = px(1.2); ctx.beginPath();
      for (let k = -1; k <= 1; k++) { const ox = -uy * k * r * 0.7, oy = ux * k * r * 0.7; ctx.moveTo(a.x + ox, a.y + oy); ctx.lineTo(a.x + ox - ux * r * 3.2, a.y + oy - uy * r * 3.2); }
      ctx.stroke();
    }
    if (a.retreat) labels.push({ x: a.x, y: a.y, dy: -r * scale * 3.2 - 8, text: tr('hud.r.falling'), col: '#ffb020', pri: 1 });
  }
}

// ---------- enemy extras: heavy tags, charge telegraphs, speed streaks, damage flashes ----------
// (0.58) the rings where blasts will land: only with Settings > Show blast areas (the renderer sets it each frame)
let SHOW_BLASTS = false;
export function setShowBlasts(v) { SHOW_BLASTS = !!v; }
export function drawEnemyExtras(ctx, m, now, px, labels, scale, pal, vb = null) {
  const t = m.t, fac = m.faction, col = pal.enemy;
  const shields = SH; shields.length = 0; const RK = C.rings || {};     // (0.62.23) the heavies' shields in view: x, y, r, how full
  for (const e of m.enemies) {
    if (e.dead || e.vis <= 0 || e.under) continue;     // (0.64: under the ground there is only the mound)
    if (vb && !e.boss) { const R = 20; if (e.x + R < vb.x0 || e.x - R > vb.x1 || e.y + R < vb.y0 || e.y - R > vb.y1) continue; }     // (0.56) off screen
    if (t - e.hurtAt < 0.09) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = px(1.2);
      const r = Math.max(e.r, px(e.kind === 'L' ? 3.5 : e.kind === 'M' ? 5.5 : 8.5));
      ring(ctx, e.x, e.y, r + px(1)); ctx.stroke();
    }
    // spotted by a lookout (out of sight, inside the strike zone): a red caret over it
    if (e.spotted) {
      const r = Math.max(e.r, px(5)) + px(4), y0 = e.y - r;
      ctx.strokeStyle = 'rgba(255,90,60,0.95)'; ctx.lineWidth = px(1.6);
      ctx.beginPath(); ctx.moveTo(e.x - px(4), y0 - px(5)); ctx.lineTo(e.x, y0); ctx.lineTo(e.x + px(4), y0 - px(5)); ctx.stroke();
    }
    if (e.stunUntil > t) { ctx.strokeStyle = 'rgba(190,225,255,0.9)'; ctx.lineWidth = px(1); ring(ctx, e.x, e.y, Math.max(e.r, px(5)) + px(3)); ctx.stroke(); }
    // a lock-on (Spear, Expendable Anti-Tank): brackets that close in as the missile acquires, a hard white square once locked
    if (e.lockedUntil > t) {
      const f = e.lockFrac || 0, lr = Math.max(e.r, px(e.kind === 'H' ? 9 : 5.5)) * (2.4 - 1.3 * f), locked = f >= 1;
      ctx.strokeStyle = locked ? '#ffffff' : '#ffb020'; ctx.lineWidth = px(locked ? 2 : 1.4);
      const c = lr * 0.45;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const cx = e.x + sx * lr, cy = e.y + sy * lr;
        ctx.beginPath(); ctx.moveTo(cx, cy - sy * c); ctx.lineTo(cx, cy); ctx.lineTo(cx - sx * c, cy); ctx.stroke();
      }
    }
    // troops still under the ship that brought them can't be hit yet: a faint dashed ring until it pulls away
    if (e.cover && underShip(e)) {
      ctx.strokeStyle = 'rgba(200,230,255,0.55)'; ctx.lineWidth = px(1); ctx.setLineDash([px(2), px(2.5)]);
      ring(ctx, e.x, e.y, Math.max(e.r, px(4)) + px(2.5)); ctx.stroke(); ctx.setLineDash([]);
    }
    if (e.nd) { drawRosterExtras(ctx, m, e, now, px, labels, scale, col); continue; }     // (0.64)
    if (e.v) drawVariantExtras(ctx, m, e, now, px, labels, scale, col);
    if (e.boss) { drawBossExtras(ctx, m, e, now, px, labels, scale, col); continue; }
    if (e.sub) { drawSpecialExtras(ctx, m, e, now, px, labels, scale, col); continue; }
    if (e.kind !== 'H') continue;
    const r = Math.max(e.r, px(9));
    // speed streaks behind a running charger
    if (fac.id === 'bugs') {
      const sp = Math.hypot(e.vx || 0, e.vy || 0);
      if (sp > 4) {
        ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = px(1.4); ctx.beginPath();
        for (let k = -1; k <= 1; k++) { const nx = -(e.vy / sp), ny = e.vx / sp; ctx.moveTo(e.x + nx * k * r * 0.6 - (e.vx / sp) * r, e.y + ny * k * r * 0.6 - (e.vy / sp) * r); ctx.lineTo(e.x + nx * k * r * 0.6 - (e.vx / sp) * r * 3.2, e.y + ny * k * r * 0.6 - (e.vy / sp) * r * 3.2); }
        ctx.stroke();
      }
    }
    // squid charge: a thin line that tightens, then a hard lock line for the last moments
    if (e.ch) {
      const c = e.ch, p = Math.max(0, Math.min(1, (t - c.t0) / c.dur)), pr = C.combat.atk.squids.H;
      const dx = c.tx - e.x, dy = c.ty - e.y, d = Math.hypot(dx, dy) || 1, L = Math.max(pr.range, d);
      const locked = t >= c.t0 + c.dur - pr.lock;
      ctx.strokeStyle = locked ? 'rgba(255,255,255,0.95)' : rgba(col, 0.35 + 0.5 * p); ctx.lineWidth = locked ? Math.max(pr.width * 0.5, px(2)) : px(1 + 1.5 * p);
      ctx.setLineDash(locked ? [] : [px(5), px(4)]);
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + (dx / d) * L, e.y + (dy / d) * L); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = px(2); ring(ctx, e.x, e.y, r * (1.8 - 0.8 * p)); ctx.stroke();
    }
    if (fac.id === 'bots' && e.tgt && !e.tgt.dead) {
      ctx.strokeStyle = '#2a0808'; ctx.lineWidth = px(2.4); const a = Math.atan2(e.tgt.y - e.y, e.tgt.x - e.x);
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(a) * r * 1.6, e.y + Math.sin(a) * r * 1.6); ctx.stroke();
    }
    // (0.62.23) Fewer circles. A heavy's own ring is faint, and left off while its shield is up (the shield says it). The shields
    // of a pack are drawn as one field (below): one wash and one outline round the lot, not a disc and a rim for each.
    const shOn = e.maxShield && e.shield > 0;
    if (!shOn) { ctx.strokeStyle = rgba(col, RK.heavy ?? 0.4); ctx.lineWidth = px(1); ring(ctx, e.x, e.y, r * 1.35); ctx.stroke(); }
    if (shOn) {
      const hit = t - (e.shieldAt || -9) < 0.15, R = e.bubR || r * 1.7;     // the harvester's bubble reaches out past it, over the squids round it
      shields.push(e.x, e.y, R, e.shield / e.maxShield);
      if (hit) { ctx.fillStyle = 'rgba(150,200,255,0.12)'; ring(ctx, e.x, e.y, R); ctx.fill(); ctx.strokeStyle = 'rgba(190,225,255,0.9)'; ctx.lineWidth = px(2); ring(ctx, e.x, e.y, R); ctx.stroke(); }
    }
    if (e.vis >= 2) {      // (0.53.5: its bars under its name, in screen space: the renderer's labels)
      const bars = [];
      if (e.maxShield) bars.push({ f: e.shield / e.maxShield, col: '#8fd0ff', h: 2 });
      if (e.hp < e.maxHp || e.maxShield) bars.push({ f: e.hp / e.maxHp, col, h: 3 });
      labels.push({ x: e.x, y: e.y, dy: -r * scale * 1.5 - 8, text: fac.heavy, col, pri: 0, bars: bars.length ? bars : null });
    }
  }
  // the shields of the heavies, as one field: washed once however many overlap, and outlined round the outside only
  if (shields.length) {
    ctx.fillStyle = `rgba(150,200,255,${RK.shieldFill ?? 0.06})`; ctx.beginPath();
    for (let i = 0; i < shields.length; i += 4) { ctx.moveTo(shields[i] + shields[i + 2], shields[i + 1]); ctx.arc(shields[i], shields[i + 1], shields[i + 2], 0, TAU); }
    ctx.fill();
    ctx.strokeStyle = `rgba(190,225,255,${RK.shieldLine ?? 0.34})`; ctx.lineWidth = px(1.1);
    outerEdge(ctx, shields, 4);
  }
}

// (0.62.23) Strokes the outside edge of a set of circles (cs: x, y, r, … every `step` numbers): for each circle, the parts of
// its rim that lie inside another are left out, so a cluster reads as one shape. (The strike zone's outline is drawn the same way.)
const SH = [], IV = [];
export function outerEdge(ctx, cs, step = 3) {
  const n = cs.length / step;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = cs[i * step], y = cs[i * step + 1], r = cs[i * step + 2];
    IV.length = 0; let inside = false;
    for (let j = 0; j < n && !inside; j++) {
      if (j === i) continue;
      const dx = cs[j * step] - x, dy = cs[j * step + 1] - y, rj = cs[j * step + 2], d = Math.hypot(dx, dy);
      if (d + r <= rj + 0.01) { inside = j < i || d + r < rj - 0.01; continue; }
      if (d >= r + rj || d + rj <= r) continue;
      const c = Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - rj * rj) / (2 * r * d)))), mid = Math.atan2(dy, dx);
      IV.push(mid - c, mid + c);
    }
    if (inside) continue;
    if (!IV.length) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); continue; }
    const base = IV[0], segs = [];
    for (let k = 0; k < IV.length; k += 2) { let s0 = IV[k] - base; s0 = ((s0 % TAU) + TAU) % TAU; segs.push([s0, s0 + (IV[k + 1] - IV[k])]); }
    segs.sort((p, q) => p[0] - q[0]);
    let cur = segs[0][1];
    for (let k = 1; k < segs.length; k++) {
      if (segs[k][0] > cur) { ctx.moveTo(x + r * Math.cos(base + cur), y + r * Math.sin(base + cur)); ctx.arc(x, y, r, base + cur, base + segs[k][0]); }
      cur = Math.max(cur, segs[k][1]);
    }
    if (cur < TAU) { ctx.moveTo(x + r * Math.cos(base + cur), y + r * Math.sin(base + cur)); ctx.arc(x, y, r, base + cur, base + TAU); }
  }
  ctx.stroke();
}

// A special medium: a ring and health bar, and its name.
// (0.54) The three new enemies: the rocketeer's barrage and the bombardier's shell marked on the ground where they will land, the leaper's jump.
function drawVariantExtras(ctx, m, e, now, px, labels, scale, col) {
  const r = Math.max(e.r, px(6.5));
  if (e.v === 'rkt' && e.vol) {
    const v = e.vol, V = C.variants.bots, p = 0.5 + 0.5 * Math.sin(now * 14);
    ctx.strokeStyle = `rgba(255,150,70,${0.5 + 0.4 * p})`; ctx.lineWidth = px(1.2); ctx.setLineDash([px(3), px(3)]);
    ring(ctx, v.x, v.y, V.scatter); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(v.x, v.y); ctx.globalAlpha *= 0.35; ctx.stroke(); ctx.globalAlpha /= 0.35; ctx.setLineDash([]);
  } else if (e.v === 'leap' && e.lp) {
    ctx.strokeStyle = 'rgba(255,243,208,0.55)'; ctx.lineWidth = px(1); ctx.setLineDash([px(2), px(2)]);
    ctx.beginPath(); ctx.moveTo(e.lp.x0, e.lp.y0); ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.setLineDash([]);
  }
  if (e.v !== 'leap' && e.vis >= 2) {
    labels.push({ bars: e.hp < e.maxHp ? [{ f: e.hp / e.maxHp, col, h: 3 }] : null, x: e.x, y: e.y, dy: -r * scale * 1.4 - 8, text: tr(`kind.${m.faction.id}.${e.v}`), col, pri: 1 });
  }
}
function drawSpecialExtras(ctx, m, e, now, px, labels, scale, col) {
  const r = Math.max(e.r, px(8));
  ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = px(1); ring(ctx, e.x, e.y, r * 1.3); ctx.stroke();
  if (e.vis >= 2) {
    labels.push({ bars: e.hp < e.maxHp ? [{ f: e.hp / e.maxHp, col, h: 3 }] : null, x: e.x, y: e.y, dy: -r * scale * 1.4 - 8, text: tr(`kind.${m.faction.id}.${e.sub}`), col, pri: 1 });
  }
}

// The same test as combat.js covered(), without touching the unit.
function underShip(e) {
  const d = e.cover;
  return !!d && !d.dead && d.state !== 'down' && !(d.state === 'out' && d.outT > 1.2) && (e.x - d.x) ** 2 + (e.y - d.y) ** 2 <= (d.r + 5) ** 2;
}

// A super heavy: a slow warning ring, its beam charging (the colossus), its shield bubble, a wide health bar and its name.
function drawBossExtras(ctx, m, e, now, px, labels, scale, col) {
  const t = m.t, D = e.def, r = Math.max(e.r * 1.5, px(20));
  const p = 0.5 + 0.5 * Math.sin(now * 2.5);
  drawRun(ctx, e, t, now, px);
  ctx.strokeStyle = `rgba(255,70,50,${0.45 + 0.35 * p})`; ctx.lineWidth = px(1.6);
  ctx.setLineDash([px(8), px(5)]); ring(ctx, e.x, e.y, r * (1.75 + 0.08 * p)); ctx.stroke(); ctx.setLineDash([]);
  if (e.ch && D.walk) {
    // (0.55) the colossus charging: a line to its target, and a ring where the beam will come down that tightens as it charges
    const c = e.ch, f = Math.max(0, Math.min(1, (t - c.t0) / c.dur)), B = D.walk, locked = t >= c.t0 + c.dur - B.lock;
    const dx = c.tx - e.x, dy = c.ty - e.y, d = Math.hypot(dx, dy) || 1, k = Math.max(0, d - B.lead) / d, gx = e.x + dx * k, gy = e.y + dy * k;
    ctx.strokeStyle = rgba(col, 0.3 + 0.5 * f); ctx.lineWidth = px(1.2 + 2 * f); ctx.setLineDash([px(6), px(4)]);
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(c.tx, c.ty); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = locked ? 'rgba(255,255,255,0.95)' : `rgba(255,120,220,${0.4 + 0.5 * f})`; ctx.lineWidth = px(2);
    if (SHOW_BLASTS) { ring(ctx, gx, gy, B.width / 2 + (1 - f) * 10); ctx.stroke(); }
  }
  if (e.walk && D.walk) {
    // (0.55) the walking beam: its scorched track, the column of light from the claw's mouth to the ground, and the burn where it
    // touches down
    const W = e.walk, B = D.walk, life = Math.min(1, (t - W.t0) / 0.25) * Math.min(1, (W.until - t) / 0.4), fl = 0.8 + 0.2 * Math.sin(now * 40);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (W.trail.length >= 4) {
      ctx.strokeStyle = 'rgba(30,10,30,0.45)'; ctx.lineWidth = B.width * 0.8; ctx.beginPath(); ctx.moveTo(W.trail[0], W.trail[1]);
      for (let i = 2; i < W.trail.length; i += 2) ctx.lineTo(W.trail[i], W.trail[i + 1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,120,220,0.35)'; ctx.lineWidth = B.width * 0.25; ctx.stroke();
    }
    const fa = e.face || 0, sx = e.x + Math.cos(fa) * e.r * 0.2, sy = e.y + Math.sin(fa) * e.r * 0.2;
    ctx.strokeStyle = `rgba(220,120,255,${0.55 * life})`; ctx.lineWidth = B.width * 1.1 * fl; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(W.x, W.y); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * life})`; ctx.lineWidth = B.width * 0.35 * fl; ctx.stroke();
    const gr = ctx.createRadialGradient(W.x, W.y, 0, W.x, W.y, B.width * 1.6);
    gr.addColorStop(0, `rgba(255,255,255,${life})`); gr.addColorStop(0.4, `rgba(255,140,230,${0.75 * life})`); gr.addColorStop(1, 'rgba(180,60,255,0)');
    ctx.fillStyle = gr; ring(ctx, W.x, W.y, B.width * 1.6); ctx.fill();
    ctx.lineCap = 'butt';
  }
  if (e.maxShield && e.shield > 0) {
    const f = e.shield / e.maxShield, hit = t - (e.shieldAt || -9) < 0.15;
    ctx.fillStyle = `rgba(150,200,255,${(hit ? 0.14 : 0.03) + 0.03 * f})`; ring(ctx, e.x, e.y, r * 1.45); ctx.fill();
    ctx.strokeStyle = `rgba(190,225,255,${hit ? 0.95 : 0.35 + 0.4 * f})`; ctx.lineWidth = px(hit ? 2.2 : 1.4); ring(ctx, e.x, e.y, r * 1.45); ctx.stroke();
  }
  const w = Math.max(r * 3, px(70)), y = e.y - r * 2.1 - px(10);
  hpBar(ctx, e.x, y, w, px(4.5), e.hp / e.maxHp, '#ff4a4a');
  if (e.maxShield) hpBar(ctx, e.x, y - px(4), w, px(2.5), e.shield / e.maxShield, '#8fd0ff');
  labels.push({ x: e.x, y: e.y, dy: -(r * 2.1) * scale - 26, text: e.name, col: '#ff8a6a', pri: 3 });
}

// ---------- points of interest: random targets worth credits, and the finds ----------
export function drawPois(ctx, m, now, px, labels, scale, pal) {
  const t = m.t, tgs = seafTargets(m);
  for (const q of m.loot || []) {
    if (q.done && q.kind !== 'wreck') { if (t - q.at < 2) { const k = (t - q.at) / 2; ctx.strokeStyle = `rgba(255,230,0,${1 - k})`; ctx.lineWidth = px(2); ring(ctx, q.x, q.y, q.r * (1 + k)); ctx.stroke(); } continue; }
    raise(ctx, q, q.x, q.y, Math.max(q.r * 1.6, 8), q.kind === 'wreck' ? 1.3 : 0.8, (c) => drawLootArt(c, q, now, px), RAISE_L);
    if (!q.done && m.visLevel(q.x, q.y) > 0) labels.push({ x: q.x, y: q.y, dy: -Math.max(q.r * 0.8, px(10)) * scale - 6, text: tr('loot.' + q.kind), col: '#d9e8b0', pri: 0 });
  }
  for (const p of m.pois) {
    if (p.done) {
      drawWreckCrater(ctx, p.x, p.y, Math.max(p.r * 0.62, 4), p.id || 1, now);     // (0.62.25) what is left: a crater and rubble, not an X
      continue;
    }
    const hit = t - p.hurtAt < 0.12, R = Math.max(p.r, px(9)), seen = m.visLevel(p.x, p.y) > 0;
    const col = hit ? '#ffffff' : seen ? '#ffb020' : 'rgba(255,176,32,0.65)';
    p.age = t - (p.firedAt ?? -9);
    if (!p.side) structureGround(ctx, p, t, now, px);
    raise(ctx, p, p.x, p.y, Math.max(p.r, px(9)) * 1.7, 1.6, (c) => drawPoiArt(c, p, m.faction.id, pal.enemy, seen, now, px), { wall: 0.56, live: true, sig: (seen ? 1 : 0) + (hit ? 2 : 0) + (p.hatched ? 4 : 0) + (p.face !== undefined ? Math.round(p.face * 10) * 8 : 0) });
    // (0.62.25) no outline round it and no health bar under it: the building shows its own damage (drawDamage)
    drawDamage(ctx, p.x, p.y, R * 0.62, p.hp / p.maxHp, p.id || 1, now, px);
    void col;
    if (tgs.has(p)) bracket(ctx, p.x, p.y, R * 1.5, px(1.8), pal.ally);
    labels.push({ x: p.x, y: p.y, dy: -R * scale - 6, text: `${p.name}  +${p.reward}`, col: '#ffb020' , pri: 1 });
  }
}

// (0.64) what a structure does to the ground round it: the anti-air's reach, the detector's cone, the eyes' beams.
function structureGround(ctx, p, t, now, px) {
  const K = C.poi.act[p.kind]; if (!K) return;
  if (p.kind === 'aa') { ctx.strokeStyle = 'rgba(255,90,60,0.4)'; ctx.lineWidth = px(1.4); ctx.setLineDash([px(8), px(8)]); ring(ctx, p.x, p.y, K.R); ctx.stroke(); ctx.setLineDash([]); }
  else if (p.kind === 'detector') {
    const f = p.face ?? p.id, hot = (p.age ?? 9) < 3, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, K.R); g.addColorStop(0, `rgba(255,50,35,${hot ? 0.5 : 0.3})`); g.addColorStop(1, 'rgba(255,50,35,0.04)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(f) * K.blind, p.y + Math.sin(f) * K.blind); ctx.arc(p.x, p.y, K.R, f - K.half, f + K.half); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'lspire') { ctx.strokeStyle = `rgba(170,230,255,${0.18 + 0.5 * (p.chg || 0)})`; ctx.lineWidth = px(1.2); ring(ctx, p.x, p.y, K.R); ctx.stroke(); }
  else if (p.beam) {
    const B = p.beam, a = Math.atan2(B.y - p.y, B.x - p.x);
    if (!B.on) {     // three thin lines closing on them
      const w = (1 - Math.min(1, B.t / K.charge)) * 9; ctx.strokeStyle = 'rgba(255,150,225,0.75)'; ctx.lineWidth = px(1.2); ctx.beginPath();
      for (const k of [-1, 0, 1]) { ctx.moveTo(p.x, p.y); ctx.lineTo(B.x - Math.sin(a) * w * k, B.y + Math.cos(a) * w * k); } ctx.stroke(); ring(ctx, B.x, B.y, K.w + w * 0.5); ctx.stroke();
    } else {
      const j = 0.85 + 0.15 * Math.sin(now * 40); ctx.lineCap = 'round';
      for (const [w, c] of [[K.w * 1.5, 'rgba(255,110,210,0.28)'], [K.w * 0.7, 'rgba(255,170,235,0.7)'], [K.w * 0.26, 'rgba(255,255,255,0.95)']]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(px(1), w * j); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
      ctx.lineCap = 'butt'; const g = ctx.createRadialGradient(B.x, B.y, 0, B.x, B.y, K.w * 1.6); g.addColorStop(0, 'rgba(255,240,255,0.95)'); g.addColorStop(1, 'rgba(255,90,200,0)'); ctx.fillStyle = g; ring(ctx, B.x, B.y, K.w * 1.6); ctx.fill();
    }
  }
}

function bracket(ctx, x, y, r, lw, col) {
  const l = r * 0.55;
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(x + sx * r, y + sy * (r - l)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - l), y + sy * r); }
  ctx.stroke();
}

// ---------- UAV circles ----------
export function drawUavs(ctx, m, now, px, labels, scale) {
  // Kept faint so it does not cover the battlefield: a thin dashed edge, a slow pale sweep, and a small tag. Allies under it get a
  // soft green tick at their feet (they are faster and dodge more while it is up).
  const t = m.t;
  for (const u of m.uavs) {
    const left = Math.max(0, u.until - t), age = Math.min(1, (t - u.born) / 0.8), fade = Math.min(1, left / 2);
    const r = u.r * (0.2 + 0.8 * age), a = fade;
    ctx.strokeStyle = `rgba(157,255,184,${0.28 * a})`; ctx.lineWidth = px(1);
    ctx.setLineDash([px(3), px(9)]); ctx.lineDashOffset = -now * px(6); ring(ctx, u.x, u.y, r); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    const ang = now * 1.4;
    const g = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, r);
    g.addColorStop(0, 'rgba(157,255,184,0)'); g.addColorStop(1, `rgba(157,255,184,${0.07 * a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.arc(u.x, u.y, r, ang - 0.5, ang); ctx.closePath(); ctx.fill();
    labels.push({ x: u.x, y: u.y, dy: -r * scale - 6, text: `UAV ${Math.ceil(left)}S`, col: 'rgba(157,255,184,0.7)', pri: 0 });
  }
  if (m.uavs.length) {
    ctx.strokeStyle = 'rgba(157,255,184,0.55)'; ctx.lineWidth = px(1.2);
    for (const a of m.alive) if (a.uavAt !== undefined && t - a.uavAt < 0.25) { ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(px(9), 2.6), 0.2, Math.PI - 0.2); ctx.stroke(); }
  }
}

// ---------- Helldiver pings: where each one is going, or what it is fighting. One each. ----------
export function drawPings(ctx, m, now, px, labels, scale) {
  for (const a of m.hdAlive) {
    const pg = a.ping; if (!pg) continue;
    if (pg.e && !pg.e.dead) { pg.x = pg.e.x; pg.y = pg.e.y; }      // a marked target: the mark rides on it
    const tm = m.teams[a.team], col = tm ? tm.color : '#ffe600', tag = m.tag(a);
    const pulse = 0.5 + 0.5 * Math.sin(now * 7 + a.team);
    const r = Math.max(px(7), 4);
    ctx.strokeStyle = rgba(col, 0.9); ctx.fillStyle = rgba(col, 0.9); ctx.lineWidth = px(1.8);
    if (pg.kind === 'fight') {
      // crosshair reticle on the thing being fought
      ring(ctx, pg.x, pg.y, r * (1.1 + 0.2 * pulse)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pg.x - r * 1.9, pg.y); ctx.lineTo(pg.x - r * 0.7, pg.y); ctx.moveTo(pg.x + r * 0.7, pg.y); ctx.lineTo(pg.x + r * 1.9, pg.y);
      ctx.moveTo(pg.x, pg.y - r * 1.9); ctx.lineTo(pg.x, pg.y - r * 0.7); ctx.moveTo(pg.x, pg.y + r * 0.7); ctx.lineTo(pg.x, pg.y + r * 1.9); ctx.stroke();
    } else if (pg.kind === 'ult' || pg.kind === 'gren') {
      // a target mark: a red diamond in the Helldiver's colour brackets, closing in
      const R = Math.max(px(11), (pg.e ? pg.e.r : 4) + px(5)), c = R * 0.45;
      ctx.strokeStyle = 'rgba(255,90,70,0.95)'; ctx.lineWidth = px(2);
      ctx.beginPath(); ctx.moveTo(pg.x, pg.y - R); ctx.lineTo(pg.x + R, pg.y); ctx.lineTo(pg.x, pg.y + R); ctx.lineTo(pg.x - R, pg.y); ctx.closePath(); ctx.stroke();
      const br = R * (1.45 - 0.25 * pulse);
      ctx.strokeStyle = rgba(col, 0.95); ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = pg.x + sx * br, y = pg.y + sy * br; ctx.moveTo(x, y - sy * c); ctx.lineTo(x, y); ctx.lineTo(x - sx * c, y); }
      ctx.stroke();
    } else if (pg.kind === 'breach') {
      ring(ctx, pg.x, pg.y, r * (1.3 + 0.2 * pulse)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pg.x, pg.y - r * 0.9); ctx.lineTo(pg.x + r * 0.8, pg.y + r * 0.7); ctx.lineTo(pg.x - r * 0.8, pg.y + r * 0.7); ctx.closePath(); ctx.fill();
    } else {
      // a chevron pointing down at the destination
      ctx.beginPath(); ctx.moveTo(pg.x, pg.y); ctx.lineTo(pg.x + r, pg.y - r * 1.4); ctx.lineTo(pg.x, pg.y - r * 0.8); ctx.lineTo(pg.x - r, pg.y - r * 1.4); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.lineWidth = px(1); ctx.setLineDash([px(2), px(5)]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(pg.x, pg.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    labels.push({ x: pg.x, y: pg.y, dy: pg.kind === 'go' ? -r * scale * 1.6 - 5 : r * scale * 2 + 12, text: pg.kind === 'fight' ? tr('lab.engaging', { who: tag }) : pg.kind === 'breach' ? tr('lab.atBreach', { who: tag }) : pg.kind === 'ult' ? tr('lab.markUlt', { who: tag }) : pg.kind === 'gren' ? tr('lab.markGren', { who: tag }) : tag, col: pg.kind === 'ult' || pg.kind === 'gren' ? '#ff8a6a' : col, pri: pg.kind === 'ult' ? 2 : 0 });
  }
}
