// Difficulty. (0.64) A session stays at the level picked for it, 1 to 15 (PICK); only an offer's bump, taken by the player, raises
// one mission. With RISING DIFFICULTY on (session.climb) it starts at that level and climbs from there: each mission is
// CONFIG.difficulty.ramp of a level harder than the one before (levelAt), and every rank earned adds rankStep more (0.31), with no ceiling, so a session started at 3 flies its
// nineteenth mission at 10, what a session started at 10 flies first, and goes on past it. Level 10 is the game exactly as tuned in
// config.js; every lower level scales the enemy down from there and every higher one up (CONFIG.difficulty says by how much at
// level 1; the levels step evenly, and on past 10 at CONFIG.difficulty.beyond of that step):
//   spawn   how many come: patrols out of each base and how fast they are replaced, intercepts, base garrisons, backup calls by
//           flare, at sites and at extraction (how often, how big, the cap at a site), group sizes, the live cap, and how fast the
//           pressure climbs
//   medium  how many of them are mediums
//   heavy   how many of them are heavies
//   boss    how often a super heavy turns up
// Higher levels pay more: credits and score are both multiplied by `reward`.
//
// The sim reads CONFIG directly everywhere, so the level is applied by writing the scaled values into CONFIG (from a copy of the
// tuned ones taken when this module loads). A mission applies its own level when it is made and again if another level was applied
// since (two missions of different levels in one process, as in tests).
import { CONFIG as C } from './config.js';

export const LEVELS = 10;      // the level CONFIG is written at, and the last with a name of its own
export const PICK = 15;        // (0.64) the levels a player can pick (it was 10)
export const TOP = 40;         // (a ceiling for the climb, far past anything a session reaches)
const D = () => C.difficulty;
const num = (d) => (d === null || d === undefined || d === '' ? NaN : Number(d));
// A level picked, from anything (a setting, a saved session, the address bar): a number from 1 to PICK, or 10 when there is none.
export function clampLevel(d) {
  const n = num(d);
  return Number.isFinite(n) ? Math.max(1, Math.min(PICK, Math.round(n))) : LEVELS;
}
// A mission's level: from 1 up (past 10 once a session has climbed there), or 10 when there is none.
export function clampAny(d) {
  const n = num(d);
  return Number.isFinite(n) ? Math.max(1, Math.min(TOP, Math.round(n))) : LEVELS;
}
// (0.64) The strength a level fights at: where it stands on the scale the rules below are written in, on which 10 is CONFIG as tuned
// (CONFIG.difficulty.strength, one number a level; past the end of the list, a whole step more a level). The level's number, its pay
// and its mix (applyMix) go by the level itself; everything that makes the enemy more, tougher or quicker goes by its strength.
export function strengthAt(d) {
  const S = D().strength;
  d = clampAny(d);
  if (!S || !S.length) return d;
  return d <= S.length ? S[d - 1] : S[S.length - 1] + (d - S.length);
}
// War minutes: how far the war has escalated, the clock the enemy's toughness, damage, numbers and heavies grow by (it used to be
// the session's own minutes). A level stands for a point on it (CONFIG.difficulty.war, and warBeyond more a level past 10), and
// the session's real minutes add sessionRamp of a minute each. Without a level (tests, tools: the config as tuned) it is the
// session's minutes as they are.
export function warAt(d) {
  const W = D().war;
  d = strengthAt(d);
  if (d > LEVELS) return W[LEVELS - 1] + D().warBeyond * (d - LEVELS);
  const i = Math.min(LEVELS - 2, Math.floor(d) - 1);
  return W[i] + (W[i + 1] - W[i]) * (d - 1 - i);
}
export function warMinutes(d, S = 0) { return d === undefined || d === null ? S : warAt(d) + D().sessionRamp * S; }
// A level's name in the language tables: diff.1 to diff.10, and past 10 'Super Helldive +n' (t(...levelName(d))).
export const levelName = (d) => (clampAny(d) <= LEVELS ? ['diff.' + clampAny(d)] : ['diff.beyond', { n: clampAny(d) - LEVELS }]);
// The rank a session has with `done` missions done (as the armory's ranks: CONFIG.ranks.at).
export const rankAt = (done) => C.ranks.at.filter((a) => done >= a).length;
// The level of mission n (1 = the first) of a session that started at `start`: ramp a level for every mission before it, and
// (0.31) rankStep more for every rank those missions earned (each one opens more of the armory, so the enemy steps up too).
export function levelAt(start, n) {
  const done = Math.max(0, (Number(n) || 1) - 1), k = Math.max(0, done - (D().lateFrom ?? 1e9) + 1);
  // (0.48) the operation curve steepens once the armory is open: lateAccel more a mission, compounding, past lateFrom
  const late = (D().lateAccel || 0) * (k * (k + 1)) / 2;
  return clampAny(clampLevel(start) + D().ramp * done + (D().rankStep || 0) * rankAt(done) + late);
}

// (0.64) The credits an operation begun at level d starts with on top of the usual (CONFIG.difficulty.advance).
export function advanceAt(d) { const A = D().advance; return A ? Math.max(0, clampLevel(d) - A.from) * A.per : 0; }

// A factor for strength d (a level's own number, or strengthAt): `lo` at 1 rising to 1 at 10 (the steps shrink toward the top when CONFIG.difficulty.curve > 1),
// and on up past 10, beyond x the average step a level.
function factor(lo, d, extra = 1) {
  if (d <= LEVELS) return 1 - (1 - lo) * Math.pow((LEVELS - d) / (LEVELS - 1), D().curve);
  return 1 + (1 - lo) * D().beyond * extra * (d - LEVELS) / (LEVELS - 1);
}
export function levelFactors(d) {
  const L = D(), s = strengthAt(d);
  return { spawn: factor(L.spawn, s, L.beyondSpawn || 1), medium: factor(L.medium, s), heavy: factor(L.heavy, s), boss: factor(L.boss, s), reward: reward(d) };
}
// Credits and score: reward[0] at level 1 up to reward[1] at level 10, the same step each level, and on at that step past 10.
export function reward(d) {
  const [a, b] = D().reward;
  return Math.round((a + (b - a) * (clampAny(d) - 1) / (LEVELS - 1)) * 100) / 100;
}

// What each level scales. kind: mul (x f), div (/ f: an interval), int (x f rounded, at least min), grp (group size).
const RULES = [
  ['patrols.perBase', 'spawn', 'int', 1], ['patrols.maxPerBase', 'spawn', 'int', 1], ['patrols.atStart', 'spawn', 'int', 1],
  ['patrols.every', 'spawn', 'div'], ['patrols.interceptSec', 'spawn', 'div'], ['patrols.interceptFirst', 'spawn', 'div'],
  ['bases.garrisonGroups', 'spawn', 'int', 1], ['bases.garrisonCap', 'spawn', 'int', 4],
  ['fortress.garrisonGroups', 'spawn', 'int', 1], ['fortress.garrisonCap', 'spawn', 'int', 6],
  ['enemies.liveCap', 'spawn', 'mul'], ['enemies.capPerMissionMin', 'spawn', 'mul'], ['enemies.maxLive', 'spawn', 'mul'], ['enemies.hardCap', 'spawn', 'up'],
  ['enemies.group.bugs', 'spawn', 'grp'], ['enemies.group.bots', 'spawn', 'grp'], ['enemies.group.squids', 'spawn', 'grp'],
  ['mother.groups', 'spawn', 'int', 1], ['mother.waveEvery', 'spawn', 'div'], ['reinf.callChance', 'spawn', 'mul'], ['reinf.cooldownSec', 'spawn', 'div'], ['reinf.groups', 'spawn', 'int', 1], ['reinf.maxGroups', 'spawn', 'int', 1], ['reinf.maxActive', 'spawn', 'int', 1],
  ['reinf.siteEvery', 'spawn', 'div'], ['reinf.extractEvery', 'spawn', 'div'],
  ['bases.spawners.trickleSec', 'spawn', 'div'],     // (0.49) a cluster base lets its troops out faster the higher the level
  ['siege.every', 'spawn', 'div'], ['siege.minEvery', 'spawn', 'div'], ['siege.extra', 'spawn', 'int', 0], ['siege.cap', 'spawn', 'int', 8],
  // (0.62.16) the sites the squad holds (nuke, evacuation, oil, the defence gun) too: from 0.40 they came at their level-10 pace and
  // cap at every level
  ['siege.defend.every', 'spawn', 'div'], ['siege.defend.minEvery', 'spawn', 'div'], ['siege.defend.cap', 'spawn', 'int', 8],
  ['sides.rescue.groups', 'spawn', 'int', 1],
  ['pressure.perSessionMin', 'spawn', 'mul'], ['pressure.perMissionMin', 'spawn', 'mul'],
  ['enemies.bag.medium', 'medium', 'mul'], ['enemies.kindCap.M', 'medium', 'int', 1], ['enemies.kindCap.perMinM', 'medium', 'mul'],
  ['enemies.kindCap.perMissionMinM', 'medium', 'mul'], ['enemies.kindCap.maxM', 'medium', 'int', 2], ['ramp.mediumEvery', 'medium', 'div'],
  ['enemies.bag.heavy', 'heavy', 'mul'], ['enemies.kindCap.H', 'heavy', 'int', 1], ['enemies.kindCap.perMinH', 'heavy', 'mul'],
  ['enemies.kindCap.perMissionMinH', 'heavy', 'mul'], ['enemies.kindCap.maxH', 'heavy', 'int', 1], ['ramp.heavyEvery', 'heavy', 'div'],
  ['boss.chance', 'boss', 'mul'], ['boss.perSessionMin', 'boss', 'mul'], ['boss.maxChance', 'boss', 'mul'],
];
const get = (path) => path.split('.').reduce((o, k) => o[k], C);
const set = (path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], C)[last] = v; };
const BASE = Object.fromEntries(RULES.map(([p]) => [p, get(p)]));

let applied = 0;     // (none yet: the default level is applied at the bottom of this file)
export const appliedLevel = () => applied;

// Write level d's values into CONFIG. Level 10 puts the tuned values back.
export function applyDifficulty(d) {
  d = clampAny(d);
  if (d === applied) return;
  const f = levelFactors(d);
  for (const [path, which, kind, min] of RULES) {
    const b = BASE[path], k = f[which];
    let v;
    if (kind === 'mul') v = b * k;
    else if (kind === 'div') v = b / k;
    else if (kind === 'up') v = Math.min(D().hardCapMax || b, Math.max(b, Math.round(b * k)));     // (0.54) only ever raised, past level 10
    else if (kind === 'int') v = Math.max(min, Math.round(b * k));
    else v = Math.max(4, Math.round(b * (0.4 + 0.6 * k)));          // groups shrink less than the numbers of them
    set(path, v);
  }
  // (0.57) past level 10 the crowd keeps growing: the live ceiling climbs liveBeyond a level on top of the rules, up to hardCapMax
  // (1,000 at the very top), and the hard cap with it
  const s = strengthAt(d);
  if (s > LEVELS && D().liveBeyond) {
    const k = 1 + (s - LEVELS) * D().liveBeyond, top = D().hardCapMax || Infinity;
    set('enemies.maxLive', Math.min(top, Math.round(C.enemies.maxLive * k)));
    set('enemies.hardCap', Math.min(top, Math.max(C.enemies.hardCap, Math.round(C.enemies.hardCap * k), C.enemies.maxLive + 40)));
  }
  applyMix(d);
  applied = d;
}
// (0.62.21) The heavier mix past level mix.from (see CONFIG.difficulty.mix). Runs after the rules, on their values.
const MIXB = { light: C.enemies.bag.light, liveCap: 0 };
export function mixAt(d, bag = C.enemies.bag) {
  const X = D().mix, t = Math.pow(Math.max(0, Math.min(1, (d - X.from) / (X.noLight - X.from))), X.ease ?? 1), u = Math.max(0, Math.min(1, (d - X.noLight) / (X.noMedium - X.noLight)));
  const cut = MIXB.light * t, light = MIXB.light - cut, m0 = bag.medium + cut * X.toM, medium = m0 * (1 - u), heavy = bag.heavy + cut * (1 - X.toM) + m0 * u;
  const n = light + medium + heavy;
  return { t, u, light, medium, heavy, shareL: light / n, shareM: medium / n, shareH: heavy / n, weight: (light + medium * X.wM + heavy * X.wH) / n };
}
function applyMix(d) {
  const X = D().mix, E = C.enemies;
  E.bag.light = MIXB.light; E.mix = null;
  if (!X || d <= X.from) return;
  // the budget: what this level's draw weighed before the shift, over what it weighs now, softened by `crowd` (1: the crowd
  // shrinks as fast as it hardens; 0: it does not shrink at all), so there are still more of them level by level
  const b = E.bag, w0 = (MIXB.light + b.medium * X.wM + b.heavy * X.wH) / (MIXB.light + b.medium + b.heavy), mx = mixAt(d), k = Math.pow(w0 / mx.weight, X.crowd ?? 1);
  E.bag.light = mx.light; E.bag.medium = mx.medium; E.bag.heavy = mx.heavy;
  E.mix = { t: mx.t, u: mx.u, shareM: mx.shareM, shareH: mx.shareH, budget: k };
  // the same budget buys fewer, heavier enemies
  // (never fewer than the level had before the shift, up to level 10's number: the first levels trade lights for mediums one for one)
  const floor = Math.min(E.maxLive, BASE['enemies.maxLive']), k2 = Math.max(k, floor / E.maxLive);
  E.liveCap *= k2; E.capPerMissionMin *= k2; E.maxLive = Math.round(E.maxLive * k2);
  E.hardCap = Math.max(BASE['enemies.hardCap'], E.maxLive + 40);
  const g = Math.pow(w0 / mx.weight, X.groupPow);     // (groups by the whole weight, not the softened budget)
  for (const f of ['bugs', 'bots', 'squids']) E.group[f] = Math.max(X.groupMin, Math.round(E.group[f] * g));
}
// Before any mission is made CONFIG holds the default level's values (10), its strength and its mix included.
applyDifficulty(LEVELS);
