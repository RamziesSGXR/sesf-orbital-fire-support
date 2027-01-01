// 0.64 (sim): the enemy's structures, each doing what it does in Helldivers 2.   node test/r69.mjs
import { CONFIG as C } from '../js/config.js';
import { Mission } from '../js/sim/mission.js';
import { newKit, newWallet } from '../js/data/kit.js';
import { kindsOf, aaAt } from '../js/sim/structures.js';
import { spawnGroup } from '../js/sim/director.js';
import { whoIs } from '../js/sim/combat.js';
import { STRAINS, standIn } from '../js/data/roster.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const mk = (faction, seed, o = {}) => new Mission({ seed, faction, biome: 'grass', difficulty: 8, events: false, kit: newKit(), wallet: newWallet(5000), objectives: ['bases'], boss: false, ...o });
const W = C.poi.act;
// a quiet map with one structure of the kind and the squad put by it; nobody can die
function at(fac, kind, dist, secs, each = null, o = {}) {
  const m = mk(fac, 7800 + kind.length, o), q = m.pois[0], d = C.poi.kinds[fac][kind], ev = [];
  const em = m.emit.bind(m); m.emit = (t, e) => { ev.push([t, e]); em(t, e); };
  m.deployNow(); for (let i = 0; i < 900 && (i < 1 || m.hdAlive.length < 4); i++) m.step(1 / 30);
  m.pois = [q]; q.kind = kind; q.guards = 0; q.woke = true; q.r = d.r; q.hp = q.maxHp = 1e9; q.x = m.ao.cx; q.y = m.ao.cy;
  m.enemies.length = 0; m.groups && (m.groups.length = 0); m.dirtyE = true; const at0 = { x: q.x + dist, y: q.y }; let hurt = 0;
  const men = m.hdAlive.slice(); for (const a of men) a.hp = a.maxHp;
  for (let i = 0; i < secs * 30; i++) {
    for (const a of m.hdAlive) { a.x = at0.x; a.y = at0.y + (a.id % 4) * 1.5; a.hp = a.maxHp; a.inside = null; } m.squad.ax = at0.x; m.squad.ay = at0.y; m.nextWaveAt = 1e9;
    m.step(1 / 30); for (const a of men) if (a.hp < a.maxHp) hurt += a.maxHp - a.hp;
    if (each) each(m, q, i / 30);
  }
  return { m, q, ev, hurt, ids: (q.mine || []).map((e) => whoIs(e)) };
}
const part = process.argv[2] || 'all';
// 1. only real ones, a faction's own, from the level they start at, never more than they may be
{
  const names = new Set(); let over = '';
  for (const fac of ['bugs', 'bots', 'squids']) for (const lvl of [1, 3, 10]) for (let s = 0; s < 12; s++) {
    const m = mk(fac, 7700 + s, { difficulty: lvl }), may = kindsOf(fac, lvl), n = {};
    for (const p of m.pois) { if (p.side) continue; names.add(p.name); n[p.kind] = (n[p.kind] || 0) + 1; if (!may.includes(p.kind)) over += ` ${fac}/${lvl}:${p.kind}`; if (C.poi.kinds[fac][p.kind].max === 1 && n[p.kind] > 1) over += ` two ${p.kind}`; }
    if (fac !== 'bots' && m.sides.some((q) => q.kind === 'propaganda')) over += ` ${fac} broadcast`;
  }
  check('maps carry only structures from the other game, in their place', !over && names.size === 12, over || [...names].join(', '));
}
{ const r = at('bugs', 'hatch', 30, 6), far = at('bugs', 'hatch', 90, 6); check('a hatchery hatches once when someone comes close', (r.q.mine || []).length === W.hatch.n && r.q.hatched && !far.q.hatched, r.ids.length); }
{ const r = at('bugs', 'lair', 60, 12); check('a stalker lair sends stalkers', r.ids.every((q) => /stalk/.test(q)) && r.ids.length > 0, r.ids.join()); }
{ const r = at('bots', 'gunfac', 70, 12); check('a gunship facility sends gunships', r.ids.length > 0 && r.ids.every((q) => q === 'gunship'), r.ids.join()); }
{ const r = at('squids', 'gateway', 70, 60, (m, q) => { q.most = Math.max(q.most || 0, (q.mine || []).filter((e) => !e.dead).length); }); check('a warp gateway lets troops through, never too many at once', r.q.most > 0 && r.q.most < W.gateway.cap + 3, r.q.most); }
{ const r = at('bots', 'mg', 30, 6); check('a machine gun emplacement fires on the squad', r.hurt > 0, Math.round(r.hurt)); }
{
  const shells = (r) => r.ev.filter(([t, e]) => t === 'tracer' && e.mortar).length, hunt = (m, q, s) => { for (const e of m.enemies) if (e.g) { e.g.state = 'hunt'; e.g.alertT = 99; e.hp = e.maxHp; } };
  const r = at('bots', 'mortar', 80, 20, (m, q, s) => { if (s === 0) { q.mine = []; spawnNear(m, q); } hunt(m, q, s); }), quiet = at('bots', 'mortar', 80, 20), close = at('bots', 'mortar', 20, 12, (m, q, s) => { if (s === 0) spawnNear(m, q); hunt(m, q, s); });
  check('a mortar shells whoever another bot has seen, not up close', shells(r) >= 2 && !shells(quiet) && !shells(close), `${shells(r)} ${shells(quiet)} ${shells(close)}`);
}
{ const r = at('bots', 'detector', 60, 25); check('a detector tower calls dropships once it sees them', r.q.calm > 0 && r.m.stats.reinf > 0, r.m.stats.reinf); }
{ const r = at('squids', 'lspire', 15, 8), far = at('squids', 'lspire', 60, 8); check('a lightning spire strikes only close by', r.hurt > 0 && !far.ev.some(([t, e]) => t === 'tracer' && e.zap), Math.round(r.hurt)); }
{ const r = at('squids', 'gazer', 40, 9), g = at('squids', 'gspire', 120, 9), far = at('squids', 'gazer', 120, 9); check('a gazer burns at short range, a gazer spire from far off and worse', r.hurt > 0 && g.hurt > r.hurt && !far.q.beam, `${Math.round(r.hurt)} ${Math.round(g.hurt)}`); }
{ const r = at('squids', 'monolith', 12, 2), far = at('squids', 'monolith', 40, 2); check('a monolith hurts whoever touches it', r.hurt > 0 && !far.hurt, `${Math.round(r.hurt)}`); }
{
  const { m, q } = at('bots', 'aa', 60, 1), p = m.player; p.slots[0] = { type: 'orb', id: 'eagle_500', level: 1, readyAt: 0, uses: 9, sid: 'eagle_500' };
  p.aimX = q.x + 60; p.aimY = q.y; const no = []; const em = m.emit; m.emit = (t, e) => { if (t === 'deny') no.push(e.reason); em(t, e); };
  m.fireSlot ? m.fireSlot(0) : (await import('../js/sim/player.js')).fireSlot(m, 0);
  const covered = !!aaAt(m, p.aimX, p.aimY); q.done = true;
  check('no Eagle goes near an anti-air emplacement until it is down', no.includes('aasite') && covered && !aaAt(m, p.aimX, p.aimY), no.join());
}
function spawnNear(m, q) { const a = m.hdAlive[0]; spawnGroup(m, a.x + 35, a.y, 'hunt', { kinds: ['L', 'L'], alertT: 99 }); }
// groupings: what comes out of a structure belongs to the grouping that holds the mission
{
  let bad = '';
  for (const [fac, kinds] of [['bugs', ['hatch', 'lair']], ['bots', ['gunfac']], ['squids', ['gateway']]]) for (const s of STRAINS[fac]) for (const k of kinds) {
    const r = at(fac, k, 30, 6, null, { strain: s });
    for (const e of r.q.mine || []) { const id = whoIs(e); if (r.m.strain !== s || standIn(fac, s, id, 8) !== id) bad += ` ${k}/${s}:${id}`; }
  }
  check('what they send keeps to the mission\'s grouping', !bad, bad);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
