// A whole operation in the browser, flown by the bot from the title to the final screen: armory, briefing, mission, debrief, the
// commendation and the next mission's offer, and round again. Nothing may stop it on the way, and nothing may throw.
// Run: node test/operation.mjs [desktop|portrait] [missions=2]   (needs: npm run bundle)
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vp = process.argv[2] || 'desktop', MISSIONS = +(process.argv[3] || 2), touch = vp !== 'desktop';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch });
const page = await ctx.newPage(), ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.addInitScript(() => { window.__feedSink = () => {}; try { localStorage.setItem('ofs.notice', 'true'); } catch { /* */ } });
await page.goto(`file://${ROOT}/dist/orbital-fury.html?skipstart&bot=1&fast=100&seed=5&difficulty=1`); await wait(500);
const press = (id) => page.click('#' + id), open = (id) => page.isVisible('#' + id);
await press('btn-play'); await wait(300); await press('btn-lock'); await wait(300);

const seen = [], outcomes = []; let stuck = '', played = 0;
for (let k = 0, last = '', same = 0; k < 900; k++) {
  const st = await ev(() => window.__game.state);
  if (st !== last) { seen.push(st); last = st; same = 0; console.log('      ' + st); } else if (++same > 400) { stuck = st; break; }
  if (st === 'shop') await press('shop-go');
  else if (st === 'brief') { await page.waitForFunction(() => !document.getElementById('b-continue').disabled, null, { timeout: 20000 }); await press('b-continue'); }
  else if (st === 'play') { await wait(1500); const t = await ev(() => (window.__game.mission ? window.__game.mission.t : 0)); if (!outcomes.length) played = t; else if (t > 60) await ev(() => window.__game.mission.finish('victory')); }     // (the first to its end; the next ones a minute each)
  else if (st === 'debrief') {
    await wait(300);
    if (await open('ms-splash')) { await press('ms-later'); await wait(200); }     // (a new rank)
    if (await open('btn-continue')) { outcomes.push(await ev(() => document.getElementById('d-outcome').textContent)); await press(outcomes.length >= MISSIONS && await open('btn-end-d') ? 'btn-end-d' : 'btn-continue'); if (outcomes.length >= MISSIONS && await open('btn-end-d')) await press('btn-end-d'); }
  } else if (st === 'final') break;
  else if (st === 'next') await page.click('#nx-cards button');     // (a commendation, then the next mission)
  await wait(250);
}
const report = await page.inputValue('#f-text').catch(() => '');
check('the operation goes from the armory to the final screen without stopping', !stuck && seen.at(-1) === 'final', stuck ? 'stuck at ' + stuck : seen.join(' > '));
check('the first mission was flown to its end, and another after it', outcomes.length === MISSIONS && played > 120, `${outcomes.join(', ')}; ${Math.round(played)} s of mission`);
check('and the final screen has the report', /\d/.test(report), report.slice(0, 80).replace(/\n/g, ' / '));
check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
