// (0.64) How a support weapon fires, for the ones that are not one shot at one enemy (data/arsenal.js, sw.style), and what a shot
// leaves behind (gas, fire, a stun). sim/strat.js picks the target and keeps the ammunition; guard dogs use the cone and the chain.
import { fireShot, hurtEnemy, damageArea } from './combat.js';
import { alertGroup } from './enemies.js';

const TAUR = Math.PI;
const inCone = (x, y, ang, cone, o) => { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy); return d < 2.5 || dx * Math.cos(ang) + dy * Math.sin(ang) >= d * Math.cos(Math.min(cone, TAUR)); };
const face = (m, a, e) => { const ang = Math.atan2(e.y - a.y, e.x - a.x); if (a.face !== undefined && !a.kind) { a.aimA = ang; a.aimUntil = m.t + 0.7; } else a.face = ang; a.shotAt = m.t; return ang; };
const hit = (m, a, e, dmg, mult, pierce = false) => {
  if (e.drop) { m.damageDrop(e, dmg * (mult.H ?? 1), 'strat'); return; }
  alertGroup(m, e.g); hurtEnemy(m, e, dmg, 'strat', a.x, a.y, undefined, pierce, mult[e.kind] ?? 1);
};
export const stun = (m, e, sec) => { if (!e.boss && e.g) e.stunUntil = Math.max(e.stunUntil || 0, m.t + (e.kind === 'H' ? sec * 0.5 : sec)); };
const ground = (m, z, x, y, at = 0) => m.queue.push({ at: m.t + at, type: 'zone', kind: z.kind, x, y, r: z.r, sec: z.sec, dps: z.dps || 0, by: 'strat' });

// Everything in the cone at once: fire, or gas that spoils their aim. n: how many puffs so far (every other one is drawn).
export function cone(m, a, e, w, dmg, n) {
  const ang = face(m, a, e), L = [];
  m.eGrid.near(a.x, a.y, w.range, (o) => { if (o.vis > 0 && inCone(a.x, a.y, ang, w.cone || 0.4, o)) L.push(o); });
  for (const o of L) { hit(m, a, o, dmg, w.mult); if (w.gas && !o.dead) o.gasUntil = m.t + 1.2; }
  if (e.drop) hit(m, a, e, dmg, w.mult);
  if (n % 2) m.emit('burn', { x: a.x, y: a.y, tx: a.x + Math.cos(ang) * w.range * 0.9, ty: a.y + Math.sin(ang) * w.range * 0.9, gas: !!w.gas });
  if (!(n % 3)) m.emit('tracer', { x: a.x, y: a.y, tx: e.x, ty: e.y, s: 'a', hit: false, big: false, mute: true, snd: w.snd });     // (its sound; the flames are the picture)
  if (w.zone && n % w.zoneEvery === w.zoneEvery - 1) ground(m, w.zone, e.x, e.y);
}
// Lightning: the target, then the nearest to it that has not been hit, and so on.
export function chain(m, a, e, w, dmg) {
  face(m, a, e);
  const done = new Set(); let from = a, o = e;
  for (let i = 0; i < w.chain && o; i++) {
    done.add(o);
    m.emit('tracer', { x: from.x, y: from.y, tx: o.x, ty: o.y, s: 'a', hit: true, big: false, zap: true, snd: i ? '' : 'zap' });
    hit(m, a, o, dmg * (1 - 0.12 * i), w.mult); if (w.stun) stun(m, o, w.stun);
    from = o; let best = null, bd = Infinity;
    m.eGrid.near(o.x, o.y, 11, (q, d2) => { if (!done.has(q) && !q.dead && q.vis > 0 && d2 < bd) { bd = d2; best = q; } });
    o = best;
  }
}

// One pull of the trigger. w is the weapon in hand, dmg its damage already scaled.
export function fireWeapon(m, a, w, e, dmg) {
  const rng = m.rng, n = w.shots = (w.shots || 0) + 1;
  switch (w.style) {
    case 'cone': cone(m, a, e, w, dmg, n); return;
    case 'chain': chain(m, a, e, w, dmg); return;
    case 'beam': {
      face(m, a, e);
      if (w.lit !== e) { w.lit = e; w.litT = 0; }
      w.litT += w.every;
      if (w.heat) { w.hot = (w.hot || 0) + w.every / w.heat.sec; if (w.hot >= 1) w.cooling = true; }
      hit(m, a, e, dmg * (1 + (w.ramp.to - 1) * Math.min(1, w.litT / w.ramp.sec)), w.mult, w.pierce);
      if (!w.saw || n % 3 === 0) m.emit('tracer', { x: a.x, y: a.y, tx: e.x, ty: e.y, s: 'a', hit: true, big: false, laser: !w.saw, slash: !!w.saw, snd: w.snd });
      return;
    }
    case 'melee': {
      const ang = face(m, a, e);
      m.emit('tracer', { x: a.x, y: a.y, tx: a.x + Math.cos(ang) * w.range, ty: a.y + Math.sin(ang) * w.range, s: 'a', hit: true, big: w.dmg > 400, slash: true, snd: w.snd });
      if (w.splash > 0) {
        damageArea(m, e.x, e.y, w.splash, dmg, w.mult, 'strat', 'none', undefined, a.x, a.y);
        if (e.drop) hit(m, a, e, dmg, w.mult);
        m.emit('boom', { x: e.x, y: e.y, r: w.splash, dmg: w.dmg, by: 'strat' });
      } else { const L = []; m.eGrid.near(a.x, a.y, w.range, (o) => { if (inCone(a.x, a.y, ang, w.cone, o)) L.push(o); }); for (const o of L) hit(m, a, o, dmg, w.mult); }
      return;
    }
    case 'salvo': {
      const L = [e];
      m.eGrid.near(a.x, a.y, w.range, (o) => { if (o !== e && o.vis > 0 && !o.dead && (m.squad.free || o.g.state === 'hunt')) L.push(o); });
      const rest = L.slice(1).sort((p, q) => (q.kind === 'M') - (p.kind === 'M') || Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y));
      for (let i = 0; i < w.n; i++) { const o = i === 0 ? e : rest.length ? rest[(i - 1) % rest.length] : e; fireShot(m, a, o, { dmg, acc: w.acc, splash: w.splash, mult: w.mult, flight: 0.6 + i * 0.07 }, 'strat', 'a', i ? '' : w.snd); }
      return;
    }
    case 'flak': {
      face(m, a, e);
      m.emit('tracer', { x: a.x, y: a.y, tx: e.x, ty: e.y, s: 'a', hit: true, big: true, fl: 0.6, snd: w.snd });
      for (let i = 0; i < w.n; i++) { const [dx, dy] = rng.inDisc(w.len); m.shells.push({ x: e.x + dx, y: e.y + dy, at: m.t + 0.6 + i * 0.05, dmg, splash: w.splash, mult: w.mult, by: 'strat', friendly: true, quiet: true }); }
      if (e.drop) hit(m, a, e, dmg * 2, w.mult);
      return;
    }
    case 'charge': {     // (it sticks to what it hits, and goes off a moment later wherever that is by then)
      face(m, a, e);
      m.emit('tracer', { x: a.x, y: a.y, tx: e.x, ty: e.y, s: 'a', hit: true, big: true, fl: 0.6, snd: w.snd });
      m.shells.push({ x: e.x, y: e.y, at: m.t + w.fuse, land: m.t + 0.6, born: m.t, gren: true, lock: e.g ? e : null, dmg, splash: w.splash, mult: w.mult, by: 'strat', friendly: true, fx: a.x, fy: a.y });
      if (e.drop) hit(m, a, e, dmg, w.mult);
      return;
    }
    default: {
      const fl = w.splash > 0 && w.range > 40 && !w.beam ? w.drop || 0.35 : 0;
      const ok = fireShot(m, a, e, { dmg, acc: w.acc, splash: w.splash, mult: w.mult, flight: fl, pierce: !!w.pierce, laser: !!w.beam }, 'strat', 'a', w.snd);
      if (e.drop) return;
      if (w.zone) ground(m, w.zone, e.x + (ok ? 0 : rng.range(-4, 4)), e.y + (ok ? 0 : rng.range(-4, 4)), fl);
      if (w.stun && ok) { m.queue.push({ at: m.t + fl, type: 'stun', x: e.x, y: e.y, r: w.splash + 2.5, sec: w.stun }); }
    }
  }
}
// A weapon that heats up cools while it is not firing (and, once it has overheated, before it fires again).
export function coolDown(w, dt, firing) {
  if (!w.heat || (firing && !w.cooling)) return;
  w.hot = Math.max(0, (w.hot || 0) - dt / w.heat.cool);
  if (w.hot <= 0) w.cooling = false;
}
export const weaponSound = (id) => WSND[id] || 'ac';
const WSND = { recoilless: 'rocket', autocannon: 'ac', flamethrower: 'flame', railgun: 'rail', mg43: 'mg', spear: 'missile', eat: 'rocket',
  stalwart: 'mg', hmg: 'frvgun', maxigun: 'gat', bullet_storm: 'gat', amr: 'rail', apex: 'rail', laser_cannon: 'beamy', quasar: 'rail', nova: 'rail', epoch: 'rocket', meltagun: 'flame', arc_thrower: 'zap',
  commando: 'rocket', leveller: 'rocket', airburst_rl: 'rocket', wasp: 'missile', shield_piercer: 'missile', eat_napalm: 'rocket', grenade_l: 'ac', belt_gl: 'ac', deescalator: 'ac', speargun: 'ac',
  cremator: 'flame', sterilizer: 'flame', true_flag: 'thud', breach_hammer: 'thud', defoliator: 'beamy', c4: 'thud' };
