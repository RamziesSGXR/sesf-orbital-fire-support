// The opening minute in the browser: the camera follows the Helldivers from the drop until the player moves it; troop orders wait
// for the mission's first troops; a slogan is never added to the end of another line.
//   node test/ui64.mjs   (needs npm run bundle)
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { bark } = await import('../js/sim/chatter.js');
const { tl } = await import('../js/i18n.js');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== undefined ? `  (${info})` : ''}`); };

// the lines
{
  let s = 7; const crng = { next: () => (s = (s * 16807) % 2147483647) / 2147483647, int: (n) => Math.floor(crng.next() * n), range: (a, b) => a + crng.next() * (b - a) };
  const m = { t: 0, chat: { hd: 0, seaf: 0 }, crng, emit() {} };
  let glued = 0, alone = 0, n = 0;
  for (const [type, set] of [['H', 'motto.hd'], ['S', 'motto.seaf']]) for (const kind of ['land', 'strat', 'setup', 'engage', 'extract', 'attack']) for (let i = 0; i < 100; i++) {
    const a = { id: 1, type };
    if (!tl((type === 'H' ? 'hd.' : 'seaf.') + kind).length || !bark(m, a, kind, 'X', true)) continue;
    n++; const own = tl((type === 'H' ? 'hd.' : 'seaf.') + kind).map((l) => l.replace('{n}', 'X'));
    if (own.includes(a.say.text)) continue;
    if (tl(set).includes(a.say.text)) alone++; else glued++;
  }
  check('every line is one line; slogans stand alone', glued === 0 && alone > 0, `${n} lines, ${alone} slogans, ${glued} joined`);
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => { window.__feedSink = () => {}; localStorage.setItem('ofs.notice', 'true'); });
await page.goto('file://' + path.join(ROOT, 'dist/orbital-fury.html') + '?faction=bots&biome=jungle&seed=5&objective=nuke');
await page.click('#btn-play'); await page.waitForTimeout(400); if (await page.isVisible('#btn-lock')) await page.click('#btn-lock');
await page.waitForTimeout(400); await page.click('#shop-go');
await page.waitForFunction(() => !document.getElementById('b-continue').disabled, null, { timeout: 25000 }); await page.click('#b-continue');
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => { const g = window.__game, m = g.mission; return { off: Math.round(Math.hypot(g.cam.x - m.cx, g.cam.y - m.cy)), lz: Math.round(Math.hypot(g.cam.x - m.lz.x, g.cam.y - m.lz.y)), hd: m.hdAlive.length, seaf: m.seafAlive.length, follow: g.cam.follow }; });
const run = (sec) => page.evaluate((sec) => { const m = window.__game.mission; for (let i = 0; i < sec * 30; i++) { m.step(1 / 30); m.events.length = 0; } }, sec);
let q = await st();
check('before the drop the camera holds on the landing zone, whoever is already down there', q.hd === 0 && q.lz < 3, JSON.stringify(q));
await page.keyboard.press('Enter'); await run(12); await run(25); await page.waitForTimeout(2500);
q = await st(); check('after the drop it is on the Helldivers', q.hd > 0 && q.off < 25 && q.lz > 5, JSON.stringify(q));
await page.keyboard.down('d'); await page.waitForTimeout(500); await page.keyboard.up('d');
q = await st(); check('moved by hand, it lets go', !q.follow, JSON.stringify(q));
const shown = () => page.evaluate(() => [...document.querySelectorAll('#tactical .tco, #tactical .sqa, #tactical .tcq')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.className.split(' ')[1] || e.textContent));
check('with troops on the ground their orders are there', (await st()).seaf > 0 && (await shown()).includes('move'), (await shown()).length);
await page.evaluate(() => { const g = window.__game, m = g.mission; g.hud.hadSeaf = null; for (const a of m.seafAlive.slice()) a.pinned = true; m._refreshAlive(); });
await page.waitForTimeout(600);
let s = await shown(); check('before the first troops only SEAF DROP is', s.length === 1 && s[0] === 'seaf', s.join(' '));
check('no page errors', !errs.length, errs[0]);
await browser.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
