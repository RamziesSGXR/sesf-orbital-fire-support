// 0.64 (sim): the roster. Every enemy of Helldivers 2 is here, and each does its own thing.
//   node test/r64.mjs
import { Mission } from '../js/sim/mission.js';
import { CONFIG as C } from '../js/config.js';
import { ROSTER, fullRoster } from '../js/data/roster.js';
import { spawnGroup } from '../js/sim/director.js';
import en from '../js/lang/en.js';
import { damageArea, hurtEnemy } from '../js/sim/combat.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const dt = 1 / 30;
const run = (m, sec, f) => { for (let i = 0, n = Math.round(sec / dt); i < n && !m.over; i++) { m.step(dt); if (f && f(m)) return true; } return false; };
const FACS = ['bugs', 'bots', 'squids'];
const mk = (fac, o = {}) => { const m = new Mission({ seed: 6400, faction: fac, biome: 'grass', events: false, sessionMinutes: 0, missionN: 2, difficulty: 8, boss: false, countdown: 0, ...o }); m.deployNow(); run(m, 20, () => m.t > 3 && m.alive.length > 0); return m; };
// Only this enemy on the map, n of them d metres from the squad, awake; the squad holds its fire and cannot die unless asked.
function solo(fac, id, d = 30, o = {}) {
  const m = mk(fac, o.m);
  for (const e of m.enemies) e.dead = true;
  m.enemies = []; m.groups = []; m.bases.forEach((b) => { b.destroyed = true; }); m.spawnGroupOff = true;
  const a = m.alive[0];
  for (const q of m.alive) { if (!o.shoot) q.ammo = 0; if (!o.mortal) { q.hp = q.maxHp = 1e6; } }
  let x = a.x + d, y = a.y;
  for (let i = 0; i < 24; i++) { const t = (i / 24) * 6.283; x = a.x + Math.cos(t) * d; y = a.y + Math.sin(t) * d; if (!m.terrain.blocked(x, y)) break; }
  const g = spawnGroup(m, x, y, 'hunt', { alertT: 1e9, kinds: Array(o.n || 1).fill(id) });
  return { m, g, a, es: g.members, e: g.members[0] };
}
const hold = (m) => { for (const q of m.alive) { q.fireAt = 1e9; q.cool = 1e9; } };

{
  const n = FACS.map((f) => fullRoster(f).length);     // (0.64: as many as the Helldivers wiki lists; the dropship, the warp ship and the two big ships are elsewhere)
  check('every enemy of Helldivers 2 is here', n.join() === '32,38,14', n.join());
  check('...each with a name of its own', FACS.every((f) => { const L = fullRoster(f).map(([id, k]) => en[k === 'B' ? 'boss.' + id : `kind.${f}.${id}`]); return L.every(Boolean) && new Set(L).size === L.length; }));
}
// which turn up, by level
for (const f of FACS) {
  const count = (diff) => {
    const m = mk(f, { difficulty: diff, strain: '' }), n = {}; let all = 0;
    for (let i = 0; i < 400; i++) { const g = spawnGroup(m, m.hx + 90, m.hy, 'hunt', { alertT: 5 }); for (const e of g.members) { all++; if (e.n) n[e.n] = (n[e.n] || 0) + 1; e.dead = true; } m.enemies = []; m.groups = []; }
    return { n, all };
  };
  const lo = count(1), hi = count(8);
  check(`${f}: level 1 has only what belongs there`, Object.keys(lo.n).every((k) => ROSTER[f].find((d) => d.id === k).from <= 1), Object.keys(lo.n).join(' ') || 'none');
  check(`${f}: level 8 has the whole roster outside the subfactions, and none of theirs`, ROSTER[f].every((d) => (hi.n[d.id] > 0) === !d.strain), JSON.stringify(hi.n) + ' of ' + hi.all);
}
// every one of them spawns, hunt and attack for half a minute without an error, and all but the watcher hurt someone
for (const f of FACS) for (const d of ROSTER[f]) {
  const { m, es } = solo(f, d.id, 32, { n: d.kind === 'H' ? 2 : 3, m: { difficulty: 5 } });
  let bad = false, lost = 0; for (const e of es) e.hp = e.maxHp = 1e5;     // (the squad still has its stratagems)
  const was = new Map(), left = (a) => a.hp + (a.armor || 0);
  run(m, 30, () => { for (const a of m.alive) { lost += Math.max(0, (was.get(a) ?? left(a)) - left(a)); was.set(a, left(a)); } for (const e of es) { if (!Number.isFinite(e.x + e.y + e.hp)) bad = true; } return bad; });
  lost = Math.round(lost);
  check(`${f} ${d.id}: hunts and ${d.atk.dmg ? 'does harm' : 'does none itself'}`, !bad && (d.atk.dmg ? lost > 0 : true), `${lost} in 30 s`);
}
{ // flyers and blasts
  const { m, e } = solo('bots', 'gunship', 40); run(m, 1);
  const h0 = e.hp; damageArea(m, e.x, e.y, 8, 100, 1, 'player'); const blast = h0 - e.hp;
  const h1 = e.hp; hurtEnemy(m, e, 100, 'player', e.x + 1, e.y, ''); const shot = h1 - e.hp;
  check('a blast does a flyer less than a third; a round hits it in full', blast > 0 && blast < shot * 0.4, `${Math.round(blast)} against ${Math.round(shot)}`);
}
{ // stalker
  const { m, e } = solo('bugs', 'stalk', 45);
  m.step(dt); const far = e.cloaked && !e.vis;
  hurtEnemy(m, e, 5, 'player', e.x, e.y, ''); m.step(dt);
  check('a stalker is unseen until it is hit', far && !e.cloaked);
  const near = run(m, 20, () => (e.hp = e.maxHp) && m.alive.some((a) => Math.hypot(a.x - e.x, a.y - e.y) < 12.5) && !e.cloaked);
  check('...or close', near);
  hurtEnemy(m, e, e.maxHp * 0.55, 'player', e.x, e.y, '');
  check('...and slips off once when badly hurt', e.dead || e.fleeUntil > m.t);
}
{ // brood commander
  const { m, e } = solo('bugs', 'brood', 40); hold(m);
  let n = 0; run(m, 12, () => { n = Math.max(n, m.enemies.length); });
  check('a brood commander brings up young', n >= 3, `1 → ${n}`);
  if (!e.dead && !e.rageUntil) { e.hp = 10; hurtEnemy(m, e, 20, 'player', e.x, e.y, ''); }
  const on = !e.dead && e.rageUntil > m.t; run(m, 5);
  check('...and runs on headless for a few seconds, then drops', on && e.dead);
  const o = solo('bugs', 'brood', 60); hurtEnemy(o.m, o.e, 1e5, 'player', o.e.x, o.e.y, '');
  check('...but not after a hit that leaves nothing', o.e.dead);
}
{ // bile spewer
  const { m, es } = solo('bugs', 'spew', 60, { n: 1 }); const e = es[0];
  const g = spawnGroup(m, e.x + 3, e.y, 'hunt', { alertT: 99, kinds: ['L', 'L', 'L'] }); m.step(dt); for (const o of g.members) { o.x = e.x + 3; o.y = e.y; } m.step(dt);
  hurtEnemy(m, e, 1e5, 'player', e.x, e.y, '');
  check('a bile spewer takes its own side with it', e.dead && g.members.filter((o) => o.dead).length >= 2, g.members.filter((o) => o.dead).length);
}
{ // impaler
  const { m, e } = solo('bugs', 'impale', 65); let warned = 0, far = 0;
  const hit = run(m, 25, () => { const s = (m.spikes || [])[0]; if (s && !warned) { warned = s.at - m.t; far = Math.min(...m.alive.map((a) => Math.hypot(a.x - e.x, a.y - e.y))); } return m.spikes && m.spikes.some((q) => m.t > q.at + 0.1); });
  check('an impaler digs in far off and marks the ground first', hit && warned > 0.7 && far > 40, `${Math.round(far)} m off, ${warned.toFixed(1)} s`);
}
{ // jet trooper
  const { m, e } = solo('bots', 'jet', 32); hold(m);
  check('a jet trooper leaps in', run(m, 15, () => !!e.lp));
}
{ // berserker
  const { m, e } = solo('bots', 'zerk', 70, { m: { difficulty: 5 } }); hold(m);
  const sp = () => { const x = e.x, y = e.y; run(m, 0.5); return Math.hypot(e.x - x, e.y - y); };
  run(m, 1); const a = sp(); e.hp = e.maxHp * 0.3; const b = sp();
  check('a hurt berserker comes faster', e.dead || b > a * 1.2, `${a.toFixed(1)} → ${b.toFixed(1)} m`);
}
{ // hulk and impaler plates: from orbit there is no front
  const { m, e } = solo('bots', 'hulk', 50); run(m, 0.5);
  const f = e.face || 0; let h = e.hp; hurtEnemy(m, e, 100, 'squad', e.x + Math.cos(f) * 20, e.y + Math.sin(f) * 20, 'at'); const front = h - e.hp;
  h = e.hp; hurtEnemy(m, e, 100, 'squad', e.x - Math.cos(f) * 20, e.y - Math.sin(f) * 20, 'at'); const back = h - e.hp;
  check('a hulk is softer from behind', back > front * 1.5, `${Math.round(front)} / ${Math.round(back)}`);
}
{ // voteless
  const { m, es } = solo('squids', 'vote', 12, { n: 6 }); hold(m);
  check('the voteless slow whoever they reach', run(m, 15, () => { for (const e of es) if (!e.dead) e.hp = e.maxHp; return m.alive.some((a) => a.grabUntil > m.t); }));
}
{ // watcher
  const { m, e } = solo('squids', 'watch', 30, { m: { events: true } }); m.reinf.readyAt = 0; let n = 0; const l = m.enemies.length;
  run(m, 25, () => { e.hp = e.maxHp; m.reinf.readyAt = e.sent ? m.reinf.readyAt : 0; n = m.enemies.length; return e.sent; });
  const at = m.t; run(m, 20, () => { n = Math.max(n, m.enemies.length); return n > l; });
  check('a watcher left to look calls a ship down', e.sent && n > l, `${l} → ${n}`);
}
{ // elevated overseer
  const { m, e } = solo('squids', 'elev', 40); run(m, 1);
  e.hopTo = null; e.hopAt = 0; e.shield = e.maxShield;     // (whatever the squad has already made it do)
  const sh = e.shield; hurtEnemy(m, e, 20, 'player', e.x, e.y, '');
  check('an elevated overseer has a shield, and slides aside when hit', sh > 0 && e.shield < sh && !!e.hopTo, Math.round(sh));
}
{ // wretch
  const { m, e } = solo('squids', 'wretch', 60); m.step(dt);
  const h = e.hp; damageArea(m, e.x, e.y, 6, 200, 1, 'player'); const first = h - e.hp; run(m, 0.5); damageArea(m, e.x, e.y, 6, 200, 1, 'player');
  check('a wretch springs clear of the first blast, not the second', first === 0 && (e.dead || e.hp < h), Math.round(e.hp));
}
{ // crusher
  const { m, e } = solo('squids', 'crush', 75); hold(m); e.hp = e.maxHp * 0.5; e.hurtAt = m.t; const h = e.hp; run(m, 1); const a = e.hp; run(m, 3);
  check('a crusher heals once nothing hits it', a <= h * 1.02 && e.hp > h * 1.15, `${Math.round(h)} → ${Math.round(e.hp)} of ${e.maxHp}`);
}
{ // the draw is repeatable
  const s = () => { const m = mk('bugs'); run(m, 40); return m.enemies.map((e) => (e.n || e.kind) + e.x.toFixed(2)).join(); };
  check('the same seed plays the same', s() === s());
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
