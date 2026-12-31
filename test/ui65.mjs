// 0.64 in the browser: the armory is a grid of tiles (picture, name, level, price) that open for the details; it works by mouse,
// touch and keyboard, says its state in words, and shows at a glance what is owned, equipped, locked or too dear; the weapon bar,
// the squad's rows and the briefing carry the same pictures with the names kept.
//   node test/ui65.mjs [desktop|phone]     (needs: npm run bundle)
import { createRequire } from 'module';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const phone = process.argv[2] === 'phone';
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== undefined ? `  (${info})` : ''}`); };
const browser = await chromium.launch();
const page = await (await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1366, height: 768 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('ofs.notice', 'true'); } catch { /* fine */ } });
await page.goto(`file://${ROOT}/dist/orbital-fury.html?skipstart&seed=61&faction=bots&biome=grass&tod=12&lang=en`); await page.waitForTimeout(700);
const ev = (f, a) => page.evaluate(f, a), tap = (s) => (phone ? page.tap(s) : page.click(s));
await tap('#btn-play'); await page.waitForTimeout(300); await tap('#btn-lock'); await page.waitForTimeout(400);
await ev(() => { window.__game.session.wallet.bal = 300; window.__game.goShop(); }); await page.waitForTimeout(200);
const P = '#shop-root .tabpane.on ';

const g = await ev((p) => {
  const L = [...document.querySelectorAll(p + '.item')], vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
  return { n: L.length, pic: L.every((c) => c.querySelector('svg.plate')), nm: L.every((c) => vis(c.querySelector('.it-name')) && c.querySelector('.it-name').textContent.trim()), shut: L.every((c) => !vis(c.querySelector('.it-more'))),
    row: L.filter((c) => c.offsetTop === L[0].offsetTop).length, small: L.map((c) => c.querySelector('.btn.buy').getBoundingClientRect().height).filter((h) => h < 44).length,
    wide: document.documentElement.scrollWidth <= innerWidth + 1,
    heads: [...document.querySelectorAll(p + '.shop-h')].every((h) => h.nextElementSibling.offsetTop > h.offsetTop && h.nextElementSibling.querySelector('.item')) };
}, P);
check('every item is a tile with its picture and its name, shut, several to a row', g.n > 10 && g.pic && g.nm && g.shut && g.row >= 3, JSON.stringify(g));
check('the price buttons are tall enough for a finger, and nothing runs off the side', !g.small && g.wide);
check('each section keeps its own tiles under its heading', g.heads);
const st = await ev((p) => {
  const it = (id) => document.querySelector(`${p}.item[data-id="${id}"]`), b = (id) => it(id).querySelector('.btn.buy');
  return { eq: it('up:orb_120').querySelector('.tagq')?.textContent, own: it('up:orb_120').classList.contains('owned') && !it('own:orb_ems').classList.contains('owned'), lv: it('up:orb_120').querySelector('.pips').getAttribute('aria-label'),
    can: !b('up:orb_120').disabled, poor: b('own:orb_ems').disabled && b('own:orb_ems').textContent, lock: b('own:orb_gas').textContent, lockIc: !!b('own:orb_gas').querySelector('svg') };
}, P);
check('a tile says its slot, its level, what it costs, how much is missing and the rank it waits for', /SLOT 2/.test(st.eq) && st.own && /LEVEL 1\/5/.test(st.lv) && st.can && /UNLOCK.*650 CR.*350 CR SHORT/.test(st.poor) && /RANK 1/.test(st.lock) && st.lockIc, JSON.stringify(st));

await (phone ? page.locator(P + '.item[data-id="up:orb_120"] .it-main').tap() : page.locator(P + '.item[data-id="up:orb_120"] .it-main').click()); await page.waitForTimeout(100);
const o = await ev((p) => { const c = document.querySelector(p + '.item.open'), r = c && c.getBoundingClientRect(), dk = document.getElementById('shop-go').getBoundingClientRect(); return c && { id: c.dataset.id, n: document.querySelectorAll(p + '.item.open').length, nums: c.querySelectorAll('.it-nums > div').length, txt: c.querySelector('.it-nums').textContent, pen: c.querySelectorAll('.it-pen .pn').length, btns: [...c.querySelectorAll('.btn')].filter((b) => b.getClientRects().length).length, exp: c.querySelector('.it-top').getAttribute('aria-expanded'), wide: r.width > c.parentElement.clientWidth * 0.95, seen: r.bottom <= dk.top + 2 || r.height > innerHeight * 0.6 }; }, P);
check('a tap opens it across the row: its numbers now and next, armor, and every button, clear of DEPLOY', o && o.id === 'up:orb_120' && o.n === 1 && o.nums === 4 && /DAMAGE.*›/.test(o.txt) && o.pen === 3 && o.btns === 3 && o.exp === 'true' && o.wide && o.seen, JSON.stringify(o));
await page.focus(P + '.item[data-id="own:orb_ems"] .it-top'); await page.keyboard.press('Enter');
check('the keyboard opens another, and the first one shuts', await ev((p) => [...document.querySelectorAll(p + '.item.open')].map((c) => c.dataset.id).join() === 'own:orb_ems' && document.querySelector(p + '.item[data-id="up:orb_120"] .it-top').getAttribute('aria-expanded') === 'false', P));
await ev((p) => document.querySelector(p + '.item[data-id="up:orb_120"] .btn.buy').click(), P); await page.waitForTimeout(100);
check('the price on a shut tile buys it, and the open one stays open', await ev((p) => window.__game.session.kit.owned.orb_120 === 2 && document.querySelector(p + '.item.open')?.dataset.id === 'own:orb_ems', P));

await tap('#shop-go'); await page.waitForFunction(() => !document.getElementById('b-continue').disabled, null, { timeout: 30000 });
check('the briefing lists the squad\'s stratagems with a picture and the full name', await ev(() => { const c = [...document.querySelectorAll('#b-strats .chip')]; return c.length === 16 && c.every((x) => x.querySelector('.g svg') && x.querySelector('.nm').textContent); }));
await tap('#b-continue'); await page.waitForTimeout(1500);
const h = await ev(() => { const W = [...document.querySelectorAll('#weapons .wbtn')].filter((b) => b.getClientRects().length), hit = (a, b) => a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1; const txt = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  return { n: W.length, pic: W.every((b) => b.querySelector('.wi svg')), nm: W.map((b) => b.querySelector('.n').textContent), over: W.filter((b) => { const i = b.querySelector('.wi'); if (!i.getClientRects().length) return false; const r = i.getBoundingClientRect(); return hit(r, txt(b.querySelector('.n'))) || hit(r, txt(b.querySelector('.sub'))); }).map((b) => b.textContent),
    sc: [...document.querySelectorAll('#hdrows .sc')].every((c) => c.querySelector('svg') && c.getAttribute('aria-label') && c.title) }; });
check('the weapon bar shows a picture beside each name, none on top of the words', h.n >= 5 && h.pic && h.nm.every((x) => x.length > 1 && x !== '--') && !h.over.length, JSON.stringify(h));
check('the squad\'s rows show pictures, each with its name for a screen reader', h.sc);
check('no page errors', !errs.length, errs.join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
