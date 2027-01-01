// (0.64) The rest of the Helldivers 2 stratagems: the support weapons, the backpacks, the vehicles and exosuits, the last of the
// Eagles and Buzzards. Names follow that game; the numbers, the words and the drawings are this game's own. They join STRATS
// (strat.js), where the fields they share with the older ones are explained.
//
// sw.style  how a support weapon works, when it is not one shot at one enemy (sim/weapons.js):
//   cone     everything in a cone in front of him (fire or gas)      beam   a beam that bites harder the longer it holds (ramp),
//   chain    lightning that jumps from one to the next                      until it overheats (heat)
//   salvo    a missile each for several enemies                      flak   bursts over them in a spread of small charges
//   melee    swung at whoever is within reach                        charge thrown, sticks, and goes off a moment later
// sw.zone   what it leaves on the ground     sw.stun   how long it holds what it hits      sw.pierce  goes through shields
// sw.root   he cannot move while it fires    sw.cell   it recharges itself, so it has no rounds to show
// pk        a backpack (sim/packs.js)        dg        what a guard dog carries            v, mx     a vehicle's, an exosuit's numbers
const M = (L, Mm, H, B) => ({ L, M: Mm, H, B });
const sup = (o) => ({ cat: 'SUPPORT', k: 'weapon', ...o });
const pack = (pk, o) => ({ cat: 'GEAR', k: 'pack', pk, use: 'fight', threat: 3, ...o });
const dog = (dg, o = {}) => ({ cat: 'GEAR', k: 'dog', use: 'fight', threat: 4, cd: 105, dg, ...o });

export const ARSENAL = {
  // ---------- Eagle and Buzzard ----------
  eagle_gas:     { cat: 'EAGLE', g: 'GAS', cd: 65, k: 'strike', use: 'cluster', min: 4,
                   pat: 'line', n: 4, len: 30, span: 0.7, delay: 4, dmg: 40, splash: 6, mult: M(1, 0.8, 0.3, 0.05), fly: true,
                   zone: { kind: 'gas', r: 8, sec: 12, dps: 28 } },
  buz_nuke:      { cat: 'EAGLE', g: 'NUK', cd: 150, k: 'strike', use: 'heavy', anti: true, base: true, buzzard: true,
                   pat: 'point', n: 1, len: 0, span: 0, delay: 7.5, dmg: 4200, splash: 26, mult: M(1, 1, 1, 0.8), fly: true, safe: 36 },
  buz_napalm:    { cat: 'EAGLE', g: 'BNP', cd: 135, k: 'strike', use: 'cluster', min: 6, buzzard: true,
                   pat: 'line', n: 12, len: 84, span: 3, delay: 6, dmg: 110, splash: 7, mult: M(1, 0.9, 0.4, 0.1), fly: true,
                   zone: { kind: 'fire', r: 8, sec: 13, dps: 34 } },
  // the gunner has the ship gun and the smoke screen for these two already, so only the Helldivers call them
  orb_gatling:   { cat: 'ORBITAL', g: 'GTL', cd: 65, k: 'strike', use: 'cluster', min: 4, squad: true,
                   pat: 'scatter', n: 30, len: 13, span: 4.5, delay: 2.5, dmg: 60, splash: 3, mult: M(1, 0.9, 0.3, 0.05) },
  orb_smoke:     { cat: 'ORBITAL', g: 'SMK', cd: 70, k: 'zone', use: 'smoke', squad: true, delay: 3, zone: { kind: 'smoke', r: 18, sec: 24 } },
  // from the holidays: no harm to anyone, and a lift for whoever is under them
  orb_confetti:  { cat: 'ORBITAL', util: 'cheer', g: 'CNF', cd: 45, k: 'util', player: true, delay: 2.5, r: 26, heal: 0.1, splash: 26 },
  eagle_flyby:   { cat: 'EAGLE', util: 'cheer', g: 'FLY', cd: 45, k: 'util', player: true, delay: 2.5, r: 40, heal: 0.07, splash: 40, fly: true },

  // ---------- deployed charges ----------
  solo_silo:     { cat: 'DEFENSE', g: 'SIL', cd: 130, k: 'turret', use: 'defense', threat: 99, heavy: true, anti: true,
                   t: { hp: 320, ammo: 1, range: 190, minRange: 24, every: 2.5, dmg: 5600, acc: 1, splash: 14, style: 'arc', prefer: 'H', only: 'H', flight: 2.4, big: true } },
  stone_burner:  { cat: 'DEFENSE', g: 'STB', cd: 170, k: 'strike', use: 'cluster', min: 9, heavy: true, anti: true, base: true,
                   pat: 'point', n: 1, len: 0, span: 0, delay: 8, dmg: 3000, splash: 27, mult: M(1, 1, 0.9, 1), safe: 36,
                   zone: { kind: 'burner', r: 24, sec: 11.5, dps: 60 } },

  // ---------- support weapons: bullets ----------
  stalwart:      sup({ g: 'STW', cd: 85, use: 'fight', threat: 4,
                   sw: { ammo: 420, every: 0.07, dmg: 5.6, splash: 0, range: 50, acc: 0.86, mult: M(1, 0.45, 0.1, 0.03), prefer: 'L', light: true } }),
  hmg:           sup({ g: 'HMG', cd: 105, use: 'fight', threat: 5, anti: true,
                   sw: { ammo: 170, every: 0.15, dmg: 22, splash: 0, range: 62, acc: 0.74, mult: M(1, 0.95, 0.5, 0.1), prefer: 'M' } }),
  maxigun:       sup({ g: 'MAX', cd: 115, use: 'fight', threat: 7,
                   sw: { ammo: 560, every: 0.05, dmg: 9, splash: 0, range: 52, acc: 0.72, mult: M(1, 0.75, 0.25, 0.05), prefer: '', lock: 1, hold: true, root: true } }),
  bullet_storm:  sup({ g: 'BLS', cd: 65, use: 'fight', threat: 4,
                   sw: { ammo: 240, every: 0.05, dmg: 7, splash: 0, range: 44, acc: 0.62, mult: M(1, 0.6, 0.15, 0.04), prefer: '' } }),
  amr:           sup({ g: 'AMR', cd: 100, use: 'fight', threat: 3, anti: true,
                   sw: { ammo: 35, every: 1.1, dmg: 200, splash: 0, range: 110, acc: 0.93, mult: M(1, 1, 0.6, 0.1), prefer: 'M' } }),
  apex:          sup({ g: 'APX', cd: 110, use: 'heavy', anti: true,
                   sw: { ammo: 22, every: 1.8, dmg: 340, splash: 0, range: 120, acc: 0.93, mult: M(1, 1, 0.9, 0.2), prefer: 'HM' } }),
  // ---------- energy: no rounds to run out of ----------
  laser_cannon:  sup({ g: 'LSC', cd: 105, use: 'fight', threat: 3,
                   sw: { ammo: 900, every: 0.12, dmg: 6.5, splash: 0, range: 72, acc: 1, mult: M(1, 1, 0.5, 0.1), prefer: 'M', style: 'beam', ramp: { sec: 2.5, to: 3 }, heat: { sec: 6, cool: 4 }, cell: true } }),
  quasar:        sup({ g: 'QSR', cd: 115, use: 'heavy', anti: true,
                   sw: { ammo: 40, every: 9, dmg: 1250, splash: 4, range: 120, acc: 0.96, mult: M(1, 1, 1, 0.35), prefer: 'HM', lock: 2.6, cell: true, beam: true } }),
  nova:          sup({ g: 'NOV', cd: 110, use: 'heavy', anti: true,
                   sw: { ammo: 90, every: 3, dmg: 420, splash: 0, range: 120, acc: 0.95, mult: M(1, 1, 0.95, 0.2), prefer: 'HM', lock: 1.6, cell: true, beam: true } }),
  epoch:         sup({ g: 'EPC', cd: 115, use: 'heavy', anti: true,
                   sw: { ammo: 14, every: 2.6, dmg: 560, splash: 6.5, range: 85, acc: 0.9, mult: M(1, 1, 0.95, 0.3), prefer: 'HM', lock: 1.5, vary: 0.35, crowd: true } }),
  meltagun:      sup({ g: 'MLT', cd: 110, use: 'heavy', anti: true,
                   sw: { ammo: 26, every: 1, dmg: 520, splash: 0, range: 17, acc: 1, mult: M(1, 1, 1, 0.6), prefer: 'HM', pierce: true, beam: true } }),
  arc_thrower:   sup({ g: 'ARC', cd: 105, use: 'fight', threat: 5,
                   sw: { ammo: 200, every: 1.1, dmg: 130, splash: 0, range: 34, acc: 1, mult: M(1, 1, 0.5, 0.05), prefer: '', style: 'chain', chain: 5, stun: 0.5, cell: true } }),
  // ---------- rockets and missiles ----------
  commando:      sup({ g: 'CMD', cd: 85, use: 'heavy', heavyOnly: true, anti: true,
                   sw: { ammo: 4, every: 0.6, dmg: 560, splash: 4, range: 90, acc: 0.92, mult: M(1, 1, 1, 0.35), only: 'H' } }),
  leveller:      sup({ g: 'LVL', cd: 95, use: 'heavy', anti: true,
                   sw: { ammo: 1, every: 1, dmg: 1900, splash: 13, range: 46, acc: 0.95, mult: M(1, 1, 0.9, 0.8), prefer: 'H', lock: 0.9, crowd: true, drop: 0.7 } }),
  airburst_rl:   sup({ g: 'ABL', cd: 105, use: 'fight', threat: 7,
                   sw: { ammo: 8, every: 3.4, dmg: 110, splash: 4.5, range: 78, minRange: 22, acc: 1, mult: M(1, 1, 0.35, 0.1), prefer: '', crowd: true, style: 'flak', n: 8, len: 11 } }),
  wasp:          sup({ g: 'WSP', cd: 110, use: 'fight', threat: 5,
                   sw: { ammo: 8, every: 4, dmg: 130, splash: 3.2, range: 120, acc: 1, mult: M(1, 1, 0.6, 0.1), prefer: 'M', lock: 1.2, style: 'salvo', n: 7 } }),
  shield_piercer: sup({ g: 'SPC', cd: 115, use: 'heavy', anti: true,
                   sw: { ammo: 12, every: 2.5, dmg: 430, splash: 3, range: 130, acc: 0.97, mult: M(1, 1, 0.95, 0.3), prefer: 'HM', kinds: 'MH', lock: 0.8, pierce: true } }),
  eat_napalm:    sup({ g: 'EAN', cd: 75, use: 'fight', threat: 6,
                   sw: { ammo: 1, every: 1, dmg: 240, splash: 7, range: 70, acc: 0.95, mult: M(1, 1, 0.5, 0.2), prefer: '', crowd: true, zone: { kind: 'fire', r: 10, sec: 13, dps: 60 } } }),
  // ---------- grenades and spears ----------
  grenade_l:     sup({ g: 'GLR', cd: 95, use: 'fight', threat: 5,
                   sw: { ammo: 40, every: 0.8, dmg: 105, splash: 5, range: 48, acc: 0.9, mult: M(1, 1, 0.45, 0.4), prefer: 'M', crowd: true } }),
  belt_gl:       sup({ g: 'BGL', cd: 110, use: 'fight', threat: 7,
                   sw: { ammo: 66, every: 0.38, dmg: 72, splash: 4.5, range: 46, acc: 0.85, mult: M(1, 1, 0.4, 0.35), prefer: '', crowd: true } }),
  deescalator:   sup({ g: 'DEE', cd: 105, use: 'fight', threat: 5,
                   sw: { ammo: 22, every: 1.9, dmg: 130, splash: 5.5, range: 45, acc: 0.92, mult: M(1, 1, 0.6, 0.15), prefer: 'M', crowd: true, stun: 2 } }),
  speargun:      sup({ g: 'SPG', cd: 105, use: 'fight', threat: 4,
                   sw: { ammo: 16, every: 2.3, dmg: 260, splash: 0, range: 68, acc: 0.93, mult: M(1, 1, 0.7, 0.3), prefer: 'M', zone: { kind: 'gas', r: 7, sec: 8, dps: 40 } } }),
  // ---------- sprayers ----------
  cremator:      sup({ g: 'CRM', cd: 115, use: 'fight', threat: 5, anti: true,
                   sw: { ammo: 320, every: 0.12, dmg: 11, splash: 0, range: 20, acc: 1, mult: M(1, 1, 0.8, 0.25), prefer: 'H', style: 'cone', cone: 0.35, zone: { kind: 'fire', r: 5, sec: 5, dps: 45 }, zoneEvery: 9 } }),
  sterilizer:    sup({ g: 'STR', cd: 95, use: 'fight', threat: 5,
                   sw: { ammo: 200, every: 0.15, dmg: 5, splash: 0, range: 19, acc: 1, mult: M(1, 1, 0.5, 0.05), prefer: '', style: 'cone', cone: 0.45, gas: true, zone: { kind: 'gas', r: 6, sec: 6, dps: 30 }, zoneEvery: 8 } }),
  // ---------- hand to hand ----------
  true_flag:     sup({ g: 'FLG', cd: 90, use: 'fight', threat: 3,
                   sw: { ammo: 90, every: 0.8, dmg: 150, splash: 0, range: 7.5, acc: 1, mult: M(1, 0.8, 0.3, 0.05), prefer: '', style: 'melee', cone: 1.1, flag: { r: 20, take: 0.8 } } }),
  breach_hammer: sup({ g: 'HAM', cd: 100, use: 'heavy', anti: true,
                   sw: { ammo: 10, every: 2.6, dmg: 1000, splash: 5, range: 9, acc: 1, mult: M(1, 1, 1, 2), prefer: 'H', style: 'melee', cone: 0.9 } }),
  defoliator:    sup({ g: 'DEF', cd: 90, use: 'fight', threat: 3,
                   sw: { ammo: 600, every: 0.1, dmg: 17, splash: 0, range: 7, acc: 1, mult: M(1, 1, 0.6, 0.1), prefer: '', style: 'beam', ramp: { sec: 2.5, to: 4 }, saw: true } }),
  c4:            sup({ g: 'C4P', cd: 110, use: 'heavy', anti: true,
                   sw: { ammo: 6, every: 3.4, dmg: 640, splash: 8, range: 27, acc: 1, mult: M(1, 1, 0.9, 1.6), prefer: 'H', crowd: true, style: 'charge', fuse: 1.7 } }),

  // ---------- backpacks ----------
  shield_pack:   pack('bubble', { g: 'SGP', cd: 120, p: { hp: 190, back: 13, regen: 24, calm: 4 } }),
  bal_shield:    pack('plate', { g: 'BSH', cd: 90, p: { hp: 700, arc: 1.15, take: 0.25 } }),
  dir_shield:    pack('wall', { g: 'DSH', cd: 105, p: { hp: 260, back: 11, regen: 30, calm: 3, arc: 1.5, r: 7 } }),
  supply_pack:   pack('supply', { g: 'SPK', cd: 120, p: { n: 4, r: 28 } }),
  hover:         pack('hover', { g: 'HOV', cd: 105, p: { sec: 7, cool: 13, near: 9 } }),
  warp:          pack('warp', { g: 'WRP', cd: 105, p: { dist: 24, cool: 11, near: 10 } }),
  hellbomb_pack: pack('bomb', { g: 'PHB', cd: 150, anti: true, p: { fuse: 5, dmg: 4800, splash: 24, n: 9, near: 16 } }),
  // a guard dog each: bullets (the older `dog`), a beam, fire, gas, lightning
  dog_rover:     dog({ style: 'laser', range: 36, every: 0.14, dmg: 3.6, mult: M(1, 0.85, 0.3, 0.02) }),
  dog_hot:       dog({ style: 'flame', range: 15, every: 0.15, dmg: 4.6, mult: M(1, 0.9, 0.35, 0.05) }),
  dog_gas:       dog({ style: 'gas', range: 15, every: 0.15, dmg: 2, mult: M(1, 0.9, 0.3, 0.02) }),
  dog_k9:        dog({ style: 'zap', range: 24, every: 1.2, dmg: 30, chain: 3, mult: M(1, 1, 0.5, 0.02) }),

  // ---------- vehicles ----------
  frv_supply:    { cat: 'VEHICLE', g: 'FRS', cd: 150, k: 'frv', use: 'travel', shared: true, v: { gunDmg: 20, gunEvery: 0.16, supply: 14 } },
  frv_fire:      { cat: 'VEHICLE', g: 'FRI', cd: 150, k: 'frv', use: 'travel', shared: true, v: { gun: 'flame', gunRange: 24, gunDmg: 22, gunEvery: 0.12 } },
  maelstrom:     { cat: 'VEHICLE', g: 'MLS', cd: 210, k: 'frv', use: 'drive', threat: 10, shared: true, anti: true,
                   v: { hp: 2000, speed: 7.5, gunDmg: 34, gunEvery: 0.16, gunRange: 72, tank: true, pods: { n: 20, every: 3, salvo: 4, dmg: 300, splash: 5, range: 110 } } },
  bastion:       { cat: 'VEHICLE', g: 'BST', cd: 220, k: 'frv', use: 'drive', threat: 10, shared: true, anti: true,
                   v: { hp: 2600, speed: 6.5, gunDmg: 26, gunEvery: 0.18, gunRange: 60, tank: true, cannon: { every: 3.2, dmg: 1500, splash: 7, range: 110 } } },
  // ---------- exosuits: two arms each (the Patriot's are in CONFIG.strat.mech) ----------
  mech_eman:     { cat: 'VEHICLE', g: 'EMA', cd: 175, k: 'mech', use: 'fight', threat: 8, anti: true,
                   mx: { gatAmmo: 130, rktAmmo: 130, a: { every: 0.55, dmg: 92, splash: 3.3, range: 76, acc: 0.88, mult: M(1, 1, 0.8, 0.2), snd: 'ac', prefer: 'M' }, b: { every: 0.55, dmg: 92, splash: 3.3, range: 76, acc: 0.88, mult: M(1, 1, 0.8, 0.2), snd: 'ac', prefer: 'H' } } },
  mech_lumb:     { cat: 'VEHICLE', g: 'LUM', cd: 175, k: 'mech', use: 'fight', threat: 7, anti: true,
                   mx: { gatAmmo: 420, rktAmmo: 22, a: { every: 0.12, dmg: 12, cone: 0.4, range: 21, mult: M(1, 1, 0.5, 0.1), snd: 'flame' }, b: { every: 3, dmg: 620, splash: 4.5, range: 95, acc: 0.93, mult: M(1, 1, 1, 0.35), snd: 'rocket', prefer: 'HM' } } },
  mech_brk:      { cat: 'VEHICLE', g: 'BRK', cd: 175, k: 'mech', use: 'fight', threat: 8, anti: true,
                   mx: { hp: 1000, gatAmmo: 130, rktAmmo: 0, shield: { arc: 1.2, take: 0.35 }, a: { every: 0.75, dmg: 125, splash: 6.5, range: 56, acc: 0.95, mult: M(1, 1, 0.6, 0.15), snd: 'ac', prefer: 'M' } } },
};
