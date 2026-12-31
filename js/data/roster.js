// (0.64) The roster: every enemy of Helldivers 2, by faction, apart from the seven that make up the bulk of each side (config.js:
// the light, medium and heavy every draw starts as, C.special and C.variants) and the giants (C.boss). Each asks something
// different of the gunner. What they do is in sim/roster.js, how they look in render/roster.js; their names are
// kind.<faction>.<id> in the language files.
//
// kind   the size it counts as (credits, caps, what gets through its armour)
// from   the lowest difficulty level it turns up at
// w      how often it is the one, against the others of its size. How many of a size's draws the roster takes at all is SHARE,
//        so another enemy here changes the mix and not the numbers
// strain the subfaction it belongs to (STRAINS): it is only met in that subfaction's missions
// hp, speed   times its size's own (a heavy's speed is in metres a second instead)
// pack   keeps with its pack's formation while it hunts; the rest go their own way
// move   how it gets to the squad, act how it attacks (sim/roster.js); without one it does as its faction's ordinary troops do
// melee  fights hand to hand
// fly    in the air: crosses water and buildings, and a blast on the ground does it only this share of the harm. The ship gun,
//        rifles and sentries hit it in full.
// front  the share of a hit from ahead that gets through (from orbit there is no ahead)
// leap   it jumps: from minD to maxD metres, `sec` in the air, `cool` between jumps
// burst  it goes up when it dies: r metres, dmg to the squad, own to its own side; pool: what it leaves on the ground
// side   a second weapon, on a clock of its own (a lob)
// slow   whoever it hits moves at this share of their pace for a moment
const POOL = {
  spore: { kind: 'spore', r: 5, sec: 6, dps: 3 }, acid: { kind: 'acid', r: 4, sec: 5, dps: 8 }, fire: { kind: 'fire', r: 4, sec: 5, dps: 9 },
  web: { kind: 'web', r: 6, sec: 7, dps: 0, slow: 0.45 },
};
const JUMP = { move: 'leap', leap: { minD: 16, maxD: 44, sec: 0.95, cool: 7 }, burst: { r: 4.5, dmg: 22, own: 45 } };     // the Jet Brigade's packs
const DIG = { move: 'burrow', out: 9 };     // the Rupture Strain: under the ground until it is `out` metres away. A blast brings it up
const ROCKET = { type: 'rocket', flight: 0.55 };     // (any slower and the squad is always out from under it)

export const ROSTER = {
  bugs: [
    // ---- the hive
    { id: 'pounce', kind: 'L', from: 1, w: 3, pack: true, hp: 0.6, speed: 1.15, melee: true, move: 'leap', leap: { minD: 7, maxD: 20, sec: 0.45, cool: 3.5 }, atk: { range: 4.5, dmg: 3, every: 0.8, acc: 0.88 } },
    // circles overhead out of a blast's reach, then dives; it is low, and open to anything, for the length of the dive
    { id: 'shriek', kind: 'L', from: 2, w: 3, hp: 0.9, speed: 1.9, fly: 0.3, melee: true, move: 'dive', act: 'none', orbit: 24, diveEvery: 4.5, diveSpeed: 2.1, atk: { range: 4.5, dmg: 8, every: 1, acc: 0.85 } },
    // slow and swollen: it hoses bile over whoever is close, and bursts when it dies, whoever is standing there
    { id: 'spew', kind: 'M', pack: true, from: 2, w: 4, hp: 1, speed: 0.75, r: 4.8, act: 'cone', cone: 0.45, spray: 'acid', burst: { r: 9, dmg: 60, own: 190 }, atk: { range: 15, dmg: 4, every: 0.4, acc: 1 } },
    // unseen until it is `see` metres from someone, is hit, or a UAV is over it; hurt badly, it slips away once and comes back
    { id: 'stalk', kind: 'M', from: 3, w: 3, hp: 0.8, speed: 1.4, melee: true, move: 'stalk', act: 'stalk', see: 13, showSec: 2.5, fleeAt: 0.5, fleeSec: 4.5, atk: { range: 5, dmg: 18, every: 1.4, acc: 0.88 } },
    // calls young up out of the ground; shot dead it charges on headless for `rageSec`, unless one hit takes it well past dead
    { id: 'brood', kind: 'M', pack: true, from: 4, w: 3, hp: 1.35, speed: 1.1, r: 5, melee: true, move: 'brood', act: 'call', callFirst: 5, callEvery: 13, calls: 3, pups: 2, young: 'L', rageSec: 4, rageHp: 0.3, rageSpeed: 1.8, over: 0.6, atk: { range: 5.5, dmg: 17, every: 1.2, acc: 0.85 } },
    // the warrior that keeps up with a running Helldiver; it charges on headless too, for less long
    { id: 'alphaw', kind: 'M', pack: true, from: 6, w: 2, hp: 1.15, speed: 1.35, melee: true, move: 'brood', rageSec: 2, rageHp: 0.25, rageSpeed: 1.6, over: 0.6, atk: { range: 5.5, dmg: 16, every: 1, acc: 0.86 } },
    // the brood commander's elder: it calls alpha warriors, and puts its head down and charges
    { id: 'alphac', kind: 'M', pack: true, from: 8, w: 1.5, hp: 1.7, speed: 1.15, r: 5.3, melee: true, move: 'brood', act: 'call', callFirst: 5, callEvery: 15, calls: 2, pups: 2, young: 'alphaw', rageSec: 4, rageHp: 0.3, rageSpeed: 1.8, over: 0.6, ram: { minD: 12, maxD: 34, mul: 2.4, cool: 8, dmg: 26 }, atk: { range: 5.5, dmg: 18, every: 1.1, acc: 0.86 } },
    // digs in far off and sends its tentacles up under the squad. Its head is a plate: hit it from orbit or from behind
    { id: 'impale', kind: 'H', from: 5, w: 3, hp: 1.1, speed: 2.6, move: 'dig', act: 'spikes', front: 0.35, frontCos: 0.3, reach: 78, warn: 1, spikes: 3, atk: { range: 78, dmg: 28, every: 7, acc: 1, splash: 5 } },
    // a charger grown thick: slower off the mark, plated further round, and very hard to stop
    { id: 'behem', kind: 'H', pack: true, from: 6, w: 3, hp: 1.6, speed: 5.4, r: 7, melee: true, front: 0.45, frontCos: 0.35, atk: { range: 6, dmg: 34, every: 1.4, acc: 0.76 } },
    // ---- Predator Strain: fast, and round the side
    { id: 'phunt', strain: 'pred', kind: 'L', from: 2, w: 5, hp: 0.9, speed: 1.35, melee: true, see: 15, showSec: 3, move: 'leap', leap: { minD: 10, maxD: 30, sec: 0.5, cool: 4 }, slow: 0.6, atk: { range: 5, dmg: 4, every: 0.9, acc: 0.88 } },
    { id: 'pstalk', strain: 'pred', kind: 'M', from: 3, w: 6, hp: 0.75, speed: 1.6, r: 3.9, melee: true, move: 'flank', flank: 30, atk: { range: 5, dmg: 15, every: 1.3, acc: 0.88 } },
    // ---- Spore Burst Strain: what they leave behind burns the squad and speeds the rest of them on
    { id: 'sscav', strain: 'spore', kind: 'L', from: 2, w: 5, pack: true, spore: true, hp: 0.9, speed: 1.15, melee: true, burst: { r: 0, dmg: 0, own: 0, pool: POOL.spore }, atk: { range: 5, dmg: 4, every: 0.8, acc: 0.9 } },
    { id: 'shunt', strain: 'spore', kind: 'L', from: 3, w: 3, pack: true, spore: true, hp: 1.1, speed: 1.15, melee: true, move: 'leap', leap: { minD: 12, maxD: 38, sec: 0.55, cool: 3.2 }, burst: { r: 0, dmg: 0, own: 0, pool: POOL.spore }, atk: { range: 5, dmg: 4, every: 0.8, acc: 0.9 } },
    { id: 'swarr', strain: 'spore', kind: 'M', from: 3, w: 6, pack: true, spore: true, hp: 1, speed: 1.15, melee: true, burst: { r: 0, dmg: 0, own: 0, pool: { ...POOL.spore, r: 7 } }, atk: { range: 5.5, dmg: 16, every: 1.1, acc: 0.85 } },
    // ---- Rupture Strain
    { id: 'rwarr', strain: 'rupt', kind: 'M', from: 3, w: 6, ...DIG, hp: 1, speed: 1.15, melee: true, atk: { range: 5.5, dmg: 19, every: 1.2, acc: 0.86 } },
    { id: 'rspew', strain: 'rupt', kind: 'M', from: 4, w: 4, ...DIG, out: 27, stay: true, hp: 1.1, speed: 1, r: 4.8, act: 'lob', lob: { type: 'acid', n: 2, gap: 0.3, flight: 1.1, scatter: 4 }, atk: { range: 34, dmg: 14, every: 4.5, acc: 0.8, splash: 4.5 } },
    { id: 'rcharge', strain: 'rupt', kind: 'H', from: 5, w: 6, ...DIG, out: 14, hp: 1, speed: 4.8, melee: true, front: 0.62, frontCos: 0.6, atk: { range: 5.5, dmg: 30, every: 1.4, acc: 0.75 } },
    // ---- Caustic Strain
    { id: 'cspit', strain: 'caust', kind: 'L', from: 2, w: 6, pack: true, hp: 1, speed: 0.95, slow: 0.7, burst: { r: 3, dmg: 9, own: 22 }, atk: { range: 17, dmg: 5, every: 2.2, acc: 0.8 } },
    { id: 'cwarr', strain: 'caust', kind: 'M', from: 3, w: 5, pack: true, hp: 1, speed: 1, melee: true, burst: { r: 4.5, dmg: 18, own: 40, pool: POOL.acid }, atk: { range: 5.5, dmg: 16, every: 1.1, acc: 0.85 } },
    { id: 'cspew', strain: 'caust', kind: 'M', from: 4, w: 4, hp: 1.1, speed: 0.8, r: 4.8, move: 'stand', act: 'lob', lob: { type: 'acid', n: 3, gap: 0.35, flight: 1.7, scatter: 6, pool: POOL.acid }, burst: { r: 8, dmg: 45, own: 150 }, atk: { range: 60, dmg: 15, every: 8, acc: 0.75, splash: 4.5 } },
    { id: 'ccharge', strain: 'caust', kind: 'H', from: 5, w: 6, pack: true, hp: 1, speed: 6, melee: true, front: 0.62, frontCos: 0.6, burst: { r: 11, dmg: 55, own: 220, pool: { ...POOL.acid, r: 7 } }, atk: { range: 5.5, dmg: 30, every: 1.3, acc: 0.75 } },
    // ---- Noxious Strain: nobody runs far with a web on them
    { id: 'nscav', strain: 'nox', kind: 'L', from: 2, w: 6, pack: true, hp: 1, speed: 1, melee: true, slow: 0.55, atk: { range: 5, dmg: 4, every: 0.9, acc: 0.9 } },
    { id: 'nspew', strain: 'nox', kind: 'M', from: 3, w: 8, hp: 1.2, speed: 0.85, r: 4.8, move: 'stand', act: 'lob', lob: { type: 'web', n: 1, flight: 0.8, scatter: 2, pool: POOL.web }, burst: { r: 0, dmg: 0, own: 0, pool: { ...POOL.web, r: 9 } }, atk: { range: 32, dmg: 8, every: 5, acc: 0.8, splash: 4 } },
  ],
  bots: [
    // ---- the legion
    // the quick one: thin plate, a stream of fire
    { id: 'mgr', kind: 'L', from: 1, w: 3, pack: true, hp: 1, speed: 1, atk: { range: 36, dmg: 2.2, every: 0.28, acc: 0.42 } },
    { id: 'marau', kind: 'L', from: 1, w: 3, pack: true, hp: 1, speed: 1.05, atk: { range: 42, dmg: 6, every: 0.85, acc: 0.62 } },
    // blades for hands, and no other idea
    { id: 'brawl', kind: 'L', from: 1, w: 2.5, hp: 1.1, speed: 1.3, melee: true, move: 'rush', atk: { range: 4.2, dmg: 6, every: 0.8, acc: 0.86 } },
    { id: 'rraid', kind: 'L', from: 2, w: 2.5, pack: true, hp: 1, speed: 0.95, act: 'lob', lob: { ...ROCKET, n: 1, scatter: 1.6 }, atk: { range: 50, dmg: 12, every: 5.5, acc: 0.7, splash: 3.5 } },
    // a sword, a pistol, and the troops round it hurry while it is there to shout at them
    { id: 'comm', kind: 'L', from: 2, w: 1.6, pack: true, hp: 1.3, speed: 1.15, lead: { r: 16, mul: 1.2 }, atk: { range: 26, dmg: 6, every: 0.8, acc: 0.6 } },
    // no gun, two saws, and the angrier it gets the faster it comes
    { id: 'zerk', kind: 'M', from: 3, w: 4, hp: 0.95, speed: 1.35, melee: true, move: 'rush', angry: 0.5, angryMul: 1.45, atk: { range: 5, dmg: 8, every: 0.45, acc: 0.85 } },
    // the driver sits behind a plate with nothing at his back
    { id: 'strid', kind: 'M', from: 3, w: 3, pack: true, hp: 1.15, speed: 1.1, r: 4.8, front: 0.3, frontCos: 0.2, atk: { range: 44, dmg: 11, every: 0.7, acc: 0.6 } },
    // hangs in the air off the squad's flank and works it over with rockets
    { id: 'gunship', kind: 'M', from: 4, w: 2.6, hp: 1.1, speed: 1.9, r: 5.2, fly: 0.3, move: 'orbit', act: 'lob', orbit: 42, lob: { ...ROCKET, n: 4, gap: 0.16, scatter: 5 }, atk: { range: 56, dmg: 9, every: 6, acc: 0.75, splash: 4 } },
    { id: 'rstrid', kind: 'M', from: 5, w: 2.4, pack: true, hp: 1.6, speed: 1, r: 5, front: 0.3, frontCos: -0.2, side: { ...ROCKET, n: 2, gap: 0.2, scatter: 3, range: 54, dmg: 13, every: 8, acc: 0.75, splash: 4 }, atk: { range: 44, dmg: 11, every: 0.7, acc: 0.6 } },
    // walks in through everything and burns the ground it reaches. Plated in front, a furnace on its back
    { id: 'hulk', kind: 'H', from: 4, w: 3, hp: 1, speed: 3.3, front: 0.5, frontCos: 0.5, melee: true, move: 'stand', act: 'cone', cone: 0.5, spray: 'fire', atk: { range: 17, dmg: 7, every: 0.3, acc: 1 } },
    { id: 'hulkb', kind: 'H', from: 5, w: 2.4, hp: 1.05, speed: 3, front: 0.5, frontCos: 0.5, move: 'stand', near: 0.5, atk: { range: 46, dmg: 34, every: 2.2, acc: 0.7, splash: 4 } },
    { id: 'hulko', kind: 'H', from: 5, w: 2.4, hp: 1.05, speed: 2.8, front: 0.5, frontCos: 0.5, move: 'stand', near: 0.6, act: 'lob', lob: { ...ROCKET, n: 6, gap: 0.12, scatter: 6 }, atk: { range: 54, dmg: 11, every: 6.5, acc: 0.75, splash: 4 } },
    { id: 'shred', kind: 'H', pack: true, from: 6, w: 2, hp: 1.35, speed: 3, r: 6.4, tank: true, atk: { range: 52, dmg: 10, every: 0.28, acc: 0.6 } },
    // the tank to go looking for: it never needs to see the squad's faces
    { id: 'barra', kind: 'H', pack: true, from: 6, w: 1.6, hp: 1.2, speed: 2.8, r: 6.4, tank: true, act: 'lob', lob: { type: 'mortar', n: 7, gap: 0.22, flight: 2, scatter: 11 }, atk: { range: 95, dmg: 20, every: 12, acc: 1, splash: 5 } },
    // two legs, no neck: cannon at range, grenades over cover, a foot for anyone underneath
    { id: 'warst', kind: 'H', from: 7, w: 2.4, hp: 1.6, speed: 2.6, r: 6.6, move: 'stand', near: 0.62, stomp: { range: 7, dmg: 34, every: 3 }, side: { type: 'mortar', n: 5, gap: 0.14, flight: 1.5, scatter: 7, range: 50, dmg: 14, every: 11, acc: 1, splash: 4 }, atk: { range: 58, dmg: 16, every: 0.6, acc: 0.62, splash: 2.5 } },
    // ---- Jet Brigade: into the middle, and each pack goes off with its owner
    { id: 'jet', strain: 'jet', kind: 'L', from: 2, w: 5, hp: 1, speed: 1, ...JUMP, atk: { range: 26, dmg: 5, every: 0.7, acc: 0.5 } },
    { id: 'jmgr', strain: 'jet', kind: 'L', from: 3, w: 3, hp: 1, speed: 1, ...JUMP, atk: { range: 26, dmg: 2.2, every: 0.28, acc: 0.42 } },
    { id: 'jcomm', strain: 'jet', kind: 'L', from: 3, w: 2, hp: 1.3, speed: 1.15, ...JUMP, lead: { r: 16, mul: 1.2 }, melee: true, atk: { range: 4.4, dmg: 8, every: 0.8, acc: 0.86 } },
    { id: 'araid', strain: 'jet', kind: 'L', from: 3, w: 2, hp: 1, speed: 1.15, ...JUMP, melee: true, atk: { range: 4.2, dmg: 7, every: 0.8, acc: 0.86 } },
    { id: 'jdev', strain: 'jet', kind: 'M', from: 4, w: 6, hp: 1, speed: 1, ...JUMP, atk: { range: 30, dmg: 14, every: 1, acc: 0.62 } },
    { id: 'jhulkb', strain: 'jet', kind: 'H', from: 6, w: 3, hp: 1, speed: 3, front: 0.5, frontCos: 0.5, ...JUMP, move: 'stand', near: 0.5, leap: { minD: 26, maxD: 60, sec: 1.2, cool: 12 }, burst: { r: 7, dmg: 40, own: 120 }, atk: { range: 40, dmg: 32, every: 2.3, acc: 0.7, splash: 4 } },
    { id: 'jhulks', strain: 'jet', kind: 'H', from: 5, w: 3, hp: 1, speed: 3.3, front: 0.5, frontCos: 0.5, melee: true, ...JUMP, move: 'stand', act: 'cone', cone: 0.5, spray: 'fire', leap: { minD: 22, maxD: 55, sec: 1.2, cool: 12 }, burst: { r: 7, dmg: 40, own: 120 }, atk: { range: 17, dmg: 7, every: 0.3, acc: 1 } },
    // ---- Incineration Corps: the ground they fight over burns
    { id: 'pyro', strain: 'fire', kind: 'L', from: 2, w: 5, hp: 1.2, speed: 1.2, move: 'rush', act: 'cone', cone: 0.4, spray: 'fire', atk: { range: 11, dmg: 2.2, every: 0.3, acc: 1 } },
    { id: 'irock', strain: 'fire', kind: 'L', from: 3, w: 4, pack: true, hp: 1, speed: 0.95, act: 'lob', lob: { ...ROCKET, n: 1, scatter: 1.6, pool: { ...POOL.fire, r: 3 } }, atk: { range: 48, dmg: 9, every: 6, acc: 0.7, splash: 3.5 } },
    { id: 'imgd', strain: 'fire', kind: 'M', from: 3, w: 4, pack: true, hp: 1.2, speed: 0.95, front: 0.5, frontCos: 0.6, atk: { range: 42, dmg: 5, every: 0.3, acc: 0.52 } },
    { id: 'cdev', strain: 'fire', kind: 'M', from: 3, w: 4, hp: 1.25, speed: 1.05, front: 0.5, frontCos: 0.6, move: 'stand', near: 0.7, act: 'cone', cone: 0.3, spray: 'fire', atk: { range: 22, dmg: 13, every: 1.3, acc: 1 } },
    { id: 'fbomb', strain: 'fire', kind: 'H', from: 5, w: 6, hp: 1.05, speed: 3.2, front: 0.5, frontCos: 0.5, melee: true, move: 'stand', act: 'cone', cone: 0.45, spray: 'fire', side: { type: 'mortar', n: 3, gap: 0.25, flight: 1.3, scatter: 6, range: 48, dmg: 12, every: 8, acc: 1, splash: 4, pool: POOL.fire }, atk: { range: 15, dmg: 6, every: 0.3, acc: 1 } },
    // ---- Cyborg Legion
    // a fast pack hunter that goes round the line and comes in from behind
    { id: 'hound', strain: 'cyb', kind: 'L', from: 2, w: 6, hp: 0.9, speed: 1.85, melee: true, move: 'flank', flank: 26, atk: { range: 4, dmg: 6, every: 0.8, acc: 0.88 } },
    // smoke first, then the shotgun, then its boots
    { id: 'radic', strain: 'cyb', kind: 'M', from: 3, w: 4, hp: 0.95, speed: 1.6, r: 3.6, move: 'rush', act: 'smoke', smoke: 5, atk: { range: 12, dmg: 16, every: 1.3, acc: 0.78 } },
    // while it lives the bots round it hurry; kill it and they stand stunned for a moment
    { id: 'agit', strain: 'cyb', kind: 'M', from: 3, w: 4, pack: true, hp: 1.15, speed: 1.05, r: 3.8, lead: { r: 26, mul: 1.3, stun: 2.2 }, atk: { range: 48, dmg: 12, every: 0.75, acc: 0.66 } },
    // ---- Botnet Squadron
    // a siren, a dive, and a line of fire across whoever it picked. It is open to everything while it dives
    { id: 'straf', strain: 'net', kind: 'M', from: 3, w: 6, hp: 1, speed: 2.6, r: 5, fly: 0.2, move: 'strafe', act: 'none', orbit: 78, runEvery: 11, run: { n: 9, gap: 4.6, warn: 0.75, splash: 3, dmg: 9 }, atk: { range: 90, dmg: 9, every: 11, acc: 1 } },
  ],
  squids: [
    // the lost: no weapon, no plan, no fear. Whoever they lay hands on is slowed, and the rest arrive
    { id: 'vote', kind: 'L', from: 1, w: 9, hp: 0.85, speed: 1.1, melee: true, move: 'rush', grab: 0.55, atk: { range: 4, dmg: 4, every: 0.9, acc: 0.85 } },
    // an unarmed eye in the air. Let it watch the squad for `callSec` and it brings a warp ship down on them
    { id: 'watch', kind: 'L', from: 2, w: 1.4, hp: 1.6, speed: 1.6, fly: 0.35, move: 'orbit', act: 'watch', orbit: 34, callSec: 7, atk: { range: 48, dmg: 0, every: 9, acc: 0 } },
    // an overseer on a jet pack: shielded, lobbing charges over cover, and it slides aside when it is hit
    { id: 'elev', kind: 'M', from: 3, w: 4, hp: 0.9, speed: 1.8, fly: 0.4, move: 'orbit', act: 'lob', orbit: 27, shield: 0.6, regen: 22, regenDelay: 5, hop: 14, hopCool: 5, lob: { type: 'mortar', n: 1, flight: 0.9, scatter: 5 }, atk: { range: 40, dmg: 17, every: 4.5, acc: 0.75, splash: 5 } },
    // the fighter: seen a long way off, then a blue line across the ground
    { id: 'sting', kind: 'M', from: 5, w: 2, hp: 0.85, speed: 2.9, r: 5, fly: 0.2, move: 'strafe', act: 'none', orbit: 82, runEvery: 12, run: { n: 8, gap: 5, warn: 0.75, splash: 4.6, dmg: 11 }, atk: { range: 90, dmg: 11, every: 12, acc: 1 } },
    // ---- Vote Snatchers
    // nimble: it springs clear of the first blast meant for it, so follow up, or use the gun
    { id: 'wretch', strain: 'snatch', kind: 'M', from: 3, w: 6, hp: 0.75, speed: 1.4, melee: true, move: 'leap', leap: { minD: 11, maxD: 30, sec: 0.6, cool: 4 }, dodge: true, dodgeCool: 6, dodgeDist: 9, atk: { range: 4.5, dmg: 11, every: 0.7, acc: 0.88 } },
    // never stops walking, and heals `heal` of its health a second once nothing has hit it for `healDelay`
    { id: 'crush', strain: 'snatch', kind: 'H', from: 4, w: 6, hp: 1.4, speed: 3, melee: true, move: 'rush', heal: 0.05, healDelay: 1.2, steady: true, atk: { range: 6, dmg: 36, every: 1.5, acc: 0.8, splash: 3 } },
    // ---- Appropriators
    // claws, a shield and a run-up; it crosses its arms over the pilot on the way in
    { id: 'verac', strain: 'appr', kind: 'H', from: 4, w: 5, hp: 0.9, speed: 3.6, r: 5.6, melee: true, move: 'rush', shield: 0.4, regen: 50, regenDelay: 6, front: 0.7, frontCos: 0.5, ram: { minD: 14, maxD: 46, mul: 2.6, cool: 9, dmg: 34 }, atk: { range: 6, dmg: 30, every: 1.4, acc: 0.8, splash: 2.5 } },
    // the same frame with cannon for arms, and it keeps its distance
    { id: 'gate', strain: 'appr', kind: 'H', from: 5, w: 4, hp: 0.95, speed: 2.8, r: 5.8, move: 'stand', near: 0.75, shield: 0.4, regen: 50, regenDelay: 6, act: 'lob', lob: { type: 'plasma', n: 6, gap: 0.22, flight: 0.7, scatter: 5 }, atk: { range: 60, dmg: 14, every: 6, acc: 0.8, splash: 3.5 } },
  ],
};

// How many of the draws of each size the roster takes, the rest being the faction's ordinary troops: 0.4 of this at level 1, all of
// it at level 5.
export const SHARE = { bugs: { L: 0.3, M: 0.52, H: 0.45 }, bots: { L: 0.42, M: 0.36, H: 0.55 }, squids: { L: 0.45, M: 0.3, H: 0.4 } };

// The subfactions of Helldivers 2. A mission from level STRAIN.from up is held by one of its faction's more often than not (chance),
// and of the roster's draws there `part` are its own. Level 1 and 2 meet the plain troops only.
export const STRAINS = { bugs: ['pred', 'spore', 'rupt', 'caust', 'nox'], bots: ['jet', 'fire', 'cyb', 'net'], squids: ['snatch', 'appr'] };
export const STRAIN = { from: 3, chance: 0.6, part: 0.65, more: 1.25, most: 0.7 };

// A subfaction never shares a mission with another one, and in its own missions it takes the place of some of its faction's regulars, as
// it does in Helldivers 2. STANDIN: who is not met there, and who comes in its place ('L', 'M', 'H': the size's ordinary troops). The
// regular still comes at a level its stand-in is not met at yet, unless the stand-in has a '!' in front. '' is a mission no subfaction
// holds: the Obtruder is the Appropriators' own, so the rest of the Illuminate send the Voteless.
// (From the wiki's page on each subfaction. Where it does not say, the regular whose name the newcomer bears is the one replaced.)
export const STANDIN = {
  bugs: {
    pred: { leap: 'phunt', M: 'pstalk', guard: 'pstalk', alphaw: 'pstalk' },
    spore: { L: 'sscav', leap: 'shunt', M: 'swarr', alphaw: 'swarr' },
    rupt: { M: 'rwarr', spew: 'rspew', alphaw: 'rwarr', H: 'rcharge' },
    caust: { M: 'cwarr', spew: 'cspew', H: 'ccharge' },
    nox: { L: 'nscav', spew: 'nspew' },
  },
  bots: {
    jet: { L: 'jet', mgr: 'jmgr', comm: 'jcomm', M: 'jdev', hulk: 'jhulks', hulkb: 'jhulkb', hulko: 'jhulkb' },
    fire: { rraid: 'irock', hdev: 'cdev', zerk: '!pyro', hulkb: 'fbomb' },
    cyb: { strid: 'radic', rstrid: 'agit' },
    net: {},
  },
  squids: {
    '': { L: '!vote' },
    snatch: { L: '!vote', watch: '!vote', M: '!wretch', mort: '!wretch', elev: '!wretch', sting: '!wretch', H: '!crush' },
    appr: { vote: '!L', soak: '!M', mort: '!M', sting: '!M' },
  },
};

const BY = {};
for (const [f, l] of Object.entries(ROSTER)) { BY[f] = {}; for (const d of l) BY[f][d.id] = d; }
export const rosterOf = (fid, id) => BY[fid][id];
// Who comes when `id` is drawn: `id` itself, or the one that stands in for it in this subfaction's missions.
export function standIn(fid, strain, id, lvl) {
  const s = (STANDIN[fid][strain || ''] || {})[id];
  if (!s) return id;
  const to = s.replace('!', ''), d = BY[fid][to];
  return s[0] === '!' || !d || lvl >= d.from ? to : id;
}
export const poolOf = (kind) => POOL[kind];

// Every enemy a faction fields, for the field guide and the tests: [name key, size, subfaction or ''].
export function fullRoster(fid) {
  const base = { bugs: ['guard', 'leap'], bots: ['hdev', 'rkt'], squids: ['soak', 'mort'] }[fid];
  const giants = { bugs: ['titan', 'dragon', 'hive', 'stitan'], bots: ['factory', 'vox'], squids: ['levi'] }[fid];
  const strainOf = { stitan: 'spore', vox: 'cyb' };
  return [['L', 'L', fid === 'squids' ? 'appr' : ''], ['M', 'M', ''], ['H', 'H', '']].concat(base.map((b, i) => [b, i && fid === 'bugs' ? 'L' : 'M', '']))
    .concat(ROSTER[fid].map((d) => [d.id, d.kind, d.strain || ''])).concat(giants.map((g) => [g, 'B', strainOf[g] || '']));
}
