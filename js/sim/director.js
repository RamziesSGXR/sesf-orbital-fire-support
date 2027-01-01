// The director: continuous enemy spawning just outside the squad's sight, despawning, bases, support calls,
// pods, last stand and extraction.
import { stepSpawners, checkSeen, stepDefences } from './spawners.js';
import { alertSpike } from './alert.js';
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { solidAt } from './solids.js';
import { SUBTYPES, COMMS, attackProfile } from '../data/data.js';
import { alertGroup } from './enemies.js';
import { damageArea } from './combat.js';
import { bark } from './chatter.js';
import { aoX, aoY, inAO } from './ao.js';
import { rollRoster, rosterKit } from './roster.js';
import { rosterOf, standIn } from '../data/roster.js';

const POD_MULT = { L: 1, M: 1, H: 1, B: 0.2 };


// A heavy's own protection (CONFIG.heavies): the charger's front plate, the tank's extra health and weak points, the harvester's shield.
function heavyKit(fid, e) {
  const H = C.heavies[fid];
  if (!H) return;
  if (H.front) { e.front = H.front; e.frontCos = H.frontCos; }
  if (H.hp) { e.hp = e.maxHp = Math.round(e.maxHp * H.hp); }
  if (H.crit) e.critUp = H.crit;
  if (H.shield) { e.shield = e.maxShield = Math.round(e.maxHp * H.shield); e.shieldAt = -99; e.regen = H.regen; e.regenDelay = H.regenDelay; if (H.bubR) e.bubR = H.bubR; }
}
// (0.40) A special comes out of the heavy draws (mission.js drawToken: an 'S'): a medium-sized body with its faction's kit.
function specialKit(fid, e) {
  const P = C.special[fid];
  e.sub = P.id; e.hp = e.maxHp = Math.round(e.maxHp * P.hp); e.speed *= P.speed; e.r = P.r;
  if (P.front) { e.front = P.front; e.frontCos = P.frontCos; }
  if (P.soak) e.soak = P.soak;
}

// (0.54) The faction's third ordinary enemy: a light bug may be a hunter, a medium bot a rocket devastator, a medium squid a crescent overseer.
const rollVariant = (m, fid, kind) => { const V = C.variants[fid]; return !!V && kind === (fid === 'bugs' ? 'L' : 'M') && m.vrng.next() < V.share; };
function variantKit(fid, e) {
  const V = C.variants[fid];
  e.v = V.id; e.hp = e.maxHp = Math.round(e.maxHp * V.hp); e.speed *= V.speed;
}
// How a new group marches (C.formations).
function formOf(m, fid) {
  if (fid === 'bots') return m.vrng.next() < C.formations.bots.square ? 'square' : 'line';
  if (fid === 'bugs') return m.vrng.next() < C.formations.bugs.trail ? 'trail' : 'swarm';
  return 'school';
}

export function spawnGroup(m, x, y, state = 'patrol', opts = {}) {
  const fac = m.faction, rng = m.rng;
  const g = {
    id: m.nextId++, cx: x, cy: y, state, members: [], target: null, targetT: 0, tp: null, fuzzT: 0,
    alertT: opts.alertT ?? (state === 'hunt' ? C.enemies.alert.loseSec : 0), senseT: rng.next() * 0.25,
    home: { x, y }, pt: null, patrolT: 0, base: opts.base || null, garrison: !!opts.base, engaged: false, faceT: 0, ux: 1, uy: 0,
    form: formOf(m, fac.id), hx: 1, hy: 0, formT: 0,       // (0.54) how it marches, and the way it is heading
  };
  // opts.kinds: exactly these (the last stand's scripted groups), not drawn from the bag: 'L', 'M', 'H', 'S' (a special), or one
  // of the roster by its id. opts.mix: they were drawn from the bag, so any of them may be one of the roster (0.64)
  for (let i = 0, n = opts.kinds ? opts.kinds.length : opts.size || m.groupSize; i < n; i++) {     // (opts.size: a smaller pack, 0.31)
    let tok = opts.kinds ? opts.kinds[i] : m.drawToken(), named = tok.length > 1 ? rosterOf(fac.id, tok) : null, special = tok === 'S', nd = named, variant = false;
    if (!named) {
      // (0.64) one of the newer enemies? (the last stand's are the plain ones: the tutorial teaches those first)
      if (!special) variant = rollVariant(m, fac.id, tok);
      if (!special && !m.ls && (!opts.kinds || opts.mix)) nd = rollRoster(m, fac.id, tok);
      if (variant) nd = null;
      // (0.64) who holds this ground decides who comes: a regular that is not met beside this subfaction has a stand-in
      if (!nd && (m.ls || !opts.kinds || opts.mix)) {
        const was = special ? C.special[fac.id].id : variant ? C.variants[fac.id].id : tok, to = standIn(fac.id, m.strain, was, m.difficulty ?? 10);
        if (to !== was) { special = variant = false; tok = to; nd = tok.length > 1 ? rosterOf(fac.id, tok) : null; }
      }
    }
    const kind = nd ? nd.kind : special ? 'M' : tok, st = SUBTYPES[kind];
    // (0.62.2) spread evenly over the spawn disc (a turn of the golden angle each, a little jitter on top) instead of dropped at
    // random in it, where a pack of ten could start as a heap and take seconds to untangle
    const [jx, jy] = rng.inDisc(1.2);
    const sr = n === 1 ? 0 : opts.emerge ? Math.min(4, fac.spread) : fac.spread, aa = i * 2.3999632 + g.id;     // (0.62.8: one alone starts where it was asked for, give or take the jitter)
    const ox = Math.cos(aa) * sr * Math.sqrt((i + 0.6) / Math.max(1, n)) + jx, oy = Math.sin(aa) * sr * Math.sqrt((i + 0.6) / Math.max(1, n)) + jy;
    let px = aoX(m, x + ox, 3), py = aoY(m, y + oy, 3);
    if (m.terrain.blocked(px, py)) { const l = m.terrain.nearestLand(px, py); px = l.x; py = l.y; }   // never in deep water
    // (0.62.8) nor on top of a building: one that would start inside something solid (its own spawner, most of all) comes out
    // at its edge instead, on the side it was already nearest, so a pack steps out of the doors and not up through the roof
    { const so = solidAt(m, px, py, st.r * 0.5 + 0.6);
      if (so) {
        let dx = px - so.x, dy = py - so.y, dl = Math.hypot(dx, dy);
        if (dl < 0.3) { dx = Math.cos(aa); dy = Math.sin(aa); dl = 1; }
        const qx = so.x + (dx / dl) * (so.r + st.r * 0.5 + 0.8), qy = so.y + (dy / dl) * (so.r + st.r * 0.5 + 0.8);
        // (not out into the squad's sight when where it was is hidden: then it starts inside and walks out, as before)
        if (!m.terrain.blocked(qx, qy) && !solidAt(m, qx, qy) && (m.visLevel(qx, qy) === 0 || m.visLevel(px, py) > 0)) { px = aoX(m, qx, 3); py = aoY(m, qy, 3); }
      } }
    const e = {
      id: m.nextId++, kind, hp: Math.round(st.hp * m.hpMul), maxHp: Math.round(st.hp * m.hpMul), x: px, y: py,
      ox, oy, vx: 0, vy: 0, g, lasedUntil: 0, lasedBy: null, vis: 0, atk: rng.next(), tgt: null, dead: false,
      speed: st.speed * fac.speed * m.biome.speed, r: st.r, hurtAt: -9, stunUntil: 0, ch: null,
      ang: rng.angle(), lane: 0, slot: undefined, ra: 0, pt: null, ptT: rng.next() * 0.25,
      face: rng.angle(), aimA: 0, aimUntil: 0,
    };
    // Heavies have their own pace: the charger sprints, the tank rolls, the harvester stalks.
    if (nd) rosterKit(m, fac.id, e, nd);
    else if (kind === 'H') { e.speed = attackProfile(fac.id, 'H').speed * m.biome.speed; heavyKit(fac.id, e); }
    else if (special) specialKit(fac.id, e);
    else if (variant) variantKit(fac.id, e);
    g.members.push(e); m.enemies.push(e);
  }
  // (0.62.23) Room at the start. The spawn disc was one size whatever came out of it, so a group that is mostly heavies began
  // as a knot. The disc it needs is worked out from the room each member keeps (enemies.spread), and the group opened out to
  // it: each member moves out from the middle by the same factor, unless that would put it in water or in a building.
  { const S = C.enemies.spread, room = (S.room && S.room[fac.id]) || 0, RB = S.roomBy || {};
    // (only a group with a heavy in it: lights and mediums settle from the usual disc in a moment. Not a base's own garrison: its places are among its buildings)
    if (room && g.members.length > 1 && !opts.emerge && !opts.tight && !opts.base && g.members.some((e) => e.kind === 'H')) {
      let a = 0, far = 0;
      for (const e of g.members) { const r = room * (RB[e.kind] || 1) * 0.5; a += r * r; far = Math.max(far, Math.hypot(e.ox, e.oy)); }
      const need = Math.sqrt(a / (S.pack || 0.6)), k = far > 0.5 ? Math.min(3, need / far) : 1;
      if (k > 1.05) for (const e of g.members) {
        const nx = aoX(m, x + e.ox * k, 3), ny = aoY(m, y + e.oy * k, 3);
        e.ox *= k; e.oy *= k;
        if (Math.hypot(e.x - (x + e.ox / k), e.y - (y + e.oy / k)) < 1.5 && !m.terrain.blocked(nx, ny) && !solidAt(m, nx, ny, e.r * 0.5 + 0.6) && (m.visLevel(nx, ny) === 0 || m.visLevel(e.x, e.y) > 0)) { e.x = nx; e.y = ny; }
      }
    } }
  m.groups.push(g);
  m.emit('spawn', { x, y });
  return g;
}

// True when no one can see a group arriving at (x, y): the group's whole spread (its members stand up to `spread` metres from its
// centre) has to be outside every ally's vision (what the player sees too) and outside every UAV circle.
export function unseenSpot(m, x, y, spread, pad = 4) {
  if (!m.terrain.isLand(x, y)) return false;   // nothing appears in the water
  for (const b of m.alive) {
    const r = Math.max(b.vision || 0, b.sight || 0) + spread + pad;      // (the same reach mission.visLevel uses)
    if ((b.x - x) ** 2 + (b.y - y) ** 2 < r * r) return false;
  }
  for (const u of m.uavs) if ((u.x - x) ** 2 + (u.y - y) ** 2 < (u.r + spread + pad) ** 2) return false;
  for (const u of m.relays || []) if ((u.x - x) ** 2 + (u.y - y) ** 2 < (u.r + spread + pad) ** 2) return false;
  return true;
}

// A spot near (x, y), between rmin and rmax metres from it, that nobody can see; the search widens outward when the place itself is
// in view. Groups for a base, a point of interest or the VIP appear here and then walk in, instead of popping up in front of the squad.
export function hiddenSpot(m, x, y, rmin, rmax, spread = m.faction.spread) {
  const rng = m.rng;
  for (let i = 0; i < 40; i++) {
    const d = i < 12 ? rng.range(rmin, rmax) : rmax + ((i - 11) / 28) * 220 * rng.next();
    const a = rng.angle();
    const px = aoX(m, x + Math.cos(a) * d, 20), py = aoY(m, y + Math.sin(a) * d, 20);
    if (unseenSpot(m, px, py, spread)) return { x: px, y: py };
  }
  return null;
}

// A group that belongs to a place: out of sight, then it makes its way to the place and holds it. null when every spot is in view.
export function spawnNear(m, x, y, rmin, rmax, state = 'patrol', opts = {}) {
  const sp = hiddenSpot(m, x, y, rmin, rmax);
  if (!sp) return null;
  const g = spawnGroup(m, sp.x, sp.y, state, opts);
  g.home = { x, y }; g.garrison = true;      // a garrison holds its place (it is not cleaned up for being far away) until it is alerted
  return g;
}

// A point just outside what the squad (and the player) can see, mostly in the direction the Helldivers are heading.
export function pickSpawn(m, extra = 0) {
  const rng = m.rng, al = m.alive, hds = m.hdAlive, sp = Math.max(m.faction.spread, extra);
  if (!al.length) return null;
  for (let tries = 0; tries < 18; tries++) {
    const a = hds.length && rng.next() < 0.75 ? hds[rng.int(hds.length)] : al[rng.int(al.length)];
    const ahead = a.type === 'H' && rng.next() < 0.65;
    const dir = ahead ? m.squad.dir + rng.range(-1, 1) : rng.angle();
    const d = a.vision + sp + rng.range(C.sight.spawnMin, C.sight.spawnMax);
    const x = a.x + Math.cos(dir) * d, y = a.y + Math.sin(dir) * d;
    if (!inAO(m, x, y, 20)) continue;
    if (unseenSpot(m, x, y, sp)) return { x, y };
  }
  return null;
}

function garrisonCount(m, b) { let n = 0; for (const e of m.enemies) if (!e.dead && e.g.base === b && e.g.garrison) n++; return n; }

// How many enemies may be alive right now: fewer at the drop, more as the mission (and the session) goes on.
// The detection ring round a base. The citadel has one ring for the whole of it, round its keep.
export const detectR = (b) => (b.fortress || b.part ? C.fortress.detectR + C.fortress.partR : C.bases.detectR);
export function ringOf(m, b) {
  if (b.fortress || b.part) { const k = b.fortress ? b : m.bases.find((q) => q.fortress) || b; return { x: k.x, y: k.y, R: detectR(b), keep: k }; }
  return { x: b.x, y: b.y, R: C.bases.detectR, keep: null };
}
// Is this base (or, for a citadel piece, any of the citadel) awake?
export const baseAwake = (m, b) => (b.fortress || b.part ? m.bases.some((q) => (q.fortress || q.part) && q.alert) : !!b.alert);
// A base wakes: its garrison turns out, it starts sending groups, and its neighbours (the whole citadel, for a citadel piece)
// follow after a few seconds. why: 'squad' | 'seaf' | 'hit' | 'cluster'.
export function alertBase(m, b, why = 'squad') {
  if (b.alert || b.destroyed) return;
  b.alert = true; b.alertWhy = why; b.alertT = m.t;
  if (why !== 'cluster' && !m.ls) alertSpike(m, 1, 'base');     // (0.48) a base under attack calls for help
  for (const g of m.groups) if (g.base === b && g.state !== 'hunt') alertGroup(m, g);
  const now = b.fortress || b.part;
  for (const q of m.bases) {
    if (q === b || q.destroyed || q.alert) continue;
    if (now && (q.fortress || q.part)) { q.alertAt = m.t + 1; continue; }          // the citadel is walled together: all of it wakes
    if ((b.nb || []).includes(q) && !(q.alertAt && q.alertAt <= m.t + C.bases.alertSpread)) q.alertAt = m.t + C.bases.alertSpread;
  }
  m.stats.alerts = (m.stats.alerts || 0) + 1;
  if (why === 'seaf') m.stats.seafAlerts = (m.stats.seafAlerts || 0) + 1;
  m.emit('base_alert', { x: b.x, y: b.y, why, fortress: !!(b.fortress || b.part) });
}

export function liveCap(m) {
  const E = C.enemies;
  return Math.min(E.maxLive, E.liveCap + E.capPerMissionMin * (m.t / 60) + E.capPerSessionMin * (m.W ?? m.S ?? 0));
}

export function updateDirector(m, dt) {
  const t = m.t, sp = m.support;

  // Pressure rises with mission time (and is halved when a base falls).
  m.pressure = Math.max(C.pressure.floor, m.pressure + (C.pressure.perMissionMin / 60) * dt);
  // enemy damage climbs with the war (war minutes, difficulty.js) and, a little, with every minute of the mission
  const base = C.ramp.base * (m.dmgFac ?? (C.ramp.fac[m.faction.id] || 1));
  m.dmgMul = Math.min(C.ramp.dmgCap * base, base * (1 + C.ramp.dmg * (m.W ?? m.S ?? 0) + C.ramp.missionDmg * (m.t / 60))) * (m.ls ? m.ls.dmg : 1);     // (0.19: the last stand's Great Host keeps getting stronger)

  if (m.alive.length && m.phase !== 'over') {
    // Reinforcements that have lost the squad and wandered off for good are taken off the map once nobody can see them. (Patrols
    // from bases and garrisons stay: they are the map.)
    sp.scanT -= dt;
    if (sp.scanT <= 0) {
      sp.scanT = 1;
      for (const g of m.groups) {
        if (g.state === 'hunt' || g.garrison || g.from || g.intercept || g.roam) continue;     // (0.31: off-map patrols leave on their own, patrols.js)
        let far = true;
        for (const e of g.members) if (!e.dead && !m.beyondRange(e.x, e.y, 120)) { far = false; break; }
        g.lostT = far ? (g.lostT || 0) + 1 : 0;
        if (g.lostT < 40) continue;
        for (const e of g.members) if (!e.dead) { e.dead = true; m.stats.despawned++; }
        m.dirtyE = true;
      }
    }

    // A base's garrison takes its place when the Helldivers come within garrisonRadius: it sits at the base, unaware. The base
    // itself wakes only when an ally walks into its detection ring (detectR; SEAF know nothing of it) or the structure is hit
    // (mission.damageBase). Awake, it turns its garrison out and keeps sending groups while it stands; a cluster's neighbours
    // wake a few seconds later, and send faster for every neighbour still standing.
    const R2 = C.bases.garrisonRadius * C.bases.garrisonRadius;
    for (const b of m.bases) {
      b.near = false;
      if (b.destroyed) continue;
      for (const a of m.hdAlive) if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= R2) { b.near = true; break; }
      checkSeen(m, b);     // (0.49) its layout shows once anyone sees it
      stepDefences(m, b, dt);     // (0.55) shields and turrets
      if (!b.alert) {
        const rg = ringOf(m, b), D2 = rg.R * rg.R;
        for (const a of m.alive) if (!a.dead && (a.x - rg.x) ** 2 + (a.y - rg.y) ** 2 <= D2) { alertBase(m, b, a.type === 'S' ? 'seaf' : 'squad'); break; }
        if (!b.alert && b.alertAt && t >= b.alertAt) alertBase(m, b, 'cluster');
      }
    }
    for (const b of m.bases) {
      if (b.destroyed || b.node || b.quiet) continue;          // (a dome's nodes have no troops of their own; a keep on its own sends no more)
      const nb = (b.nb || []).filter((q) => !q.destroyed);
      if (!b.near && !b.alert) continue;
      const cfg = b.fortress || b.part ? C.fortress : C.bases, every = cfg.spawnSec / m.pressure / (1 + C.bases.clusterSpawn * nb.length);
      if (!b.garrisoned) {
        b.garrisoned = true; b.nextSpawn = t + every; b.owed = b.part ? 1 : cfg.garrisonGroups;
      } else if (b.alert && t >= b.nextSpawn) {
        b.nextSpawn = t + every;
        if (m.enemies.length < liveCap(m) && garrisonCount(m, b) + (b.owed || 0) * m.groupSize < (b.part ? C.bases.garrisonCap : cfg.garrisonCap)) b.owed = (b.owed || 0) + 1;
      }
      // groups owed to the base come out of sight and walk in (one a tick at most; a spot that is in view waits). An awake base's
      // groups come out hunting.
      if (stepSpawners(m, b, dt)) continue;     // (0.49) a cluster lets them out of its spawners one at a time
      if (b.owed > 0 && m.enemies.length < C.enemies.hardCap) {
        const g = spawnNear(m, b.x, b.y, 0, 14, 'patrol', { base: b });
        if (g) { b.owed--; if (b.alert) alertGroup(m, g); }
      }
    }
  }

  // Pods land: each Helldiver pod brings back the Helldiver of one group; SEAF where the player called them.
  for (let i = m.pods.length - 1; i >= 0; i--) {
    const p = m.pods[i];
    if (t < p.landAt) continue;
    m.pods.splice(i, 1);
    if (p.type === 'H') {
      damageArea(m, p.x, p.y, C.helldivers.podRadius, C.helldivers.podDmg, POD_MULT, 'squad', 'none');
      const a = m.addAlly('H', p.x, p.y, { team: p.team });
      m.emit('pod_land', { type: 'H', x: p.x, y: p.y, n: 1, r: C.helldivers.podRadius });
      m.emit('boom', { x: p.x, y: p.y, r: C.helldivers.podRadius, dmg: C.helldivers.podDmg, by: 'squad', pod: true });
      if (m.t > 20) m.notice(tr('n.deployed', { who: m.tag(a), ship: m.shipOf(a.team) }), 'good');   // the first drop needs no list
      bark(m, a, 'land', '', true);
      m.radio(COMMS.landed, 'landed', 6);
    }
  }
  m._refreshAlive();
}
