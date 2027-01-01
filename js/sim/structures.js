// (0.64) The enemy's own structures between its bases, as in Helldivers 2, and what each does while it stands (they are points of
// interest, so pois.js places them, guards them and pays for them; CONFIG.poi.act has their numbers):
//   bugs:    hatchery (its eggs hatch when someone comes close) · stalker lair (sends stalkers, a pair at a time)
//   bots:    mortar emplacement (shells whoever the bots are fighting) · machine gun emplacement · anti-air emplacement (no Eagle
//            flies near it) · detector tower (a turning cone of red light: seen in it, and dropships come) · gunship facility
//   squids:  lightning spire (arcs to anyone close) · gazer (a slow beam) · gazer spire (the same, far off and much worse) ·
//            warp gateway (lets troops through) · monolith (kills whoever touches it; nobody knows what it is for)
// Only the ones an ally is near do anything, and nothing here fires at anyone inside a building.
import { CONFIG as C } from '../config.js';
import { t as tr } from '../i18n.js';
import { standIn, rosterOf } from '../data/roster.js';
import { spawnGroup } from './director.js';
import { hurtTarget } from './combat.js';
import { callReinforcements } from './reinforce.js';
import { turretStep } from './eturret.js';

// The kinds this faction can have at this difficulty.
export const kindsOf = (fac, lvl) => Object.keys(C.poi.kinds[fac]).filter((k) => (C.poi.kinds[fac][k].from || 1) <= lvl);

// An anti-air emplacement covering (x, y), if any: no Eagle or Buzzard goes there.
export function aaAt(m, x, y) {
  for (const p of m.pois || []) if (p.kind === 'aa' && !p.done && (p.x - x) ** 2 + (p.y - y) ** 2 <= C.poi.act.aa.R ** 2) return p;
  return null;
}
const near = (m, p, r, min = 0) => {
  let best = null, bd = r * r;
  for (const a of m.alive) { if (a.dead || a.inside || a.hidden) continue; const d = (a.x - p.x) ** 2 + (a.y - p.y) ** 2; if (d < bd && d >= min * min) { bd = d; best = a; } }
  return best;
};
const full = (m) => m.enemies.length >= C.enemies.hardCap;
// Somebody out of it. want: roster ids or L, M, H; one a subfaction does not field is stood in for, so groupings never mix.
function send(m, p, want, state = 'hunt') {
  if (full(m)) return null;
  const fac = m.faction.id, kinds = want.map((k) => standIn(fac, m.strain, k, m.difficulty ?? 10)).map((k) => (k.length > 1 && !rosterOf(fac, k) ? 'M' : k));
  const g = spawnGroup(m, p.x, p.y, state, { kinds, alertT: 40, emerge: true, mix: want.some((k) => k.length === 1) });
  (p.mine ||= []).push(...g.members);
  return g;
}
const living = (p) => (p.mine = (p.mine || []).filter((e) => !e.dead)).length;

const ACT = {
  hatch(m, p, K) {
    if (!near(m, p, K.R)) return;
    p.hatched = true; send(m, p, Array(K.n).fill('L')); m.emit('breach_open', { x: p.x, y: p.y, id: p.id });
  },
  lair(m, p, K) { sender(m, p, K, ['stalk']); },
  gunfac(m, p, K) { sender(m, p, K, ['gunship']); },
  gateway(m, p, K) { sender(m, p, K, ['L', 'L', 'L']); },
  mortar(m, p, K) {
    // it only knows where you are when another bot does
    const a = near(m, p, K.R[1], K.R[0]); if (!a) return;
    let seen = false; m.eGrid.near(a.x, a.y, 55, (e) => { if (e.g && e.g.state === 'hunt') seen = true; }); if (!seen) { p.wait = 1; return; }
    p.wait = K.every;
    const [ox, oy] = m.rng.inDisc(K.off), x = a.x + ox, y = a.y + oy;
    p.face = Math.atan2(y - p.y, x - p.x); p.firedAt = m.t;
    m.bossShells.push({ x, y, at: m.t + K.flight, dmg: K.dmg * m.dmgMul, splash: K.splash, fx: p.x, fy: p.y });
    m.emit('tracer', { x: p.x, y: p.y, tx: x, ty: y, s: 'e', f: 'bots', k: 'H', hit: false, big: true, mortar: true, fl: K.flight, snd: 'mortar' });
    if (!p.told) { p.told = true; m.notice(tr('n.mortarRange'), 'bad'); }
  },
};
function sender(m, p, K, want) {
  if (!near(m, p, K.R) || living(p) >= K.cap) return;
  p.wait = K.every;
  send(m, p, want); p.firedAt = m.t; m.emit('reinf_spawn', { x: p.x, y: p.y, kind: m.faction.id, src: p.kind });
}

// The ones that move every tick: guns, cones and beams.
const LIVE = {
  mg(m, p, K, dt) { turretStep(m, p, p.x, p.y, dt, 1, K.R, K); },
  detector(m, p, K, dt) {
    p.face = (p.face ?? p.id) + K.turn * dt;
    if ((p.calm = (p.calm || 0) - dt) > 0) return;
    const c = Math.cos(p.face), s = Math.sin(p.face);
    for (const a of m.alive) {
      if (a.dead || a.inside || a.hidden) continue;
      const dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
      if (d > K.R || d < K.blind || dx * c + dy * s < d * Math.cos(K.half) || m.terrain.sightMul && m.terrain.sightMul(a.x, a.y) < 0.5) continue;
      p.calm = K.every; p.firedAt = m.t;
      m.emit('side_rally', { x: p.x, y: p.y, id: p.id });
      m.notice(tr('n.detector'), 'bad');
      callReinforcements(m, a.x, a.y, 'detector', { maxN: K.groups });
      return;
    }
  },
  lspire(m, p, K, dt) {
    const a = near(m, p, K.R); p.wait = (p.wait ?? K.every * 0.5) - dt;
    if (!a) { p.chg = 0; return; }
    if (p.wait > 0) return;
    p.chg = (p.chg || 0) + dt / K.charge;
    if (p.chg < 1) return;
    p.chg = 0; p.wait = K.every; p.firedAt = m.t;
    let from = p, to = a; const done = new Set();
    for (let i = 0; i < K.chain && to; i++) {
      done.add(to); m.emit('tracer', { x: from.x, y: from.y, tx: to.x, ty: to.y, s: 'e', f: 'squids', k: 'M', hit: true, big: false, zap: true, snd: i ? '' : 'zap' });
      hurtTarget(m, to, K.dmg * m.dmgMul * (1 - 0.25 * i), 'enemy', 'M', from.x, from.y);
      from = to; let b = null, bd = 64; for (const q of m.alive) { if (q.dead || q.inside || done.has(q)) continue; const d = (q.x - from.x) ** 2 + (q.y - from.y) ** 2; if (d < bd) { bd = d; b = q; } } to = b;
    }
  },
  monolith(m, p, K, dt) { for (const a of m.alive) if (!a.dead && !a.inside && (a.x - p.x) ** 2 + (a.y - p.y) ** 2 < (p.r + K.touch) ** 2) hurtTarget(m, a, K.dps * dt * m.dmgMul, 'enemy', 'M', p.x, p.y); },
  gazer(m, p, K, dt) { beam(m, p, K, dt); },
  gspire(m, p, K, dt) { beam(m, p, K, dt); },
};
// An eye: it finds someone, three thin lines close on them, then a beam that follows slower than a Helldiver walks.
function beam(m, p, K, dt) {
  const B = p.beam;
  if (!B) {
    p.wait = (p.wait ?? K.every * 0.4) - dt; if (p.wait > 0) return;
    const a = near(m, p, K.R); if (!a) { p.wait = 0.5; return; }
    p.beam = { x: a.x, y: a.y, t: 0, who: a, on: false }; return;
  }
  B.t += dt;
  if (B.who && (B.who.dead || B.who.inside)) B.who = near(m, p, K.R);
  if (B.who) { const dx = B.who.x - B.x, dy = B.who.y - B.y, d = Math.hypot(dx, dy), v = (B.on ? K.follow : K.follow * 2.5) * dt; if (d > 0.01) { B.x += (dx / d) * Math.min(d, v); B.y += (dy / d) * Math.min(d, v); } }
  p.face = Math.atan2(B.y - p.y, B.x - p.x);
  if (!B.on) { if (B.t >= K.charge) { B.on = true; B.t = 0; B.tick = 0; p.firedAt = m.t; } return; }
  B.tick -= dt;
  if (B.tick <= 0) { B.tick = 0.25; for (const a of m.alive.slice()) if (!a.dead && !a.inside && (a.x - B.x) ** 2 + (a.y - B.y) ** 2 <= K.w * K.w) hurtTarget(m, a, K.dps * 0.25 * m.dmgMul, 'enemy', 'M', p.x, p.y); }
  if (B.t >= K.sec) { p.beam = null; p.wait = K.every; }
}

export function updateStructures(m, dt) {
  if (m.ls || m.over) return;
  for (const p of m.pois) {
    const K = C.poi.act[p.kind];
    if (!K || p.done || p.side) continue;
    if (LIVE[p.kind]) { LIVE[p.kind](m, p, K, dt); continue; }
    if (!ACT[p.kind] || p.hatched) continue;
    p.wait = (p.wait ?? K.first ?? 0.5) - dt;
    if (p.wait <= 0) { p.wait = 0.5; ACT[p.kind](m, p, K); }
  }
}
