// Stratagems: the squad's 16 stratagems dealt into four groups (one per Helldiver), the AI that calls them, and everything
// they put on the map (strikes, zones, sentries, mines, shields, support weapons, the recon vehicle, the exosuit, a guard dog).
// A Helldiver only calls the stratagems in its own group, from where it stands. Squad-wide items (the recon vehicle, jump
// packs, resupply) can be called by whichever Helldiver is alive. The player's orbital strikes reuse strikeAt() below.
import { siteFalls } from './sites.js';
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { STRATS, dealGroups } from '../data/strat.js';
import { LETTERS, TEAM_COLOR, shipNames } from '../data/names.js';
import { COMMS } from '../data/data.js';
import { fireShot, hurtEnemy, damageArea, blocker, jammedAt } from './combat.js';
import { alertGroup, compass } from './enemies.js';
import { bark } from './chatter.js';
import { baseNear } from './pois.js';
import { restock } from './helldiver.js';
import { dropNear } from './reinforce.js';
import { postDown, freeBuild } from './posts.js';
import { fireWeapon, coolDown, weaponSound, cone, chain, stun } from './weapons.js';
import { aaAt } from './structures.js';
import { givePack, updatePacks } from './packs.js';

const M = (L, Mm, H, B) => ({ L, M: Mm, H, B });
const TMULT = { bullet: M(1, 0.8, 0.2, 0.03), shell: M(1, 1, 0.6, 0.15), heavy: M(1, 1, 0.85, 0.25), arc: M(1, 1, 0.5, 0.15), 'arc-zap': M(1, 1, 0.4, 0) };
const RK_MULT = M(1, 1, 0.85, 0.2);
const MINE_MULT = M(1, 1, 0.7, 0.1), AT_MULT = M(1, 1, 1.25, 0.5);     // (0.23: anti-tank mines are made for heavies)
const FLAME_MULT = M(1, 0.9, 0.35, 0.1), LASER_MULT = M(1, 1, 0.8, 0.2);     // (0.65)
const DOG_MULT = M(1, 0.7, 0.2, 0.02);
const FRV_MULT = M(1, 1, 0.95, 0.1);   // the manned gun is heavy-penetration
// Which sound each stratagem weapon makes (see audio.js).
const SND = { mg_sentry: 'mg', gat_sentry: 'gat', ac_sentry: 'ac', rk_sentry: 'rocket', mortar: 'mortar', tesla: 'zap',
  flame_sentry: 'flame', laser_sentry: 'beamy', ems_mortar: 'mortar', gas_mortar: 'mortar', hmg_nest: 'frvgun', at_nest: 'rocket', gren_nest: 'ac', solo_silo: 'missile' };
const FOCUS_R = 30;
const mul = () => C.strat.dmgMul;

// ---------------------------------------------------------------- setup
export function initStrat(m, loadout, keepOrder = false) {
  const rng = m.rng, groups = {}, order = [];
  const ships = shipNames(m.crng, C.strat.groups);
  const ids = dealGroups(loadout, m.seed, keepOrder);
  m.teams = ids.map((list, i) => ({ i, letter: LETTERS[i], color: TEAM_COLOR[i], ship: ships[i], ids: list, hd: null, n: 0,
    respawnAt: 0, pod: false, lastDeath: null, callAt: 0, deaths: 0 }));
  ids.forEach((list, ti) => list.forEach((id) => {
    groups[id] = { id, def: STRATS[id], count: 1, slots: [], readyAt: rng.range(C.strat.startDelaySec[0], C.strat.startDelaySec[1]), assets: [], uses: 0, team: ti };
    order.push(id);
  }));
  m.loadout = order.slice();
  m.strat = { groups, order, callAt: 0, scanT: 1, rot: 0 };
  m.queue = [];
  m.buff = { jumpUntil: 0 };
  m.frv = null;
}

// Who calls this stratagem: the Helldiver who owns its group, or nobody if that Helldiver is down.
export function stratOwner(m, g) { const t = m.teams[g.team]; return t && t.hd && !t.hd.dead ? t.hd : null; }
export function stratOnline(m, id) {
  const g = m.strat.groups[id];
  if (!g) return false;
  return g.def.shared ? m.hdAlive.length > 0 : !!stratOwner(m, g);
}

// Fraction of the way back to ready for HUD cells (1 = ready).
export function stratReady(m, id) {
  const g = m.strat.groups[id];
  if (!g) return 1;
  const cd = g.def.cd, left = g.readyAt - m.t;
  return left <= 0 ? 1 : Math.max(0, 1 - left / cd);
}

// ---------------------------------------------------------------- picking where and when
function safeSpot(m, x, y, r) {
  for (const a of m.alive) if (!a.dead && (a.x - x) ** 2 + (a.y - y) ** 2 < r * r) return false;
  for (const c of m.civs) if (!c.dead && !c.safe && (c.x - x) ** 2 + (c.y - y) ** 2 < r * r) return false;
  return true;
}
// A call lands only inside the caller's own strike zone (not another Helldiver's, not a UAV circle).
const inOwn = (ctx, x, y) => (x - ctx.cx) ** 2 + (y - ctx.cy) ** 2 <= ctx.zone * ctx.zone;
// (0.47) An attack stratagem's beacon is thrown: it lands no farther than C.sight.throw from the Helldiver (less than his rifle
// reaches, the vision ladder), and inside his own strike zone. Support weapons are not thrown (their pod lands by him).
// (0.47.1) the throw is 20-40 m from the Helldiver who throws it (throwMin..throw); the space kept from everyone else is clearance's
const inThrow = (ctx, x, y) => { const d2 = (x - ctx.cx) ** 2 + (y - ctx.cy) ** 2; return inOwn(ctx, x, y) && d2 <= C.sight.throw * C.sight.throw && d2 >= C.sight.throwMin * C.sight.throwMin; };

// What one caller can see and needs. owner is a Helldiver; null means the whole squad (for squad-wide items).
function buildCtx(m, owner) {
  const cx = owner ? owner.x : m.hx, cy = owner ? owner.y : m.hy, sq = m.squad;
  const zone = owner ? owner.zone - 5 : (m.hdAlive.length ? Math.min(...m.hdAlive.map((a) => a.zone)) - 5 : 120);
  // How far out a call can reach: a bit past what the caller can see, so a pack is hit on the way in and not on top of the squad,
  // and never past the caller's own strike zone.
  // (0.47) and never past a throw (plus the lead a pack on the move is given)
  const reach = Math.min(190, zone, (owner ? owner.vision : C.sight.helldiver + C.sight.playerBonus) + 55, C.sight.throw + 12);
  const c = { owner, cx, cy, dir: sq.dir || 0, vis: [], heavies: [], hunt: 0, near: 0, centroid: null, reach, zone,
    engaged: owner ? !!m.eGrid.nearest(cx, cy, C.squad.engageRange) : !!sq.engaged, goalDist: sq.goalDist ?? 0, cl: null,
    panic: !!(owner && owner.retreat) };   // a Helldiver who is running for it calls whatever might save him
  let sx = 0, sy = 0;
  for (const e of m.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - cx, e.y - cy);
    // only what is seen and inside this Helldiver's own zone
    if (e.vis >= 1 && d <= zone) { c.vis.push(e); if (e.kind === 'H') c.heavies.push(e); }
    if (e.g.state === 'hunt' && d <= reach) { c.hunt++; sx += e.x; sy += e.y; }
    if (d <= 70) c.near++;
  }
  if (c.hunt) c.centroid = { x: sx / c.hunt, y: sy / c.hunt };
  c.heavies.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  return c;
}

function clusters(m, ctx) {
  if (ctx.cl) return ctx.cl;
  const out = [], cand = ctx.vis.filter((e) => Math.hypot(e.x - ctx.cx, e.y - ctx.cy) <= ctx.reach);
  const stride = Math.max(1, Math.floor(cand.length / 60));
  for (let i = 0; i < cand.length; i += stride) {
    const e = cand[i]; let n = 0, sx = 0, sy = 0, vx = 0, vy = 0;
    m.eGrid.near(e.x, e.y, 12, (o) => { n++; sx += o.x; sy += o.y; vx += o.vx || 0; vy += o.vy || 0; });
    const x = sx / n, y = sy / n, dist = Math.hypot(x - ctx.cx, y - ctx.cy);
    // far packs rate higher: hit them while they are still coming, and the call is a few seconds in the air anyway
    out.push({ x, y, n, vx: vx / n, vy: vy / n, dist, rate: n + Math.min(4, dist / 35) });
  }
  out.sort((a, b) => b.rate - a.rate);
  return (ctx.cl = out);
}

// Stratagems never hurt the squad, but a bomb dropped right on top of them looks wrong, so keep space. (0.46) It was 9 m for
// everything, so a 380 barrage could land almost on the thrower. An attack stratagem now keeps its whole footprint clear: its
// spread plus half a shell's splash (or its own `safe`, if bigger), 9 to 45 m. Placed things (turrets, mines, shields, supply)
// still go close.
// (0.47) a throw is 20-40 m: never under C.sight.throwMin, and capped 4 m short of the throw so every attack stratagem has somewhere
// to land (the walking barrage was 45 m).
const clearance = (d) => Math.max(9, Math.min(C.sight.throw - 4, Math.max(d.safe || 0, blastOf(d) + (d.splash || 0) * 0.5)));     // (0.47.1: 9 m at least from any ally, as in 0.46; the 20 m is the thrower's)
// (0.46) Another attack stratagem already on its way to (or burning on) this ground: a second one there is a waste, so the
// Helldivers spread their calls out. Defensive things don't count.
function crowded(m, x, y, r) {
  for (const k of m.markers) if (k.type === 'strat' && !k.smoke && m.t < k.end && (k.x - x) ** 2 + (k.y - y) ** 2 < r * r) return true;
  for (const z of m.zones) if (z.kind !== 'smoke' && (z.x - x) ** 2 + (z.y - y) ** 2 < r * r) return true;
  return false;
}
const spreadR = (d) => Math.max(14, Math.min(40, blastOf(d)));

// Where something moving at (vx, vy) will be after `lead` seconds: the call itself takes C.strat.callSec, then the stratagem's own
// delay. Capped, so a strike is never thrown at a guess far from anything.
function ahead(x, y, vx, vy, lead) {
  let dx = (vx || 0) * lead, dy = (vy || 0) * lead;
  const L = Math.hypot(dx, dy), cap = C.strat.leadMax;
  if (L > cap) { dx *= cap / L; dy *= cap / L; }
  return { x: x + dx, y: y + dy };
}
const leadOf = (d) => (d.delay || 0) + C.strat.callSec;

// A strike that would reach the structure of a base that has not seen the squad would wake it: the Helldivers don't call those.
export function wakesBase(m, x, y, reach) {
  for (const b of m.bases) if (!b.destroyed && !b.alert && Math.hypot(b.x - x, b.y - y) < b.r + reach + 6) return true;
  return false;
}
const blastOf = (d) => (d.zone ? d.zone.r : d.splash || 8) + (d.len || 0) / 2;
// While the squad is staging on a base, only what is already hunting it gets a stratagem.
const quiet = (m, ctx) => m.squad.staging && !ctx.hunt;

function pickCluster(m, d, ctx) {
  const need = ctx.panic ? 2 : d.min || 5, lead = leadOf(d);
  if (quiet(m, ctx)) return null;
  for (const c of clusters(m, ctx)) {
    if (c.n < need) continue;
    // aim where the pack will be when the strike lands
    const p = ahead(c.x, c.y, c.vx, c.vy, lead);
    if (safeSpot(m, p.x, p.y, clearance(d)) && inThrow(ctx, p.x, p.y) && m.terrain.isLand(p.x, p.y) && !wakesBase(m, p.x, p.y, blastOf(d)) && !crowded(m, p.x, p.y, spreadR(d))) return p;
  }
  return null;
}
function pickHeavy(m, d, ctx) {
  const lead = leadOf(d);
  if (quiet(m, ctx)) return null;
  for (const e of ctx.heavies) {
    // Aim where it will be when the strike lands.
    const p = ahead(e.x, e.y, e.vx, e.vy, lead);
    if (safeSpot(m, p.x, p.y, clearance(d)) && inThrow(ctx, p.x, p.y) && !wakesBase(m, p.x, p.y, blastOf(d)) && !crowded(m, p.x, p.y, 10)) return { x: p.x, y: p.y, e };
  }
  return null;
}
function pickBase(m, d, ctx) {
  const sq = m.squad, b = sq.base;
  if (!b || b.destroyed || sq.state !== 'hold' || !(b.alert || sq.assault)) return null;   // (not a base still being staged on)
  // (0.47) a base too far for a throw is hit at its near side: the throw's length toward its middle, if that is still on the base
  // (0.49) a cluster: its nearest spawner still standing
  let x = b.x, y = b.y;
  if (b.spawners) { const L = b.spawners.filter((q) => !q.dead); if (L.length) { const q = L.reduce((p, z) => (Math.hypot(z.x - ctx.cx, z.y - ctx.cy) < Math.hypot(p.x - ctx.cx, p.y - ctx.cy) ? z : p)); x = q.x; y = q.y; } }
  const dd = Math.hypot(x - ctx.cx, y - ctx.cy), T = C.sight.throw - 1;
  if (dd > T) { if (dd - T > (b.spawners ? 4 : b.r || 14)) return null; x = ctx.cx + (x - ctx.cx) * (T / dd); y = ctx.cy + (y - ctx.cy) * (T / dd); }
  if (!inThrow(ctx, x, y) || !safeSpot(m, x, y, clearance(d))) return null;
  return { x, y, base: b };
}

// Where a placed asset goes: ahead of the squad toward the threat, kept inside the caller's own zone.
function placeSpot(m, ctx, aheadBy) {
  const ang = ctx.centroid ? Math.atan2(ctx.centroid.y - ctx.cy, ctx.centroid.x - ctx.cx) : ctx.dir;
  const [jx, jy] = m.rng.inDisc(4);
  let x = ctx.cx + Math.cos(ang) * aheadBy + jx, y = ctx.cy + Math.sin(ang) * aheadBy + jy;
  if (!inOwn(ctx, x, y) || m.terrain.blocked(x, y)) { x = ctx.cx + jx; y = ctx.cy + jy; }
  return { x, y, ang };
}

function canCall(m, g) {
  const d = g.def, t = m.t, owner = stratOwner(m, g);
  g.assets = g.assets.filter((s) => !s.dead);
  if (!d.shared && !owner) return false;
  switch (d.k) {
    case 'weapon': return !owner.sw && !owner.mounted && !(owner.mech && owner.mech.hp > 0);
    case 'turret': case 'mines': case 'shield': case 'dog': {
      if (g.assets.length >= g.count) {      // a new one replaces the oldest, so only call when that is worth it
        const old = g.assets[0], f = old.maxAmmo ? old.ammo / old.maxAmmo : old.maxShield ? old.shield / old.maxShield : old.life ? (old.until - t) / old.life : 1;
        if (f > 0.4 && t - old.born < 50) return false;
      }
      return true;
    }
    case 'frv': return !m.frv && m.hdAlive.some((a) => !a.mounted);
    case 'mech': return !owner.mech && !owner.mounted;
    case 'pack': return !owner.pack;
    case 'jump': return t >= m.buff.jumpUntil;
    default: return true;
  }
}

function choose(m, g, ctx) {
  const d = g.def;
  switch (d.use) {
    case 'cluster':
      if (d.heavyOnly) return pickHeavy(m, d, ctx);
      return pickCluster(m, d, ctx) || (d.heavy ? pickHeavy(m, d, ctx) : null) || (d.base ? pickBase(m, d, ctx) : null);
    case 'heavy':
      if (d.k === 'weapon') {
        // Heavy weapons come out for armor, and also to crack a base the squad is sieging.
        const sq = m.squad, siege = sq.base && !sq.base.destroyed && sq.state === 'hold' && (sq.base.alert || sq.assault) && !d.sw.only && d.sw.mult.B >= C.structure.weaponTry;
        return ctx.heavies.length || siege ? { x: ctx.cx, y: ctx.cy } : null;
      }
      return pickHeavy(m, d, ctx) || (d.base ? pickBase(m, d, ctx) : null);
    case 'smoke':
      if (ctx.engaged && (ctx.hunt >= 6 || (ctx.panic && ctx.hunt >= 2))) return placeSpot(m, ctx, 10);
      return null;
    case 'defense': {
      // Running for it: whatever can be dropped between him and what is chasing him, dropped now.
      const need = ctx.panic ? 2 : d.threat || 5;
      if (d.t && d.t.only === 'H' && !ctx.heavies.some((e) => Math.hypot(e.x - ctx.cx, e.y - ctx.cy) > d.t.minRange + 8)) return null;     // (0.64) the silo: only for a heavy far enough off
      if (ctx.hunt < need && !(d.heavy && ctx.heavies.length)) return null;
      const ahead = ctx.panic ? 10 : d.k === 'mines' ? 28 : d.t && (d.t.style === 'arc' || d.t.style === 'pot') ? -6 : d.t && d.t.crew ? 9 : 16;
      return placeSpot(m, ctx, ahead);
    }
    case 'fight': {
      if (d.k === 'weapon' && d.anti && ctx.heavies.length) return { x: ctx.cx, y: ctx.cy };   // the autocannon comes out for armor too
      const need = ctx.panic ? 2 : d.threat || 4;
      if (!(ctx.engaged || ctx.hunt >= need) || ctx.hunt < need) return null;
      return placeSpot(m, ctx, 8);
    }
    case 'drive': if (ctx.hunt >= (ctx.panic ? 3 : d.threat) && ctx.goalDist > 60) return placeSpot(m, ctx, 10);     // (0.64) a tank: into a fight, or along the road like any other ride
    // falls through
    case 'travel':
      if (ctx.panic && ctx.hunt >= 3) return placeSpot(m, ctx, 12);   // a ride out of trouble
      if (ctx.near > 0 || ctx.goalDist < 260) return null;
      return placeSpot(m, ctx, 12);
    case 'resupply': {
      for (const a of m.hdAlive) {
        if (a.stims <= 1 || a.gren <= 0) return { x: ctx.cx, y: ctx.cy };
        if (a.sw && a.sw.left < a.sw.ammo * 0.3) return { x: ctx.cx, y: ctx.cy };
        if (a.mech && a.mech.hp > 0 && (a.mech.gat < a.mech.gatMax * 0.3 || a.mech.rkt < a.mech.rktMax * 0.28)) return { x: ctx.cx, y: ctx.cy };
      }
      for (const s of m.assets) if (!s.dead && s.kind === 'turret' && s.ammo < s.maxAmmo * 0.35) return { x: ctx.cx, y: ctx.cy };
      return null;
    }
    default: return null;
  }
}

// ---------------------------------------------------------------- calling
function execute(m, g, tgt, ctx) {
  const d = g.def, t = m.t, team = m.teams[g.team];
  const caller = stratOwner(m, g) || m.hdAlive[0];
  m.stats.stratCalls++; m.stats.stratBy[g.id] = (m.stats.stratBy[g.id] || 0) + 1;
  m.radio(COMMS.stratCall(d.name), 'strat', 1.2);
  bark(m, caller, 'strat', d.name, true);
  const cs = C.strat.callSec;      // the beacon is thrown, then the ship lines up: the ground is marked for this long first
  m.emit('strat_call', { id: g.id, x: tgt.x, y: tgt.y, delay: (d.delay || 4) + cs, team: team.i, cx: caller ? caller.x : ctx.cx, cy: caller ? caller.y : ctx.cy, base: tgt.base ? tgt.base.id : undefined });
  switch (d.k) {
    case 'strike': strikeAt(m, { ...d, id: g.id, delay: d.delay + cs }, tgt, { ox: ctx.cx, oy: ctx.cy, by: 'strat', friendly: false, dmgMul: mul(), team: team.i }); break;
    case 'zone': queueZone(m, d.zone, tgt.x, tgt.y, t + d.delay + cs, d.delay + cs, d, 'strat', team.i); break;
    case 'beam': {     // (0.64) the laser, called by a Helldiver: it steers itself (player.js), and weaker, like all they call
      const b = d.beam, at = t + d.delay + cs;
      m.beams.push({ auto: true, by: 'strat', lx: tgt.x, ly: tgt.y, cx: tgt.x, cy: tgt.y, start: at, end: at + b.dur, dps: b.dps * mul(), width: b.width, follow: b.follow * 0.6, leash: 40 });
      m.markers.push({ type: 'laser', x: tgt.x, y: tgt.y, r: 40, start: t, end: at + b.dur });
      break;
    }
    case 'turret': case 'mines': case 'shield': case 'dog': case 'weapon': case 'mech': case 'frv': case 'pack': {
      const drop = (d.k === 'frv' ? C.strat.frv.dropSec : d.k === 'mech' ? C.strat.mech.dropSec : 3.5) + cs;
      m.queue.push({ at: t + drop, type: d.k, sid: g.id, team: g.team, x: tgt.x, y: tgt.y });
      m.markers.push({ type: 'pod', x: tgt.x, y: tgt.y, r: 6, start: t, end: t + drop, id: g.id, team: g.team });
      if (d.k === 'frv') m.radio(COMMS.frvIn, 'frvin', 5);
      if (d.k === 'mech') m.radio(COMMS.mechIn, 'mechin', 5);
      break;
    }
    case 'jump':
      m.buff.jumpUntil = t + C.strat.jump.sec; m.radio(COMMS.jump, 'jump', 5);
      m.emit('jump', {});
      break;
    case 'resupply':
      m.queue.push({ at: t + 3 + cs, type: 'resupply', sid: g.id, team: g.team, x: tgt.x, y: tgt.y });
      m.markers.push({ type: 'pod', x: tgt.x, y: tgt.y, r: 6, start: t, end: t + 3 + cs, id: g.id });
      break;
    default:
  }
}

export function queueZone(m, z, x, y, at, delay, d, by = 'strat', team = -1) {
  m.queue.push({ at, type: 'zone', kind: z.kind, x, y, r: z.r, sec: z.sec, dps: z.dps || 0, sid: d.name, by });
  if (delay > 0) m.markers.push({ type: 'strat', x, y, r: z.r, start: m.t, end: at, impact: at, id: d.name, cat: d.cat, by, team, smoke: z.kind === 'smoke' });
}

// A strike on a point. d is the stratagem entry (already scaled for the player when the player fires it).
// o: { ox, oy } where the caller stands (sets the direction of a line), by: who gets the credit, friendly: hurts allies,
// dmgMul: extra multiplier on top of the entry's damage.
export function strikeAt(m, d, tgt, o) {
  const t = m.t, rng = m.rng, n = d.n, dmg = d.dmg * (o.dmgMul ?? 1), splash = d.splash * m.biome.splash;
  const ang = Math.atan2(tgt.y - o.oy, tgt.x - o.ox), ux = Math.cos(ang), uy = Math.sin(ang);
  const at0 = t + d.delay;
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0;
    let x = tgt.x, y = tgt.y;
    if (d.pat === 'scatter') { const [dx, dy] = rng.inDisc(d.len); x += dx; y += dy; }
    else if (d.pat === 'line' || d.pat === 'walk') { const s = (f - 0.5) * d.len, [jx, jy] = rng.inDisc(d.pat === 'walk' ? 3 : 1.6); x += ux * s + jx; y += uy * s + jy; }
    const at = at0 + f * d.span;
    m.shells.push({ x, y, at, dmg, splash, mult: d.mult, by: o.by, friendly: o.friendly, lock: d.lock && tgt.e ? tgt.e : null, big: d.dmg >= 500, sid: d.id || '', cat: d.cat || '', n: i, of: n });     // (0.23: what it is, for its explosion)
    if (d.zone) m.queue.push({ at, type: 'zone', kind: d.zone.kind, x, y, r: d.zone.r, sec: d.zone.sec, dps: d.zone.dps || 0, sid: d.name, by: o.by });
  }
  const rr = d.pat === 'point' ? Math.max(d.splash, 6) : d.len || d.splash;
  // The marker also says which way the strike runs, so the ground shows where an Eagle comes from and which strip it will hit.
  m.markers.push({ type: 'strat', x: tgt.x, y: tgt.y, r: rr, start: t, end: at0 + d.span, impact: at0, id: d.name, cat: d.cat, lock: d.lock && tgt.e ? tgt.e : null, by: o.by,
    pat: d.pat, len: d.len || 0, rad: splash, ux, uy, fly: !!d.fly, span: d.span || 0, team: o.team ?? -1 });
  if (d.fly) {
    const L = 520;
    m.emit('flyby', { x1: tgt.x - ux * L, y1: tgt.y - uy * L, x2: tgt.x + ux * L, y2: tgt.y + uy * L, at: Math.max(t, at0 - 1.6 - (d.buzzard ? 1 : 0)), dur: (d.buzzard ? 5.2 : 3.2) + d.span, buz: !!d.buzzard });
  }
}

// ---------------------------------------------------------------- deliveries
// it.ship: sent down by the gunner, so it is none of the squad's own (it does not count against theirs).
function placeAsset(m, sid, s, it) {
  const g = it && it.ship ? null : m.strat.groups[sid];
  if (!g) { s.ship = true; m.assets.push(s); m.emit('asset_new', { kind: s.kind, sid, x: s.x, y: s.y }); return s; }
  g.assets = g.assets.filter((a) => !a.dead);
  while (g.assets.length >= g.count) destroyAsset(m, g.assets.shift(), 'replaced');
  g.assets.push(s); m.assets.push(s);
  m.emit('asset_new', { kind: s.kind, sid, x: s.x, y: s.y });
  return s;
}
function newAsset(m, kind, sid, x, y, o) {
  return { id: m.nextId++, kind, sid, x, y, hp: 100, maxHp: 100, r: 3, born: m.t, dead: false, hurtAt: -9, ...o };
}

function runQueue(m) {
  const t = m.t, q = m.queue;
  for (let i = 0; i < q.length;) {
    if (t < q[i].at) { i++; continue; }
    const it = q.splice(i, 1)[0];
    land(m, it);
  }
}

function land(m, it) {
  const t = m.t, rng = m.rng;
  if (it.type === 'zone') {
    m.zones.push({ kind: it.kind, x: it.x, y: it.y, r: it.r, until: t + it.sec, dps: it.dps, tick: 0, born: t, by: it.by || 'strat' });
    m.emit('zone', { kind: it.kind, x: it.x, y: it.y, r: it.r });
    return;
  }
  if (it.type === 'stun') { m.eGrid.near(it.x, it.y, it.r, (e) => stun(m, e, it.sec)); return; }     // (0.64)
  const g = m.strat.groups[it.sid];
  if (g) deliver(m, { ...it, d: g.def });
}

// (0.64) Can this Helldiver take one (a weapon, a backpack, an exosuit, a seat)?
export function canTake(m, a, d) {
  if (a.dead || (d.k !== 'frv' && a.mounted)) return false;
  const suit = a.mech && a.mech.hp > 0;
  return d.k === 'weapon' ? !a.sw && !suit : d.k === 'pack' ? !a.pack : d.k === 'mech' ? !suit : d.k === 'frv' ? !m.frv && !a.mounted : d.k === 'jump' ? m.t >= m.buff.jumpUntil : true;
}
const nearestFor = (m, d, it, cost = () => 0) => {
  let best = null, bd = Infinity;
  for (const a of m.hdAlive) { if (!canTake(m, a, d)) continue; const dd = (a.x - it.x) ** 2 + (a.y - it.y) ** 2 + cost(a); if (dd < bd) { bd = dd; best = a; } }
  return best;
};
// One thing comes down and is set up, or is taken by the Helldiver it is for (it.who), its caller, or whoever is nearest.
export function deliver(m, it) {
  const t = m.t, rng = m.rng, d = it.d, owner = it.who || (m.teams[it.team] && m.teams[it.team].hd);
  if (it.type === 'turret') {
    const p = d.t;
    placeAsset(m, it.sid, newAsset(m, 'turret', it.sid, it.x, it.y, {
      hp: p.hp, maxHp: p.hp, ammo: p.ammo, maxAmmo: p.ammo, p, cool: 0.6, scan: 0, tgt: null, face: m.squad.dir || 0, focus: null, name: d.name, r: 3.5, snd: SND[it.sid] || 'mg',
    }), it);
  } else if (it.type === 'mines') {
    const mines = [];
    for (let i = 0; i < d.n; i++) { const [dx, dy] = rng.inDisc(d.r); mines.push({ x: it.x + dx, y: it.y + dy, dead: false }); }
    placeAsset(m, it.sid, newAsset(m, 'mines', it.sid, it.x, it.y, { mines, left: d.n, until: t + d.life, life: d.life, d, name: d.name, scan: 0 }), it);
  } else if (it.type === 'shield') {
    placeAsset(m, it.sid, newAsset(m, 'shield', it.sid, it.x, it.y, { hp: 60, maxHp: 60, shield: d.shield, maxShield: d.shield, r: d.r, until: t + d.life, life: d.life, name: d.name }), it);
  } else if (it.type === 'dog') {
    const D = { ...C.strat.dog, ...(d.dg || {}) };
    placeAsset(m, it.sid, newAsset(m, 'dog', it.sid, it.x, it.y, { hp: D.hp, maxHp: D.hp, until: t + D.life, life: D.life, cool: 0.5, name: d.name, r: 2.2, D }), it);
  } else if (it.type === 'weapon') {
    const best = owner && canTake(m, owner, d) ? owner : nearestFor(m, d, it);
    if (best) {
      best.sw = { id: it.sid, ...d.sw, left: d.sw.ammo, t: 0.8, snd: weaponSound(it.sid), lockE: null, lockT: 0 };
      m.emit('asset_new', { kind: 'weapon', sid: it.sid, x: best.x, y: best.y });
      m.notice(tr('n.pickedUp', { who: m.tag(best), name: d.name.toUpperCase() }), 'info');
    }
  } else if (it.type === 'pack') {
    const best = owner && canTake(m, owner, d) ? owner : nearestFor(m, d, it);
    if (best) givePack(m, best, it.sid);
  } else if (it.type === 'jump') {     // (0.64: dropped by the gunner)
    m.buff.jumpUntil = t + C.strat.jump.sec; m.radio(COMMS.jump, 'jump', 5); m.emit('jump', {});
  } else if (it.type === 'mech') {
    const best = owner && canTake(m, owner, d) ? owner : nearestFor(m, d, it, (a) => (a.sw ? 900 : 0));
    if (best) {
      const M_ = { ...C.strat.mech, ...(d.mx || {}) }, two = M_.rktAmmo > 0;
      best.sw = null;
      best.mech = { id: it.sid, hp: M_.hp, maxHp: M_.hp, gat: M_.gatAmmo, rkt: M_.rktAmmo, gatMax: M_.gatAmmo, rktMax: M_.rktAmmo, a: M_.a, b: two ? M_.b : null, shield: M_.shield || null, gatT: 0.5, rktT: two && M_.b.every < 1 ? 0.5 + M_.b.every / 2 : 2 };
      m.emit('asset_new', { kind: 'mech', sid: it.sid, x: best.x, y: best.y });
      m.stats.mechs++;
      bark(m, best, 'mech', '', true);
    }
  } else if (it.type === 'frv') {
    if (m.frv) return;
    const F = { ...C.strat.frv, ...(d.v || {}) };
    const v = newAsset(m, 'vehicle', it.sid, it.x, it.y, { hp: F.hp, maxHp: F.hp, until: t + F.life, life: F.life, seats: [], cool: 0.5, name: d.name, r: 5, face: m.squad.dir || 0, wreck: false, gunner: null, F, pods: F.pods ? F.pods.n : 0, podT: 1.5, canT: 1, supT: F.supply || 0 });
    placeAsset(m, it.sid, v, it);
    // Nobody rides the vehicle and an exosuit at once: a pilot climbs out of the suit to board.
    const near = m.hdAlive.filter((a) => !a.mounted && Math.hypot(a.x - it.x, a.y - it.y) <= 70).sort((p, q) => Math.hypot(p.x - it.x, p.y - it.y) - Math.hypot(q.x - it.x, q.y - it.y));
    for (const a of near) {
      if (v.seats.length >= F.seats) break;
      if (a.mech) {
        a.mech = null;
        m.emit('asset_down', { kind: 'mech', sid: 'mech', x: a.x, y: a.y, why: 'abandoned' });
        m.notice(tr('n.exoToFrv', { who: m.tag(a) }), 'info');
      }
      a.mounted = v; v.seats.push(a);
    }
    if (!v.seats.length) { destroyAsset(m, v, 'spent'); return; }
    v.gunner = v.seats[0];
    m.frv = v; m.stats.frvs++;
    m.emit('mount', { x: v.x, y: v.y, n: v.seats.length });
    bark(m, v.seats[0], 'frv', '', true);
  } else if (it.type === 'resupply') {
    restock(m);
    for (const a of m.hdAlive) {
      if (a.sw) a.sw.left = a.sw.ammo;
      if (a.mech) { a.mech.gat = a.mech.gatMax; a.mech.rkt = a.mech.rktMax; a.mech.hp = Math.min(a.mech.maxHp, a.mech.hp + 250); }
    }
    for (const s of m.assets) {
      if (s.dead) continue;
      if (s.kind === 'turret') s.ammo = Math.min(s.maxAmmo, s.ammo + s.maxAmmo * 0.6);
      if (s.kind === 'dog') s.hp = s.maxHp;
    }
    m.emit('asset_new', { kind: 'supply', sid: it.sid, x: it.x, y: it.y });
  }
}

export function destroyAsset(m, s, why) {
  if (s.dead) return;
  if (s.kind === 'post' && s.what === 'site') { siteFalls(m, s); return; }     // (0.52) a work site falls, and can be taken back
  if (s.kind === 'post') { const free = freeBuild(s); postDown(m, s); m.emit('asset_down', { kind: 'post', sid: s.sid, x: s.x, y: s.y, why }); if (!free) m.emit('boom', { x: s.x, y: s.y, r: 6, dmg: 0, by: 'enemy' }); return; }     // (0.62.13: a free build doesn't go up)
  s.dead = true;
  if (s.kind === 'vehicle') {
    dismount(m, s, why === 'killed' ? 'bail' : why);
    if (m.frv === s) m.frv = null;
  }
  m.emit('asset_down', { kind: s.kind, sid: s.sid, x: s.x, y: s.y, why });
  const name = s.name || 'Asset';
  if (why === 'killed') { m.radio(COMMS.assetDown(name), 'adown', 2); m.emit('boom', { x: s.x, y: s.y, r: s.kind === 'vehicle' ? 8 : 4, dmg: 0, by: 'enemy' }); }
  if (why === 'killed' && s.p && s.p.tank) {     // (0.65) a flame sentry's tank goes up with it
    const T = s.p.tank;
    damageArea(m, s.x, s.y, T.r, T.dmg * mul(), FLAME_MULT, 'strat', false);
    m.zones.push({ kind: 'fire', x: s.x, y: s.y, r: T.fire.r, until: m.t + T.fire.sec, dps: T.fire.dps, tick: 0, born: m.t, by: 'strat' });
    m.emit('boom', { x: s.x, y: s.y, r: T.r, dmg: T.dmg, by: 'strat' }); m.emit('zone', { kind: 'fire', x: s.x, y: s.y, r: T.fire.r });
  }
  else if (why === 'spent' && s.kind !== 'vehicle' && s.kind !== 'mines') m.radio(COMMS.assetSpent(name), 'aspent', 2);
  const g = m.strat && m.strat.groups[s.sid];
  if (g) g.assets = g.assets.filter((a) => a !== s);
}

function dismount(m, v, why) {
  for (const a of v.seats) {
    a.mounted = null;
    const [dx, dy] = m.rng.inDisc(7);
    a.x = v.x + dx; a.y = v.y + dy;
    if (m.terrain.blocked(a.x, a.y)) { const l = m.terrain.nearestLand(a.x, a.y); a.x = l.x; a.y = l.y; }   // not into deep water
  }
  if (v.seats.length) { m.radio(why === 'bail' ? COMMS.frvBail : COMMS.frvOut, 'frvout', 3); m.emit('dismount', { x: v.x, y: v.y, why }); }
  v.seats = [];
}

// ---------------------------------------------------------------- assets each tick
function turretTarget(m, s) {
  const p = s.p, focus = s.focus;
  if (p.prefer && p.prefer.includes('H')) { const d = dropNear(m, s.x, s.y, p.range); if (d) return d; }   // a dropship in reach comes first
  let best = null, bs = -Infinity;
  m.eGrid.near(s.x, s.y, p.range, (e, d2) => {
    if (e.vis <= 0) return;
    const d = Math.sqrt(d2);
    if (p.minRange && d < p.minRange) return;
    if (p.only && e.kind !== p.only) return;     // (0.64) the silo waits for a heavy
    if (p.splash > 0 && !m.squad.assault && wakesBase(m, e.x, e.y, p.splash)) return;   // its blast would wake a base
    let score = -d;
    if (p.prefer && p.prefer.includes(e.kind)) score += 40;
    if (focus) {
      const fd = Math.hypot(e.x - focus.x, e.y - focus.y);
      if (fd <= FOCUS_R) score += 120 - fd; else if (d > 18) return;   // aimed at the focus point; only defends itself elsewhere
    }
    if (score > bs) { bs = score; best = e; }
  });
  return best;
}

// (a manned MG post runs the same gun: s.rate is how fast its crew keep it firing, and it never runs dry)
export function turretStep(m, s, dt) {
  const p = s.p;
  s.cool -= dt; s.scan -= dt;
  if (s.scan <= 0) { s.scan = 0.2; s.tgt = turretTarget(m, s); }
  if (s.tgt && s.tgt.dead) s.tgt = null;
  if (s.tgt) s.face = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x);
  else if (s.focus) s.face = Math.atan2(s.focus.y - s.y, s.focus.x - s.x);
  if (p.crew && s.scan === 0.2) { s.manned = !!m.aGrid.nearest(s.x, s.y, p.crew); s.rate = s.manned ? 1 : 0.3; }     // (0.65) an emplacement needs somebody on it
  if (p.heat && !(s.tgt && !s.hot)) { s.heat = Math.max(0, (s.heat || 0) - dt / p.heat.cool); if (s.heat <= 0) s.hot = false; }
  if (!s.tgt || s.hot || s.cool > 0) return;
  const e = s.tgt, k = s.kind === 'post' ? 1 : mul();
  s.cool = p.every / (s.rate || 1);
  if (p.style === 'arc-zap') {
    let n = 0;
    const hit = [];
    m.eGrid.near(s.x, s.y, p.range, (o, d2) => { if (o.vis > 0) hit.push([d2, o]); });
    hit.sort((a, b) => a[0] - b[0]);
    for (const [, o] of hit) {
      if (n >= p.chain) break;
      m.emit('tracer', { x: s.x, y: s.y, tx: o.x, ty: o.y, s: 't', hit: true, big: false, zap: true, snd: 'zap' });
      alertGroup(m, o.g);
      hurtEnemy(m, o, p.dmg * k, 'strat', s.x, s.y, undefined, false, TMULT['arc-zap'][o.kind]);
      n++;
    }
  } else if (p.style === 'flame') {     // (0.65) everything in the cone, through each other
    const c = Math.cos(s.face), n = Math.sin(s.face), cc = Math.cos(p.cone), hit = [];
    m.eGrid.near(s.x, s.y, p.range, (o) => { const dx = o.x - s.x, dy = o.y - s.y; if (o.vis > 0 && dx * c + dy * n >= Math.hypot(dx, dy) * cc) hit.push(o); });
    for (const o of hit) { alertGroup(m, o.g); hurtEnemy(m, o, p.dmg * k, 'strat', s.x, s.y, undefined, false, FLAME_MULT[o.kind]); }
    if ((s.puff = (s.puff || 0) + 1) % 2) m.emit('burn', { x: s.x, y: s.y, tx: s.x + c * p.range * 0.9, ty: s.y + n * p.range * 0.9 });
  } else if (p.style === 'laser') {     // (0.65) hotter on the same enemy the longer it holds; then the gun itself is too hot
    if (s.lit !== e) { s.lit = e; s.litT = 0; }
    s.litT += p.every; s.heat = (s.heat || 0) + p.every / p.heat.sec; if (s.heat >= 1) s.hot = true;
    alertGroup(m, e.g);
    hurtEnemy(m, e, p.dmg * k * (1 + (p.ramp.to - 1) * Math.min(1, s.litT / p.ramp.sec)), 'strat', s.x, s.y, undefined, false, LASER_MULT[e.kind]);
    m.emit('tracer', { x: s.x, y: s.y, tx: e.x, ty: e.y, s: 't', hit: true, big: false, laser: true, snd: s.snd });
  } else if (p.style === 'pot') {     // (0.65) a pot of gas or a stun charge, lobbed at the thick of them
    let b = e, bn = -1; m.eGrid.near(e.x, e.y, 14, (o) => { let q = 0; m.eGrid.near(o.x, o.y, p.zone.r, () => { q++; }); if (q > bn) { bn = q; b = o; } });
    const q = ahead(b.x, b.y, b.vx, b.vy, p.flight);
    m.emit('tracer', { x: s.x, y: s.y, tx: q.x, ty: q.y, s: 't', hit: true, big: true, fl: p.flight, snd: s.snd });
    m.queue.push({ at: m.t + p.flight, type: 'zone', kind: p.zone.kind, x: q.x, y: q.y, r: p.zone.r, sec: p.zone.sec, dps: p.zone.dps || 0, by: 'strat' });
  } else {
    const mult = p.prefer === 'H' ? RK_MULT : TMULT[p.style];
    fireShot(m, s, e, { dmg: p.dmg * k, acc: p.acc, splash: p.splash, mult, flight: p.flight || 0 }, 'strat', 't', s.snd);
  }
  if (s.ammo !== Infinity) { s.ammo -= 1; if (s.ammo <= 0) destroyAsset(m, s, 'spent'); }
}

function minesStep(m, s, dt) {
  const t = m.t, d = s.d;
  s.scan -= dt;
  if (s.scan > 0) return;
  s.scan = 0.1;
  for (const mine of s.mines) {
    if (mine.dead) continue;
    let e = null;
    if (d.heavyOnly) m.eGrid.near(mine.x, mine.y, d.trig, (x) => { if (!e && x.kind === 'H') e = x; });     // (0.23) anti-tank: only a heavy sets one off
    else e = m.eGrid.nearest(mine.x, mine.y, d.trig);
    if (!e) continue;
    mine.dead = true; s.left--;
    const mine1 = s.by === 'player';      // (0.23) the gunner's minefields: their numbers already carry the player's levels, and they hurt allies
    damageArea(m, mine.x, mine.y, d.splash, d.dmg * (mine1 ? 1 : mul()), d.heavyOnly ? AT_MULT : MINE_MULT, mine1 ? 'player' : 'strat', mine1);
    m.emit('boom', { x: mine.x, y: mine.y, r: d.splash, dmg: d.dmg, by: mine1 ? 'player' : 'strat', sid: s.sid, mine: true });
    if (d.fire) { m.zones.push({ kind: 'fire', x: mine.x, y: mine.y, r: d.fire.r, until: m.t + d.fire.sec, dps: d.fire.dps * (mine1 ? 1 : mul()), tick: 0, born: m.t, by: mine1 ? 'player' : 'strat' }); m.emit('zone', { kind: 'fire', x: mine.x, y: mine.y, r: d.fire.r }); }
    if (d.gas) { m.zones.push({ kind: 'gas', x: mine.x, y: mine.y, r: d.gas.r, until: m.t + d.gas.sec, dps: d.gas.dps, tick: 0, born: m.t, by: mine1 ? 'player' : 'strat' }); m.emit('zone', { kind: 'gas', x: mine.x, y: mine.y, r: d.gas.r }); }     // (0.65)
  }
  if (s.left <= 0 || t >= s.until) destroyAsset(m, s, 'spent');
}

function dogStep(m, s, dt) {
  const D = s.D || C.strat.dog, t = m.t;
  if (t >= s.until) { destroyAsset(m, s, 'spent'); return; }
  // Follow the nearest Helldiver at a short distance.
  let best = null, bd = Infinity;
  for (const a of m.hdAlive) { const dd = (a.x - s.x) ** 2 + (a.y - s.y) ** 2; if (dd < bd) { bd = dd; best = a; } }
  if (best) {
    const tx = best.x - 5, ty = best.y + 5, dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    if (d > 3) { const st = Math.min(9 * dt, d); s.x += (dx / d) * st; s.y += (dy / d) * st; }
  }
  s.cool -= dt;
  if (s.cool > 0) return;
  const e = m.eGrid.nearest(s.x, s.y, D.range);
  if (!e) { s.cool = 0.2; return; }
  s.cool = D.every;
  if (D.style) {     // (0.64) a beam, fire, gas or lightning instead of bullets
    const w = { range: D.range, mult: D.mult, snd: D.style === 'zap' ? 'zap' : 'flame', cone: 0.5, gas: D.style === 'gas', chain: D.chain || 3 }, k = D.dmg * mul() * 2.2;
    if (D.style === 'zap') chain(m, s, e, w, k);
    else if (D.style === 'laser') { alertGroup(m, e.g); hurtEnemy(m, e, k, 'strat', s.x, s.y, undefined, false, D.mult[e.kind]); if ((s.puff = (s.puff || 0) + 1) % 2) m.emit('tracer', { x: s.x, y: s.y, tx: e.x, ty: e.y, s: 't', hit: true, big: false, laser: true, snd: s.puff % 6 === 1 ? 'beamy' : '' }); }
    else cone(m, s, e, w, k, s.puff = (s.puff || 0) + 1);
    return;
  }
  fireShot(m, s, e, { dmg: D.dmg * mul(), acc: 0.8, splash: 0, mult: DOG_MULT }, 'strat', 't', 'dog');
}

function vehicleStep(m, s, dt) {
  const F = s.F || C.strat.frv, sq = m.squad, t = m.t;
  if (s.wreck) {
    s.burn -= dt;
    if (s.burn <= 0) {
      damageArea(m, s.x, s.y, 9, 320 * mul(), M(1, 1, 0.6, 0.1), 'strat', false);
      m.emit('boom', { x: s.x, y: s.y, r: 9, dmg: 320, by: 'strat' });
      destroyAsset(m, s, 'spent');
    }
    return;
  }
  if (sq.formed) { s.x = sq.ax; s.y = sq.ay; s.face = sq.dir; }
  const seats = s.seats.filter((a) => !a.dead);
  s.seats = seats;
  seats.forEach((a, i) => { a.x = s.x + Math.cos(s.face + Math.PI / 2) * (i - 1.5) * 2; a.y = s.y + Math.sin(s.face + Math.PI / 2) * (i - 1.5) * 2; });
  // Bail out when it is nearly dead, run out of time, or arrive.
  if (!seats.length) { destroyAsset(m, s, 'spent'); return; }
  if (s.hp <= s.maxHp * F.ejectAt) {
    dismount(m, s, 'bail'); s.wreck = true; s.burn = 4; if (m.frv === s) m.frv = null; return;
  }
  if (t >= s.until || (sq.goalDist ?? 999) < 40 || m.phase === 'over') {
    dismount(m, s, 'arrive'); destroyAsset(m, s, 'spent'); return;
  }
  // The manned gun: a heavy-penetration cannon that prefers the biggest thing in range. It needs a living gunner.
  s.gunner = seats[0];
  s.cool -= dt;
  if (F.supply) {     // (0.64) the supply vehicle hands things out as it goes
    s.supT -= dt;
    if (s.supT <= 0) { s.supT = F.supply; for (const a of seats) { a.stims = Math.min(C.hd.stims, a.stims + 1); a.gren = Math.min(C.hd.grenades, a.gren + 1); a.ult = C.hd.ult.uses; if (a.sw) a.sw.left = Math.min(a.sw.ammo, a.sw.left + Math.ceil(a.sw.ammo * 0.3)); } m.emit('heal', { x: s.x, y: s.y, tx: s.x, ty: s.y }); }
  }
  const big = (range, kinds) => { let b = dropNear(m, s.x, s.y, range), v = b ? Infinity : -Infinity; m.eGrid.near(s.x, s.y, range, (e, d2) => { if (e.vis <= 0 || !kinds.includes(e.kind)) return; const sc = (e.kind === 'H' ? 200 : e.kind === 'M' ? 30 : 0) - Math.sqrt(d2); if (sc > v) { v = sc; b = e; } }); return b; };
  if (F.cannon) {     // (0.64) the Bastion's gun
    s.canT -= dt;
    if (s.canT <= 0) { const e = big(F.cannon.range, 'HM'); if (e && !wakesBase(m, e.x, e.y, F.cannon.splash)) { s.canT = F.cannon.every; fireShot(m, s, e, { dmg: F.cannon.dmg * mul(), acc: 0.93, splash: F.cannon.splash, mult: M(1, 1, 1, 0.4), flight: 0.2 }, 'strat', 't', 'rail'); } else s.canT = 0.3; }
  }
  if (F.pods && s.pods > 0) {     // (0.64) the Maelstrom's missiles, a few at a time
    s.podT -= dt;
    if (s.podT <= 0) {
      const e = big(F.pods.range, 'HM');
      if (e && !wakesBase(m, e.x, e.y, F.pods.splash)) { s.podT = F.pods.every; for (let i = 0; i < F.pods.salvo && s.pods > 0; i++) { s.pods--; fireShot(m, s, e, { dmg: F.pods.dmg * mul(), acc: 0.9, splash: F.pods.splash, mult: M(1, 1, 0.8, 0.3), flight: 0.5 + i * 0.12 }, 'strat', 't', i ? '' : 'missile'); } } else s.podT = 0.4;
    }
  }
  if (F.gun === 'flame') {     // (0.64) the incinerator
    if (s.cool <= 0) { const e = m.eGrid.nearest(s.x, s.y, F.gunRange); if (e) { s.cool = F.gunEvery; const f0 = s.face; cone(m, s, e, { range: F.gunRange, cone: 0.5, mult: M(1, 1, 0.5, 0.1), snd: 'flame' }, F.gunDmg * mul(), s.puff = (s.puff || 0) + 1); s.gunA = s.face; s.face = f0; } else s.cool = 0.2; }
  } else if (s.cool <= 0) {
    let best = dropNear(m, s.x, s.y, F.gunRange), bs = best ? Infinity : -Infinity;
    m.eGrid.near(s.x, s.y, F.gunRange, (e, d2) => { const sc = (e.kind === 'H' ? 60 : e.kind === 'M' ? 20 : 0) - Math.sqrt(d2); if (sc > bs) { bs = sc; best = e; } });
    if (best) { s.cool = F.gunEvery; fireShot(m, s, best, { dmg: F.gunDmg * mul(), acc: 0.85, splash: 0, mult: FRV_MULT }, 'strat', 't', 'frvgun'); } else s.cool = 0.2;
  }
}

function updateAssets(m, dt) {
  for (const s of m.assets) {
    if (s.dead) continue;
    switch (s.kind) {
      case 'turret': turretStep(m, s, dt); break;
      case 'mines': minesStep(m, s, dt); break;
      case 'dog': dogStep(m, s, dt); break;
      case 'vehicle': vehicleStep(m, s, dt); break;
      case 'shield': if (m.t >= s.until || s.shield <= 0) destroyAsset(m, s, 'spent'); break;
      default:
    }
  }
}

// Support weapons and the exosuit's guns.
function pickWeaponTarget(m, a, w) {
  // a lock-on stays on its target for as long as that target is still there to be locked
  const le = w.lockE;
  if (le && !le.dead && le.vis > 0 && (!le.drop || le.low) && (le.x - a.x) ** 2 + (le.y - a.y) ** 2 <= w.range * w.range) return le;
  // anti-armor weapons go for a dropship or warp ship that is low enough to hit: it carries several groups
  if ((w.prefer && w.prefer.includes('H')) || w.only === 'H' || (w.kinds && w.kinds.includes('H'))) { const d = dropNear(m, a.x, a.y, w.range); if (d) return d; }
  let best = null, bs = -Infinity;
  m.eGrid.near(a.x, a.y, w.range, (e, d2) => {
    if (e.vis <= 0) return;
    if (w.only && e.kind !== w.only) return;
    if (w.kinds && !w.kinds.includes(e.kind)) return;
    if (w.minRange && d2 < w.minRange * w.minRange) return;     // (0.64)
    let score = -Math.sqrt(d2);
    if (w.prefer && w.prefer.includes(e.kind)) score += 60;
    if (w.crowd) { let n = 0; m.eGrid.near(e.x, e.y, 4, () => { n++; }); score += n * 6; }   // the autocannon likes a crowd
    if (score > bs) { bs = score; best = e; }
  });
  return best;
}

// A lock-on weapon (the Spear, the Expendable Anti-Tank) needs a moment on its target before it will fire.
function lockedOn(m, w, e, dt) {
  if (w.lockE !== e) { w.lockE = e; w.lockT = 0; }
  w.lockT += dt;
  e.lockedUntil = m.t + 0.2; e.lockFrac = Math.min(1, w.lockT / w.lock);
  return w.lockT >= w.lock;
}

function updateWeapons(m, dt) {
  const sq = m.squad, k = C.strat.swMul ?? mul();      // (0.19: the support weapons have their own multiplier)
  for (const a of m.hdAlive) {
    if (a.mounted) continue;
    const ok = (e) => e.drop || sq.free || e.g.state === 'hunt';
    if (a.sw) {
      const w = a.sw;
      w.t -= dt;
      coolDown(w, dt, m.t - (w.firedAt ?? -9) < 0.3);
      if (w.hold && m.t - (w.firedAt ?? -9) > 0.6) w.spun = false;     // (0.64) a maxigun winds down
      if (w.t <= 0 && !w.cooling) {
        let e = pickWeaponTarget(m, a, w);
        if (e && w.splash > 0 && !sq.assault && wakesBase(m, e.x, e.y, w.splash)) e = null;   // its blast would wake a base
        if (e && ok(e)) {
          if (w.splash < 3 && w.style !== 'melee' && !w.saw && blocker(m, a, e.x, e.y)) { w.t = 0.3; w.lockE = null; w.lockT = 0; }   // a friendly is in the line of fire
          else if (w.lock && !(w.hold && w.spun) && !lockedOn(m, w, e, dt)) w.t = 0;                                        // still acquiring
          else {
            w.t = w.every; w.lockE = null; w.lockT = 0; w.firedAt = m.t; w.spun = true;
            if (w.root) { if (!(a.rootUntil > m.t)) { a.rootX = a.x; a.rootY = a.y; } a.rootUntil = m.t + 0.3; }
            const dmg = w.dmg * k * (w.vary ? 1 + (m.rng.next() * 2 - 1) * w.vary : 1);
            fireWeapon(m, a, w, e, dmg);
            if (!w.cell) w.left--;     // (0.64: an energy weapon has no rounds to run out of)
            if (w.left <= 0) { a.sw = null; m.radio(COMMS.assetSpent(STRATS[w.id].name), 'aspent', 2); m.emit('asset_down', { kind: 'weapon', sid: w.id, x: a.x, y: a.y, why: 'spent' }); }
          }
        } else {
          w.lockE = null; w.lockT = 0;
          // No enemy to shoot: a weapon that can crack structures works on a base or the citadel in range.
          let bs = w.only || w.mult.B < C.structure.weaponTry ? null : baseNear(m, a.x, a.y, w.range * 0.9, m.squad && m.squad.base);     // (0.53.4: the squad's base first; never the keep)
          if (bs && !bs.alert && !(sq.assault && sq.base === bs)) bs = null;     // not a base the squad has not gone in on yet
          if (bs) {
            w.t = w.every;
            const dx = a.x - bs.x, dy = a.y - bs.y, d = Math.hypot(dx, dy) || 1, kk = bs.r * 0.7 / d;
            m.emit('tracer', { x: a.x, y: a.y, tx: bs.x + dx * kk, ty: bs.y + dy * kk, s: 'a', hit: true, big: true, fl: w.splash > 0 && w.range > 40 ? 0.35 : 0, snd: w.snd });
            m.damageBase(bs, w.dmg * k * w.mult.B * C.structure.stratMul, 'strat', a.x, a.y);
            if (w.splash >= 3) m.emit('boom', { x: bs.x + dx * kk, y: bs.y + dy * kk, r: w.splash, dmg: w.dmg, by: 'strat' });
            if (!w.cell) w.left--;     // (0.64: an energy weapon has no rounds to run out of)
            if (w.left <= 0) { a.sw = null; m.radio(COMMS.assetSpent(STRATS[w.id].name), 'aspent', 2); m.emit('asset_down', { kind: 'weapon', sid: w.id, x: a.x, y: a.y, why: 'spent' }); }
          } else w.t = 0.2;
        }
      }
    }
    if (a.rootUntil > m.t && Math.hypot(a.rootX - m.hx, a.rootY - m.hy) < 30 && !a.retreat) { a.x = a.rootX; a.y = a.rootY; }     // (0.64) braced behind the maxigun
    const mc = a.mech;
    if (mc && mc.hp > 0) {
      mc.gatT -= dt; mc.rktT -= dt;
      for (const [arm, T, N] of [[mc.a, 'gatT', 'gat'], [mc.b, 'rktT', 'rkt']]) {
        if (!arm || mc[T] > 0 || mc[N] <= 0) continue;
        const e = arm.prefer ? pickWeaponTarget(m, a, arm) : m.eGrid.nearest(a.x, a.y, arm.range);
        if (!e || !ok(e) || (arm.splash > 0 && !sq.assault && wakesBase(m, e.x, e.y, arm.splash))) { mc[T] = 0.25; continue; }
        mc[T] = arm.every; mc[N]--;
        if (arm.cone) cone(m, a, e, arm, arm.dmg * k, mc[N]);
        else fireShot(m, a, e, { dmg: arm.dmg * k, acc: arm.acc, splash: arm.splash, mult: arm.mult, flight: arm.flight || (arm.splash > 0 ? 0.3 : 0) }, 'strat', 'a', arm.snd);
      }
      if (mc.gat <= 0 && mc.rkt <= 0) mechOut(m, a, 'empty');
    }
  }
}

function mechOut(m, a, why) {
  if (!a.mech) return;
  const id = a.mech.id || 'mech'; a.mech = null;
  m.radio(why === 'empty' ? tr('c.mechEmpty') : COMMS.mechDown, 'mechout', 3);
  m.emit('asset_down', { kind: 'mech', sid: id, x: a.x, y: a.y, why });
}
export function mechDown(m, a) {
  if (!a.mech) return;
  const id = a.mech.id || 'mech'; a.mech = null;
  damageArea(m, a.x, a.y, 6, 260 * mul(), M(1, 1, 0.5, 0.1), 'strat', false);
  m.radio(COMMS.mechDown, 'mechout', 3);
  m.emit('boom', { x: a.x, y: a.y, r: 6, dmg: 260, by: 'strat' });
  m.emit('asset_down', { kind: 'mech', sid: id, x: a.x, y: a.y, why: 'killed' });
}

// Fire, gas, EMS and smoke zones.
function updateZones(m, dt) {
  const t = m.t, k = mul();
  for (let i = m.zones.length - 1; i >= 0; i--) {
    const z = m.zones[i];
    if (t >= z.until) { m.zones.splice(i, 1); continue; }
    z.tick -= dt;
    if (z.tick > 0) continue;
    z.tick += 0.25;
    if (z.kind === 'fire' || z.kind === 'gas' || z.kind === 'burner') {     // (0.64: burner: the blue fire of a stone burner)
      const dm = z.by === 'player' ? 1 : k;   // the player's zones already carry the player's upgrades
      m.eGrid.near(z.x, z.y, z.r, (e) => { alertGroup(m, e.g); if (z.kind === 'gas') e.gasUntil = t + 0.6; hurtEnemy(m, e, z.dps * 0.25 * dm, z.by || 'strat', null, null, ''); });
    } else if (z.kind === 'ems') {
      m.eGrid.near(z.x, z.y, z.r, (e) => { e.stunUntil = t + 0.6; });
    }
  }
}

// ---------------------------------------------------------------- main update
export function updateStrat(m, dt) {
  const S = m.strat, t = m.t;
  runQueue(m);
  updateAssets(m, dt);
  updateWeapons(m, dt);
  updatePacks(m, dt);     // (0.64)
  updateZones(m, dt);
  for (let i = m.assets.length - 1; i >= 0; i--) if (m.assets[i].dead) m.assets.splice(i, 1);
  if (m.over || !m.hdAlive.length) return;
  S.scanT -= dt;
  if (S.scanT > 0) return;
  S.scanT = 0.4;
  // (0.26) every Helldiver keeps his own clock: each can call one of his own stratagems in the same moment as the others (no
  // squad-wide turn to wait for); the squad-wide items still go one at a time. (S.callAt holds every call: scripted moments, tests)
  if (t < S.callAt) return;
  const ctxs = {}, n = S.order.length, called = new Set();
  for (let i = 0; i < n; i++) {
    const g = S.groups[S.order[(S.rot + i) % n]], d = g.def, team = m.teams[g.team];
    if (t < g.readyAt) continue;
    if (called.has(g.team) || (d.shared && (called.has('s') || t < (S.sharedAt || 0)))) continue;
    if (!d.shared && t < team.callAt) continue;
    if (!canCall(m, g)) continue;
    const key = d.shared ? 's' : g.team;
    const ctx = ctxs[key] || (ctxs[key] = buildCtx(m, d.shared ? null : team.hd));
    const tgt = choose(m, g, ctx);
    if (!tgt) continue;
    // a jammer site: nothing can be called down inside it, and nobody standing in it can call at all
    const caller = stratOwner(m, g);
    if (g.def.cat === 'EAGLE' && aaAt(m, tgt.x, tgt.y)) continue;     // (0.64) no Eagle goes near an anti-air emplacement
    if (jammedAt(m, tgt.x, tgt.y, 4) || (caller && jammedAt(m, caller.x, caller.y))) { m.stats.jammed = (m.stats.jammed || 0) + 1; continue; }
    if (!ctx.panic && m.rng.next() > 0.7) continue;   // not every opportunity gets taken the instant it appears (but a runner calls at once)
    execute(m, g, tgt, ctx);
    g.readyAt = t + d.cd * (C.strat.cdMul ?? 1); g.uses++;
    team.callAt = t + C.strat.callGapSec;
    called.add(g.team);
    if (d.shared) { called.add('s'); S.sharedAt = t + 0.5; }
  }
  S.rot = (S.rot + 1) % n;
}

export { compass };
