// 0.24 in the browser: the new title screen (the view from orbit, the deployment console, the menu), the campaign's test story,
// and milestones (missions done open more of the armory, with a level bonus, a splash and SHOW ME). 0.25: they are ranks now,
// with names and a bar in the armory; everything shows, locked until your rank reaches it; four classified ones are blacked out.
//   node test/ui24.mjs [desktop|phone|land]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const mode = ['phone', 'land'].includes(process.argv[2]) ? process.argv[2] : 'desktop', touch = mode !== 'desktop';
const [W, H] = mode === 'phone' ? [390, 844] : mode === 'land' ? [844, 390] : [1400, 860];
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== undefined ? `  (${info})` : ''}`); };
const browser = await chromium.launch();
const page = await (await browser.newContext(touch ? { viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: W, height: H } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
const ev = (f, a) => page.evaluate(f, a);
const tap = async (s) => { await page.locator(s).scrollIntoViewIfNeeded(); return touch ? page.tap(s) : page.click(s); };
fs.mkdirSync(path.join(ROOT, 'test', 'shots'), { recursive: true });
const shot = (tag) => page.screenshot({ path: path.join(ROOT, 'test', 'shots', `ui24_${mode}_${tag}.png`) });
await page.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('ofs.notice', 'true'); } catch (e) { /* */ } });
await page.goto(`file://${ROOT}/dist/orbital-fury.html?skipstart`); await page.waitForTimeout(1500);

// ---------------------------------------------------------------- the title screen
const ids = ['#btn-play', '#btn-campaign', '#btn-tutorial', '#btn-settings', '#btn-credits-t', '#lnk-fb-t', '#lnk-sp-t', '#langs'];
const missing = [];
for (const q of ids) { await page.locator(q).scrollIntoViewIfNeeded(); if (!(await page.isVisible(q))) missing.push(q); }
check('(0.37) the title: the tutorial, CAMPAIGN, QUICK PLAY, settings, credits, feedback, SUPPORT and the languages', missing.length === 0, missing.join(' ') || 'all there');
const gone = await ev(() => ['callsign', 'diff-row', 'enemy-row', 'btn-names-t'].filter((id) => document.getElementById(id) && document.getElementById(id).offsetParent));
check('(0.37) ...and no callsign, difficulty, enemy or SQUAD NAMES on it: NEW OPERATION asks for those', gone.length === 0, gone.join(' '));
const order = await ev(() => [...document.querySelectorAll('.tt-menu > *')].filter((e) => !e.classList.contains('hidden')).map((e) => e.id));
check('(0.37) QUICK PLAY sits under CAMPAIGN', order.indexOf('btn-play') === order.indexOf('btn-campaign') + 1, order.join(' '));
check('(0.37) SUPPORT goes to GitHub Sponsors', /github\.com\/sponsors\/RamziesSGXR/.test(await ev(() => document.getElementById('lnk-sp-t').href)));
await ev(() => { document.getElementById('s-title').scrollTop = 0; }); await page.waitForTimeout(300);
const bg = await ev(() => { const c = document.getElementById('title-bg'), x = c.getContext('2d'); if (!c.width || getComputedStyle(c).display === 'none') return -1;
  const d = x.getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++; return lit; });
check('the view from orbit is drawn behind it', bg > 20, `${bg} lit samples`);
const boxes = await ev(() => ['.mm-logo', '.mm-sight', '.tt-menu', '.tt-langs'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { q, l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
const hit = []; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) hit.push(`${a.q}/${b.q}`); }
// (on a computer the languages sit in the empty corner beside the round sight, inside its square)
check('the name, the gunsight, the menu and the languages do not overlap', hit.filter((h) => h !== '.mm-sight/.tt-langs').length === 0, hit.join(' ') || 'clear');
// (0.65) the gunsight, and the menu called down like stratagems
const fits = await ev(() => { const s = document.getElementById('s-title'); return { scroll: s.scrollHeight - s.clientHeight, small: [...s.querySelectorAll('.tt-item:not(.hidden), .lang')].filter((b) => b.getBoundingClientRect().height < 40).map((b) => b.id || b.lang), bare: [...s.querySelectorAll('.tt-item')].filter((b) => !b.querySelector('.mm-ic svg')).map((b) => b.id), codes: [...s.querySelectorAll('.mm-go')].filter((b) => b.querySelectorAll('.mm-code svg').length < 3).map((b) => b.id) }; });
check('(0.65) the whole menu is on one screen, every entry has its icon, every way in has its arrows, all big enough to tap', fits.scroll <= 1 && !fits.small.length && !fits.bare.length && !fits.codes.length, JSON.stringify(fits));
const shotAt = await ev(() => { const r = document.getElementById('mm-sight').getBoundingClientRect(), q = Math.min(r.width, r.height) / 2; return { x: r.left + r.width / 2 + q * 0.4, y: r.top + r.height / 2 - q * 0.4 }; });
const pix = () => ev((p) => { const c = document.getElementById('title-bg'), k = c.width / innerWidth, d = c.getContext('2d').getImageData(Math.round((p.x - 8) * k), Math.round((p.y - 8) * k), Math.round(16 * k), Math.round(16 * k)).data; let hot = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 215 && d[i + 2] < 215) hot++; return hot / (d.length / 4); }, shotAt);
if (touch) await page.touchscreen.tap(shotAt.x, shotAt.y); else await page.mouse.click(shotAt.x, shotAt.y);
let hot = 0; for (let i = 0; i < 14; i++) { await page.waitForTimeout(70); hot = Math.max(hot, await pix()); }
check('(0.65) a click or a tap in the gunsight brings a shell down there', hot > 0.4, `${Math.round(hot * 100)}% fire`);
if (!touch) {
  for (const k of ['ArrowDown', 'ArrowUp', 'KeyS']) await page.keyboard.press(k);
  check('(0.65) dialling the arrows picks out the entry', await ev(() => document.getElementById('btn-campaign').classList.contains('dial') && document.getElementById('btn-play').classList.contains('dim')));
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500);
  check('(0.65) ...and the last one opens it', await page.isVisible('#s-campaign'));
  await page.click('#cp-back'); await page.waitForTimeout(300);
  await page.click('#btn-settings'); await page.waitForTimeout(200); for (const k of ['KeyS', 'KeyW', 'KeyS', 'KeyW']) await page.keyboard.press(k); await page.waitForTimeout(400);
  check('(0.65) nothing is dialled while a panel is open over the menu', !(await page.isVisible('#s-campaign')));
  await page.click('#btn-settings-close'); await page.waitForTimeout(200);
}
const wide = await ev(() => document.documentElement.scrollWidth <= innerWidth + 1);
check('nothing runs off the side', wide);
const label = await ev(() => document.getElementById('btn-campaign').textContent);
check('CAMPAIGN says it is in development', /IN DEVELOPMENT/.test(label), label);
await shot('title');

// ---------------------------------------------------------------- the campaign
await tap('#btn-campaign'); await page.waitForTimeout(500);
check('CAMPAIGN opens the test story', await page.isVisible('#s-campaign'));
const cp = await ev(() => ({ t: document.getElementById('cp-title').textContent, dev: document.querySelector('.cp-dev').textContent, ch: document.querySelectorAll('.cp-ch').length, play: document.querySelectorAll('.cp-ch .btn').length, p: document.querySelectorAll('#cp-story p').length }));
check('it has a title, a story, and a notice that it is in development (and that progress is kept)', cp.t.length > 3 && cp.p === 3 && /in development/i.test(cp.dev) && /kept on this browser/i.test(cp.dev), JSON.stringify(cp).slice(0, 160));
check('(0.53) ten chapters; only the first is open on a fresh browser', cp.ch === 10 && cp.play === 1 && (await ev(() => document.querySelectorAll('.cp-ch.locked').length)) === 9, JSON.stringify(cp).slice(0, 160));
check('(0.53) each says where it is and what it is, under its arc', (await ev(() => document.querySelectorAll('.cp-ch .cp-teach').length)) === 10 && (await ev(() => document.querySelectorAll('#cp-chs .cp-arc').length)) === 4);
const roster = await ev(() => [...document.querySelectorAll('.cp-cast li')].map((li) => li.textContent));
check('(0.27) the command roster: General Ramzies, KTL, Rudolph the Red, Neonboot and Mota, with their units', roster.length === 5 && /GENERAL RAMZIES/.test(roster[0]) && /P\.H\.A\.N\.T\.O\.M\./.test(roster[1]) && /Tibit Tigers/.test(roster[2]) && /F\.E\.A\.R\..*Science/.test(roster[3]) && /Knight of Midnight.*Defense/.test(roster[4]), roster.join(' | ').slice(0, 200));
const bg2 = await ev(() => getComputedStyle(document.getElementById('title-bg')).display);
check('the view from orbit is behind the campaign too', bg2 === 'block', bg2);
await shot('campaign');
await tap('#cp-back'); await page.waitForTimeout(400);
check('BACK goes to the title', await page.isVisible('#s-title') && !(await page.isVisible('#s-campaign')));
await tap('#btn-campaign'); await page.waitForTimeout(400);
await tap('#cp-chs .cp-ch .btn'); await page.waitForTimeout(400);     // (0.53: the first chapter, under its arc's heading)
if (await page.isVisible('#btn-notice')) { await tap('#btn-notice'); await page.waitForTimeout(250); }
check('(0.37) PLAY CHAPTER 1 asks NEW OPERATION: callsign, names and the level, no enemy (the story sets it)', await page.isVisible('#btn-lock') && await page.isVisible('#diff-row') && !(await page.isVisible('#enemy-row')) && /Chapter 1/.test(await page.textContent('#lock-sub')));
await tap('#btn-lock'); await page.waitForTimeout(500);
const st = await ev(() => JSON.stringify(window.__game.session.story));
check('the session is the story\'s', /"ch":1/.test(st), st);
await tap('#shop-go'); await page.waitForTimeout(600);
await page.waitForFunction(() => !document.getElementById('b-continue').disabled, null, { timeout: 30000 });
const inf = await ev(() => { const i = window.__game.info; return { f: i.faction, b: i.biome, s: i.seed, o: (i.ovObj || []).join() }; });
check('(0.53) chapter 1 is its own mission: Terminids on the dunes, the E-710 pumps', inf.f === 'bugs' && inf.b === 'desert' && inf.s === 7301 && inf.o === 'oil', JSON.stringify(inf));
await tap('#b-continue'); await page.waitForTimeout(1500);
const obj = await ev(() => window.__game.mission.objectives.map((o) => o.type).join());
check('and it is flown', /oil/.test(obj), obj);
// (0.27) the chapter's briefing: a cinematic over the planet, the cast a line at a time, the game waiting under it
const br = await ev(() => ({ on: !document.getElementById('cine').classList.contains('hidden'), head: document.querySelector('#cine .cine-head').textContent, t: window.__game.mission.t, op: window.__game.info.op }));
check('(0.27) the chapter opens with its briefing, and the game waits under it', br.on && /BRIEFING/.test(br.head) && /OPERATION SWEET LIBERTY · CHAPTER 1: THE FUEL LINE/.test(br.head) && br.t === 0 && /Sweet Liberty: THE FUEL LINE/.test(br.op), JSON.stringify(br));
await page.waitForTimeout(2500);
const say = await ev(() => ({ who: (document.querySelector('#cine-text .who') || {}).textContent, line: (document.querySelector('#cine-text .line') || {}).textContent }));
check('(0.27) the General speaks first, his name over his line', say.who === 'GENERAL RAMZIES' && /General Ramzies/.test(say.line || ''), JSON.stringify(say));
await shot('briefing');
await tap('#cine-skip'); await page.waitForTimeout(900);
check('(0.27) SKIP ends it and the mission runs', await ev(() => document.getElementById('cine').classList.contains('hidden')) && await ev(() => { const m = window.__game.mission; for (let i = 0; i < 30; i++) m.step(1 / 30); return m.t > 0.5; }));


// ---------------------------------------------------------------- milestones
// (0.27) the chapter's debrief when it ends, then the screen with the after action report
await ev(() => window.__game.mission.finish('victory'));
await page.waitForFunction(() => !document.getElementById('cine').classList.contains('hidden') || document.getElementById('s-debrief').classList.contains('on'), null, { timeout: 15000 }); await page.waitForTimeout(300);
const db = await ev(() => ({ on: !document.getElementById('cine').classList.contains('hidden'), head: document.querySelector('#cine .cine-head').textContent, deb: document.getElementById('s-debrief').classList.contains('on') }));
check('(0.27) a chapter ends with its debrief, before the debrief screen', db.on && /DEBRIEF/.test(db.head) && !db.deb, JSON.stringify(db));
await tap('#cine-skip'); await page.waitForFunction(() => document.getElementById('s-debrief').classList.contains('on'), null, { timeout: 8000 });
await page.waitForTimeout(600);
const aar = await page.inputValue('#d-text');
check('(0.27) the debrief screen has the after action report (0.50.1: COPY SCORE), the chapter in it', /^\*\*ORBITAL FURY · AFTER ACTION REPORT\*\*/.test(aar) && /chapter 1 of 10/.test(aar) && /> RAMZIES:/.test(aar) && /COPY SCORE/.test(await page.textContent('#btn-copy-d')), aar.split('\n').slice(0, 3).join(' / '));
// (0.37) the chapter cleared is kept on this browser, with the run as it stood; the campaign run goes on in its own save
const prog = await ev(() => ({ c: JSON.parse(localStorage.getItem('ofs.campaign') || 'null'), run: JSON.parse(localStorage.getItem('ofs.campRun') || 'null'), quick: localStorage.getItem('ofs.session') }));
check('(0.37) clearing chapter 1 saves it: cleared, with the run as it stood, kept apart from QUICK PLAY', prog.c && prog.c.done.join() === '1' && prog.c.ck['1'] && prog.c.ck['1'].missions.length === 1 && prog.run && prog.run.story && !prog.quick, JSON.stringify({ done: prog.c && prog.c.done, run: !!prog.run, quick: !!prog.quick }));
// the rest is a normal session
await ev(() => { window.__game.session.story = null; });
const win = async () => {
  await ev(() => window.__game.mission.finish('victory'));
  await page.waitForFunction(() => document.getElementById('s-debrief').classList.contains('on'), null, { timeout: 30000 });
  await page.waitForTimeout(600);
};
let sp = await ev(() => { const b = document.getElementById('ms-splash'); return b.hidden ? null : { k: document.getElementById('ms-k').textContent, bonus: document.getElementById('ms-bonus').textContent, list: [...document.querySelectorAll('#ms-list li')].map((l) => l.textContent) }; });
check('the first mission done splashes rank 1, with its name, a level bonus and (0.31) the next mission\'s level', sp && /RANK 1: Certified Patriot/.test(sp.k) && /\+400 CR/.test(sp.bonus) && /NEXT MISSION AT LEVEL \d+/.test(sp.bonus), JSON.stringify(sp));
check('and lists what is new in the armory', sp && sp.list.length >= 5 && sp.list.some((n) => /Gas/i.test(n)), sp ? sp.list.join(', ') : '');
await shot('splash1');
await tap('#ms-later'); await page.waitForTimeout(300);
check('LATER puts it away and leaves the debrief', await ev(() => document.getElementById('ms-splash').hidden) && await page.isVisible('#s-debrief'));
await tap('#btn-continue'); await page.waitForTimeout(700);
await page.evaluate(() => { for (let k = 0; k < 2; k++) { const c = document.querySelector('#s-next.on .nx-c'); if (c) c.click(); } }); await page.waitForTimeout(250);     // (0.51) MISSION COMPLETE: a commendation, then the next mission
const arm = await ev(() => { const h = [...document.querySelectorAll('#shop-root .item')].find((x) => /^Pelican Fleet/.test(x.querySelector('.it-name').textContent));     // (0.39: the Hangar is open; its Pelican Fleet is what waits for rank 2)
  return { ms: (document.querySelector('#shop-root .rankbar') || {}).textContent || '', fill: parseFloat((document.querySelector('#shop-root .rb-fill') || { style: {} }).style.width) || 0,
    hangar: h ? { lock: h.classList.contains('ranklock'), btn: h.querySelector('.btn.buy').textContent, dis: h.querySelector('.btn.buy').disabled } : null, fresh: document.querySelectorAll('#shop-root .item.fresh').length,
    cls: [...document.querySelectorAll('#shop-root .tabpane[data-tab="classified"] .item')].map((x) => ({ red: x.classList.contains('redacted'), bars: !!x.querySelector('.bars'), txt: x.textContent })) }; });
check('(0.25) the armory shows your rank, its name and a bar to the next one', /RANK 1/.test(arm.ms) && /Certified Patriot/.test(arm.ms) && /rank 2, Liber-Tea Sommelier, at 2 missions/.test(arm.ms) && arm.fill > 11 && arm.fill < 23, `${arm.ms.replace(/\s+/g, ' ').slice(0, 160)} | fill ${arm.fill}%`);
check('(0.25; 0.39 the Pelican Fleet) the Hangar\'s Pelican Fleet shows at rank 1, but locked: it needs rank 2', arm.hangar && arm.hangar.lock && arm.hangar.dis && /RANK 2/.test(arm.hangar.btn), JSON.stringify(arm.hangar));
check('(0.25) CLASSIFIED shows four blacked-out stratagems, their names not given away', arm.cls.length === 4 && arm.cls.every((c) => c.red && c.bars && !/Storm|Squadron|Lance|Final/.test(c.txt) && /rank [6-9]/i.test(c.txt)), arm.cls.map((c) => c.txt.slice(0, 50)).join(' | '));
check('what milestone 1 brought is marked NEW', arm.fresh >= 3, `${arm.fresh} new`);
// (0.40.1: a rank every mission) the second mission is flown
await tap('#shop-go'); await page.waitForTimeout(600);
await page.waitForFunction(() => !document.getElementById('b-continue').disabled, null, { timeout: 30000 });
await tap('#b-continue'); await page.waitForTimeout(1500);
const bal0 = await ev(() => window.__game.session.wallet.bal);
await win();
sp = await ev(() => { const b = document.getElementById('ms-splash'); return b.hidden ? null : { k: document.getElementById('ms-k').textContent, list: [...document.querySelectorAll('#ms-list li')].map((l) => l.textContent) }; });
const bal1 = await ev(() => window.__game.session.wallet.bal);
check('two missions done: rank 2, with the Pelican Fleet', sp && /RANK 2: Liber-Tea Sommelier/.test(sp.k) && sp.list.some((n) => /Pelican Fleet/.test(n)), JSON.stringify(sp));
check('the level bonus is paid', bal1 - bal0 >= 600, `${bal0} → ${bal1}`);
await shot('splash2');
await tap('#ms-show'); await page.waitForTimeout(900);
await page.evaluate(() => { for (let k = 0; k < 2; k++) { const c = document.querySelector('#s-next.on .nx-c'); if (c) c.click(); } }); await page.waitForTimeout(900);     // (0.51) MISSION COMPLETE's picks first
const shown = await ev(() => ({ scr: document.getElementById('s-shop').classList.contains('on'), tab: (document.querySelector('.shop-tabs .tab.on') || {}).dataset?.tab, pulse: [...document.querySelectorAll('.tabpane.on .item.fresh.pulse .it-name')].map((n) => n.textContent.slice(0, 20)) }));
check('SHOW ME opens the armory (0.51: after MISSION COMPLETE) on the tab with the new things, and they pulse', shown.scr && shown.pulse.length > 0, JSON.stringify(shown));
await shot('showme');
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
