// The squad's recon vehicle and jump packs, which it only calls for a long way or a rout: on a later mission's bigger map it calls one down by
// itself, gets in, rides to where it is going and gets out again.   node test/frv.mjs
import { Mission } from '../js/sim/mission.js';
import { makeBot, botStep } from '../js/sim/bot.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
for (const [f, seed] of [['squids', 11], ['bugs', 33]]) {
  const m = new Mission({ seed, faction: f, biome: 'grass', events: true, missionN: 6, loadout: ['frv', 'frv', 'frv', 'frv', 'resupply', 'resupply', 'resupply', 'resupply', 'jump', 'jump', 'jump', 'jump'] }), bot = makeBot();
  const n = { mount: 0, dismount: 0, jump: 0 }; let at = null, far = 0;
  for (let i = 0; i < 500 * 30 && !m.over; i++) {
    botStep(m, bot); m.step(1 / 30);
    for (const e of m.events) if (e.type in n) n[e.type]++;
    m.events.length = 0;
    const v = m.frv; if (v && v.seats.length) { at ??= { x: v.x, y: v.y }; far = Math.max(far, Math.hypot(v.x - at.x, v.y - at.y)); }
  }
  check(`${f}: the squad calls a vehicle, rides it some way and gets out`, n.mount > 0 && n.dismount > 0 && far > 60, `${n.mount} in, ${n.dismount} out, ${Math.round(far)} m`);
  check(`${f}: and they use their jump packs`, n.jump > 0, String(n.jump));
  check(`${f}: and nobody is left sitting in nothing`, m.hdAlive.every((a) => !a.mounted || (m.frv && m.frv.seats.includes(a))));
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
