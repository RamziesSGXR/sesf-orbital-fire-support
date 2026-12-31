// 0.64 (sim and drawing): the subfactions, the giants, and a drawing for every enemy.
//   node test/foes.mjs
import { Mission } from '../js/sim/mission.js';
import { CONFIG as C } from '../js/config.js';
import { STRAINS, fullRoster, rosterOf } from '../js/data/roster.js';
import { rollStrain } from '../js/sim/roster.js';
import { spawnGroup } from '../js/sim/director.js';
import { spawnBoss, giantDef } from '../js/sim/boss.js';
import { damageArea, hurtEnemy, whoIs } from '../js/sim/combat.js';
import { drawEnemyBody, drawBossBody } from '../js/render/units.js';
import { drawn } from '../js/render/foes.js';
import en from '../js/lang/en.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const dt = 1 / 30, FACS = ['bugs', 'bots', 'squids'];
const run = (m, sec, f) => { for (let i = 0, n = Math.round(sec / dt); i < n && !m.over; i++) { m.step(dt); if (f && f(m)) return true; } return false; };
const mk = (fac, o = {}) => { const m = new Mission({ seed: 6600, faction: fac, biome: 'grass', events: false, sessionMinutes: 0, missionN: 2, difficulty: 8, boss: false, countdown: 0, strain: '', ...o }); m.deployNow(); run(m, 20, () => m.t > 3 && m.alive.length > 0); return m; };
function solo(fac, ids, d = 45, o = {}) {
  const m = mk(fac, o); for (const e of m.enemies) e.dead = true;
  m.enemies = []; m.groups = []; m.bases.forEach((b) => { b.destroyed = true; });
  const a = m.alive[0]; for (const q of m.alive) { q.ammo = 0; q.hp = q.maxHp = 1e6; q.fireAt = 1e9; q.cool = 1e9; }
  const g = spawnGroup(m, a.x + d, a.y, 'hunt', { alertT: 1e9, kinds: ids });
  for (const e of g.members) e.hp = e.maxHp = 1e5;
  return { m, a, es: g.members, e: g.members[0] };
}

{ // which subfaction, and when
  const seeds = Array.from({ length: 400 }, (_, i) => i * 7919 + 13);
  for (const f of FACS) {
    const got = seeds.map((s) => rollStrain(s, f, 6)), n = got.filter(Boolean).length;
    check(`${f}: more missions than not are a subfaction's, and each turns up`, n > 200 && n < 290 && STRAINS[f].every((s) => got.includes(s)), `${n} of 400`);
    check(`${f}: none at levels 1 and 2`, seeds.every((s) => !rollStrain(s, f, 1) && !rollStrain(s, f, 2)));
  }
  const a = new Mission({ seed: 99, faction: 'bugs', biome: 'grass', difficulty: 6 }), b = new Mission({ seed: 99, faction: 'bugs', biome: 'grass', difficulty: 6, events: true });
  check('the briefing and the mission agree', a.strain === b.strain, a.strain || 'none');
  check('every subfaction has a name and a line on how to beat it', FACS.every((f) => STRAINS[f].every((s) => en['strain.' + s] && en['strain.how.' + s])));
}
for (const f of FACS) for (const s of STRAINS[f]) {
  const m = mk(f, { strain: s }), n = {}, owner = Object.fromEntries(fullRoster(f).map(([id, , st]) => [id, st]));
  for (let i = 0; i < 150; i++) { const g = spawnGroup(m, m.hx + 90, m.hy, 'hunt', { alertT: 5 }); for (const e of g.members) { const id = whoIs(e); if (owner[id]) n[id] = (n[id] || 0) + 1; e.dead = true; } m.enemies = []; m.groups = []; }
  const own = fullRoster(f).filter(([, k, st]) => st === s && k !== 'B').map(([id]) => id);
  check(`${s}: all of its own come, and no other subfaction's`, own.every((id) => n[id]) && Object.keys(n).every((id) => own.includes(id)), JSON.stringify(n));
}
{ // under the ground
  const { m, e } = solo('bugs', ['rwarr'], 50); run(m, 1.5); const down = e.under === true;
  const h = e.hp; hurtEnemy(m, e, 100, 'squad', e.x + 5, e.y, ''); const took = h - e.hp;
  damageArea(m, e.x, e.y, 6, 200, 1, 'player'); m.step(dt);
  check('a rupture warrior comes under the ground, and a blast digs it out', down && took < 40 && e.under === false, `a rifle did ${Math.round(took)} of 100`);
}
{ // spores
  const { m, es } = solo('bugs', ['sscav', 'sscav'], 40); const [a, b] = es; run(m, 0.3); b.x = a.x + 1; b.y = a.y; const v = b.speed; hurtEnemy(m, a, 1e6, 'player', a.x, a.y, ''); run(m, 0.2);
  check('spores speed the others up', a.dead && b.speed > v * 1.2, `${v.toFixed(1)} → ${b.speed.toFixed(1)}`);
  run(m, 9); check('...and it wears off', b.dead || Math.abs(b.speed - v) < 0.01, b.speed.toFixed(1));
}
{ // an agitator
  const { m, es } = solo('bots', ['agit', 'L', 'L'], 55); const [g, a] = es, v = a.speed; run(m, 1); const fast = a.speed;
  hurtEnemy(m, g, 1e6, 'player', g.x, g.y, '');
  check('an agitator hurries the bots round it, and they stand stunned when it dies', fast > v * 1.2 && a.stunUntil > m.t + 1, `${v.toFixed(2)} → ${fast.toFixed(2)}`);
}
{ // a noxious web
  const { m } = solo('bugs', ['nspew'], 28); check('a noxious spewer\'s web holds people back', run(m, 25, () => m.alive.some((a) => a.grabUntil > m.t)));
}
{ // a strafing run
  const { m, e } = solo('bots', ['straf'], 80); let warn = 0;
  const did = run(m, 40, () => { const s = m.bossShells.find((q) => q.strafe); if (s && !warn) warn = Math.min(...m.bossShells.filter((q) => q.strafe).map((q) => q.at)) - m.t; return warn > 0 && !e.runTo; });
  check('an autonomous strafer marks its line before it burns', did && warn > 0.6, warn.toFixed(2) + ' s');
}
// the giants
for (const [f, ids] of [['bugs', ['titan', 'dragon', 'hive', 'stitan']], ['bots', ['factory', 'vox']], ['squids', ['levi']]]) for (const id of ids) {
  let harm = 0, bad = false, under = false;
  for (const seed of [6600, 6601, 6602]) {     // (three fights: they dodge, so one can go either way)
    const { m } = solo(f, ['L'], 200, { difficulty: 12, seed }); m.enemies.forEach((e) => { e.dead = true; });
    const e = spawnBoss(m, { giant: id }); const was = new Map();
    e.x = m.hx + 90; e.y = m.hy;
    run(m, 75, () => { e.hp = e.maxHp; if (e.under) { under = true; const h = e.hp; hurtEnemy(m, e, 500, 'player', e.x, e.y, 'at'); if (e.hp < h) bad = true; } for (const o of m.enemies) if (o !== e) o.dead = true; for (const a of m.alive) { harm += Math.max(0, (was.get(a) ?? a.hp) - a.hp); was.set(a, a.hp); } if (!Number.isFinite(e.x + e.y + e.hp)) bad = true; return bad; });
  }
  harm /= 3;
  check(`${en['boss.' + id]}: comes for the squad and does harm`, !bad && harm > 100 && (id !== 'hive' || under), `${Math.round(harm)} in 75 s${under ? ', went under, safe there' : ''}`);
}
{ // a drawing for each, and none of them the same
  let ops; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { if (a.some((x) => typeof x === 'number' && !Number.isFinite(x))) throw new Error(`${String(k)}(${a})`); ops.push(k + a.map((x) => (typeof x === 'number' ? x.toFixed(2) : '')).join()); }), set: (o, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${k} = ${v}`); o[k] = v; return true; } });
  for (const f of FACS) {
    const seen = new Set(), miss = [], L = fullRoster(f);
    for (const [id, k] of L) for (const small of [false, true]) {
      ops = []; const e = { x: 0, y: 0, id: 4, face: 0, kind: k === 'B' ? 'H' : k, vx: 1, vy: 0, hp: 1, maxHp: 1, atk: 2 }, nd = rosterOf(f, id);
      if (nd) { e.n = id; e.nd = nd; } else if (id === C.special[f].id) e.sub = id; else if (id.length > 1) e.v = id;
      if (!drawn(f, id)) miss.push(id);
      if (k === 'B') { e.boss = f; e.bk = id; e.def = giantDef(f, id); e.r = e.def.r; drawBossBody(ctx, e, f, 20, '#ff0000', 1, (n) => n * 0.4, false, 1); } else drawEnemyBody(ctx, e, f, small ? 3 : 12, '#ff0000', 1, (n) => n * 0.4, false, 1);
      if (!small) seen.add(ops.join());
    }
    check(`${f}: every one has a drawing of its own`, !miss.length && seen.size === L.length, `${seen.size} of ${L.length}${miss.length ? ', missing ' + miss.join(' ') : ''}`);
  }
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
