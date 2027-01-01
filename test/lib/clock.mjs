// The test clock: a browser test's pauses, without the waiting.
// Loaded before a test (node --import ./test/lib/clock.mjs test/ui29.mjs; test/run.mjs does it), it changes nothing in the game or
// in the test. The page gets a clock that the test can move on: waitForTimeout(900) has the game live through 900 ms, frame by
// frame (every timer, frame and CSS animation in its order), as fast as the machine can work them out. Between pauses time runs
// as usual. waitForFunction moves the clock on until what it waits for is so; its time limit is in game time.
// What plays outside the page's clock (sound, the network) stays in real time: tests of those run with run.mjs's REAL.
// Screenshots that only go to a file are skipped, unless OF_SHOTS=1.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

// ---- in the page, before any of the game's code
function pageClock() {
  if (window.__clock) return;
  const FRAME = 1000 / 60, N = { now: performance.now.bind(performance), Date, set: setTimeout.bind(window), raf: requestAnimationFrame.bind(window) };
  let skew = 0, at = null, ids = 1e6, native = 0;
  const now = () => (at === null ? N.now() + skew : at), timers = new Map(); let frames = new Map(), cur = null;
  const call = (f, a) => { try { f(...a); } catch (e) { N.set(() => { throw e; }, 0); } };     // (an error in one is the page's error, as it would be, and the rest go on)
  const due = (t) => { let b = null; for (const [id, x] of timers) if (x.at <= t && (!b || x.at < b[1].at)) b = [id, x]; return b; };
  const fire = ([id, x]) => { if (x.every === null) timers.delete(id); else x.at = Math.max(x.at + x.every, now() - x.every); if (typeof x.f === 'function') call(x.f, x.a); };
  const paint = (t) => { const q = cur = frames; frames = new Map(); for (const [id, f] of q) if (q.has(id)) call(f, [t]); cur = null; };
  // time as usual: the browser's own frames and timers, on this clock
  const wake = () => { if (native || at !== null) return; native = 1; N.set(() => { native = 0; if (at !== null) return; const t = now(); let b, n = 0; while (n++ < 500 && at === null && (b = due(t))) fire(b); if (timers.size) wake(); }, Math.max(0, Math.min(1000, Math.min(...[...timers.values()].map((x) => x.at)) - now()))); };
  const rewake = () => { if (native) { native = 0; } wake(); };
  const loop = () => { N.raf(loop); if (at === null) paint(now()); }; N.raf(loop);
  const add = (f, ms, every, a) => { const id = ++ids, d = Math.max(every ? 1 : 0, Number(ms) || 0); timers.set(id, { f, a, at: now() + d, every: every ? d : null }); rewake(); return id; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, false, a); window.setInterval = (f, ms, ...a) => add(f, ms, true, a);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (f) => { const id = ++ids; frames.set(id, f); return id; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); if (cur) cur.delete(id); };
  performance.now = now;
  const wall = () => Math.round(N.Date.now() - N.now() + now());
  window.Date = class extends N.Date { constructor(...a) { if (a.length) super(...a); else super(wall()); } static now() { return wall(); } };
  const mc = new MessageChannel(); let turn = null; mc.port1.onmessage = () => { const f = turn; turn = null; f(); };
  const breathe = () => new Promise((r) => { turn = r; mc.port2.postMessage(0); });     // (input, the network and the screen get a turn four times a second; promises do after every timer and frame)
  const css = (ms) => { for (const a of document.getAnimations()) { if (a.playState !== 'running') continue; const end = a.effect ? a.effect.getComputedTiming().endTime : 0, t = Number(a.currentTime) + ms; try { if (Number.isFinite(end) && t >= end) a.finish(); else a.currentTime = t; } catch { /* gone */ } } };
  // Of the frames a pause goes through only the last eighth of a second is put on the screen: the game draws every one, but the
  // strokes meant for a canvas on the page are dropped before that (pictures kept off the page are always drawn).
  let blind = false;
  for (const k of ['fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fill', 'stroke', 'fillText', 'strokeText', 'putImageData']) {
    const f = CanvasRenderingContext2D.prototype[k];
    CanvasRenderingContext2D.prototype[k] = function (...a) { if (blind && this.canvas.isConnected) return undefined; return f.apply(this, a); };
  }
  // What the browser does beside the page (packing and unpacking a save code) is waited for at the end of a pause.
  let busy = 0;
  for (const k of ['arrayBuffer', 'text', 'json', 'blob']) { const f = Response.prototype[k]; Response.prototype[k] = function () { busy++; return f.call(this).finally(() => { busy--; }); }; }
  const settle = () => new Promise((r) => { const t0 = N.now(), look = () => (N.now() - t0 > 2000 || (N.now() - t0 > 25 && !busy) ? r() : N.set(look, 5)); look(); });
  let lock = Promise.resolve();
  const step = async (ms, more) => {
    at = now(); const end = at + ms; let sinceCss = 0, n = 0;
    try {
      while (at < end) {
        const t = Math.min(end, at + FRAME), d = t - at; let b;
        while ((b = due(t))) { at = Math.max(at, b[1].at); fire(b); await null; }
        at = t; blind = more || end - t > 130; paint(t); blind = false; sinceCss += d;
        if (sinceCss >= 200) { css(sinceCss); sinceCss = 0; }
        if (++n % 15) await null; else await breathe();
      }
      if (sinceCss) css(sinceCss);
    } finally { skew = end - N.now(); at = null; rewake(); }
  };
  window.__clock = { step: (ms, more) => (lock = lock.then(() => step(ms, more)).then(() => (more ? undefined : settle()))) };
}

// ---- in the test
const gone = (e) => /context was destroyed|navigat|Cannot find context|Inspected target/i.test(String(e && e.message));
// the test's own clock goes along (some loop until so much time has passed)
const real = Date.now.bind(Date); let ahead = 0; Date.now = () => Math.round(real() + ahead);
async function move(page, ms, more = false) {
  const t0 = real(); let left = ms;
  while (left > 0) {
    const n = Math.min(left, 1000);
    try { if (!(await page.evaluate(([n, more]) => (window.__clock ? window.__clock.step(n, more).then(() => true) : false), [n, more || left > n]))) return wait.call(page, left); }
    catch (e) { if (!gone(e)) throw e; await page.waitForLoadState('load').catch(() => {}); }
    left -= n;
  }
  ahead += ms - (real() - t0);
}
let wait = null;
function patch(page) {
  const P = Object.getPrototypeOf(page); if (P.__clocked) return; P.__clocked = true;
  wait = P.waitForTimeout; const shot = P.screenshot;
  P.waitForTimeout = function (ms) { return move(this, ms); };
  P.waitForFunction = async function (fn, arg, opts = {}) {
    const limit = opts.timeout ?? 30000, t0 = real();
    for (let t = 0, d = 50; ; t += d, d = Math.min(200, d + 10)) {
      let v = false; try { v = await this.evaluate(fn, arg); } catch (e) { if (!gone(e)) throw e; }
      if (v) return { jsonValue: async () => v, dispose: async () => {} };
      if (t >= limit && real() - t0 > Math.min(limit, 3000)) { const e = new Error(`page.waitForFunction: Timeout ${limit}ms exceeded.`); e.name = 'TimeoutError'; throw e; }
      if (t >= limit) await new Promise((r) => setTimeout(r, 50));     // (something outside the game's clock may still be on its way)
      await move(this, d);
    }
  };
  P.screenshot = function (o = {}) { return o.path && !process.env.OF_SHOTS ? Promise.resolve(Buffer.alloc(0)) : shot.call(this, o); };
}
const launch = chromium.launch;
chromium.launch = async function (...a) {
  const browser = await launch.apply(this, a), ctxOf = browser.newContext.bind(browser), pageOf = browser.newPage.bind(browser);
  const wrap = async (ctx) => { await ctx.addInitScript(pageClock); const np = ctx.newPage.bind(ctx); ctx.newPage = async () => { const p = await np(); patch(p); return p; }; ctx.on('page', patch); return ctx; };
  browser.newContext = async (...o) => wrap(await ctxOf(...o));
  browser.newPage = async (...o) => { const p = await pageOf(...o); await p.addInitScript(pageClock); patch(p); return p; };
  return browser;
};
