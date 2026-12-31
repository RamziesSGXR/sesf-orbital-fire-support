// 0.65 (sim): the rest of the sentries, the emplacements, and gas, incendiary and anti-tank mines for the squad.
//   node test/r65.mjs
import { Mission } from '../js/sim/mission.js';
import { STRATS, STRAT_IDS, PLAYER_IDS } from '../js/data/strat.js';
import { spawnGroup } from '../js/sim/director.js';
import { destroyAsset } from '../js/sim/strat.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const dt = 1 / 30;
const run = (m, sec, f) => { for (let i = 0, n = Math.round(sec / dt); i < n && !m.over; i++) { m.step(dt); if (f && f(m)) return true; } return false; };
// One placed thing 170 m from the squad with nobody else about, and targets that stand still, cannot die and are always seen.
function range(sid, kinds, d, o = {}) {
  const m = new Mission({ seed: 6500, faction: o.fac || 'bots', biome: 'grass', events: false, sessionMinutes: 0, missionN: 2, difficulty: 6, boss: false, countdown: 0, loadout: [sid] });
  m.deployNow(); run(m, 20, () => m.t > 3 && m.alive.length > 0);
  for (const e of m.enemies) e.dead = true; m.enemies = []; m.groups = []; m.bases.forEach((b) => { b.destroyed = true; });
  m.strat.callAt = 1e9;
  // toward the middle of the map, so all of it is inside the round area
  const q = Math.atan2(m.ao.cy - m.hy, m.ao.cx - m.hx); let x, y;
  for (let i = 0; i < 40; i++) { const a = q + (i % 2 ? 1 : -1) * i * 0.04; x = m.hx + Math.cos(a) * 170; y = m.hy + Math.sin(a) * 170; if (!m.terrain.blocked(x, y) && !m.terrain.blocked(x + d, y)) break; }
  m.uavs.push({ x, y, r: 150, born: m.t, until: 1e9 });
  const D = STRATS[sid], g = m.strat.groups[sid] || (m.strat.groups[sid] = { id: sid, def: D, count: 1, slots: [], readyAt: 0, assets: [], uses: 0, team: 0 });
  m.queue.push({ at: m.t, type: D.k, sid, team: 0, x, y }); m.step(dt);
  const s = g.assets[0], es = [];
  kinds.forEach((k, i) => { const e = spawnGroup(m, x + d, y + i * 3, 'hunt', { alertT: 1e9, kinds: [k] }).members[0]; e.hp = e.maxHp = 1e6; es.push(e); e.hx = x + d; e.hy = y + i * 3 - (kinds.length - 1) * 1.5; });
  const hold = () => { for (const e of es) { e.x = e.hx; e.y = e.hy; e.atk = 9; } if (s && !s.dead) s.hp = s.maxHp; };
  const lost = () => es.map((e) => Math.round(1e6 - e.hp));
  return { m, s, es, x, y, go: (sec, f) => run(m, sec, () => { hold(); return f && f(); }), lost };
}

const NEW = ['flame_sentry', 'laser_sentry', 'ems_mortar', 'gas_mortar', 'hmg_nest', 'at_nest', 'gren_nest', 'field_inc', 'field_at', 'field_gas'];
check('the squad can draw all ten', NEW.every((id) => STRAT_IDS.includes(id)));
check('the gunner can buy the gas minefield, and not the squad\'s', PLAYER_IDS.includes('mine_gas') && !STRAT_IDS.includes('mine_gas') && !PLAYER_IDS.includes('field_gas'));
{
  const r = range('flame_sentry', ['L', 'L', 'L'], 12); r.go(4);
  check('a flame sentry burns all of them at once', r.lost().every((n) => n > 5), r.lost().join(' '));
  r.s.hp = 0; const z0 = r.m.zones.length; destroyAsset(r.m, r.s, 'killed');
  check('...and shot down, leaves the ground burning', r.m.zones.length > z0 && r.m.zones.some((z) => z.kind === 'fire'));
  const far = range('flame_sentry', ['L'], 40); far.go(3); check('...but reaches only 20 m', far.lost()[0] === 0);
}
{
  const r = range('laser_sentry', ['H'], 35); r.go(1); const a = r.lost()[0]; r.go(2.5); const b0 = r.lost()[0]; r.go(1); const b = r.lost()[0] - b0;
  check('a laser sentry bites harder the longer it holds one enemy', b > a * 1.7, `${a} in its first second, ${b} in its fourth`);
  const hot = r.go(6, () => r.s.hot), at = r.lost()[0]; r.go(2); const still = r.lost()[0] === at;
  check('...until it is too hot, and cools before it fires again', hot && still && r.go(8, () => r.lost()[0] > at));
}
{
  const r = range('ems_mortar', ['M', 'M'], 50); let st = false; r.go(12, () => { st = st || r.es.some((e) => e.stunUntil > r.m.t); return st; });
  check('an EMS mortar holds them still and does no harm', st && r.lost().every((n) => n === 0));
  const g = range('gas_mortar', ['M', 'M'], 50); let q = false; g.go(12, () => { q = q || g.es.some((e) => e.gasUntil > g.m.t); return q && g.lost()[0] > 0; });
  check('a gas mortar poisons them and spoils their aim', q && g.lost()[0] > 0, g.lost().join(' '));
}
for (const [id, k, d] of [['hmg_nest', 'M', 40], ['at_nest', 'H', 70], ['gren_nest', 'M', 35]]) {
  const r = range(id, [k], d); r.go(10); const alone = r.lost()[0];
  const q = range(id, [k], d), a = q.m.alive[0]; q.go(10, () => { a.x = q.x - 4; a.y = q.y; a.hp = a.maxHp; a.atk = 9; a.sw = null; a.gren = 0; a.ultAt = 1e9; return false; });
  check(`${id}: hardly fires alone, and does with a man on it`, alone > 0 && q.s.manned && q.lost()[0] > alone * 1.8, `${alone} against ${q.lost()[0]}`);
}
{
  const go = (id, k) => { const r = range(id, [k], 40); const mn = r.s.mines[0]; r.es[0].hx = mn.x; r.es[0].hy = mn.y; r.go(0.6); return r; };
  check('incendiary mines leave fire', go('field_inc', 'M').m.zones.some((z) => z.kind === 'fire'));
  check('gas mines leave gas', go('field_gas', 'M').m.zones.some((z) => z.kind === 'gas'));
  check('anti-tank mines wait for a heavy', go('field_at', 'M').lost()[0] === 0 && go('field_at', 'H').lost()[0] > 50);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
