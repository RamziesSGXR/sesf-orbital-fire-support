// 0.64 (sim): the bots' Fleet Carrier over the planetary defence gun: each hit brings a dropship out of it, the last brings it down.
//   node test/r68.mjs
import { CONFIG as C } from '../js/config.js';
import { Mission } from '../js/sim/mission.js';
import { newKit, newWallet } from '../js/data/kit.js';
import { rollOffers } from '../js/session.js';
import { situation } from '../js/data/tips.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const m = new Mission({ seed: 7601, faction: 'bots', biome: 'grass', difficulty: 6, events: false, kit: newKit(), wallet: newWallet(5000), objectives: ['gun'], boss: false }), o = m.objectives.find((q) => q.type === 'gun');
check('against bots the gun has a Fleet Carrier over it', o && o.ship.kind === 'carrier' && /Fleet Carrier/.test(o.text) && /Fleet Carrier/.test(situation({ faction: 'bots', biome: 'grass' }, ['gun']).join(' ')));
const sq = new Mission({ seed: 7601, faction: 'squids', biome: 'grass', difficulty: 6, events: false, objectives: ['gun'], boss: false }).objectives.find((q) => q.type === 'gun');
check('...and against squids still the mothership', sq && sq.ship.kind === 'mother' && !/Carrier/.test(sq.text));
let fromShip = 0, seen = new Set(), down = 0; const em = m.emit.bind(m); m.emit = (t, e) => { if (t === 'mothership_down') down++; em(t, e); };
m.deployNow();
const dt = 1 / 30;
for (let i = 0; i < 400 / dt && !o.doneAt && !m.over; i++) {
  m.step(dt);
  for (const d of m.drops) if (!seen.has(d.id)) { seen.add(d.id); if (Math.hypot(d.x - o.ship.x, d.y - o.ship.y) < 40) fromShip++; }
  for (const a of m.hdAlive) { a.hp = a.maxHp; if (!a.hidden && !a.mounted) { a.x = o.x + (a.id % 4) * 3 - 4; a.y = o.y + 12; } }
  m.squad.ax = o.x; m.squad.ay = o.y + 12; o.gun.hp = o.gun.maxHp; if (o.state === 'fire' && o.gun.charge < 0.9) o.gun.charge = 0.9;
}
check(`${C.objective.gun.shots} hits bring it down`, o.doneAt !== undefined && down === 1 && o.shots === o.need, `${o.shots} ${o.state}`);
check('each hit before the last brings a dropship out of it', fromShip >= 2, fromShip);
{ let n = 0, bug = 0; for (let i = 0; i < 300; i++) for (const q of rollOffers({ missions: [] }, (() => { let s = i * 7919 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), 'bots')) { if (q.obj === 'gun' && q.faction === 'bots') n++; if (q.obj === 'gun' && q.faction === 'bugs') bug++; } check('bot operations can offer it, bug ones cannot', n > 0 && !bug, n); }
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
