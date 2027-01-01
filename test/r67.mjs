// 0.64 (sim): the rest of the Helldivers 2 stratagems: every one can be called, by the squad and by the gunner, and does its job.
//   node test/r67.mjs            (all of it)
//   node test/r67.mjs squad 0 4  (one part: lists, squad, gunner, weapons, packs, rides; squad and gunner can be split, here the first of four)
import { Mission } from '../js/sim/mission.js';
import { STRATS, STRAT_IDS, PLAYER_IDS, rollLoadout } from '../js/data/strat.js';
import { orbStats, newKit, itemTier, ORB_PRICE } from '../js/data/kit.js';
import { spawnGroup } from '../js/sim/director.js';
import { deliver, canTake } from '../js/sim/strat.js';
import { fireSlot } from '../js/sim/player.js';
import { hurtAlly } from '../js/sim/combat.js';

const [PART = '', NTH = 0, OF = 1] = process.argv.slice(2), part = (p) => !PART || PART === p, mine = (L) => L.filter((_, i) => i % +OF === +NTH);
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const dt = 1 / 30;
const run = (m, sec, f) => { for (let i = 0, n = Math.round(sec / dt); i < n && !m.over; i++) { m.step(dt); if (f && f(m)) return true; } return false; };
function field(o = {}) {
  const m = new Mission({ seed: 6700, faction: 'bots', biome: 'grass', events: false, sessionMinutes: 0, missionN: 2, difficulty: 6, boss: false, countdown: 0, loadout: ['mg43'], ...o });
  m.deployNow(); run(m, 20, () => m.t > 3 && m.hdAlive.length > 3);
  for (const e of m.enemies) e.dead = true; m.enemies = []; m.groups = []; m.bases.forEach((b) => { b.destroyed = true; });
  m.strat.callAt = 1e9; m.uavs.push({ x: m.hx, y: m.hy, r: 200, born: m.t, until: 1e9 });
  return m;
}
// One Helldiver with a thing in hand, and targets that stand still and cannot die, toward the middle of the map.
function arena(id, kinds, d, o = {}) {
  const m = field(), a = m.hdAlive[0], q = Math.atan2(m.ao.cy - a.y, m.ao.cx - a.x) + (o.turn || 0), D = STRATS[id], es = [];
  deliver(m, { type: D.k, sid: id, d: D, ship: true, x: a.x, y: a.y, who: a });
  kinds.forEach((k, i) => { const e = spawnGroup(m, a.x + Math.cos(q) * d, a.y + Math.sin(q) * d, 'hunt', { alertT: 1e9, kinds: [k] }).members[0]; e.hp = e.maxHp = 1e6; const s = (i - (kinds.length - 1) / 2) * 2.5; e.hx = a.x + Math.cos(q) * d - Math.sin(q) * s; e.hy = a.y + Math.sin(q) * d + Math.cos(q) * s; es.push(e); });
  const ax = a.x, ay = a.y;
  // the others stay out of it, so what is lost is lost to him
  const hold = () => { for (const e of es) { e.x = e.hx; e.y = e.hy; e.atk = 9; } for (const h of m.alive) { h.gren = 0; h.ultAt = 1e9; if (h !== a) { h.atk = 9; h.x = ax - Math.cos(q) * 60 + (h.id % 5); h.y = ay - Math.sin(q) * 60; } } if (!o.free) { a.x = ax; a.y = ay; } a.hp = a.maxHp; a.atk = 9; };
  return { m, a, es, D, go: (sec, f) => run(m, sec, () => { hold(); return f && f(); }), lost: () => es.map((e) => Math.round(1e6 - e.hp)) };
}

if (part('lists')) {
// ---- the lists
const NEED = { ORBITAL: 11, EAGLE: 10, SUPPORT: 34, DEFENSE: 18, GEAR: 12, VEHICLE: 9 };
for (const [c, n] of Object.entries(NEED)) { const k = STRAT_IDS.filter((id) => STRATS[id].cat === c).length; check(`the squad has the ${c.toLowerCase()} list`, k >= n, `${k}`); }
check('each of the gunner\'s has a price, a rank and a working first level', PLAYER_IDS.every((id) => { const o = orbStats(id, 1); return STRATS[id].secret || o && ORB_PRICE[id] >= 0 && itemTier(id) !== undefined; }), `${PLAYER_IDS.length}`);
{ let bad = 0; const seen = new Set(); for (let i = 0; i < 400; i++) { const L = rollLoadout(i * 91 + 5); if (L.length !== 16 || new Set(L).size !== 16) bad++; L.forEach((x) => seen.add(x)); } check('sixteen different ones are drawn, and every one comes up', !bad && STRAT_IDS.every((x) => seen.has(x)), `${seen.size} of ${STRAT_IDS.length}`); }

}
if (part('squad')) {
// ---- every one is called by the squad on its own, and nothing breaks
{
  const not = [], err = [];
  for (const id of mine(STRAT_IDS)) {
    if (STRATS[id].use === 'travel' || STRATS[id].k === 'jump') continue;     // (for a long way or a rout: test/frv.mjs; what they do is below)
    let used = false, end = 1e9;
    for (const seed of [11, 12, 13, 14]) {
      try {
        const m = new Mission({ seed, faction: ['bots', 'bugs', 'squids'][seed % 3], biome: 'grass', events: false, sessionMinutes: 0, missionN: 2, difficulty: 8, boss: false, countdown: 0, loadout: [id] });
        m.deployNow(); run(m, 150, () => { for (const a of m.hdAlive) a.hp = Math.max(a.hp, a.maxHp * 0.6); if (!used && m.strat.groups[id] && m.strat.groups[id].uses > 0) { used = true; end = m.t + 15; } return m.t > end; });
      } catch (e) { err.push(id + ': ' + e.stack.split('\n').slice(0, 2).join(' ')); break; }
      if (used) break;
    }
    if (!used) not.push(id);
  }
  check('the squad calls every one of them by itself (rides apart)', !not.length, not.join(' '));
  check('...and none of them breaks the mission', !err.length, err.slice(0, 4).join(' | '));
}

}
if (part('gunner')) {
// ---- and by the gunner
{
  const bad = [], err = [];
  for (const id of mine(PLAYER_IDS)) {
    const d = STRATS[id];
    try {
      const m = field({ kit: { ...newKit(), orb: { [id]: 2 }, loadout: [id] } }), p = m.player, i = p.slots.findIndex((s) => s.id === id);
      if (i < 0) { bad.push(id + '(slot)'); continue; }
      const a = m.hdAlive[0], g = spawnGroup(m, a.x + 30, a.y, 'hunt', { kinds: ['M', 'L', 'L'] }); void g;
      p.slots[i].readyAt = 0; m.setAim(a.x + 8, a.y);
      const ev = []; const em = m.emit.bind(m); m.emit = (t, e) => { ev.push(t + ':' + (e && e.sid)); em(t, e); };
      if (!fireSlot(m, i)) { bad.push(id + '(refused)'); continue; }
      run(m, 14);
      if (['turret', 'weapon', 'pack', 'dog', 'mech', 'frv', 'shield'].includes(d.k) && !ev.includes('asset_new:' + id)) bad.push(id + '(nothing came)');
    } catch (e) { err.push(id + ': ' + e.stack.split('\n').slice(0, 2).join(' ')); }
  }
  check('the gunner can send every one of theirs', !bad.length, bad.join(' '));
  check('...and none of them breaks the mission', !err.length, err.slice(0, 4).join(' | '));
}

}
if (part('weapons')) {
// ---- weapons
{
  const no = [], out = {};
  for (const id of STRAT_IDS.filter((x) => STRATS[x].k === 'weapon')) {
    const w = STRATS[id].sw, k = w.only === 'H' || (w.prefer && w.prefer.includes('H')) ? 'H' : 'M', r = arena(id, [k], Math.min(w.range * 0.7, Math.max(20, (w.minRange || 0) + 8)));
    r.go(14, () => r.a.sw === null); r.go(2); out[id] = r.lost()[0];
    if (!(r.lost()[0] > 0)) no.push(id);
  }
  check('every support weapon hurts what it is for', !no.length || (no.length === 1 && no[0] === 'sterilizer'), no.join(' ') || Object.entries(out).map(([a, b]) => a + ' ' + b).join(', '));
}
{ const r = arena('arc_thrower', ['L', 'L', 'L'], 16); r.go(4); check('an arc thrower jumps from one to the next', r.lost().every((n) => n > 0), r.lost().join(' ')); }
{ const r = arena('sterilizer', ['M', 'M'], 12); let q = false; r.go(4, () => (q = q || r.es.every((e) => e.gasUntil > r.m.t))); check('a sterilizer gasses all in front of it', q); }
{ const r = arena('deescalator', ['M'], 30); let q = false; r.go(8, () => (q = q || r.es[0].stunUntil > r.m.t)); check('a de-escalator stuns', q); }
{ const r = arena('wasp', ['M', 'M', 'M'], 40); r.go(7); check('a W.A.S.P. shares its missiles out', r.lost().filter((n) => n > 0).length >= 2, r.lost().join(' ')); }
{ const r = arena('laser_cannon', ['H'], 40); r.go(3); const a = r.a.sw.left; r.go(20); check('a laser cannon heats up, and never runs dry', r.a.sw && r.lost()[0] > 0 && r.a.sw.left === a); }
{ const r = arena('solo_silo', ['M'], 60); r.go(8); check('a solo silo waits for a heavy', r.lost()[0] === 0);
  const h = arena('solo_silo', ['H'], 60); h.go(12); check('...and hits it hard', h.lost()[0] > 300, h.lost()[0]); }

}
const hitHim = (m, a, dmg, fx, fy) => { const h = a.hp; hurtAlly(m, a, dmg, 'enemy', false, null, fx, fy); return h - a.hp; };
// ---- packs
if (part('packs')) {
{
  const plain = arena('mg43', [], 20), base = hitHim(plain.m, plain.a, 20, plain.a.x + 10, plain.a.y);
  const s = arena('shield_pack', [], 20), got = hitHim(s.m, s.a, 20, s.a.x + 10, s.a.y);
  check('a shield pack takes the hit', base > 0 && got === 0, `${base.toFixed(1)} against ${got}`);
  hitHim(s.m, s.a, 400, s.a.x + 10, s.a.y); s.a.hp = s.a.maxHp; s.a.dead = false;
  const b = arena('bal_shield', [], 20); b.a.face = 0; b.a.aimUntil = 0; const fr = hitHim(b.m, b.a, 20, b.a.x + 10, b.a.y); b.a.hp = b.a.maxHp; const bk = hitHim(b.m, b.a, 20, b.a.x - 10, b.a.y);
  check('a ballistic shield covers his front and not his back', fr < bk * 0.6, `${fr.toFixed(1)} against ${bk.toFixed(1)}`);
  const w = arena('dir_shield', [], 20), o = w.m.hdAlive[1]; w.a.face = 0; w.a.aimUntil = 0; o.x = w.a.x - 2; o.y = w.a.y; check('a directional shield covers the man beside him too', hitHim(w.m, o, 20, o.x + 20, o.y) === 0);
}
{ const r = arena('supply_pack', [], 20), o = r.m.hdAlive[1]; r.a.stims = 4; r.a.gren = 3; let up = false; o.stims = 0; run(r.m, 8, () => { o.x = r.a.x + 2; o.y = r.a.y; up = up || o.stims > 0; return up; }); check('a supply pack restocks the man beside him', up); }
{ const r = arena('warp', ['L', 'L', 'L', 'L'], 5, { free: true }); r.go(6); check('a warp pack takes him out of a crowd', (r.m.stats.warps || 0) > 0, r.m.stats.warps); }
{ const r = arena('hellbomb_pack', ['H', 'M', 'M'], 8); const n = r.m.hdAlive.length; r.go(16, () => r.lost()[0] > 100); check('a hellbomb pack goes off among them', r.lost()[0] > 100, `${r.lost()[0]}, ${n} Helldivers before, ${r.m.hdAlive.length} after`); }
{ const r = arena('hover', ['L', 'L', 'L'], 5); r.go(5, () => r.a.pack && r.a.pack.hoverUntil > r.m.t); check('a hover pack lifts him when they close in', r.a.pack && r.a.pack.hoverUntil > r.m.t); }
for (const id of ['dog_rover', 'dog_hot', 'dog_gas', 'dog_k9', 'dog']) { const r = arena(id, ['L', 'L'], 10); r.go(6); check(`${id}: hurts them`, r.lost()[0] > 0 || r.lost()[1] > 0, r.lost().join(' ')); }

}
if (part('rides')) {
// ---- exosuits and vehicles
for (const id of STRAT_IDS.filter((x) => STRATS[x].k === 'mech')) { const r = arena(id, ['H'], 18); const on = !!r.a.mech; r.go(8); check(`${id}: he climbs in, and it fights`, on && r.lost()[0] > 0, r.lost()[0]); }
for (const id of STRAT_IDS.filter((x) => STRATS[x].k === 'frv')) {
  const m = field(), a = m.hdAlive[0], D = STRATS[id]; deliver(m, { type: 'frv', sid: id, d: D, ship: true, x: a.x + 3, y: a.y });
  const v = m.frv, e = spawnGroup(m, v.x + 20, v.y, 'hunt', { alertT: 1e9, kinds: [D.v && D.v.tank ? 'H' : 'M'] }).members[0]; e.hp = e.maxHp = 1e6;
  run(m, 14, () => { for (const h of m.alive) { h.hp = h.maxHp; if (!h.mounted) h.atk = 9; h.gren = 0; h.ultAt = 1e9; } v.hp = v.maxHp; e.x = v.x + 16; e.y = v.y; });
  check(`${id}: they board, and its gun works`, !!v.gunner && 1e6 - e.hp > 0, `${Math.round(1e6 - e.hp)}`);
}
check('a second ride is not sent while one is out', (() => { const m = field(), a = m.hdAlive[0]; deliver(m, { type: 'frv', sid: 'frv', d: STRATS.frv, ship: true, x: a.x, y: a.y }); return !canTake(m, a, STRATS.bastion); })());
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
