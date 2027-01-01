// Enemy reinforcements. A patrol that finds the squad, or is shot at, may fire a flare; when it has burned (and the one holding it is
// still alive) reinforcements come in near it. They also come in waves at objective sites and at the extraction point once
// extraction has been called. Each faction has its own way in, and these are the only enemies that appear where someone can see them:
//   bugs   one hole in the ground: a rumble, then pack after pack digs out of it for a while (0.31: more of them, over longer).
//          Allies can shoot it closed, but not in its first seconds.
//   bots   a dropship flies in, hovers low while the troops jump out, and climbs away. It can be shot down while it is low; some of
//          the troops still aboard live through the crash (0.31).
//   squids a warp ship slides over the spot and teleports its troops down. Tougher, with a shield like a harvester's (0.31), but it
//          can be shot down too, and everyone aboard goes with it.
// (0.31) A call can come in at several places at once, from different sides (more often later in a mission, and at extraction).
// Every number is in CONFIG.reinf.
import { alertMul, alertStars } from './alert.js';
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { strengthAt } from '../difficulty.js';
import { aoX, aoY } from './ao.js';
import { COMMS } from '../data/data.js';
import { spawnGroup } from './director.js';
import { compass } from './enemies.js';
import { damageArea } from './combat.js';
import { rollReinfHeavy, reinfHeavy, giantOf } from './boss.js';
import { initMother, updateMother, stepMother, motherDown, samKill } from './mother.js';

const R = C.reinf;
const ALL = { L: 1, M: 1, H: 0.6, B: 0.2 };

export function initReinf(m) {
  m.reinf = { readyAt: 20, active: 0, n: 0, siteAt: 0 };
  m.drops = [];
  initMother(m);
}

// How many groups one reinforcement brings (count: from how many places at once; a few more in all when it is several).
// (0.40) pMin: the pressure a call is at least sized for (a defended site: knocking bases out does not leave it quiet).
function groupsFor(m, extra = 0, count = 1, pMin = 0, maxN = 0) {
  const M = R.multi, more = (count - 1) * M.perExtra;
  const n = Math.min(maxN || R.maxGroups + (count - 1) * M.perCap, R.groups + Math.floor((Math.max(m.pressure, pMin) - 1) * R.perPressure + extra + more));
  const per = m.faction.id === 'bugs' ? R.bugs.pack * R.bugs.packs : 1;     // (a bug hole spills more than a group's worth for each)
  const size = Math.max(1, m.groupSize * per);
  let room = Math.floor((C.enemies.hardCap - m.enemies.length) / size);
  // (0.53.7) an answer to the squad (pMin: the extraction's waves, the drops on the squad) may take the room that patrols wandering
  // far off are holding: the farthest of them, out of everyone's sight, are taken off the map to make it
  if (pMin > 0 && room < n) { const freed = makeRoom(m, (n - room) * size); room = Math.floor((C.enemies.hardCap - m.enemies.length + freed) / size); }
  return Math.max(0, Math.min(n, room));
}
function makeRoom(m, need) {
  const far = [];
  for (const g of m.groups) {
    if (g.state === 'hunt' || g.garrison || g.reinf) continue;
    let ok = true, d = Infinity;
    for (const e of g.members) { if (e.dead) continue; if (!m.beyondRange(e.x, e.y, 150)) { ok = false; break; } d = Math.min(d, Math.hypot(e.x - m.hx, e.y - m.hy)); }
    if (ok && d < Infinity) far.push({ g, d });
  }
  far.sort((a, b) => b.d - a.d);
  let freed = 0;
  for (const { g } of far) {
    if (freed >= need) break;
    for (const e of g.members) if (!e.dead) { e.dead = true; freed++; m.stats.despawned = (m.stats.despawned || 0) + 1; }
  }
  if (freed) m.dirtyE = true;     // (gone from the lists at the end of the tick)
  return freed;
}
// (0.31) From how many places at once: why is the reason for the call; now: mission seconds.
export function reinfCount(m, why, opts = {}) {
  return Math.min(R.maxActive, reinfCount0(m, why, opts) + levelCraft(m));
}
// (0.56) the higher the level, the more craft each call sends (multi.levelFrom, levelPer a level, at most levelMax more)
export function levelCraft(m) {
  const M = R.multi;
  return Math.min(M.levelMax || 0, Math.floor(Math.max(0, (m.difficulty ? strengthAt(m.difficulty) : 0) - (M.levelFrom ?? 99)) * (M.levelPer || 0)));
}
function reinfCount0(m, why, opts = {}) {
  const M = R.multi, min = m.t / 60;
  if (why === 'flare') {
    if (min < M.flareMin || m.reinf.active + 2 > R.maxActive) return 1;
    return m.rrng.next() < Math.min(M.flareMax, M.flareChance + M.flarePerMin * (min - M.flareMin)) ? 2 : 1;
  }
  if (why === 'site') return min >= M.siteMin && m.rrng.next() < M.siteChance ? 2 : 1;
  if (why === 'extract') {
    // (0.53.7) and from one more side from MOBILIZED (3 stars) up
    const late = min >= M.extractLate ? 1 : 0, hot = Math.floor(alertStars(m) / M.extractHot), max = M.extractMax + hot;
    if (opts.first) return Math.min(max, M.extractCall + late + hot);
    return Math.min(max, 1 + Math.floor(Math.max(0, opts.since || 0) / M.extractStep) + late + hot);
  }
  return 1;
}

// A spot for the reinforcements near (x, y): on land, inside the map, and not right on top of an ally. ang: the side to come from
// (the first tries keep near it; several at once come from different sides).
function dropSpot(m, x, y, dmin, dmax, ang = null) {
  const rng = m.rng, tr = m.terrain;
  for (let i = 0; i < 40; i++) {
    const a = ang !== null && i < 24 ? ang + rng.range(-0.5, 0.5) * (1 + i / 12) : rng.angle(), d = rng.range(dmin, dmax + i * 2);
    const px = aoX(m, x + Math.cos(a) * d, 20), py = aoY(m, y + Math.sin(a) * d, 20);
    if (!tr.isLand(px, py)) continue;
    let ok = true;
    for (const b of m.alive) if ((b.x - px) ** 2 + (b.y - py) ** 2 < R.minAlly * R.minAlly) { ok = false; break; }
    for (const c of m.civs) if (!c.dead && (c.x - px) ** 2 + (c.y - py) ** 2 < R.minAlly * R.minAlly) { ok = false; break; }
    if (ok) return { x: px, y: py };
  }
  return null;
}

// Bring reinforcements in near (x, y). why: 'flare' | 'site' | 'extract'. opts: { extra (groups), dist ([min, max] metres),
// count (from how many places at once, 0.31) }. Returns how many places they are coming in at (0: none).
export function callReinforcements(m, x, y, why = 'flare', opts = {}) {
  const st = m.reinf, fac = m.faction.id, t = m.t;
  let count = Math.max(1, opts.count || 1);
  const n = groupsFor(m, opts.extra || 0, count, opts.pMin || 0, opts.maxN || 0);
  // (0.55) no room for troops (the map at its cap): a super heavy may still come in on its own, in a craft of its own
  let only = false;
  if (n <= 0) { if (fac === 'squids' || !rollReinfHeavy(m)) return 0; only = true; }
  count = only ? 1 : Math.min(count, n);
  const ring = opts.dist || (why === 'flare' ? R.dist : R.siteDist), a0 = m.rrng.angle();
  const dirs = [], sizes = [];
  for (let k = 0; k < count; k++) sizes.push(only ? 0 : Math.floor(n / count) + (k < n % count ? 1 : 0));
  sizes.forEach((nk, k) => {
    const p = dropSpot(m, x, y, ring[0], ring[1], count > 1 ? a0 + (k * Math.PI * 2) / count : null);
    if (!p) return;
    st.n++; m.stats.reinf = (m.stats.reinf || 0) + 1;
    const dir = compass(p.x - m.cx, p.y - m.cy), id = m.nextId++;
    if (fac === 'bugs') {
      // (0.31) a hole spits packs, a little at a time, and holds out a while before it can be shot closed
      const B = R.bugs, packs = only ? 1 : Math.ceil(nk * B.packs);
      m.breaches.push({ id, kind: 'hole', x: p.x, y: p.y, r: B.r, hp: B.hp, maxHp: B.hp, born: t, warnUntil: t + B.warnSec, next: t + B.warnSec,
        every: B.every, left: packs, total: packs, groups: nk, linger: B.lingerSec, until: Infinity, dead: false, hurtAt: -9, reward: B.reward, why,
        hardUntil: t + B.warnSec + B.minOpen, heavy: only || rollReinfHeavy(m) });
    } else {
      const D = R[fac], a = m.rng.angle();
      const sx = p.x - Math.cos(a) * D.approach, sy = p.y - Math.sin(a) * D.approach, from = opts.from;     // (0.64) from: out of the Fleet Carrier overhead
      m.drops.push({ id, drop: true, kind: fac === 'bots' ? 'ship' : 'warp', x: from ? from.x : sx, y: from ? from.y : sy, tx: p.x, ty: p.y, dx: Math.cos(a), dy: Math.sin(a), state: 'in',
        alt: 1, hp: D.hp, maxHp: D.hp, r: D.r, left: nk, total: nk, dropT: 0, hoverT: 0, outT: 0, low: false, dead: false, hurtAt: -9, born: t, why, vis: 0, face: a,
        ...(D.shield ? { shield: D.shield, maxShield: D.shield, shieldAt: -99 } : {}), heavy: only || (fac === 'bots' && rollReinfHeavy(m)) });     // (0.31: a warp ship's shield)
    }
    dirs.push(dir);
    m.emit('reinf', { x: p.x, y: p.y, kind: fac, n: nk, why, of: count });
  });
  if (!dirs.length) return 0;
  if (only) { m.notice(tr('n.heavyInbound', { name: tr('boss.' + giantOf(m, true)), dir: dirs[0].toUpperCase() }), 'bad'); return dirs.length; }     // (0.55)
  if (dirs.length === 1) {
    m.radio(COMMS.reinforcements(dirs[0]), 'reinf', 6);
    m.notice(tr('n.reinf.' + fac, { dir: dirs[0].toUpperCase(), n }), 'warn');
  } else {
    const ds = dirs.map((d) => d.toUpperCase()).join(' · ');
    m.radio(tr('c.reinforcementsN', { k: dirs.length, dirs: dirs.join(', ') }), 'reinf', 6);
    m.notice(tr('n.reinfN.' + fac, { k: dirs.length, dirs: ds, n }), 'warn');
  }
  return dirs.length;
}

// The groups that come out of a reinforcement go straight for the squad.
export function releaseDrop(m, x, y, src, ship = null) { return release(m, x, y, src, ship); }
function release(m, x, y, src, ship = null) {
  const g = spawnGroup(m, x, y, 'hunt', { alertT: 45, emerge: true });
  g.reinf = true; g.called = true;
  if (ship) for (const e of g.members) e.cover = ship;     // under the ship until it pulls away (combat.js covered())
  m.emit('reinf_spawn', { x, y, kind: m.faction.id, src });
  return g;
}

// ---------------------------------------------------------------- each tick
export function updateReinf(m, dt) {
  const t = m.t, st = m.reinf;
  st.active = m.drops.filter((d) => !d.dead && !d.mom).length + m.breaches.filter((b) => !b.dead && b.kind === 'hole').length;

  // A group that has just found the squad, or has just been shot at, may fire a flare (once).
  if (m.phase !== 'over') {
    for (const g of m.groups) {
      if (g.called || g.reinf) continue;
      if (g.state !== 'hunt' && !(g.hitAt > t - 0.5)) continue;
      g.called = true;
      if (t < st.readyAt || st.active >= R.maxActive || m.rng.next() >= R.callChance * Math.min(1.6, m.pressure) * alertMul(m)) continue;     // (0.48: alert)
      const live = g.members.filter((e) => !e.dead);
      if (live.length < 2) continue;
      const caller = live.find((e) => e.kind === 'M') || live[m.rng.int(live.length)];
      g.flare = { at: t + R.flareSec, caller, start: t };
      caller.flare = true;
      st.readyAt = t + R.cooldownSec / Math.max(0.6, m.pressure);
      m.emit('flare', { x: caller.x, y: caller.y });
      m.notice(tr('n.flare'), 'warn');
    }
    for (const g of m.groups) {
      const f = g.flare;
      if (!f) continue;
      if (f.caller.dead) {
        g.flare = null;
        m.stats.flaresStopped = (m.stats.flaresStopped || 0) + 1;
        m.notice(tr('n.flareCut'), 'good');
        m.emit('flare_out', { x: f.caller.x, y: f.caller.y });
        continue;
      }
      if (t >= f.at) {
        g.flare = null; f.caller.flare = false;
        callReinforcements(m, f.caller.x, f.caller.y, 'flare', { count: reinfCount(m, 'flare') });
      }
    }
  }

  updateMother(m, dt);
  // Dropships and warp ships: in, low and hovering while the troops come down, then out.
  for (let i = m.drops.length - 1; i >= 0; i--) {
    const d = m.drops[i], D = R[d.kind === 'ship' ? 'bots' : 'squids'];
    d.vis = m.visLevel(d.x, d.y);
    if (d.mom) { d.vis = 2; if (stepMother(m, d, dt)) m.drops.splice(i, 1); continue; }     // (0.55: always seen)
    if (d.maxShield && d.state !== 'down' && d.shield < d.maxShield && t - d.shieldAt > D.regenDelay) d.shield = Math.min(d.maxShield, d.shield + D.regen * dt);
    if (d.state === 'down') {
      d.fallT += dt; d.alt = Math.max(0, d.alt - dt * 0.8);
      if (d.fallT >= 1.1) {
        damageArea(m, d.x, d.y, 11, D.crash, ALL, 'strat', 'none', '');
        m.emit('boom', { x: d.x, y: d.y, r: 11, dmg: D.crash, by: 'strat', big: true });
        m.drops.splice(i, 1);
        // (0.31) a dropship's troops climb out of the wreck, hurt (a warp ship takes everyone with it)
        for (let k = 0; k < (d.survivors || 0); k++) {
          const [ox, oy] = m.rng.inDisc(9);
          const g = release(m, aoX(m, d.x + ox, 6), aoY(m, d.y + oy, 6), 'wreck');
          for (const e of g.members) { e.hp = Math.max(1, Math.round(e.hp * D.survHp)); e.stunUntil = t + 1.2; }
        }
        if (d.survivors) m.emit('wreck_out', { x: d.x, y: d.y, n: d.survivors });
        if (d.heavy) { d.heavy = false; reinfHeavy(m, aoX(m, d.x, 8), aoY(m, d.y, 8), D.survHp); }     // (0.55) the super heavy aboard walks out of the wreck
      }
      continue;
    }
    if (d.state === 'in') {
      const dist = Math.hypot(d.tx - d.x, d.ty - d.y), sp = D.speed * Math.min(1, 0.25 + dist / 120), s = Math.min(sp * dt, dist);
      if (dist > 0.01) { d.x += ((d.tx - d.x) / dist) * s; d.y += ((d.ty - d.y) / dist) * s; }
      d.alt = 0.25 + 0.75 * Math.min(1, dist / 220);
      d.low = dist < D.lowR;
      if (dist <= 1) { d.state = 'hover'; d.alt = 0.25; d.hoverT = D.hover + d.left * D.every; d.dropT = 0.4; m.emit('drop_arrive', { x: d.x, y: d.y, kind: d.kind }); }
    } else if (d.state === 'hover') {
      d.low = true; d.hoverT -= dt; d.dropT -= dt;
      if (d.heavy && d.dropT <= 0) { d.heavy = false; d.dropT = D.every * 2; d.hoverT += D.every * 2; reinfHeavy(m, aoX(m, d.x, 8), aoY(m, d.y, 8)); }     // (0.55)
      else if (d.left > 0 && d.dropT <= 0) {
        d.dropT = D.every; d.left--;
        const [ox, oy] = m.rng.inDisc(7);
        release(m, aoX(m, d.x + ox, 6), aoY(m, d.y + oy, 6), d.kind, d);
      }
      if (d.left <= 0 && d.hoverT <= 0) { d.state = 'out'; d.outT = 0; }
    } else {
      d.outT += dt;
      const sp = D.speed * (0.4 + 0.8 * Math.min(1, d.outT / 2));
      d.x += d.dx * sp * dt; d.y += d.dy * sp * dt;
      d.alt = Math.min(1, 0.25 + d.outT * 0.35);
      d.low = d.outT < 1.6;
      if (d.outT > 7) { d.dead = true; m.drops.splice(i, 1); }
    }
  }
}

// A dropship or warp ship takes damage (only while it is low). Shot down, it crashes: a warp ship takes its troops with it; a
// dropship's survivors (some of the groups still aboard, 0.31) climb out of the wreck. A warp ship's shield soaks hits first.
// any: hits it even when it is not low (a SAM site's missile).
export function damageDrop(m, d, dmg, by, any = false) {
  if (d.dead || d.state === 'down' || (!d.low && !any) || !(dmg > 0)) return;
  if (d.mom && any) dmg *= C.mother.samMul;      // (0.55) a SAM site's hit is a fraction of itself on a mothership
  if (d.shield > 0) {     // (0.31) a warp ship's shield takes the hit first, like a harvester's
    const soak = Math.min(d.shield, dmg);
    d.shield -= soak; d.shieldAt = m.t; dmg -= soak; d.hurtAt = m.t;
    if (by in m.stats.dmg) m.stats.dmg[by] += soak;
    if (dmg <= 0) return;
  }
  d.hp -= dmg; d.hurtAt = m.t;
  if (by in m.stats.dmg) m.stats.dmg[by] += Math.min(dmg, d.hp + dmg);
  if (d.hp > 0) return;
  if (d.mom) { motherDown(m, d, by); return; }
  if (any) samKill(m);
  const D = R[d.kind === 'ship' ? 'bots' : 'squids'];
  d.state = 'down'; d.fallT = 0; d.low = false;
  m.stats.dropsDown = (m.stats.dropsDown || 0) + 1;
  m.sc.drops = (m.sc.drops || 0) + C.score.dropDown;
  m.earn('drops', D.reward, d.x, d.y);
  // (0.31) a dropship's troops: some of them live through the crash and come out of the wreck
  d.survivors = d.kind === 'ship' && d.left > 0 ? Math.ceil(d.left * D.survive) : 0;
  const what = tr(d.kind === 'ship' ? 'n.dropship' : 'n.warpship');
  if (d.survivors) m.notice(tr('n.shipDownS', { what, n: d.survivors, k: d.left, cr: D.reward }), 'good');
  else m.notice(tr(d.left ? 'n.shipDownN' : 'n.shipDown', { what, n: d.left, cr: D.reward }), 'good');
  m.radio(d.kind === 'ship' ? COMMS.dropshipDown : COMMS.warpDown, 'dropdown', 2);
  m.emit('drop_down', { x: d.x, y: d.y, kind: d.kind, by });
  d.left = 0;
}

// The nearest dropship or warp ship that is low enough to shoot, within range r of (x, y). Anti-armor weapons go for these.
export function dropNear(m, x, y, r) {
  let best = null, bd = r * r;
  for (const d of m.drops) {
    if (d.dead || !d.low || d.state === 'down' || d.vis <= 0) continue;
    const q = (d.x - x) ** 2 + (d.y - y) ** 2;
    if (q < bd) { bd = q; best = d; }
  }
  return best;
}
