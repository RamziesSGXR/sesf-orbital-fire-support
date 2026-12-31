// 0.64 in the browser: the soundtrack (js/music.js). Every track is there and credited; the website downloads none before the first
// click and one at a time after it; the menu's track plays and goes round; a mission starts quiet, a fight brings in the enemy's own
// track and its end the quiet one; a boss, a win and a loss have theirs; Ambient stays quiet; Off and mute stop it; the pause
// lowers it; it is levelled against the effects; and the one-file game plays it too.
// Run: node test/music.mjs desktop|phone   (needs: npm run bundle)
import { createRequire } from 'node:module';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { TRACKS } from '../js/data/tracks.js';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const phone = process.argv[2] === 'phone';
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== undefined ? `  (${info})` : ''}`); };

for (const [k, tr] of Object.entries(TRACKS)) check(`${k}: ${tr.title} is in music/`, fs.existsSync(path.join(ROOT, 'music', tr.file)));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch();
const open = async (url) => {
  const ctx = await browser.newContext({ ...(phone ? devices['Pixel 7'] : { viewport: { width: 1366, height: 768 } }), serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.got = [];
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  page.on('request', (q) => { if (/\.mp3/.test(q.url())) page.got.push(path.basename(q.url())); });
  await page.addInitScript(() => { try { localStorage.setItem('ofs.notice', 'true'); } catch { /* fine */ } });
  await page.goto(url); await page.waitForTimeout(1200);
  return page;
};
const info = (page) => page.evaluate(() => { const m = window.__game.music, d = m.deck; return { cue: m.cueName, t: d ? d.el.currentTime : 0, playing: !!d && !d.el.paused, v: d ? d.v : 0, out: m.out, g: d && d.g ? d.g.gain.value : null, el: d ? d.el.volume : 0 }; });
const cueIs = (page, cue) => page.waitForFunction((c) => { const m = window.__game.music; return m.cueName === c && !m.deck.el.paused && m.deck.el.currentTime > 0; }, cue, { timeout: 8000 }).then(() => true, () => false);

// ---------------------------------------------------------------- the website
{
  const page = await open(`http://127.0.0.1:${srv.address().port}/index.html`);
  check('nothing is downloaded before the first click', page.got.length === 0, page.got.join(' '));
  await page.mouse.click(5, 5);
  check('the first click brings in the menu\'s track', await cueIs(page, 'menu'));
  await page.waitForTimeout(3000);
  const a = await info(page);
  check('it fades in and is heard through the music bus', a.playing && a.v === 1 && a.g > 0.1, JSON.stringify(a));
  check('only that one was downloaded', page.got.join() === TRACKS.menu.file, page.got.join(' '));
  await page.evaluate(() => { const m = window.__game.music; m.deck.el.currentTime = m.deck.el.duration - 2; });
  await page.waitForTimeout(700);
  const b = await info(page);
  check('it goes round again before it runs out', b.playing && b.cue === 'menu' && b.t < 5, JSON.stringify(b));

  // The mission's side of it, with the game's own frame held off so the moments can be set here.
  await page.evaluate(() => {
    const m = window.__game.music, up = m.update.bind(m); m.update = () => {};
    window.__go = (sec, scene, heat, o) => { for (let i = 0; i < sec * 10; i++) up(0.1, scene, heat, o); };
    window.__run = {};
    clearInterval(window.__tick); window.__now = ['menu', 0, {}]; window.__tick = setInterval(() => up(0.05, ...window.__now), 50);
    window.__set = (scene, heat, faction, mood) => { window.__now = [scene, heat, { run: window.__run, faction, mood }]; };
  });
  const set = (...a) => page.evaluate((a) => window.__set(...a), a), go = (sec) => page.evaluate((sec) => window.__go(sec, ...window.__now), sec);
  await set('play', 0, 'bugs'); check('a mission starts on the quiet track', await cueIs(page, 'calm'));
  await page.waitForTimeout(3000); check('the fight\'s track is fetched ahead', page.got.includes(TRACKS.bugs.file), page.got.join(' '));
  await set('play', 1, 'bugs'); check('a fight brings in the enemy\'s own', await cueIs(page, 'bugs'));
  await set('play', 0, 'bugs'); await go(8); check('a lull doesn\'t end it', (await info(page)).cue === 'bugs');
  await go(40); check('quiet for longer does', await cueIs(page, 'calm'));
  for (const f of ['bots', 'squids']) { await set('play', 1, f); await go(3); check(`${f} have theirs`, await cueIs(page, f)); }
  await set('play', 0, 'gun'); check('a boss has its own, straight away', await cueIs(page, 'gun'));
  await set('pause', 0, 'gun'); await go(2); { const p = await info(page); check('the pause lowers it', p.cue === 'gun' && Math.abs(p.out - 0.6) < 0.01, p.out); }
  await set('end', 0, 'gun', 'win'); check('a win', await cueIs(page, 'win'));
  await set('end', 0, 'gun', 'lose'); check('a loss', await cueIs(page, 'lose'));
  // Levelling: a steady noise stands in for the effects, so there is a known level to go by.
  await set('play', 1, 'squids'); await go(3); await cueIs(page, 'squids');
  await page.evaluate(() => {
    const a = window.__game.audio, c = a.ctx, src = c.createBufferSource(), g = c.createGain(); a.humStop();
    src.buffer = a.noiseBuf; src.loop = true; g.gain.value = 0.06; src.connect(g); g.connect(a.sfxBus); src.start(); window.__noise = g;
    const ear = c.createAnalyser(); ear.fftSize = 2048; a.musLev.connect(ear); const f = new Float32Array(2048);
    const read = (e) => { e.getFloatTimeDomainData(f); let s = 0; for (const v of f) s += v * v; return s / 2048; };
    window.__hear = (sec) => new Promise((ok) => { let m = 0, x = 0, n = 0; const t = setInterval(() => { m += read(ear); x += read(a.sfxEar); if (++n >= sec * 20) { clearInterval(t); ok({ music: 10 * Math.log10(m / n + 1e-10), fx: 10 * Math.log10(x / n + 1e-10), mul: 20 * Math.log10(a.lev.mul) }); } }, 50); });
  });
  await page.waitForTimeout(6000);
  const say = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
  const l1 = await page.evaluate(() => window.__hear(4)); check('the music settles a little under the effects', l1.fx - l1.music > 2 && l1.fx - l1.music < 9, say(l1));
  await page.evaluate(() => { window.__noise.gain.value = 0.6; }); await page.waitForTimeout(350);
  const l2 = await page.evaluate(() => window.__hear(0.3)); check('a blast makes it dip', l1.mul - l2.mul > 4, say(l2));
  check('and the blast itself is held back (20 dB louder in, less out)', l2.fx - l1.fx > 5 && l2.fx - l1.fx < 14, (l2.fx - l1.fx).toFixed(1));
  await page.evaluate(() => { window.__noise.gain.value = 0.06; }); await page.waitForTimeout(7000);
  const l3 = await page.evaluate(() => window.__hear(2)); check('then it comes back', Math.abs(l3.mul - l1.mul) < 5 && l3.mul > l2.mul + 2, say(l3));
  await page.evaluate(() => { const a = window.__game.audio; a.set(0.6, false, 0.25, 1); }); await page.waitForTimeout(3000);
  const l4 = await page.evaluate(() => window.__hear(4)); check('the music slider still counts: half is quieter', l1.music - l4.music > 3, say(l4));
  await page.evaluate(() => { window.__noise.disconnect(); window.__game.audio.set(0.6, false, 0.5, 1); });
  await page.evaluate(() => { window.__run = {}; window.__game.music.setStyle('ambient'); });
  await set('play', 1, 'bugs'); await cueIs(page, 'calm'); await go(6); check('Ambient stays quiet in a fight', (await info(page)).cue === 'calm');
  await page.evaluate(() => window.__game.music.setStyle('off')); await go(2); check('Off stops it', !(await info(page)).playing);
  await page.evaluate(() => { window.__game.music.setStyle('dynamic'); window.__game.audio.set(0.6, true); }); await go(2); check('so does mute', !(await info(page)).playing);
  await page.evaluate(() => { window.__game.audio.set(0.6, false); }); check('and it comes back', await cueIs(page, 'bugs'));
  await page.evaluate(() => document.getElementById('btn-credits-t').click()); await page.waitForTimeout(300);
  const cr = await page.textContent('.cr-music');
  check('the credits name the composer, every track and the licence', /Scott Buckley/.test(cr) && /CC BY 4\.0/.test(cr) && Object.values(TRACKS).every((tr) => cr.includes(tr.title)), cr);
  await page.close();
}
// ---------------------------------------------------------------- with the music off from the start
{
  const page = await open('about:blank');
  await page.addInitScript(() => localStorage.setItem('ofs.settings', JSON.stringify({ musicStyle: 'off' })));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await page.waitForTimeout(800);
  await page.mouse.click(5, 5); await page.waitForTimeout(1200);
  check('with the music off nothing is downloaded', page.got.length === 0, page.got.join(' '));
  await page.close();
}
// ---------------------------------------------------------------- the one-file game
{
  const page = await open(`file://${ROOT}/dist/orbital-fury.html`);
  await page.mouse.click(5, 5); const ok = await cueIs(page, 'menu'); await page.waitForTimeout(3000);
  const a = await info(page); check('the offline file plays it, at the volume set', ok && a.g === null && a.el > 0.05 && a.el < 0.5, JSON.stringify(a));
  await page.close();
}
await browser.close(); srv.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
