// 0.64 checks: the difficulty stays at the level picked (RISING DIFFICULTY is a choice), levels up to 15 can be picked, runs saved
// before keep their level, and the strengths the levels fight at. Run: node test/r64.mjs
import { CONFIG as C } from '../js/config.js';
import { strengthAt, advanceAt, levelAt, warAt, PICK, TOP } from '../js/difficulty.js';
import { newSession, fixSession, levelNow, levelOf, levelReached, warClock, rollOffers, missionReport } from '../js/session.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const fly = (s, n) => { for (let i = 0; i < n; i++) { s.missions.push({ outcome: 'victory', faction: 'bugs', op: s.op, score: 1, level: levelNow(s) }); s.seconds += 900; } return s; };

const stay = fly(newSession('', 3), 9), climb = fly(newSession('', 3, null, true), 9);
check('an operation stays at the level picked, mission after mission', levelNow(stay) === 3 && levelReached(stay) === 3);
check('and its minutes do not toughen the enemy', warClock(stay) === 0 && warClock(climb) === 135);
check('RISING DIFFICULTY climbs as it did', levelNow(climb) === levelAt(3, 10) && levelReached(climb) === levelAt(3, 9), `${levelNow(climb)}`);
check('the first offer after a mission is at the operation\'s own level', rollOffers(stay)[0].bump === 0 && rollOffers(stay, Math.random, 'random', true)[0].bump === 0);
stay.missions.push({ outcome: 'victory', faction: 'bugs', op: stay.op, level: 5, bump: 2, score: 1 });
check('a harder offer taken is written down, and the next mission is back at the level picked', levelOf(stay, 9) === 5 && levelReached(stay) === 5 && levelNow(stay) === 3 && /DIFFICULTY 5/.test(missionReport(stay)));

// a run saved by 0.63: no climb, no level on its missions, three offers waiting at +1 to +3
const old = { startedAt: 1, difficulty: 3, op: 'Operation Old', score: 5, seconds: 5400, missions: Array.from({ length: 6 }, () => ({ outcome: 'victory', faction: 'bots', bump: 1, score: 1 })), pend: { perks: [], offers: [{ bump: 1 }, { bump: 2 }, { bump: 3 }] } };
const f = fixSession(JSON.parse(JSON.stringify(old)));
check('a run saved before 0.64 goes on at the level it was started at', levelNow(f) === 3 && f.climb === false && f.missions.length === 6 && f.score === 5);
check('what its missions were flown at is kept', levelOf(f, 5) === levelAt(3, 6) + 1 && levelReached(f) === levelAt(3, 6) + 1, `${levelOf(f, 5)}`);
check('and one of the offers waiting is at its own level', f.pend.offers.map((o) => o.bump).join() === '0,1,2');
check('loading it again changes nothing', JSON.stringify(fixSession(JSON.parse(JSON.stringify(f)))) === JSON.stringify(f));

const S = Array.from({ length: TOP }, (_, i) => strengthAt(i + 1)), up = (a) => a.every((v, i) => !i || v > a[i - 1]);
check('every level fights harder than the one before', up(S) && up(S.map((_, i) => warAt(i + 1))));
check('levels 1 to 6 are as they were', S.slice(0, 6).join() === '1,2,3,4,5,6');
check(`past ${PICK} the steps are steep`, S[PICK] - S[PICK - 1] > 3 * (S[PICK - 1] - S[PICK - 2]) && strengthAt(20) === 20);
check('an operation begun high starts with more credits', advanceAt(6) === 0 && advanceAt(10) === 10000 && newSession('', 15).wallet.bal === C.credits.start + advanceAt(15) && newSession('', 3).wallet.bal === C.credits.start);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
