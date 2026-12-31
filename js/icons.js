// (0.64) The icon set: every stratagem, armory item, armory tab and readout, drawn for this game.
//
// The look is a stencil sprayed on an ammunition crate: solid one-colour shapes, square ends, a gap where the stencil's bridges
// would be. Nothing here is traced from Helldivers 2 or taken from an icon pack.
//
// A mark is drawn on a 32 x 32 grid and takes its colour from the page (currentColor), so a new look only has to change the CSS.
// The plate round it (plateIcon) comes from the stratagem's category, never from the mark:
//   ORBITAL points down (it comes from the ship) · EAGLE has swept wings · DEFENSE sits on a base line · SUPPORT, VEHICLE and GEAR
//   are a crate with its corners cut · everything that is not a stratagem is a plain square
//
// ADDING A STRATAGEM: give MARKS an entry with the stratagem's id, built from the shapes below. Until it has one, it shows the
// general mark of its kind (KIND). test/icons.mjs lists whatever still has none, and any two that are drawn the same.
import { STRATS } from './data/strat.js';

// ---------------- shapes ----------------
const f = (n) => String(Math.round(n * 100) / 100);
const P = (d) => `<path d="${d}"/>`;                                                             // a solid shape
const L = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}"/>`; // a bar along a line
const R = (x, y, w, h) => P(`M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`);
const O = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
const ring = (x, y, r, w = 2.4) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const at = (x, y, s, body, rot = 0) => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${rot})` : ''} scale(${f(s)})">${body}</g>`;
// a shell, nose down: w half its width, from top to tip; the gap is the driving band
const shell = (x, top, w, h) => R(x - w, top, w * 2, h * 0.2) + P(`M${f(x - w)} ${f(top + h * 0.2 + 1.3)}h${f(w * 2)}v${f(h * 0.36)}q0 ${f(h * 0.2)} ${f(-w)} ${f(h * 0.44 - 1.3)}q${f(-w)} ${f(-h * 0.24)} ${f(-w)} ${f(-h * 0.44 + 1.3)}z`);
// a finned bomb, nose down
const bomb = (x, top, w, h) => P(`M${f(x - w)} ${f(top)}l${f(w)} ${f(h * 0.14)}l${f(w)} ${f(-h * 0.14)}v${f(h * 0.22)}l${f(-w * 0.5)} ${f(h * 0.08)}h${f(-w)}l${f(-w * 0.5)} ${f(-h * 0.08)}z`)
  + P(`M${f(x - w * 0.6)} ${f(top + h * 0.36)}h${f(w * 1.2)}l${f(w * 0.4)} ${f(h * 0.14)}v${f(h * 0.22)}l${f(-w)} ${f(h * 0.28)}l${f(-w)} ${f(-h * 0.28)}v${f(-h * 0.22)}z`);
const rocket = (x, top, h) => P(`M${f(x - 1.7)} ${f(top + 3)}h3.4v${f(h - 7)}l-1.7 4l-1.7 -4z`) + P(`M${f(x - 3.2)} ${f(top)}h6.4v2h-6.4z`);
// a flame standing on (x, base), h high
const flame = (x, base, h) => { const k = h / 16; return at(x, base, k, P('M0 0C-5 0-7-3-6-7C-5.500-9-4-10-3.500-12.500C-2-11.500-1.500-10.500-1.500-9C.500-11 1-13.500 0-16C4-13.500 6.500-9.500 6-5.500C5.700-2 3.500 0 0 0zM0-1.800C1.600-1.800 2.600-3 2.400-4.600C2.200-6 1-6.800.600-8C-.800-6.800-2.400-5.800-2.400-4C-2.400-2.600-1.400-1.800 0-1.800z')).replace('<path ', '<path fill-rule="evenodd" '); };
const cloud = (x, y, s) => at(x, y, s, P('M-10 5a4.500 4.500 0 0 1 0-9a6.500 6.500 0 0 1 12-2.500a5.500 5.500 0 0 1 8.500 3.500a4.200 4.200 0 0 1-.500 8z'));
const jet = (x, y, s, rot = 0) => at(x, y, s, P('M0-10L2-3L11 4V7L2 4.500V8L5 10.500V12L0 10.800L-5 12V10.500L-2 8V4.500L-11 7V4L-2-3z'), rot);
const bolt = (x, y, s) => at(x, y, s, P('M2-10L-6 2H-1L-3 10L6-3H1L4-10z'));
const cross = (x, y, s) => at(x, y, s, P('M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3z'));
const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`; } return P(d + 'z'); };
const burst = (x, y, r, n = 8) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * 0.5 : r; d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`; } return P(d + 'z'); };
const arrow = (x, y, s, rot = 0) => at(x, y, s, P('M0-9L8 1H3V9H-3V1H-8z'), rot);
const tripod = P('M14 20h4v2.500l7 5.500h-4l-5-4-5 4H7l7-5.500z');                                    // what every sentry stands on
const mine = (x, y, r) => P(`M${f(x - r)} ${f(y + r * 0.6)}v${f(-r * 0.6)}l${f(r * 0.5)} ${f(-r * 0.6)}h${f(r)}l${f(r * 0.5)} ${f(r * 0.6)}v${f(r * 0.6)}z`) + R(x - r * 0.18, y - r * 1.15, r * 0.36, r * 0.4);
const dome = (x, y, r, w = 2.4) => L(`M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}`, w);
const person = (x, y, s) => at(x, y, s, P('M-4-3V-7.500L-2-10H2L4-7.500V-3z') + P('M-7 9V2L-4-1.500H4L7 2V9z'));
const ground = R(5, 26.6, 22, 2.2);

// ---------------- the marks ----------------
const MARKS = {
  // Eagle
  eagle_strafe: jet(16, 11, 0.72) + [9, 14.8, 20.6].map((x, i) => R(x, i === 1 ? 22 : 20, 2.4, 3.4) + R(x, i === 1 ? 26.500 : 24.500, 2.4, 3.4)).join(''),
  eagle_air: bomb(8.5, 4, 3.4, 15) + bomb(16, 8.5, 3.4, 15) + bomb(23.5, 13, 3.4, 15),
  eagle_cluster: P('M12 4h8v7l-3 2h-2l-3-2z') + [[8, 17], [16, 17.5], [24, 17], [11, 23], [21, 23], [16, 27.5]].map(([x, y]) => O(x, y, 2.1)).join(''),
  eagle_napalm: bomb(10, 3, 4, 17) + flame(20.5, 29, 17),
  eagle_rockets: rocket(8, 5, 17) + rocket(16, 10, 18) + rocket(24, 5, 17),
  eagle_500: bomb(16, 3, 8.4, 27),
  eagle_smoke: bomb(16, 2.5, 4, 14) + cloud(16, 22.5, 1.05),
  eagle_squad: jet(16, 10, 0.72) + jet(8, 22, 0.58) + jet(24, 22, 0.58),
  // Orbital
  orb_airburst: shell(16, 3, 3.2, 12) + L('M16 18.500V28M11.500 17.500L6 26M20.500 17.500L26 26M9 14L3.500 18.500M23 14L28.500 18.500', 2.2),
  orb_120: shell(8.5, 7, 2.5, 15) + shell(16, 4, 2.5, 15) + shell(23.5, 7, 2.5, 15) + ground,
  orb_380: shell(16, 2.5, 6, 21) + L('M5 27.500L9 22M27 27.500L23 22', 2.4) + R(10, 26.6, 12, 2.2),
  orb_walk: shell(7.5, 3, 2.7, 13) + shell(15, 7, 2.7, 13) + shell(22.5, 11, 2.7, 13) + P('M4 26h17v-2.500l6 3.700l-6 3.700V28.400H4z'),
  orb_precision: ring(16, 16, 9.5) + R(14.8, 2.5, 2.4, 6) + R(14.8, 23.5, 2.4, 6) + R(2.5, 14.8, 6, 2.4) + R(23.5, 14.8, 6, 2.4) + O(16, 16, 3),
  orb_rail: P('M14 3h4v17l-2 9l-2-9z') + P('M7.500 3h3.200v11l-3.200 4zM24.500 3h-3.200v11l3.200 4z'),
  orb_gas: cloud(16, 13, 1.12) + O(9.5, 23.5, 2.1) + O(16, 26, 2.1) + O(22.5, 23.5, 2.1),
  orb_ems: bolt(16, 16, 1.12) + L('M7.500 8A11.500 11.500 0 0 0 7.500 24M24.500 8A11.500 11.500 0 0 1 24.500 24', 2.2),
  orb_napalm: flame(8, 27, 13) + flame(16, 24.5, 18) + flame(24, 27, 13) + R(5, 28, 22, 1.8),
  orb_laser: P('M13.300 2.500h5.400v17h-5.400z') + L('M9.800 21.500L4 25.500M22.200 21.500L28 25.500M12.500 23.500L9.500 29.500M19.500 23.500L22.500 29.500', 2.2),
  orb_storm: [[6, 3], [16, 3], [26, 3], [11, 15], [21, 15]].map(([x, y]) => shell(x, y, 2.3, 12.5)).join(''),
  orb_lance: P('M16 30L9 17h3.800V2.500h6.400V17H23z') + L('M6.500 3v9M25.500 3v9', 2.4),
  orb_final: star(16, 13.5, 11) + P('M5 26h6l2-2.500h6L21 26h6v3H5z'),
  // the ship's help for the squad
  util_med: cross(16, 16, 1.3),
  util_smoke: cloud(12, 12, 0.85) + cloud(20, 21, 0.95),
  util_shield: dome(16, 24, 11.5, 2.6) + dome(16, 24, 6, 2.4) + R(3, 25.2, 26, 2.6),
  util_sentry: arrow(16, 8, 0.68, 180) + R(9, 16.5, 9, 4.5) + R(19, 17.6, 8, 2.2) + at(-1.5, 5.6, 0.9, tripod),
  // sentries and defenses
  mg_sentry: R(9, 12, 9, 6.5) + R(19.2, 14, 9.5, 2.2) + tripod,
  gat_sentry: R(6, 10, 9, 8.5) + [10, 13.2, 16.4].map((y) => R(16.2, y, 11, 2.1)).join('') + R(24.4, 9, 2.4, 10.5) + tripod,
  ac_sentry: R(6, 9, 9, 9.5) + R(16.2, 10.2, 12, 2.6) + R(16.2, 14.8, 12, 2.6) + R(9, 4.5, 4, 3.3) + tripod,
  rk_sentry: P('M7 6h18v12.500H7zM10 8.500v3h3.500v-3zM18.500 8.500v3H22v-3zM10 13.300v3h3.500v-3zM18.500 13.300v3H22v-3z').replace('<path ', '<path fill-rule="evenodd" ') + tripod,
  mortar: P('M9.500 19L20 6l4 3.200L13.800 22z') + R(5, 25.5, 17, 3) + L('M19 15.500L23.500 26', 2.2),
  tesla: O(16, 7, 3.6) + R(12.5, 12, 7, 2.2) + R(11.5, 15.5, 9, 2.2) + R(10.5, 19, 11, 2.2) + P('M13 22.500h6l3 6H10z') + L('M10.500 6.500L7.500 9L8.500 11.500L4 14M21.500 6.500L24.500 9L23.500 11.500L28 14', 1.9),
  minefield: mine(9, 13, 4.6) + mine(23, 13, 4.6) + mine(16, 23.5, 4.6),
  shield_relay: dome(16, 22, 12, 2.6) + O(16, 16.5, 2.8) + R(14.8, 20.5, 2.4, 5) + R(9.5, 26, 13, 2.8),
  // support weapons
  recoilless: P('M3 10l5 2v4l-5 2z') + R(9.2, 11.8, 19.5, 4.4) + R(13, 17.5, 3, 7) + R(20, 17.5, 3, 5) + R(15, 7.5, 6, 3),
  autocannon: R(3, 12, 10, 6.5) + R(14.2, 13.6, 13, 2.8) + R(25.5, 12, 3.5, 6) + R(4.5, 19.8, 3.4, 6.5) + P('M10.500 19.800h6v5l-1.500 1.500h-3l-1.500-1.500z') + R(5, 7.5, 7, 3.2),
  flamethrower: R(3, 14, 9, 4) + R(13.2, 15, 6, 2) + R(4, 19.2, 3, 5.5) + `<rect x="8.500" y="19.200" width="8.500" height="4.600" rx="2.300"/>` + at(20, 16, 0.72, flame(0, 0, 16), 90),
  railgun: R(3, 11.5, 8, 9) + R(12.2, 11.5, 17, 2.8) + R(12.2, 17.7, 17, 2.8) + R(14, 15.2, 4, 1.7) + R(20, 15.2, 4, 1.7) + R(5.5, 21.7, 3.2, 5),
  mg43: R(3, 11, 6, 5) + R(10.2, 10.5, 10, 6) + R(21.4, 12.3, 8, 2.2) + [0, 1, 2, 3].map((i) => R(12.500 + i * 2.6, 17.8 + i * 0.9, 1.7, 4.6)).join('') + L('M24 15.500l-2.500 9M25.500 15.500l2.500 9', 1.9),
  spear: P('M3 9h20v11H3zM6.500 12v5h8.500v-5z').replace('<path ', '<path fill-rule="evenodd" ') + P('M24.200 10.500l5 4l-5 4z') + R(8, 21.2, 3.2, 6) + R(16, 21.2, 3.2, 4),
  eat: at(16, 16, 1, P('M-13-2.200H13V2.200H-13z') + P('M-13-3.600h3.500v7.200h-3.500zM9.500-3.600h3.500v7.200h-3.500z'), -45) + star(8.5, 9, 5.5),
  // vehicles and gear
  frv: P('M3 20v-6h5l3-5h9l3 5h4l2 3v3h-3.200a4 4 0 0 0-7.600 0h-6.400a4 4 0 0 0-7.600 0zM12.500 11l-1.800 3H15v-3zM17 11v3h3.700l-1.800-3z').replace('<path ', '<path fill-rule="evenodd" ') + O(8, 21.6, 2.9) + O(22, 21.6, 2.9) + R(17, 5.5, 10, 2),
  mech: P('M10 5h12v8.500l-3 2.500h-6l-3-2.500zM13 8v2.500h6V8z').replace('<path ', '<path fill-rule="evenodd" ') + R(4, 7, 4.6, 11) + R(23.4, 7, 4.6, 11) + P('M12.500 17.300h3v5l-2 2V28H8v-2.500l2.500-3zM19.500 17.300h-3v5l2 2V28H24v-2.500l-2.500-3z'),
  jump: P('M8 5h6.800v13H8zM17.200 5H24v13h-6.800z') + R(12, 9, 8, 3) + flame(11.4, 0, 9).replace('translate(11.4 0)', 'translate(11.4 19.4) scale(1 -1)') + flame(20.6, 0, 9).replace('translate(20.6 0)', 'translate(20.6 19.4) scale(1 -1)'),
  dog: ring(7.5, 9, 3.6, 2.2) + ring(24.5, 9, 3.6, 2.2) + P('M10 12h12v7l-2.500 2.500h-7L10 19zM14 14.500v3h4v-3z').replace('<path ', '<path fill-rule="evenodd" ') + R(14.8, 22.8, 2.4, 6) + L('M9.500 11.500l2 2M22.500 11.500l-2 2', 2.4),
  resupply: P('M5 13h9.500v6H5zM17.500 13H27v6h-9.500z') + P('M5 20.500h22V28H5z') + arrow(16, 8, 0.7, 180),
  // the gunner's minefields
  mine_ap: mine(9, 21, 5) + mine(23, 21, 5) + arrow(16, 9.5, 0.72, 180) + ground,
  mine_inc: flame(16, 18, 15) + mine(16, 25, 7.5),
  mine_at: P('M4 25v-6l4-5h16l4 5v6zM13 17v2.500h6V17z').replace('<path ', '<path fill-rule="evenodd" ') + R(13.5, 9, 5, 3.6) + R(4, 26.4, 24, 2.2),

  // ---- the rest of the armory: the ship ----
  'gun.dmg': shell(16, 3, 4.4, 17) + burst(16, 25, 5.5, 7),
  'gun.ammo': [6, 13.4, 20.8].map((x) => P(`M${x} 12q0-6 2.600-8.500q2.600 2.500 2.600 8.500z`) + R(x, 13.4, 5.2, 11.5) + R(x, 26.2, 5.2, 2.3)).join(''),
  'gun.regen': P('M12.500 16q0-5 3.500-8q3.500 3 3.500 8v7.500h-7z') + L('M6.300 21A11 11 0 0 1 16 4.800', 2.4) + L('M25.700 11A11 11 0 0 1 16 27.200', 2.4) + P('M15.500 1v7.600l5-3.800zM16.500 31v-7.600l-5 3.800z'),
  'gun.spread': O(16, 16, 3) + L('M16 3v7M16 22v7M3 16h7M22 16h7', 2.4) + P('M12.700 7L16 11.500L19.300 7zM12.700 25L16 20.500L19.300 25zM7 12.700L11.500 16L7 19.300zM25 12.700L20.500 16L25 19.300z'),
  'gun.pen': R(17, 4, 4, 9.5) + R(17, 18.5, 4, 9.5) + R(23, 4, 3.4, 9.5) + R(23, 18.5, 3.4, 9.5) + P('M3 14h11l1.500-1.500L30 16l-14.500 3.500L14 18H3z'),
  uav: P('M14 6.500q2-3 4 0V13l11 3v3l-11-1.200V24l4 2.500V28l-6-1l-6 1v-1.500l4-2.500v-6.200L3 19v-3l11-3z'),
  'uavb.speed': at(18, 16, 0.86, P('M-2-9q2-3 4 0V-3L12 0v3L2 1.800V7l3.500 2.500V11L0 10l-5.500 1V9.500L-2 7V1.800L-12 3V0L-2-3z'), 90) + R(2.5, 8, 7, 2.2) + R(2.5, 22, 7, 2.2) + R(2.5, 15, 4, 2.2),
  'uavb.dodge': at(20.5, 11, 0.62, P('M-2-9q2-3 4 0V-3L12 0v3L2 1.800V7l3.500 2.500V11L0 10l-5.500 1V9.500L-2 7V1.800L-12 3V0L-2-3z'), 25) + L('M5 28L19 20.500M5 21l6-3.200', 2.2) + L('M8 6q-3 5 1 9', 2.2),
  'sup.zone': ring(16, 16, 6) + P('M16 2l4 5h-8zM16 30l4-5h-8zM2 16l5-4v8zM30 16l-5-4v8z') + O(16, 16, 2),
  // the hangar
  pel: P('M12 4h8l1.500 7v11L19 28h-6l-2.500-6V11zM13.500 7l-.500 3h6l-.500-3z').replace('<path ', '<path fill-rule="evenodd" ') + R(2.5, 11, 6.6, 6) + R(22.9, 11, 6.6, 6) + R(4.3, 18.3, 3, 4.5) + R(24.7, 18.3, 3, 4.5),
  'seaf.drop': P('M6 9h20v2.500H6z') + L('M9 11L13 17M23 11L19 17', 2) + person(16, 23, 0.72) + P('M10 3h12l3 4.700H7z'),
  // SEAF troops
  'seaf.cap': person(8, 20, 0.72) + person(24, 20, 0.72) + person(16, 15.5, 0.98),
  'seaf.hp': P('M16 3l11 4v9q0 8-11 13Q5 24 5 16V7zM14.300 10v4.300H10v3.400h4.300V22h3.400v-4.300H22v-3.400h-4.300V10z').replace('<path ', '<path fill-rule="evenodd" '),
  'seaf.build': at(16, 16, 1, P('M-10-9H5L9-5V-2H-10z') + P('M-3-.800H1.400V13H-3z')),
  'seaf.gren': P('M11 12h10l4 5v6l-4 5H11l-4-5v-6z') + R(12.5, 7.6, 7, 3) + L('M19 6.300h5.500v7', 2.2) + R(12.5, 4, 5, 2.4),
  'seaf.rocket': person(12, 20, 0.95) + at(20, 9, 1, P('M-12-2H8V2H-12zM9.200-2.800L14 0L9.200 2.800z'), -18),
  'seaf.medic': person(12, 18.5, 1.05) + cross(24, 9.5, 0.62),
  'seaf.spot': person(13, 20, 1) + L('M22 8q3.500 4 0 9M26 5q6 7 0 15', 2.2) + star(13, 6, 4.2),
  // buildables
  'bld:bastion': P('M4 9h5v3.500h4V9h6v3.500h4V9h5v8H4z') + R(4, 18.4, 11.3, 4.2) + R(16.7, 18.4, 11.3, 4.2) + R(4, 24, 6, 4.2) + R(11.4, 24, 9.2, 4.2) + R(22, 24, 6, 4.2),
  'bld:mg': R(8, 9, 9, 5.5) + R(18.2, 10.5, 10.5, 2.4) + R(12, 15.7, 4, 3) + [[4, 20], [12.5, 20], [21, 20], [8, 25], [16.5, 25]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7.3" height="4" rx="1.6"/>`).join(''),
  'bld:lookout': P('M7 5h18l-2 3H9z') + P('M9 9.500h14V15H9zM12 11v2.500h8V11z').replace('<path ', '<path fill-rule="evenodd" ') + L('M11 16.200L7 29M21 16.200L25 29M9.500 21h13M8.500 25.500L22 21', 2.1),
  'bld:bridge': R(3, 13, 26, 3) + L('M6 16.500v9M26 16.500v9M6.500 16.500q9.500 10 19 0', 2.4) + [8, 13, 18, 23].map((x) => R(x - 0.3, 8.5, 2, 3.4)).join('') + R(3, 6, 26, 1.8),
  'bld:tower': L('M16 13L9 29M16 13L23 29M11.500 23.500h9M13.500 18.500h5', 2.2) + P('M14 5h4v6h-4z') + P('M12.700 5.500v5L5 13V3zM19.300 5.500v5L27 13V3z'),
  'bld:sam': at(12, 13, 0.9, rocket(0, -11, 21), 215) + at(20.5, 15.5, 0.9, rocket(0, -11, 21), 215) + P('M6 25h20l2 3.500H4z'),
  'bld:arty': P('M8 15.500L25 5l2.300 3.700L11 19.500z') + ring(11, 22.5, 4.6, 2.6) + O(11, 22.5, 1.4) + L('M14.500 23.500L28 28', 2.8),

  // ---- the armory's tabs ----
  'tab.orb': P('M5 5h22v3H5z') + shell(16, 9.5, 4.6, 19) + L('M8 11v7M24 11v7', 2.4),
  'tab.eagle': jet(16, 15.5, 1.18),
  'tab.ship': P('M16 2.500l3.500 7V20l5 4v4l-6-1.500V29h-5v-2.500L7.500 28v-4l5-4V9.500z') + R(6.5, 13, 3, 7) + R(22.5, 13, 3, 7),
  'tab.seaf': P('M5 18q0-13 11-13t11 13v2H5zM14.600 8v7h2.800V8z').replace('<path ', '<path fill-rule="evenodd" ') + P('M7 21.500h18l-2 6h-4.500l-1-3h-3l-1 3H9z'),
  'tab.build': at(16, 16, 1.05, P('M-9-11l5 5v3l-1.500 1.500h-3l-5-5q-1 6 5 7.500L4 13l4-4L-3-2.500Q-2-9-9-11z'), 0) + at(21, 10, 0.8, P('M-3-8H7V-2H-3z') + P('M-.500-.800H3.500V5H-.500z'), 45),
  'tab.classified': P('M7 14h18v14H7zM14.300 18v3.200l-1 3.800h5.400l-1-3.800V18z').replace('<path ', '<path fill-rule="evenodd" ') + L('M10.500 14V9.500q0-5 5.500-5t5.500 5V14', 2.8),

  // ---- readouts ----
  'st.dmg': burst(16, 16, 13, 8),
  'st.count': shell(8, 6, 3, 19) + shell(16, 6, 3, 19) + shell(24, 6, 3, 19),
  'st.area': ring(16, 16, 11.5) + O(16, 16, 2.6) + R(16, 14.8, 11, 2.4),
  'st.time': ring(16, 17, 10.5, 2.6) + L('M16 10v7.500l5 3', 2.6) + R(12, 2.5, 8, 2.6),
  'st.cd': L('M25.500 11.500A11 11 0 1 0 27 17', 3) + P('M28.500 4v10h-10z'),
  'st.heal': cross(16, 16, 1.2),
  'st.hp': P('M16 3l11 4v9q0 8-11 13Q5 24 5 16V7z'),
  'st.runs': jet(16, 15.5, 1.1),
  'st.fire': flame(16, 29, 26),
  'st.pen': R(18, 4, 5, 9) + R(18, 19, 5, 9) + P('M3 13.500h11L29 16L14 18.500H3z'),
  credits: P('M16 3l11 6.500v13L16 29L5 22.500v-13zM16 7l-7.500 4.500v9L16 25l7.500-4.500v-9zM14.300 11h3.400v10h-3.400z').replace('<path ', '<path fill-rule="evenodd" '),
  lock: P('M7 14h18v14H7zM14.300 18v6h3.400v-6z').replace('<path ', '<path fill-rule="evenodd" ') + L('M10.500 14V9.500q0-5 5.500-5t5.500 5V14', 2.8),
  // the ship's fixed weapons, on the weapon bar
  gun: R(5, 6, 8, 20) + [7, 12, 17, 22].map((y) => R(14.2, y, 12, 3)).join('') + R(23.2, 5.5, 3, 21),
  arty: P('M8 15.500L25 5l2.300 3.700L11 19.500z') + ring(11, 22.5, 4.6, 2.6) + O(11, 22.5, 1.4) + L('M14.500 23.500L28 28', 2.8),
  nuke: O(16, 16, 3) + [0, 120, 240].map((a) => at(16, 16, 1, P('M-2.500-5.500L-6.500-12.500A14 14 0 0 1 6.500-12.500L2.500-5.500A6 6 0 0 0-2.500-5.500z'), a)).join(''),
};

// The general mark of each kind of stratagem (STRATS[id].k), for one that has no drawing of its own yet.
const KIND = {
  strike: burst(16, 16, 13, 8), beam: MARKS.orb_laser, zone: cloud(16, 16, 1.2), turret: R(9, 10, 14, 8.5) + tripod, mines: mine(16, 19, 10), shield: MARKS.util_shield,
  weapon: R(3, 12, 26, 5) + R(8, 18.2, 3.4, 8), frv: MARKS.frv, mech: MARKS.mech, jump: MARKS.jump, dog: MARKS.dog, resupply: MARKS.resupply, util: arrow(16, 16, 1.3, 180),
};
const PLAIN = P('M7 7h18v18H7z');

// 'own:orb_gas' and 'up:orb_gas' (the armory's ids) are the stratagem's own mark.
const bare = (id) => String(id).replace(/^(own|up|equip):/, '');
export const hasMark = (id) => !!MARKS[bare(id)];
export const markBody = (id) => { const k = bare(id); return MARKS[k] || (STRATS[k] && KIND[STRATS[k].k]) || PLAIN; };
// Every icon is decoration beside a written or spoken name, so it is hidden from screen readers.
const svg = (cls, body) => `<svg class="${cls}" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;
export const icon = (id, cls = '') => svg('ico' + (cls ? ' ' + cls : ''), markBody(id));

// The plate behind the mark: its outline says how the thing arrives, so colour is never the only cue.
const PLATE = {
  ORBITAL: 'M4 2H44V34L24 46L4 34z',
  EAGLE: 'M2 6L12 2H36L46 6V32L34 46H14L2 32z',
  DEFENSE: 'M5 2H43V39H47V46H1V39H5z',
  CRATE: 'M10 2H38L46 10V38L38 46H10L2 38V10z',
  PLAIN: 'M3 3H45V45H3z',
};
export const plateOf = (id) => { const d = STRATS[bare(id)]; return !d ? 'PLAIN' : PLATE[d.cat] ? d.cat : 'CRATE'; };
export function plateIcon(id, cls = '') {
  const p = plateOf(id), dy = p === 'ORBITAL' ? 5 : 8;
  return `<svg class="plate${cls ? ' ' + cls : ''}" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path class="pl" d="${PLATE[p]}"/><g class="mk" fill="currentColor" transform="translate(${p === 'ORBITAL' ? 9.500 : 8} ${dy}) scale(${p === 'ORBITAL' ? 0.9 : 1})">${markBody(id)}</g></svg>`;
}
