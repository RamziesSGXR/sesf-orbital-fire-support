// Revision 12 in the browser: the camera follows the squad until the player moves it, then nothing pulls it (a supply drop, a free-fire zone); the Helldiver bar beside
// the SEAF squads, and a double tap on either moving the camera there; orders without timers; the BUILD menu and placing a build;
// the time request callout. Screenshots go to test/shots. Run: node test/ui12.mjs desktop|phone   (needs: npm run bundle)
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const mode = process.argv[2] === 'phone' ? 'phone' : 'desktop', touch = mode === 'phone';
const SHOTS = path.join(ROOT, 'test', 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const browser = await chromium.launch();
const ctx = await browser.newContext(touch ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
const W = touch ? 390 : 1280, H = touch ? 844 : 720;
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
const tap = (sel) => (touch ? page.tap(sel) : page.click(sel));
const shot = (n) => page.screenshot({ path: path.join(SHOTS, `ui12_${mode}_${n}.png`) });
const PAGE = `file://${ROOT}/dist/orbital-fury.html?skipstart&faction=bots&biome=grass&seed=12&tod=11&objectives=nuke&difficulty=1`;     // (0.19: level 1, so the SEAF in the escort test live through it)

await page.goto(PAGE); await page.waitForTimeout(600);
await tap('#btn-play'); await page.waitForTimeout(250);
if (await page.isVisible('#btn-notice')) await tap('#btn-notice');
await page.waitForTimeout(250); if (await page.isVisible('#btn-lock')) await tap('#btn-lock');   // 0.13: the difficulty lock-in
await page.waitForTimeout(300); await tap('#shop-go'); await page.waitForTimeout(500);
await page.waitForFunction(() => !document.getElementById('b-continue').disabled, null, { timeout: 30000 });
await tap('#b-continue'); await page.waitForTimeout(1500);

// the camera follows the squad at the start; moved, it is the player's
check('the camera starts on the squad', await ev(() => window.__game.cam.follow));
await page.keyboard.down('d'); await page.waitForTimeout(250); await page.keyboard.up('d'); await page.waitForTimeout(600);
const c0 = await ev(() => ({ f: window.__game.cam.follow, x: window.__game.cam.x, y: window.__game.cam.y }));
check('moving it sets it free', !c0.f);
await ev(() => { const m = window.__game.mission; for (let i = 0; i < 30 * 50; i++) m.step(1 / 30); });
await page.waitForTimeout(400);
const c1 = await ev(() => ({ x: window.__game.cam.x, y: window.__game.cam.y }));
check('it stays where the player left it while the squad moves off', Math.hypot(c1.x - c0.x, c1.y - c0.y) < 2, `moved ${Math.hypot(c1.x - c0.x, c1.y - c0.y).toFixed(1)} m`);
// a supply drop does not pull it
await ev(() => { const m = window.__game.mission; m.events.push({ type: 'supply_launch', x: m.hx + 300, y: m.hy + 300, fast: false }); });
await page.waitForTimeout(1500);
const c2 = await ev(() => ({ x: window.__game.cam.x, y: window.__game.cam.y }));
check('a supply drop does not pull the camera', Math.hypot(c2.x - c1.x, c2.y - c1.y) < 2);

// the Helldivers (0.16: one panel, a row each, above the SEAF squads)
const hb = await ev(() => [...document.querySelectorAll('#hdrows .hr')].map((b) => b.textContent));
check('a Helldiver row for each group', hb.length === 4 && /A/.test(hb[0]), hb.join(' | '));
// (0.19.1) their health on the dock; their rows on the sheet's HELLDIVERS tab
const vis = await page.isVisible('#sqpanel');
check('(0.20) the Helldivers\' rows are always on show, above the selection (0.21: on a phone, four chips at the top)', vis && await ev(() => { const h = document.getElementById('hdpanel').getBoundingClientRect(), s = document.getElementById('selpanel').getBoundingClientRect();
  return document.body.classList.contains('lay-phone') ? h.top < innerHeight * 0.3 && document.querySelectorAll('#hdrows .hr').length === 4 : h.bottom <= s.top + 1; }));
await shot('bars');
// double tap a Helldiver: the camera goes there
const target = await ev(() => { const m = window.__game.mission, a = m.teams[2].hd; return a && !a.dead ? { x: a.x, y: a.y } : null; });
await ev(() => { window.__game.cam.x += 250; });
// two taps 120 ms apart, sent straight to the button (the test tool's own clicks can wait for the button to settle between taps)
const dbl = async (sel) => { await page.evaluate(async (s) => { const b = document.querySelector(s); const down = () => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' })); down(); await new Promise((r) => setTimeout(r, 120)); down(); }, sel); };
await dbl('#hdrows .hr:nth-child(3)'); await page.waitForTimeout(1900);
const c3 = await ev(() => ({ x: window.__game.cam.x, y: window.__game.cam.y, f: window.__game.cam.follow }));
check('a double tap on a Helldiver moves the camera to them', target && Math.hypot(c3.x - target.x, c3.y - target.y) < 25 && !c3.f, target ? `${Math.hypot(c3.x - target.x, c3.y - target.y).toFixed(0)} m off` : 'no Helldiver');

// SEAF: drop some, double tap their squad, give an order that never runs out
await ev(() => { const m = window.__game.mission; m.seaf.readyAt = 0; m.callSeaf(m.hx + 15, m.hy + 15); for (let i = 0; i < 30 * 16; i++) m.step(1 / 30); });
await page.waitForTimeout(400);
const sq = await ev(() => { const m = window.__game.mission, q = m.seaf.squads.find((x) => x.n); return q ? { i: q.i, x: q.cx, y: q.cy } : null; });
if (sq) {
  await ev(() => { window.__game.cam.x -= 300; });
  if (!(await page.isVisible('#squads'))) { await ev(() => { window.__game.hud.setTcTab('units'); window.__game.setTac(true); }); await page.waitForTimeout(300); }
  await dbl(`#squads .sqb[data-sq="${sq.i}"]`); await page.waitForTimeout(1900);
  const c4 = await ev(() => ({ x: window.__game.cam.x, y: window.__game.cam.y }));
  const sq2 = await ev((i) => { const q = window.__game.mission.seaf.squads[i]; return { x: q.cx, y: q.cy }; }, sq.i);
  check('a double tap on a SEAF squad moves the camera to it', Math.hypot(c4.x - sq2.x, c4.y - sq2.y) < 30, `${Math.hypot(c4.x - sq2.x, c4.y - sq2.y).toFixed(0)} m off`);
  await ev(() => window.__game.order('escort', true));
  await ev(() => { const m = window.__game.mission; for (let i = 0; i < 30 * 70; i++) { for (const a of m.seafAlive) a.hp = a.maxHp = 1e6; m.step(1 / 30); } });     // (kept alive: this checks the order's label; 0.49: a tank shell can't one-shot them either)
  await page.waitForTimeout(400);
  const esc = await ev(() => document.querySelector('#orders .ord[data-o="escort"] .s').textContent);
  check('an escort order shows no timer and is still on after 70 s', /ACTIVE/i.test(esc), esc);
  // the build menu
  // (0.17: TACTICAL is its own screen, from the button at the top left)
  await ev(() => window.__game.setTac(false)); await page.waitForTimeout(300);
  await tap('#tactical .tct[data-tab="build"]'); await page.waitForTimeout(300);
  const menu = await page.isVisible('#tactical');
  const items = await ev(() => [...document.querySelectorAll('#tactical .bld')].map((b) => b.textContent));
  check('TACTICAL opens its screen: nine builds with their prices (0.39: the wire first; the SAM site and the cannon unlocked in the armory)', menu && items.length === 9 && /CONCERTINA/.test(items[0]) && /FREE/.test(items[0]) && /FREE/.test(items[1]) && items.slice(2, 7).every((x) => /CR/.test(x)) && /UNLOCK/.test(items[7]) && /UNLOCK/.test(items[8]), items.join(' | '));
  await shot('buildmenu');
  const fit = await ev(() => { const r = document.getElementById('tactical').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1; });
  check('the screen fits', fit);
  await ev(() => { window.__game.mission.wallet.bal = 9999; });
  await tap('#tactical .bld[data-b="tower"]'); await page.waitForTimeout(300);
  // (a little above the camera's point, which sits higher with the sheet open: 0.19.1)
  const cy = await ev(() => Math.round(innerHeight * (window.__game.renderer.focusY || 0.5)) - 60);
  if (!touch) { await page.mouse.move(640, cy); await page.waitForTimeout(100); await page.mouse.click(640, cy); await page.waitForTimeout(300); }
  else { await page.touchscreen.tap(W / 2, H * 0.45); await page.waitForTimeout(300); await tap('#po-go'); await page.waitForTimeout(300); }     // (0.22: the tap moves the ghost; PLACE puts it down)
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const bo = await ev(() => window.__game.mission.seaf.squads.some((q) => q.n && q.order.kind === 'build' && q.order.what === 'tower'));
  check('picking one sends a squad to build it', bo);
  // (the builders are kept alive: this checks the build, not the fight; a build takes longer with few hands)
  await ev(() => { const m = window.__game.mission; for (let i = 0; i < 30 * 160 && !m.beacons.some((b) => b.built); i++) { for (const a of m.seafAlive) a.hp = a.maxHp; m.step(1 / 30); } });
  check('and it gets built', await ev(() => window.__game.mission.beacons.some((b) => b.built)));
}

// the time request
// (0.53.5) they ask only near the end, for at most 2 minutes, so the squad is put by an open task and the clock is
// walked down from 5 minutes until the next task just stops fitting
await ev(() => {
  const m = window.__game.mission; for (const o of m.objectives) { o.done = true; o.state = 'done'; } m.objDone = true; m.phase = 'clear'; m.hd.lives = 10;
  const ks = [...m.bases.filter((b) => !b.destroyed && !b.fortress && !b.part && !b.op), ...(m.sides || []).filter((s) => !s.done && !s.failed && !s.hidden)];
  // try each open task in turn (the quick ones fit within the 2 minutes they may ask for)
  for (const k of ks) {
    const p = m.terrain.nearestLand(k.x - 60, k.y);
    for (let L = 300; L >= 20 && !m.plan.ask; L -= 5) {
      m.phase = 'clear'; m.squad.ax = p.x; m.squad.ay = p.y; for (const h of m.hdAlive) { h.x = p.x; h.y = p.y; }
      m.limitSec = m.t + L; m.plan.task = null; m.plan.t = 0; m.step(1 / 30);
    }
    if (m.plan.ask) break;
  }
});
await page.waitForTimeout(600);
const ask = await ev(() => !!window.__game.mission.plan.ask);
const shown = await page.isVisible('#co-time');
check('a request for more time shows as a callout', ask && shown, await page.textContent('#co-time .co-t'));
await shot('timeask');
const bal = await ev(() => window.__game.mission.wallet.spent);
await tap('#co-time [data-co="time-yes"]'); await page.waitForTimeout(400);
check('APPROVE buys the time', await ev((b) => window.__game.mission.wallet.spent > b && !window.__game.mission.plan.ask, bal) && !(await page.isVisible('#co-time')));

// a frame of the field, for the eye: arrows to teams, cover, the subtle UAV
await ev(() => { const g = window.__game, m = g.mission; g.cam.x = m.hx + 200; g.cam.y = m.hy; m.player.slots[0].readyAt = 0; m.setAim(m.hx, m.hy); m.selectWeapon(0); m.fire(); m.step(1 / 30); });
await page.waitForTimeout(800); await shot('arrows');
await ev(() => { const g = window.__game, m = g.mission; g.cam.x = m.hx; g.cam.y = m.hy; m.player.slots[2].readyAt = 0; m.setAim(m.hx + 40, m.hy - 20); m.selectWeapon(2); m.fire(); });
await page.waitForTimeout(450); await shot('callin');
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
