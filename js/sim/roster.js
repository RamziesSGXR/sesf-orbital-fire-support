// (0.64) What the fifteen newer enemies do (their numbers and what each is for: data/roster.js). An enemy of the roster carries its
// definition as e.nd and its id as e.n. The hooks, in the order a step meets them:
//   rosterKit     as it spawns: whether a draw becomes one, and its own health, speed and shield (director.js)
//   veil          after sight is worked out: a stalker nobody is close to is not seen (mission.js)
//   rosterMove    how it moves while it hunts; false: it moves as its faction does (enemies.js)
//   rosterAttack  how it attacks; false: the ordinary attack, with its own profile (enemies.js)
//   onHurt, lastGasp, onKill   when it is hit, when that should kill it, and when it is dead (combat.js, mission.js)
import { CONFIG as C } from '../config.js';
import { ROSTER } from '../data/roster.js';
import { RNG } from '../util/rng.js';
import { hurtTarget, hurtEnemy, nearestTarget, reveal } from './combat.js';
import { moveToward, tryLeap, densest, homeOf, holdHere } from './enemies.js';
import { spawnGroup } from './director.js';
import { callReinforcements } from './reinforce.js';

// ---------------------------------------------------------------- spawning
// The draw comes from a stream of its own, so the map and the older enemies stay as they were on every seed.
export function rollRoster(m, fid, kind) {
  const r = (m.nrng || (m.nrng = new RNG((m.seed ^ 0x3c6ef372) >>> 0))).next();
  let s = 0;
  for (const d of ROSTER[fid]) {
    if (d.kind !== kind || (m.difficulty ?? 10) < d.from) continue;
    s += d.share * Math.min(1, 0.4 + 0.15 * ((m.difficulty ?? 10) - d.from));
    if (r < s) return d;
  }
  return null;
}
export function rosterKit(m, fid, e, d) {
  e.n = d.id; e.nd = d;
  e.hp = e.maxHp = Math.round(e.maxHp * d.hp);
  if (d.kind === 'H') e.speed = d.speed * m.biome.speed; else e.speed *= d.speed;
  if (d.r) e.r = d.r;
  if (d.front) { e.front = d.front; e.frontCos = d.frontCos; }
  if (d.shield) { e.shield = e.maxShield = Math.round(e.maxHp * d.shield); e.shieldAt = -99; e.regen = d.regen; e.regenDelay = d.regenDelay; }
  if (d.fly) e.air = HOVER;
  if (d.orbit) { e.spin = e.id % 2 ? 1 : -1; e.orbR = d.orbit * (0.85 + ((e.id * 0.37) % 1) * 0.3); }     // (each its own circle, so they do not stack)
  if (d.calls) { e.calls = d.calls; e.callAt = Infinity; }
}
const HOVER = 0.55;

// ---------------------------------------------------------------- sight
const inEye = (m, e) => { for (const L of [m.uavs, m.relays]) for (const u of L || []) if ((u.x - e.x) ** 2 + (u.y - e.y) ** 2 <= u.r * u.r) return true; return false; };
export function veil(m) {
  for (const e of m.enemies) {
    if (e.dead || !e.nd || !e.nd.see) continue;
    let on = !(e.showUntil > m.t) && !inEye(m, e);
    if (on) for (const a of m.alive) if ((a.x - e.x) ** 2 + (a.y - e.y) ** 2 <= e.nd.see ** 2) { on = false; break; }
    e.cloaked = on;
    if (on) { e.vis = 0; e.spotted = false; }
  }
}

// ---------------------------------------------------------------- moving
function flyTo(e, x, y, sp, dt) {
  const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy);
  if (d < 0.3) { e.vx = 0; e.vy = 0; return; }
  const s = Math.min(sp * dt, d);
  e.vx = (dx / d) * (s / dt); e.vy = (dy / d) * (s / dt); e.x += (dx / d) * s; e.y += (dy / d) * s;
}
// Round and round p at the enemy's own distance, each its own way round.
function circle(e, p, sp, dt) {
  const a = Math.atan2(e.y - p.y, e.x - p.x) + e.spin * 0.45;
  flyTo(e, p.x + Math.cos(a) * e.orbR, p.y + Math.sin(a) * e.orbR, sp, dt);
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const look = (e, p, t, sec = 0.6) => { e.aimA = Math.atan2(p.y - e.y, p.x - e.x); e.aimUntil = t + sec; };
function chase(e, p, sp, dt, size) {
  if (e.tgt && holdHere(e)) { e.vx = 0; e.vy = 0; } else moveToward(e, p.x, p.y, sp, dt, size);
}

export function rosterMove(m, g, e, tgt, dt, size) {
  const d = e.nd, t = m.t;
  if (d.heal && e.hp < e.maxHp && t - e.hurtAt > d.healDelay) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * d.heal * dt);
  const p = nearestTarget(m, e.x, e.y, 70) || (tgt && !tgt.dead ? tgt : null);
  if (p && !d.fly && !d.see && d.kind !== 'H' && dist(e, p) > 75) return false;     // (still far off: it comes on with the others)
  if (!p) { if (!d.fly) return false; const h = homeOf(g, e); flyTo(e, h.x, h.y, e.speed * 1.3, dt); return true; }
  switch (d.id) {
    case 'shriek': return shriekerMove(m, e, d, p, t, dt);
    case 'gunship': case 'watch': circle(e, p, e.speed * 1.4, dt); look(e, p, t); return true;
    case 'elev':
      if (e.hopTo) { flyTo(e, e.hopTo.x, e.hopTo.y, e.speed * 4, dt); if (dist(e, e.hopTo) < 0.5 || t > e.hopTo.until) e.hopTo = null; }
      else circle(e, p, e.speed * 0.8, dt);
      look(e, p, t); return true;
    case 'stalk':
      if (e.fleeUntil > t) { const a = Math.atan2(e.y - p.y, e.x - p.x) + e.id % 3 * 0.4 - 0.4; moveToward(e, e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20, e.speed * 1.7, dt, size); return true; }
      chase(e, p, e.speed * 1.25, dt, size); return true;
    case 'brood':
      if (!e.rageUntil) return false;     // (alive, it comes on with its swarm)
      if (t >= e.rageUntil) { m.killEnemy(e, e.rageBy || 'squad'); return true; }
      chase(e, p, e.speed * d.rageSpeed, dt, size); return true;
    case 'impale':
      if (dist(e, p) <= d.reach * 0.92) { e.vx = 0; e.vy = 0; e.dug = true; look(e, p, t); } else { e.dug = false; moveToward(e, p.x, p.y, e.speed, dt, size); }
      return true;
    case 'hound': {
      const D = dist(e, p);
      if (D < 13 || p.face === undefined) { chase(e, p, e.speed * 1.3, dt, size); return true; }
      const a = p.face + Math.PI + (e.id % 2 ? 0.5 : -0.5), k = Math.min(d.flank, D * 0.7);     // round behind whoever it is after
      moveToward(e, p.x + Math.cos(a) * k * 0.5, p.y + Math.sin(a) * k * 0.5, e.speed * 1.2, dt, size); return true;
    }
    case 'jet': if (tryLeap(m, e, p, dist(e, p), d.leap)) return true; chase(e, p, e.speed * 1.2, dt, size); return true;
    case 'wretch': if (!e.tgt && tryLeap(m, e, p, dist(e, p), d.leap)) return true; chase(e, p, e.speed * 1.3, dt, size); return true;
    case 'zerk': chase(e, p, e.speed * 1.2 * (e.hp < e.maxHp * d.angry ? d.angryMul : 1), dt, size); return true;
    case 'hulk': if (dist(e, p) <= d.atk.range * 0.6) { e.vx = 0; e.vy = 0; } else moveToward(e, p.x, p.y, e.speed, dt, size); return true;
    case 'vote': case 'crush': chase(e, p, e.speed * 1.2, dt, size); return true;
  }
  return false;     // (the spewer waddles in with the swarm)
}
function shriekerMove(m, e, d, p, t, dt) {
  const V = e.dive;
  if (V) {
    flyTo(e, V.x, V.y, e.speed * d.diveSpeed, dt); e.air = 0.12; look(e, V, t);
    if (!V.hit) {
      const a = nearestTarget(m, e.x, e.y, d.atk.range);
      if (a) {
        V.hit = true;
        const hit = m.rng.next() < d.atk.acc;
        m.emit('tracer', { x: e.x, y: e.y, tx: a.x, ty: a.y, s: 'e', f: 'bugs', k: 'L', hit, melee: true, snd: 'bugsL' });
        if (hit) hurtTarget(m, a, d.atk.dmg * m.dmgMul, 'enemy', 'L', e.x, e.y);
      }
    }
    if (dist(e, V) < 1 || t > V.until) { e.dive = null; e.low = false; e.air = HOVER; e.diveAt = t + d.diveEvery * (0.8 + m.rng.next() * 0.5); }
    return true;
  }
  if (e.diveAt === undefined) e.diveAt = t + 1 + m.rng.next() * d.diveEvery;
  const D = dist(e, p);
  if (t >= e.diveAt && D < e.orbR * 1.6 && D > 6) {
    e.dive = { x: p.x + ((p.x - e.x) / D) * 14, y: p.y + ((p.y - e.y) / D) * 14, until: t + 4, hit: false }; e.low = true;     // (down, across them, and up the far side)
    return true;
  }
  circle(e, p, e.speed * 1.3, dt);
  return true;
}

// ---------------------------------------------------------------- attacking
export function rosterAttack(m, g, e, p, dt, t) {
  const d = e.nd, sight = m.faction.sight * m.biome.ping;
  switch (d.id) {
    case 'shriek': return true;     // (its dive is its attack)
    case 'stalk': if (e.fleeUntil > t) return true; if (e.tgt) e.showUntil = t + d.showSec; return false;
    case 'brood': broodCall(m, e, d, t, sight); return false;
    case 'vote': if (e.tgt && e.tgt.type && !e.tgt.dead) { e.tgt.grabUntil = t + 0.4; e.tgt.grabMul = d.grab; } return false;
    case 'impale': impale(m, e, d, p, dt, t); return true;
    case 'hulk': flame(m, e, d, p, dt, t); return true;
    case 'watch': watch(m, e, d, dt, t, Math.min(p.range, sight)); return true;
    case 'gunship': case 'elev': {
      e.atk -= dt;
      if (e.atk > 0) return true;
      const a = nearestTarget(m, e.x, e.y, Math.min(p.range, sight));
      if (!a) { e.atk = 0.3; return true; }
      e.atk = p.every * (0.85 + m.rng.next() * 0.3); reveal(m, e);
      const rk = d.id === 'gunship', fl = rk ? C.variants.bots.flight : d.flight, c = densest(m, a, p.splash), f = m.faction.id;
      for (let i = 0; i < (rk ? d.salvo : 1); i++) {
        const [ox, oy] = m.rng.inDisc(m.rng.next() < p.acc ? 2.5 : 8), tx = c.x + (a.vx || 0) * fl * 0.5 + ox, ty = c.y + (a.vy || 0) * fl * 0.5 + oy;
        m.bossShells.push({ x: tx, y: ty, at: t + fl + i * 0.16, dmg: p.dmg * m.dmgMul, splash: p.splash, fx: e.x, fy: e.y, rocket: rk, mortar: !rk });
        m.emit('tracer', { x: e.x, y: e.y, tx, ty, s: 'e', f, k: 'M', hit: true, big: !rk, rocket: rk, mortar: !rk, fl: fl + i * 0.16, snd: f + 'M' });
      }
      return true;
    }
  }
  return false;
}
function broodCall(m, e, d, t, sight) {
  if (!e.calls || e.rageUntil) return;
  if (e.callAt === Infinity) { if (nearestTarget(m, e.x, e.y, sight)) e.callAt = t + d.callFirst; return; }
  if (t < e.callAt || m.enemies.length + d.pups > C.enemies.hardCap) return;
  e.calls--; e.callAt = t + d.callEvery; reveal(m, e);
  const g = spawnGroup(m, e.x, e.y, 'hunt', { alertT: 45, emerge: true, kinds: Array(d.pups).fill('L') });
  g.reinf = true; g.called = true;     // (young do not call for more)
  m.emit('reinf_spawn', { x: e.x, y: e.y, kind: 'bugs', src: 'brood' });
}
// Its tentacles: marked on the ground `warn` seconds before they come up (the squad runs from the marks as it does from a shell).
function impale(m, e, d, p, dt, t) {
  e.atk -= dt;
  if (e.atk > 0 || !e.dug) return;
  const a = nearestTarget(m, e.x, e.y, d.reach);
  if (!a) { e.atk = 0.4; return; }
  e.atk = p.every; e.spikeAt = t; reveal(m, e);
  const c = densest(m, a, p.splash), L = m.spikes || (m.spikes = []);
  while (L.length && L[0].at < t - 2) L.shift();
  const a0 = m.rng.angle();
  for (let i = 0; i < d.spikes; i++) {
    const k = i ? 5.5 : 0, x = c.x + Math.cos(a0 + i * Math.PI) * k, y = c.y + Math.sin(a0 + i * Math.PI) * k, at = t + d.warn + i * 0.25;
    m.bossShells.push({ x, y, at, dmg: p.dmg * m.dmgMul, splash: p.splash, fx: e.x, fy: e.y, spike: true });
    L.push({ x, y, at, r: p.splash, t0: t });
  }
}
// The hulk's flamethrower: everyone in the cone, through each other.
function flame(m, e, d, p, dt, t) {
  e.atk -= dt;
  if (e.atk > 0) return;
  const a = nearestTarget(m, e.x, e.y, p.range);
  if (!a) { e.atk = 0.2; return; }
  look(e, a, t, 0.8);
  const c = Math.cos(e.face || 0), s = Math.sin(e.face || 0), in1 = (o) => { const dx = o.x - e.x, dy = o.y - e.y; return dx * c + dy * s >= Math.hypot(dx, dy) * Math.cos(d.cone); };
  if (!in1(a)) { e.atk = 0.1; return; }     // (still swinging round to it)
  e.atk = p.every; e.flameUntil = t + 0.45; reveal(m, e);
  const dmg = p.dmg * m.dmgMul;
  m.aGrid.near(e.x, e.y, p.range, (o) => { if (in1(o)) hurtTarget(m, o, dmg, 'enemy', 'H', e.x, e.y); });
  m.tGrid.near(e.x, e.y, p.range, (o) => { if (in1(o)) hurtTarget(m, o, dmg, 'enemy', 'H'); });
  for (const cv of m.civs) if (!cv.dead && !cv.safe && dist(cv, e) <= p.range && in1(cv)) m.hurtCiv(cv, dmg, 'enemy');
  m.emit('burn', { x: e.x, y: e.y, tx: a.x, ty: a.y });
}
// The watcher: it has to keep someone in view the whole time, and a call for help has to be possible at all just then.
function watch(m, e, d, dt, t, range) {
  if (e.sent) return;
  const st = m.reinf, a = nearestTarget(m, e.x, e.y, range);
  e.seen = a || null;
  if (!a || t < st.readyAt || st.active >= C.reinf.maxActive) { e.watchT = Math.max(0, (e.watchT || 0) - dt); return; }
  if (!e.watchT) reveal(m, e);
  e.watchT = (e.watchT || 0) + dt;
  if (e.watchT < d.callSec) return;
  e.sent = true; e.seen = null;
  st.readyAt = t + C.reinf.cooldownSec / Math.max(0.6, m.pressure);
  callReinforcements(m, e.x, e.y, 'flare', { count: 1 });
}

// ---------------------------------------------------------------- hit and killed
// The share of a blast an enemy takes: one in the air is mostly over it; a wretch springs clear of the first. ground: the blast is on
// the ground (a strike, a mine, a grenade), not a round that hits it.
export function blastShare(m, e, dmg, above) {
  const d = e.nd;
  if (d.fly && !e.low) return d.fly;
  if (d.dodge && above && dmg >= 60 && m.t >= (e.dodgeAt || 0) && !(e.stunUntil > m.t)) {
    e.dodgeAt = m.t + d.dodgeCool;
    const a = m.rng.angle(), x = e.x + Math.cos(a) * d.dodgeDist, y = e.y + Math.sin(a) * d.dodgeDist;
    if (!m.terrain.blocked(x, y)) { m.emit('leap', { x: e.x, y: e.y, tx: x, ty: y, id: e.id }); e.lp = { t0: m.t, dur: 0.28, x0: e.x, y0: e.y, x1: x, y1: y, face: a, cool: 1 }; }
    return 0;
  }
  return 1;
}
export function onHurt(m, e) {
  const d = e.nd, t = m.t;
  if (d.see) {
    e.showUntil = t + d.showSec;
    if (!e.fled && e.hp > 0 && e.hp < e.maxHp * d.fleeAt) { e.fled = true; e.fleeUntil = t + d.fleeSec; e.showUntil = t + 0.7; }
  }
  if (d.hop && !e.hopTo && t >= (e.hopAt || 0)) {
    e.hopAt = t + d.hopCool;
    const a = (e.aimA || 0) + e.spin * Math.PI / 2;
    e.hopTo = { x: e.x + Math.cos(a) * d.hop, y: e.y + Math.sin(a) * d.hop, until: t + 1.5 };
  }
}
// True when it is not done yet: the brood commander's body keeps coming.
export function lastGasp(m, e, by) {
  const d = e.nd;
  if (!d.rageSec || e.rageUntil || e.hp < -e.maxHp * d.over) return false;
  e.rageUntil = m.t + d.rageSec; e.rageBy = by; e.hp = Math.max(1, Math.round(e.maxHp * d.rageHp)); e.stunUntil = 0;
  m.emit('gunhit', { x: e.x, y: e.y, fac: 'bugs', kind: 'H', boss: false });
  return true;
}
export function onKill(m, e, by) {
  const B = e.nd.burst;
  if (!B) return;
  const acid = e.n === 'spew', near = [];
  m.emit('boom', { x: e.x, y: e.y, r: B.r, dmg: B.dmg, by: 'enemy', acid });
  m.eGrid.near(e.x, e.y, B.r, (o) => { if (o !== e && !o.dead && !o.boss) near.push(o); });
  for (const o of near) hurtEnemy(m, o, B.own, by, e.x, e.y, '');     // (whoever set it off gets the credit for what it takes with it)
  near.length = 0;
  m.aGrid.near(e.x, e.y, B.r, (o) => { near.push(o); }); m.tGrid.near(e.x, e.y, B.r, (o) => { near.push(o); });
  for (const o of near) hurtTarget(m, o, B.dmg * m.dmgMul, 'enemy', 'M', e.x, e.y);
  for (const c of m.civs) if (!c.dead && !c.safe && dist(c, e) <= B.r) m.hurtCiv(c, B.dmg * m.dmgMul, 'enemy');
}
