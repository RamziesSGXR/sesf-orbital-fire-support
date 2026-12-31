// (0.64) The roster: five more enemies for each faction, so all three field the same number of each size: three lights, five
// mediums, two heavies and a super heavy. Each one asks something different of the gunner. What they do is in sim/roster.js, how
// they look in render/roster.js; their names are kind.<faction>.<id> in the language files.
//
// kind   the size it counts as (credits, caps, what gets through its armour)
// from   the lowest difficulty level it turns up at
// share  how much of its size's draws it takes, once the faction's older special troops have had theirs: under half
//        of this at its first level, all of it four levels on
// hp, speed   times its size's own (a heavy's speed is in metres a second instead)
// fly    in the air: crosses water and buildings, and a blast on the ground does it only this share of the harm. The ship gun,
//        rifles and sentries hit it in full.
// melee  fights hand to hand
// pack   keeps with its pack's formation while it hunts; the rest go their own way
// front  the share of a hit from ahead that gets through (from orbit there is no ahead)
export const ROSTER = {
  bugs: [
    // circles overhead out of a blast's reach, then dives; it is low, and open to anything, for the length of the dive
    { id: 'shriek', kind: 'L', from: 2, share: 0.12, hp: 0.9, speed: 1.9, fly: 0.3, melee: true, orbit: 24, diveEvery: 4.5, diveSpeed: 2.1, atk: { range: 4.5, dmg: 8, every: 1, acc: 0.85 } },
    // unseen until it is `see` metres from someone, is hit, or a UAV is over it; hurt badly, it slips away once and comes back
    { id: 'stalk', kind: 'M', from: 3, share: 0.16, hp: 0.8, speed: 1.4, melee: true, see: 13, showSec: 2.5, fleeAt: 0.5, fleeSec: 4.5, atk: { range: 5, dmg: 18, every: 1.4, acc: 0.88 } },
    // calls young up out of the ground; shot dead it charges on headless for `rageSec`, unless one hit takes it well past dead
    { id: 'brood', kind: 'M', pack: true, from: 4, share: 0.15, hp: 1.35, speed: 1.1, r: 5, melee: true, callFirst: 5, callEvery: 13, calls: 3, pups: 2, rageSec: 4, rageHp: 0.3, rageSpeed: 1.8, over: 0.6, atk: { range: 5.5, dmg: 17, every: 1.2, acc: 0.85 } },
    // slow and swollen: it bursts when it dies, and the burst does not care whose side anyone is on
    { id: 'spew', kind: 'M', pack: true, from: 2, share: 0.2, hp: 1, speed: 0.75, r: 4.8, burst: { r: 9, dmg: 60, own: 190 }, atk: { range: 15, dmg: 8, every: 0.8, acc: 0.8 } },
    // digs in far off and sends its tentacles up under the squad. Its head is a plate: hit it from orbit or from behind
    { id: 'impale', kind: 'H', from: 5, share: 0.35, hp: 1.1, speed: 2.6, front: 0.35, frontCos: 0.3, reach: 78, warn: 1, spikes: 3, atk: { range: 78, dmg: 28, every: 7, acc: 1, splash: 5 } },
  ],
  bots: [
    // a fast pack hunter that goes round the line and comes in from behind
    { id: 'hound', kind: 'L', from: 2, share: 0.13, hp: 0.9, speed: 1.85, melee: true, flank: 26, atk: { range: 4, dmg: 6, every: 0.8, acc: 0.88 } },
    // a trooper that jets over cover into the squad's middle; its pack goes up with it when it is killed
    { id: 'jet', kind: 'L', from: 3, share: 0.14, hp: 1, speed: 1, leap: { minD: 16, maxD: 44, sec: 0.95, cool: 7 }, burst: { r: 4.5, dmg: 22, own: 45 }, atk: { range: 26, dmg: 5, every: 0.7, acc: 0.5 } },
    // no gun, two saws, and the angrier it gets the faster it comes
    { id: 'zerk', kind: 'M', from: 3, share: 0.2, hp: 0.95, speed: 1.35, melee: true, angry: 0.5, angryMul: 1.45, atk: { range: 5, dmg: 8, every: 0.45, acc: 0.85 } },
    // hangs in the air off the squad's flank and works it over with rockets
    { id: 'gunship', kind: 'M', from: 4, share: 0.14, hp: 1.1, speed: 1.9, r: 5.2, fly: 0.3, orbit: 42, salvo: 4, atk: { range: 56, dmg: 9, every: 6, acc: 0.75, splash: 4 } },
    // walks in through everything and burns the ground it reaches. Plated in front, a furnace on its back
    { id: 'hulk', kind: 'H', from: 4, share: 0.4, hp: 1, speed: 3.3, front: 0.5, frontCos: 0.5, melee: true, cone: 0.5, atk: { range: 17, dmg: 7, every: 0.3, acc: 1 } },
  ],
  squids: [
    // the lost: no weapon, no plan, no fear. Whoever they lay hands on is slowed, and the rest arrive
    { id: 'vote', kind: 'L', from: 1, share: 0.22, hp: 0.85, speed: 1.1, melee: true, grab: 0.55, atk: { range: 4, dmg: 4, every: 0.9, acc: 0.85 } },
    // an unarmed eye in the air. Let it watch the squad for `callSec` and it brings a warp ship down on them
    { id: 'watch', kind: 'L', from: 2, share: 0.07, hp: 1.6, speed: 1.6, fly: 0.35, orbit: 34, callSec: 7, atk: { range: 48, dmg: 0, every: 9, acc: 0 } },
    // an overseer on a jet pack: shielded, lobbing charges over cover, and it slides aside when it is hit
    { id: 'elev', kind: 'M', from: 3, share: 0.18, hp: 0.9, speed: 1.8, fly: 0.4, orbit: 27, shield: 0.6, regen: 22, regenDelay: 5, hop: 14, hopCool: 5, flight: 0.9, atk: { range: 40, dmg: 17, every: 4.5, acc: 0.75, splash: 5 } },
    // nimble: it springs clear of the first blast meant for it, so follow up, or use the gun
    { id: 'wretch', kind: 'M', from: 4, share: 0.18, hp: 0.75, speed: 1.4, melee: true, leap: { minD: 11, maxD: 30, sec: 0.6, cool: 4 }, dodge: true, dodgeCool: 6, dodgeDist: 9, atk: { range: 4.5, dmg: 11, every: 0.7, acc: 0.88 } },
    // never stops walking, and heals `heal` of its health a second once nothing has hit it for `healDelay`
    { id: 'crush', kind: 'H', from: 5, share: 0.4, hp: 1.4, speed: 3, melee: true, heal: 0.05, healDelay: 1.2, steady: true, atk: { range: 6, dmg: 36, every: 1.5, acc: 0.8, splash: 3 } },
  ],
};
const BY = {};
for (const [f, l] of Object.entries(ROSTER)) { BY[f] = {}; for (const d of l) BY[f][d.id] = d; }
export const rosterOf = (fid, id) => BY[fid][id];

// How many kinds of each size a faction has: its own light, medium, heavy and super heavy, its leaper, rocketeer or bombardier, its
// special medium, and these.
export function rosterCount(fid) {
  const n = { L: 1, M: 2, H: 1, B: 1 };
  n[fid === 'bugs' ? 'L' : 'M']++;
  for (const d of ROSTER[fid]) n[d.kind]++;
  return n;
}
