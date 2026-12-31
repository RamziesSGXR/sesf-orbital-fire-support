// 0.64 (sim): the special groupings of Helldivers 2 (the Jet Brigade, the Predator Strain and the rest) stay apart. Whole missions are
// played for every faction, with each grouping and with none, and every enemy that turns up is looked at, wherever it came from:
// patrols, bases, reinforcements, the call of a brood commander, the giant and its escort, sites, the defence gun, the last stand.
//   node test/groupings.mjs
import { Mission } from '../js/sim/mission.js';
import { CONFIG as C } from '../js/config.js';
import { STRAINS, STANDIN, ROSTER, fullRoster, rosterOf, standIn } from '../js/data/roster.js';
import { spawnGroup } from '../js/sim/director.js';
import { spawnBoss } from '../js/sim/boss.js';
import { callReinforcements } from '../js/sim/reinforce.js';
import { whoIs } from '../js/sim/combat.js';
import { LAST_STAND, lsBegin } from '../js/sim/laststand.js';
import { OP_OF } from '../js/sim/ops.js';
import en from '../js/lang/en.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const TYPES = ['nuke', 'vip', 'fortress', 'evac', 'gun', ...Object.values(OP_OF)];
const dt = 1 / 30, FACS = ['bugs', 'bots', 'squids'];
const owner = Object.fromEntries(FACS.map((f) => [f, Object.fromEntries(fullRoster(f).map(([id, , s]) => [id, s]))]));
const idOf = (e) => (e.boss ? e.bk : whoIs(e));

// Every enemy that comes in is noted as it is added to the list, so none is missed because it died the same step.
function watch(m) {
  const L = m.enemies, push = L.push; m._new = (m._new || []).concat(L.filter((e) => !e._seen));
  L.push = (...a) => { m._new.push(...a); return push.apply(L, a); }; m._watched = L;
}
function scan(m, seen, bad) {
  if (m.enemies !== m._watched) watch(m);     // (the list is replaced when the dead are cleared)
  for (const e of m._new) {
    if (e._seen) continue; e._seen = true;
    const id = idOf(e), f = m.faction.id, own = owner[f][id]; seen[id] = (seen[id] || 0) + 1;
    if (own === undefined) bad.add(`${id} is not on the roster`);
    else if (own && own !== m.strain) bad.add(`${id} (${own}) in a mission of ${m.strain || 'no grouping'}`);
    else if (!e.boss && standIn(f, m.strain, id, m.difficulty) !== id) bad.add(`${id} beside ${m.strain}`);
  }
  m._new.length = 0;
}
function play(o, sec) {
  const m = new Mission({ sessionMinutes: 10, missionN: 2, countdown: 0, events: true, ...o }), seen = {}, bad = new Set();
  m.deployNow();
  scan(m, seen, bad);
  const n = Math.round(sec / dt);
  for (let i = 0; i < n && !m.over; i++) {
    if (o.lastStand && i === 150) lsBegin(m);
    if (o.lastStand && i > 900) m.objectives.find((q) => q.lastStand).saved = i > 3000 ? 121 : 61;     // (so the harvesters come, then the worst of it)
    m.step(dt); m.events.length = 0; for (const a of m.alive) a.hp = Math.max(a.hp, a.maxHp * 0.6);
    if (!o.lastStand) {
      const a = m.alive[0];
      if (i === 600 && a) callReinforcements(m, a.x + 60, a.y);
      if (i === 900) spawnBoss(m);
      if (i % 300 === 150 && a) spawnGroup(m, a.x + 70, a.y, 'hunt', { alertT: 5 });
      // (it is about who comes, not who wins: the field is kept short so that new ones can)
      if (i % 200 === 199) for (const e of m.enemies.slice(12)) if (!e.boss) { e.dead = true; }
    }
    scan(m, seen, bad);
  }
  return { m, seen, bad };
}

{ // the table itself
  const wrong = [];
  for (const f of FACS) for (const [s, map] of Object.entries(STANDIN[f])) for (const [a, b0] of Object.entries(map)) {
    const b = b0.replace('!', ''), o = owner[f][b];
    if (owner[f][a] === undefined || o === undefined || (o && o !== s) || standIn(f, s, b, 15) !== b) wrong.push(`${s || f}: ${a} → ${b0}`);
  }
  check('every stand-in is a regular or that grouping\'s own', !wrong.length, wrong.join(', '));
  check('no enemy is in two groupings', FACS.every((f) => new Set(ROSTER[f].map((d) => d.id)).size === ROSTER[f].length));
  check('the assault raider flies with the Jet Brigade, the obtruder with the Appropriators', owner.bots.araid === 'jet' && owner.squids.L === 'appr');
}
for (const f of FACS) for (const s of ['', ...STRAINS[f]]) {
  const bad = new Set(), seen = {}; let n = 0;
  for (const [lvl, seed, extra] of [[3, 71, {}], [6, 72, {}], [10, 73, {}], [15, 74, { boss: true }]]) {
    const r = play({ seed, faction: f, biome: 'grass', difficulty: lvl, strain: s, ...extra }, 75);
    r.bad.forEach((b) => bad.add(`level ${lvl}: ${b}`)); for (const [k, v] of Object.entries(r.seen)) { seen[k] = (seen[k] || 0) + v; n += v; }
  }
  const own = Object.keys(seen).filter((k) => owner[f][k] && owner[f][k] === s);
  check(`${s ? en['strain.' + s] : f + ', no grouping'}: nobody from another grouping, and none it replaces`, !bad.size && n > 200 && (!s || own.length), bad.size ? [...bad].slice(0, 6).join('; ') : `${n} enemies, ${Object.keys(seen).length} kinds, ${own.length} its own`);
}
{ // the low levels: no grouping at all
  const bad = new Set(); let st = '';
  for (const f of FACS) for (const lvl of [1, 2]) { const r = play({ seed: 80 + lvl, faction: f, biome: 'grass', difficulty: lvl }, 60); st += r.m.strain; r.bad.forEach((b) => bad.add(b)); }
  check('levels 1 and 2: the plain troops only', !bad.size && !st, [...bad].slice(0, 6).join('; '));
}
{ // every kind of mission: each objective, with the grouping the seed gives it
  const bad = new Set(), met = new Set(); let n = 0;
  for (const type of TYPES) for (const f of FACS) {
    let r; try { r = play({ seed: 900 + n, faction: f, biome: 'grass', difficulty: 7, objectives: [type] }, 40); } catch (e) { bad.add(`${type}: ${e.message}`); continue; }
    n++; met.add(r.m.strain); r.bad.forEach((b) => bad.add(`${type}, ${f}: ${b}`));
  }
  check('each kind of mission keeps to its grouping', n > 0 && !bad.size, bad.size ? [...bad].slice(0, 6).join('; ') : `${n} missions, groupings ${[...met].map((x) => x || 'none').join(' ')}`);
}
{ // the last stand, which the tutorial runs on
  const r = play({ lastStand: true, seed: LAST_STAND.seed, faction: LAST_STAND.faction, biome: LAST_STAND.biome, difficulty: LAST_STAND.level, defenders: false, boss: false, countdown: 1 }, 150);
  check('the last stand and the tutorial are the Appropriators\'', r.m.strain === 'appr' && !r.bad.size && r.seen.L > 0, r.bad.size ? [...r.bad].join('; ') : JSON.stringify(r.seen));
}
{ // what killed him is named as itself
  const m = new Mission({ seed: 5, faction: 'bots', biome: 'grass', strain: 'jet', difficulty: 8 });
  check('a loss names the enemy that did it', m._cause('enemy', 'jet').includes(en['kind.bots.jet']) && m._cause('enemy', 'boss.factory').includes(en['boss.factory']), m._cause('enemy', 'jet'));
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
