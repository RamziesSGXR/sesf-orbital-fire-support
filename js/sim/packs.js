// (0.64) What a Helldiver carries on his back (data/arsenal.js, pk): a shield of his own, a plate, a wall of light, supplies for
// the others, a hover or a warp pack, or a Hellbomb. One each. a.pack = { id, pk, p, hp, ... }; it goes when he does.
import { CONFIG as C } from '../config.js';
import { STRATS } from '../data/strat.js';
import { aoClamp } from './ao.js';
import { bark } from './chatter.js';
import { t as tr } from '../i18n.js';

const M1 = { L: 1, M: 1, H: 1, B: 1 };
export function givePack(m, a, id) {
  const d = STRATS[id], p = d.p;
  a.pack = { id, pk: d.pk, p, hp: p.hp || 0, maxHp: p.hp || 0, n: p.n || 0, downTill: 0, hitAt: -9, at: m.t + 2, hoverUntil: 0 };
  m.emit('asset_new', { kind: 'pack', sid: id, x: a.x, y: a.y });
  m.notice(tr('n.pickedUp', { who: m.tag(a), name: d.name.toUpperCase() }), 'info');
}
const spent = (m, a) => { const id = a.pack.id; a.pack = null; m.emit('asset_down', { kind: 'pack', sid: id, x: a.x, y: a.y, why: 'spent' }); };
const front = (a, fx, fy, arc) => { if (fx === undefined || fx === null) return false; let d = Math.atan2(fy - a.y, fx - a.x) - (a.aimUntil > 0 && a.aimA !== undefined ? a.aimA : a.face || 0); d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return Math.abs(d) <= arc; };

// What is left of a hit once the pack (his own, or the wall of light of one beside him) has had its share. Called by hurtAlly.
export function packTakes(m, a, dmg, fx, fy) {
  const q = a.pack;
  if (q) {
    if (q.pk === 'bubble' && q.hp > 0) return soak(m, a, q, dmg);
    if (q.pk === 'plate' && front(a, fx, fy, q.p.arc)) { const take = Math.min(q.hp, dmg * (1 - q.p.take)); q.hp -= take; q.hitAt = m.t; if (q.hp <= 0) spent(m, a); return dmg - take; }
    if (q.pk === 'hover' && m.t < q.hoverUntil && fx !== undefined && fx !== null && Math.hypot(fx - a.x, fy - a.y) < 9) return 0;     // (out of reach of anything on the ground beside him)
  }
  for (const o of m.hdAlive) {
    const w = o.pack; if (!w || w.pk !== 'wall' || w.hp <= 0 || o.dead) continue;
    if ((o === a || (o.x - a.x) ** 2 + (o.y - a.y) ** 2 <= w.p.r * w.p.r) && front(o, fx, fy, w.p.arc)) return soak(m, o, w, dmg);
  }
  return dmg;
}
function soak(m, a, q, dmg) {
  const take = Math.min(q.hp, dmg); q.hp -= take; q.hitAt = m.t;
  if (q.hp <= 0) { q.downTill = m.t + q.p.back; m.emit('pack_break', { x: a.x, y: a.y }); }
  return dmg - take;
}

const low = (a) => a.stims <= 1 || a.gren <= 0 || (a.sw && !a.sw.cell && a.sw.left < a.sw.ammo * 0.35);
export function updatePacks(m, dt) {
  const t = m.t;
  for (const a of m.hdAlive) {
    const q = a.pack; if (!q || a.dead) continue;
    const P = q.p;
    if (q.pk === 'bubble' || q.pk === 'wall') {
      if (q.hp <= 0) { if (t >= q.downTill) q.hp = q.maxHp; }
      else if (t - q.hitAt > P.calm) q.hp = Math.min(q.maxHp, q.hp + P.regen * dt);
      continue;
    }
    if (a.mounted || (a.mech && a.mech.hp > 0) || t < q.at) continue;
    q.at = t + 0.25;
    if (q.pk === 'supply') {
      let who = low(a) ? a : null;
      if (!who) for (const o of m.hdAlive) if (o !== a && !o.mounted && low(o) && (o.x - a.x) ** 2 + (o.y - a.y) ** 2 <= P.r * P.r) { who = o; break; }
      if (who) {
        who.stims = Math.min(C.hd.stims, who.stims + 2); who.gren = Math.min(C.hd.grenades, who.gren + 2);
        if (who.sw) who.sw.left = Math.min(who.sw.ammo, who.sw.left + Math.ceil(who.sw.ammo * 0.5));
        m.emit('heal', { x: a.x, y: a.y, tx: who.x, ty: who.y, id: who.id });
        q.at = t + 4; if (--q.n <= 0) spent(m, a);
      }
    } else if (q.pk === 'hover') {
      if (t >= (q.ready || 0) && m.eGrid.nearest(a.x, a.y, P.near)) { q.hoverUntil = t + P.sec; q.ready = t + P.sec + P.cool; }
    } else if (q.pk === 'warp') {
      if (t < (q.ready || 0)) continue;
      let n = 0, sx = 0, sy = 0;
      m.eGrid.near(a.x, a.y, P.near, (e) => { n += e.kind === 'H' ? 3 : 1; sx += e.x; sy += e.y; });
      if (n < 3 && !(n && a.hp < a.maxHp * 0.5)) continue;
      // the clearest of eight spots round him, the squad's side first
      let best = null, bs = -Infinity;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2, c = aoClamp(m.ao, a.x + Math.cos(ang) * P.dist, a.y + Math.sin(ang) * P.dist, 10);
        if (m.terrain.blocked(c.x, c.y) || Math.hypot(c.x - a.x, c.y - a.y) < P.dist * 0.6) continue;
        let k = 0; m.eGrid.near(c.x, c.y, 16, () => { k++; });
        const s = -k * 4 - Math.hypot(c.x - m.hx, c.y - m.hy) * 0.15; if (s > bs) { bs = s; best = c; }
      }
      if (!best) continue;
      m.emit('pack_warp', { x: a.x, y: a.y, tx: best.x, ty: best.y });
      a.x = best.x; a.y = best.y; a.px = a.x; a.py = a.y; a.dv = null; q.ready = t + P.cool;
      m.stats.warps = (m.stats.warps || 0) + 1;
    } else if (q.pk === 'bomb') {
      let n = 0, hv = false;
      m.eGrid.near(a.x, a.y, P.near, (e) => { n++; if (e.kind === 'H') hv = true; });
      const b = m.squad.base, at = b && !b.destroyed && (b.alert || m.squad.assault) && Math.hypot(b.x - a.x, b.y - a.y) < (b.r || 12) + 12;
      if (n < P.n && !hv && !at) continue;
      const mk = C.strat.dmgMul;
      m.shells.push({ x: a.x, y: a.y, at: t + P.fuse, dmg: P.dmg * mk, splash: P.splash, mult: M1, by: 'strat', friendly: 'none', big: true, nukeish: true, sid: q.id });
      m.markers.push({ type: 'strat', x: a.x, y: a.y, r: P.splash, start: t, end: t + P.fuse, impact: t + P.fuse, id: STRATS[q.id].name, cat: 'GEAR', by: 'strat', pat: 'point', len: 0, rad: P.splash, team: a.team });
      m.notice(tr('n.packBomb', { who: m.tag(a) }), 'info'); bark(m, a, 'strat', STRATS[q.id].name, true);
      spent(m, a);
    }
  }
}
