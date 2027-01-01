// (0.64) What the enemies of the roster do (their numbers and what each is for: data/roster.js). An enemy of the roster carries its
// definition as e.nd and its id as e.n. The hooks, in the order a step meets them:
//   rollRoster    whether a draw becomes one, and which; rosterKit gives it its own health, speed and shield (director.js)
//   veil          after sight is worked out: who is hidden, who is led, who is still under the ground (mission.js)
//   rosterMove    how it moves while it hunts; false: it moves as its faction does (enemies.js)
//   rosterAttack  how it attacks; false: the ordinary attack, with its own profile (enemies.js)
//   onHurt, lastGasp, onKill   when it is hit, when that should kill it, and when it is dead (combat.js, mission.js)
import { CONFIG as C } from '../config.js';
import { ROSTER, SHARE, STRAINS, STRAIN, standIn } from '../data/roster.js';
import { RNG } from '../util/rng.js';
import { hurtTarget, hurtEnemy, nearestTarget, reveal } from './combat.js';
import { moveToward, tryLeap, densest, homeOf, holdHere } from './enemies.js';
import { spawnGroup } from './director.js';
import { callReinforcements } from './reinforce.js';

// ---------------------------------------------------------------- spawning
// The draw comes from a stream of its own, so the map and the older enemies stay as they were on every seed.
const phase = (m) => Math.min(1, 0.4 + 0.15 * ((m.difficulty ?? 10) - 1));
export function rollRoster(m, fid, kind) {
  const g = m.nrng || (m.nrng = new RNG((m.seed ^ 0x3c6ef372) >>> 0)), r = g.next(), lvl = m.difficulty ?? 10, st = m.strain || '';
  const share = (SHARE[fid][kind] || 0) * phase(m);
  if (r >= (st ? Math.min(STRAIN.most, share * STRAIN.more) : share)) return null;
  const pick = (own) => {
    let sum = 0;
    const can = (d) => d.kind === kind && lvl >= d.from && (d.strain || '') === own && standIn(fid, st, d.id, lvl) === d.id;
    for (const d of ROSTER[fid]) if (can(d)) sum += d.w;
    if (!sum) return null;
    let q = g.next() * sum;
    for (const d of ROSTER[fid]) if (can(d) && (q -= d.w) < 0) return d;
    return null;
  };
  return (st && g.next() < STRAIN.part && pick(st)) || pick('');
}
// Which subfaction holds this mission, if any. From the seed alone, so the briefing and the mission agree.
export function rollStrain(seed, fid, lvl) {
  if (lvl < STRAIN.from) return '';
  const g = new RNG((seed ^ 0x71a94c2b) >>> 0), L = STRAINS[fid];
  return g.next() < STRAIN.chance ? L[g.int(L.length)] : '';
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
const hurry = (m, q, mul) => { if (q.dead || q.boss) return; if (!(q.hasteUntil > m.t)) { q.hasteMul = mul; q.speed *= mul; } q.hasteUntil = m.t + 0.5; };
export function veil(m) {
  const t = m.t;
  for (const e of m.enemies) {
    if (e.dead) continue;
    if (e.hasteUntil !== undefined && t >= e.hasteUntil) { e.speed /= e.hasteMul; e.hasteUntil = undefined; }
    if (!e.nd) continue;
    if (e.under && e.g.state !== 'hunt') surface(m, e);
    if (e.nd.lead && (e.leadT = (e.leadT ?? (e.id % 10) * 0.03) - 0.034) <= 0) { e.leadT = 0.3; m.eGrid.near(e.x, e.y, e.nd.lead.r, (q) => { if (q !== e && !(q.nd && q.nd.lead)) hurry(m, q, e.nd.lead.mul); }); }
    if (e.nd.spore) for (const q of m.acidPools || []) if (q.kind === 'spore' && (q.x - e.x) ** 2 + (q.y - e.y) ** 2 <= q.r * q.r) { hurry(m, e, 1.35); break; }
    if (e.smokeUntil !== undefined && t >= e.smokeUntil) { e.smokeUntil = undefined; e.soak = 0; }
    if (!e.nd.see) continue;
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
  const far = d.act === 'spikes' || d.move === 'stand' ? 110 : 70, p = nearestTarget(m, e.x, e.y, far) || (tgt && !tgt.dead ? tgt : null);
  const D = p ? dist(e, p) : 0;
  if (!d.move || (p && !d.fly && !d.see && d.move !== 'burrow' && d.kind !== 'H' && D > 75)) return false;     // (still far off: it comes on with the others)
  if (!p) { if (!d.fly) return false; e.low = false; e.runTo = null; const h = homeOf(g, e); flyTo(e, h.x, h.y, e.speed * 1.3, dt); return true; }
  if (d.ram && ram(m, e, d, p, D, dt, size)) return true;
  if (d.leap && !e.tgt && !e.under && tryLeap(m, e, p, D, d.leap)) return true;
  switch (d.move) {
    case 'dive': return shriekerMove(m, e, d, p, t, dt);
    case 'strafe': return strafe(m, e, d, p, D, t, dt);
    case 'orbit':
      if (e.hopTo) { flyTo(e, e.hopTo.x, e.hopTo.y, e.speed * 4, dt); if (dist(e, e.hopTo) < 0.5 || t > e.hopTo.until) e.hopTo = null; }
      else circle(e, p, e.speed * (d.hop ? 0.8 : 1.4), dt);
      look(e, p, t); return true;
    case 'stalk':
      if (e.fleeUntil > t) { const a = Math.atan2(e.y - p.y, e.x - p.x) + e.id % 3 * 0.4 - 0.4; moveToward(e, e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20, e.speed * 1.7, dt, size); return true; }
      chase(e, p, e.speed * 1.25, dt, size); return true;
    case 'brood':
      if (!e.rageUntil) return false;     // (alive, it comes on with its swarm)
      if (t >= e.rageUntil) { m.killEnemy(e, e.rageBy || 'squad'); return true; }
      chase(e, p, e.speed * d.rageSpeed, dt, size); return true;
    case 'dig':
      if (D <= d.reach * 0.92) { e.vx = 0; e.vy = 0; e.dug = true; look(e, p, t); } else { e.dug = false; moveToward(e, p.x, p.y, e.speed, dt, size); }
      return true;
    case 'burrow':
      if (e.under === undefined && D > d.out + 4) { e.under = true; e.soak = 0.2; m.emit('leap_land', { x: e.x, y: e.y }); }
      if (e.under) { if (D <= d.out) surface(m, e); else { moveToward(e, p.x, p.y, e.speed * 1.35, dt, size); return true; } }
      if (d.stay) { e.vx = 0; e.vy = 0; look(e, p, t); if (D > d.atk.range * 1.3) e.under = undefined; return true; }
      if (D > 45 && t > e.upAt + 6) e.under = undefined;     // (left behind: down again)
      chase(e, p, e.speed * 1.2, dt, size); return true;
    case 'flank': {
      if (D < 13 || p.face === undefined) { chase(e, p, e.speed * 1.3, dt, size); return true; }
      const a = p.face + Math.PI + (e.id % 2 ? 0.5 : -0.5), k = Math.min(d.flank, D * 0.7);     // round behind whoever it is after
      moveToward(e, p.x + Math.cos(a) * k * 0.5, p.y + Math.sin(a) * k * 0.5, e.speed * 1.2, dt, size); return true;
    }
    case 'leap': chase(e, p, e.speed * 1.25, dt, size); return true;
    case 'stand': if (D <= d.atk.range * (d.near || 0.6) && (!e.tgt || holdHere(e))) { e.vx = 0; e.vy = 0; } else moveToward(e, p.x, p.y, e.speed, dt, size); return true;
    case 'rush': chase(e, p, e.speed * 1.2 * (d.angry && e.hp < e.maxHp * d.angry ? d.angryMul : 1), dt, size); return true;
  }
  return false;
}
// Up out of the ground.
function surface(m, e) { e.under = false; e.upAt = m.t; e.soak = 0; e.atk = Math.min(e.atk, 0.25); m.emit('leap_land', { x: e.x, y: e.y }); }
// Head down in a straight line at where someone stood; whoever is in the way when it gets there pays for it.
function ram(m, e, d, p, D, dt, size) {
  const R = d.ram, t = m.t;
  if (e.ram) {
    const a = nearestTarget(m, e.x, e.y, (e.r || 4) * 0.6 + 2.5);
    if (a) { hurtTarget(m, a, R.dmg * m.dmgMul, 'enemy', d.id, e.x, e.y); m.emit('boom', { x: a.x, y: a.y, r: 2, dmg: R.dmg, by: 'enemy', stomp: true }); }
    if (a || t > e.ram.until || dist(e, e.ram) < 1.5) { e.ram = null; e.ramAt = t + R.cool; return false; }
    moveToward(e, e.ram.x, e.ram.y, e.speed * R.mul, dt, size); return true;
  }
  if (t < (e.ramAt || 0) || D < R.minD || D > R.maxD || e.rageUntil) return false;
  const k = (D + 6) / D; e.ram = { x: e.x + (p.x - e.x) * k, y: e.y + (p.y - e.y) * k, until: t + R.maxD / (e.speed * R.mul) + 0.5 }; look(e, p, t, 1.5); reveal(m, e);
  return true;
}
// A strafing run: far out and round, then in low at whoever it picked. `warn` seconds short of them it settles on a line, which is
// marked on the ground and burns under it as it passes over.
function strafe(m, e, d, p, D, t, dt) {
  const R = d.run;
  if (e.runTo) {
    flyTo(e, e.runTo.x, e.runTo.y, e.speed * 2.6, dt); look(e, e.runTo, t);
    if (dist(e, e.runTo) < 2 || t > e.runTo.until) { e.runTo = null; e.low = false; e.air = HOVER; e.runAt = t + d.runEvery * (0.85 + m.rng.next() * 0.4); }
    return true;
  }
  if (e.runAt === undefined) e.runAt = t + 2 + m.rng.next() * d.runEvery;
  if (t >= e.runAt && D < e.orbR * 1.35 && (D > 30 || e.diving)) {
    const v = e.speed * 2.6, half = R.n * R.gap / 2;
    if (!e.diving) { e.diving = true; e.low = true; e.air = 0.3; reveal(m, e); m.emit('strafe', { x: e.x, y: e.y, tx: p.x, ty: p.y, f: m.faction.id }); }
    if (D > v * R.warn + half) { flyTo(e, p.x, p.y, v, dt); look(e, p, t); return true; }
    e.diving = false;
    const ux = (p.x - e.x) / D, uy = (p.y - e.y) / D, x0 = p.x + (p.vx || 0) * R.warn * 0.5, y0 = p.y + (p.vy || 0) * R.warn * 0.5;
    e.runTo = { x: p.x + ux * 55, y: p.y + uy * 55, until: t + 8, x0: x0 - ux * R.n * R.gap / 2, y0: y0 - uy * R.n * R.gap / 2, x1: x0 + ux * R.n * R.gap / 2, y1: y0 + uy * R.n * R.gap / 2, w: R.splash, hit: t + Math.max(R.warn, (D + R.n * R.gap / 2) / v) };
    for (let i = 0; i < R.n; i++) {
      const o = (i - (R.n - 1) / 2) * R.gap;
      m.bossShells.push({ x: x0 + ux * o, y: y0 + uy * o, at: t + Math.max(R.warn, (D + o) / v), dmg: R.dmg * m.dmgMul, splash: R.splash, fx: e.x, fy: e.y, rocket: true, strafe: true });
    }
    return true;
  }
  if (e.diving) { e.diving = false; e.low = false; e.air = HOVER; }
  circle(e, p, e.speed * 1.4, dt); look(e, p, t);
  return true;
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
        if (hit) hurtTarget(m, a, d.atk.dmg * m.dmgMul, 'enemy', d.id, e.x, e.y);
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
  if (e.under) return true;     // (nothing to be done from down there)
  if (d.side) lob(m, e, d.side, d.side, 'atk2', dt, t, sight);
  if (d.stomp && t >= (e.stompAt || 0)) {
    const a = nearestTarget(m, e.x, e.y, d.stomp.range);
    if (a) { e.stompAt = t + d.stomp.every; hurtNear(m, e.x, e.y, d.stomp.range, d.stomp.dmg * m.dmgMul, 'H', e); m.emit('boom', { x: e.x, y: e.y, r: d.stomp.range, dmg: d.stomp.dmg, by: 'enemy', stomp: true }); }
  }
  if (e.tgt && !e.tgt.dead && e.tgt.type) {     // hands, webs and spit that hold someone back
    if (d.grab) { e.tgt.grabUntil = t + 0.4; e.tgt.grabMul = d.grab; }
    else if (d.slow && e.atk <= dt) { e.tgt.grabUntil = t + 1.4; e.tgt.grabMul = d.slow; }
  }
  switch (d.act) {
    case 'none': return true;     // (its dive, or its run, is its attack)
    case 'stalk': if (e.fleeUntil > t) return true; if (e.tgt) e.showUntil = t + d.showSec; return false;
    case 'call': broodCall(m, e, d, t, sight); return false;
    case 'spikes': impale(m, e, d, p, dt, t); return true;
    case 'cone': flame(m, e, d, p, dt, t); return true;
    case 'watch': watch(m, e, d, dt, t, Math.min(p.range, sight)); return true;
    case 'lob': lob(m, e, d.lob, p, 'atk', dt, t, sight); return true;
    case 'smoke':
      if (!e.smoked && nearestTarget(m, e.x, e.y, 42)) { e.smoked = true; e.smokeUntil = t + d.smoke; e.soak = 0.35; m.emit('leap_land', { x: e.x, y: e.y }); }
      return false;
  }
  return false;
}
function hurtNear(m, x, y, r, dmg, src, from) {
  m.aGrid.near(x, y, r, (o) => hurtTarget(m, o, dmg, 'enemy', src, from.x, from.y)); m.tGrid.near(x, y, r, (o) => hurtTarget(m, o, dmg, 'enemy', src));
  for (const c of m.civs) if (!c.dead && !c.safe && (c.x - x) ** 2 + (c.y - y) ** 2 <= r * r) m.hurtCiv(c, dmg, 'enemy');
}
// Anything thrown, fired in an arc or launched: n of them, `gap` s apart, each `flight` s in the air and landing within `scatter` m
// of the thickest bunch near its target, or of the target itself if there is only one to throw (three times as wide when it misses). L how it flies, p how far, how hard, how often.
function lob(m, e, L, p, clock, dt, t, sight) {
  e[clock] = (e[clock] ?? 1 + (e.id % 7) * 0.4) - dt;
  if (e[clock] > 0) return;
  const reach = L.type === 'mortar' && p.range > sight ? p.range : Math.min(p.range, sight), a = nearestTarget(m, e.x, e.y, reach);
  if (!a) { e[clock] = 0.3; return; }
  e[clock] = p.every * (0.85 + m.rng.next() * 0.3); reveal(m, e); look(e, a, t, 0.9);
  const f = m.faction.id, fl = L.flight, c = L.n > 1 ? densest(m, a, p.splash) : a, wide = (m.rng.next() < p.acc ? 1 : 3) * L.scatter, rk = L.type === 'rocket' || L.type === 'plasma', mo = L.type === 'mortar';
  e.firedAt = t;
  for (let i = 0; i < L.n; i++) {
    const [ox, oy] = m.rng.inDisc(wide), tx = c.x + (a.vx || 0) * fl * 0.5 + ox, ty = c.y + (a.vy || 0) * fl * 0.5 + oy, w = i * (L.gap || 0);
    m.bossShells.push({ x: tx, y: ty, at: t + fl + w, dmg: p.dmg * m.dmgMul, splash: p.splash, fx: e.x, fy: e.y, rocket: rk, mortar: mo, pool: L.pool || false, web: L.type === 'web' });
    m.emit('tracer', { x: e.x, y: e.y, tx, ty, s: 'e', f, k: 'M', hit: true, big: !rk, rocket: rk && L.type !== 'plasma', mortar: mo, fl: fl + w, snd: i % 3 ? 'quiet' : f + 'M' });
  }
}
function broodCall(m, e, d, t, sight) {
  if (!e.calls || e.rageUntil) return;
  if (e.callAt === Infinity) { if (nearestTarget(m, e.x, e.y, sight)) e.callAt = t + d.callFirst; return; }
  if (t < e.callAt || m.enemies.length + d.pups > C.enemies.hardCap) return;
  e.calls--; e.callAt = t + d.callEvery; reveal(m, e);
  const g = spawnGroup(m, e.x, e.y, 'hunt', { alertT: 45, emerge: true, kinds: Array(d.pups).fill(standIn(m.faction.id, m.strain, d.young, m.difficulty ?? 10)) });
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
// A flamethrower, or a gut full of bile: everyone in the cone, through each other.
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
  m.aGrid.near(e.x, e.y, p.range, (o) => { if (in1(o)) hurtTarget(m, o, dmg, 'enemy', d.id, e.x, e.y); });
  m.tGrid.near(e.x, e.y, p.range, (o) => { if (in1(o)) hurtTarget(m, o, dmg, 'enemy', d.id); });
  for (const cv of m.civs) if (!cv.dead && !cv.safe && dist(cv, e) <= p.range && in1(cv)) m.hurtCiv(cv, dmg, 'enemy');
  m.emit('burn', { x: e.x, y: e.y, tx: a.x, ty: a.y, acid: d.spray === 'acid' });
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
  if (e.under) { if (dmg >= 40) surface(m, e); return 1; }     // (a blast digs it out)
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
  const B = e.nd.burst, L = e.nd.lead, near = [];
  if (L && L.stun) m.eGrid.near(e.x, e.y, L.r, (o) => { if (o !== e && !o.dead && !o.boss && o.kind !== 'H') o.stunUntil = Math.max(o.stunUntil || 0, m.t + L.stun); });
  if (!B) return;
  if (B.pool) addPool(m, e.x, e.y, B.pool);
  if (!B.r) return;
  const acid = m.faction.id === 'bugs';
  m.emit('boom', { x: e.x, y: e.y, r: B.r, dmg: B.dmg, by: 'enemy', acid });
  m.eGrid.near(e.x, e.y, B.r, (o) => { if (o !== e && !o.dead && !o.boss) near.push(o); });
  for (const o of near) hurtEnemy(m, o, B.own, by, e.x, e.y, '');     // (whoever set it off gets the credit for what it takes with it)
  near.length = 0;
  m.aGrid.near(e.x, e.y, B.r, (o) => { near.push(o); }); m.tGrid.near(e.x, e.y, B.r, (o) => { near.push(o); });
  for (const o of near) hurtTarget(m, o, B.dmg * m.dmgMul, 'enemy', e.n, e.x, e.y);
  for (const c of m.civs) if (!c.dead && !c.safe && dist(c, e) <= B.r) m.hurtCiv(c, B.dmg * m.dmgMul, 'enemy');
}
// Something left on the ground for a while (boss.js burns whoever stands in it).
export function addPool(m, x, y, P) { const L = m.acidPools = m.acidPools || []; if (L.length < 60) L.push({ x, y, r: P.r, kind: P.kind, dps: P.dps, slow: P.slow || 0, until: m.t + P.sec, born: m.t, tick: 0 }); }
