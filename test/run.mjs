// Runs the tests, several at a time, and says which failed and how long each took.
//   node test/run.mjs patch            for an everyday patch: what the files you changed can break (see AREAS), and a short core
//   node test/run.mjs full             for a big release: everything, in every screen size
//   node test/run.mjs enemies troops   one or more areas (the names are in AREAS below)
//   node test/run.mjs ui29 r66 ui43:phone  these tests (a screen size after the colon)
//   node test/run.mjs failed           what failed the last time
// Options: --since REF (patch: changed since then; main as it was when you branched if left out), --jobs N, --list (only says what
// would run), --real (the screen tests in real time, pauses and all).
// The screen tests run in the test clock (test/lib/clock.mjs): a pause has the game live through it as fast as it can be worked out.
// Any test still runs by itself, in real time: node test/ui29.mjs desktop
// Needs: npm run bundle. The output of each test, and last.json with the times, go to test/shots/run.
// How hard the game is, is measured, not tested: curve, difficulty, idle and strats print numbers for a person to read.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'shots', 'run'), LAST = path.join(OUT, 'last.json');

// The screen sizes a test takes beyond its usual one (the first is the one a patch uses).
const SIZES = {
  touch: ['portrait', 'landscape'], surface: ['tablet', 'laptop'], ui42: ['port', 'land'], ui22: ['desktop', 'phone', 'port'],
  r5: ['desktop', 'portrait'], operation: ['desktop', 'portrait'],
};
for (const n of ['ui24', 'ui25', 'ui36', 'ui41', 'ui5312']) SIZES[n] = ['desktop', 'phone', 'land'];
for (const n of ['ui44', 'ui45', 'ui50', 'ui51']) SIZES[n] = ['desktop', 'portrait'];
for (const n of ['music', 'ui8', 'ui9', 'ui11', 'ui12', 'ui13', 'ui15', 'ui17', 'ui18', 'ui19', 'ui195', 'ui23', 'ui29', 'ui37', 'ui38', 'ui39', 'ui46', 'ui47', 'ui534', 'ui61', 'ui612', 'ui628', 'ui65']) SIZES[n] = ['desktop', 'phone'];
// What each test protects, by area, and the files of the game that belong to the area. Every test is in at least one.
const AREAS = {
  squad: { what: 'the Helldivers: their kit, plan, calls and lives', tests: 'r6 r8 r12 r23 r26 r38 r40 r47 r534 r532 r537 r6215 r6217 ui195 ui8', files: 'sim/squad sim/helldiver sim/planner sim/safety sim/supply sim/cover data/names' },
  stratagems: { what: 'every stratagem, the ship gun and the UAV', tests: 'frv r21 r23 r25 r532 r58 r65 r67 r6213 ui23 ui625', files: 'sim/strat sim/player sim/packs sim/weapons sim/gun sim/combat data/strat data/arsenal' },
  enemies: { what: 'the enemy: who comes, how they move and fight, their buildings and giants', tests: 'r7 r9 r16 r31 r49 r54 r541 r55 r551 r56 r57 r58 r622 r6221 r6223 r6224 r6225 r64 r68 r69 foes groupings', files: 'sim/enemies sim/director sim/roster sim/reinforce sim/boss sim/mother sim/patrols sim/spawners sim/structures sim/eturret sim/combat data/roster render/foes render/roster' },
  troops: { what: 'SEAF: drops, orders, buildings and work sites', tests: 'r12 r15 r16 r17 r21 r28 r36 r39 r46 r47 r50 r52 r5311 r6213 r623 r628 ui195 ui22 ui25 ui36 ui39 ui47 ui531 ui534 ui581 ui63', files: 'sim/seaf sim/posts sim/defenders sim/sites render/posts render/squads render/sites' },
  missions: { what: 'maps, objectives, side missions, extraction', tests: 'r7 r10 r13 r18 r37 r53 r537 r539 r68 r6216', files: 'sim/mission sim/objectives sim/ops sim/sides sim/extract sim/pois sim/ao sim/civilians sim/alert' },
  ground: { what: 'terrain, water, solid things', tests: 'terrain r62 r6217 r628 r629 r58', files: 'sim/terrain sim/solids sim/scenery util/' },
  difficulty: { what: 'the levels, and that they stay put', tests: 'r11 r19 r48 r66 r51 r6221 ui11', files: 'js/difficulty sim/alert data/perks' },
  operation: { what: 'a run from first drop to final screen: saves, ranks, pay, offers', tests: 'operation r13 r25 r50 r51 r629 r5312 ui11 ui13 ui37 ui41 ui44 ui45 ui46 ui51 ui5312 ui53', files: 'js/session data/kit data/perks' },
  store: { what: 'the armory', tests: 'icons r21 r25 r50 ui15 ui50 ui539 ui61 ui65', files: 'js/icons data/kit data/tabs' },
  menus: { what: 'the title, settings, keys, feedback', tests: 'ui17 ui18 ui24 ui501 ui535 ui628 ui42', files: 'render/titlebg js/titlemenu js/keys' },
  hud: { what: 'the screen in a mission, by mouse and by finger', tests: 'touch surface ios r5 ui8 ui9 ui12 ui17 ui18 ui20 ui22 ui42 ui54 ui581 ui624 ui625 ui63 ui64', files: 'js/input js/keys' },
  picture: { what: 'how the field is drawn', tests: 'r621 foes ui23 ui38 ui535 ui612 ui614', files: 'render/' },
  sound: { what: 'music, effects, the field\'s own sound', tests: 'music ui29 r6210 ui6210', files: 'js/audio js/music js/soundscape data/tracks' },
  story: { what: 'the tutorial and the campaign', tests: 'r19 r27 r53 ui19 ui24 ui25 ui37 ui53', files: 'js/campaign js/tutorial data/story sim/laststand render/cinema sim/chatter' },
  text: { what: 'every line in every language', tests: 'i18n', files: 'js/lang js/i18n data/tips' },
  online: { what: 'the Discord feed, Twitch, playing offline', tests: 'ui43 r6222 ui6222 ui6226 ui628', files: 'js/feed js/twitch js/chatplay sim/chat sw.js' },
  faults: { what: 'a broken part does not stop the game', tests: 'ui622 ui623 r623', files: '' },
};
for (const a of Object.values(AREAS)) { a.tests = a.tests.split(' '); a.files = a.files.split(' ').filter(Boolean); }
// Run with every patch, whatever it changed.
const CORE = ['icons', 'i18n', 'r13', 'r66', 'r532', 'r5312', 'ui12', 'ui51', 'ui64', 'ui65'];
// Files that reach every screen, or every rule.
const ALL_UI = /^(index\.html|css\/|js\/(main|ui)\.js|js\/render\/(renderer|view)\.js)/, ALL_RULES = /^js\/config\.js/;
// The long ones: a patch runs them only for their own area.
const LONG = new Set(['r7', 'r9', 'r10', 'r11', 'r16', 'r18', 'r6', 'r62', 'r67', 'r8', 'r628', 'terrain', 'groupings', 'ui19', 'ui20', 'operation', 'ios', 'surface']);
// Parts that run side by side.
const PARTS = { r67: ['lists', 'squad-0-4', 'squad-1-4', 'squad-2-4', 'squad-3-4', 'gunner-0-4', 'gunner-1-4', 'gunner-2-4', 'gunner-3-4', 'weapons', 'packs', 'rides'] };
// They say what they measure, and never fail.
const TOOLS = new Set(['curve', 'difficulty', 'idle', 'strats', 'run']);
// These time the game itself: one at a time, with nothing else running.
const ALONE = new Set(['r57']);
// Sound plays outside the page's clock: these stay in real time.
const REAL = new Set(['music', 'ui29', 'ui6210']);

const argv = process.argv.slice(2), flag = (n) => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
const value = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : argv.splice(i, 2)[1]; };
const real = flag('--real'), list = flag('--list'), since = value('--since', ''), nJobs = Math.max(1, Number(value('--jobs', os.cpus().length)));

const names = fs.readdirSync(HERE).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).sort();
const browser = new Set(names.filter((n) => n !== 'run' && /require\('playwright'\)/.test(fs.readFileSync(path.join(HERE, n + '.mjs'), 'utf8'))));
const job = (name, size) => ({ id: size ? `${name}:${size}` : name, name, ui: browser.has(name), args: size ? String(size).split('-') : [] });
const sized = (n, all) => (PARTS[n] ? PARTS[n].map((p) => job(n, p)) : SIZES[n] ? (all ? SIZES[n] : SIZES[n].slice(0, 1)).map((s) => job(n, s)) : [job(n)]);
const tests = names.filter((n) => !TOOLS.has(n)), inArea = new Set(Object.values(AREAS).flatMap((a) => a.tests));
for (const n of tests) if (!inArea.has(n)) { console.error(`test/${n}.mjs is in no area: say in AREAS (test/run.mjs) what it protects`); process.exit(2); }
for (const n of inArea) if (!names.includes(n)) { console.error(`AREAS names a test that is not there: ${n}`); process.exit(2); }

function patch() {
  const git = (c) => execSync('git ' + c, { cwd: path.join(HERE, '..'), encoding: 'utf8' });
  const from = since || git('merge-base HEAD origin/main').trim(), changed = [...new Set((git(`diff --name-only ${from}`) + git('ls-files --others --exclude-standard')).split('\n').filter(Boolean))];
  const run = new Set(CORE), areas = [];
  for (const [k, a] of Object.entries(AREAS)) if (changed.some((f) => a.files.some((x) => f === x || f.startsWith('js/' + x) || f.startsWith(x)))) { areas.push(k); a.tests.forEach((n) => run.add(n)); }
  if (changed.some((f) => ALL_UI.test(f))) { areas.push('every screen'); tests.filter((n) => browser.has(n) && !LONG.has(n)).forEach((n) => run.add(n)); }
  if (changed.some((f) => ALL_RULES.test(f))) { areas.push('every rule'); tests.filter((n) => !browser.has(n) && !LONG.has(n)).forEach((n) => run.add(n)); }
  for (const f of changed) { const n = (f.match(/^test\/(\w+)\.mjs$/) || [])[1]; if (n && tests.includes(n)) run.add(n); }
  console.log(`${changed.length} files changed: ${areas.join(', ') || 'no area of the game'}, and the core\n`);
  return [...run].flatMap((n) => sized(n, false));
}
const SETS = { patch, full: () => tests.flatMap((n) => sized(n, true)), failed: () => JSON.parse(fs.readFileSync(LAST, 'utf8')).filter((r) => !r.ok).map((r) => job(...r.id.split(':'))) };
for (const [k, a] of Object.entries(AREAS)) SETS[k] = () => a.tests.flatMap((n) => sized(n, true));
const ids = new Set(), jobs = (argv.length ? argv : ['patch']).flatMap((a) => {
  if (SETS[a]) return SETS[a]();
  const [n, s] = a.split(':');
  if (!names.includes(n)) { console.error(`No such test or area: ${a}\nAreas: ${Object.entries(AREAS).map(([k, x]) => `${k} (${x.what})`).join('\n       ')}`); process.exit(2); }
  return s ? [job(n, s)] : sized(n, true);
}).filter((j) => !ids.has(j.id) && ids.add(j.id));
if (list) { console.log(jobs.map((j) => j.id).join('\n')); process.exit(0); }

fs.mkdirSync(OUT, { recursive: true });
// the longest first, by the last times known, so that none is left running on its own at the end
const TIMES = path.join(OUT, real ? 'times-real.json' : 'times.json');
let times = {}; try { times = JSON.parse(fs.readFileSync(TIMES, 'utf8')); } catch { /* the first run */ }
const run = (j) => new Promise((done) => {
  const t0 = Date.now(), pre = j.ui && !real && !REAL.has(j.name) ? ['--import', pathToFileURL(path.join(HERE, 'lib', 'clock.mjs')).href] : [];
  const p = spawn(process.execPath, [...pre, path.join(HERE, j.name + '.mjs'), ...j.args], { cwd: path.join(HERE, '..'), env: process.env });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  let late = false; const kill = setTimeout(() => { late = true; p.kill('SIGKILL'); }, 600e3);
  p.on('close', (code) => {
    clearTimeout(kill);
    const r = { id: j.id, s: +((Date.now() - t0) / 1000).toFixed(1), passed: (out.match(/^\s*(PASS|ok)\b/gm) || []).length, bad: out.split('\n').filter((l) => /^\s*FAIL\b/.test(l)), ok: false };
    r.ok = code === 0 && !r.bad.length && !late; if (!r.ok && !r.bad.length) r.bad = [late ? 'stopped: it ran too long' : out.trim().split('\n').slice(-6).join('\n      ')];
    times[j.id] = r.s; fs.writeFileSync(path.join(OUT, j.id.replace(':', '-') + '.log'), out);
    console.log(`${r.ok ? 'ok    ' : 'FAILED'}  ${r.id.padEnd(18)} ${r.s.toFixed(1).padStart(6)} s`); if (!r.ok) for (const b of r.bad) console.log('      ' + b);
    done(r);
  });
});
const t0 = Date.now(), res = [], alone = jobs.filter((j) => ALONE.has(j.name)), many = jobs.filter((j) => !alone.includes(j)).sort((a, b) => (times[b.id] ?? 1e9) - (times[a.id] ?? 1e9));
await Promise.all(Array.from({ length: nJobs }, async () => { while (many.length) res.push(await run(many.shift())); }));
for (const j of alone) res.push(await run(j));
fs.writeFileSync(TIMES, JSON.stringify(times)); fs.writeFileSync(LAST, JSON.stringify(res));
const bad = res.filter((r) => !r.ok);
console.log(`\n${res.length - bad.length} of ${res.length} passed, ${res.reduce((a, r) => a + r.passed, 0)} checks, in ${((Date.now() - t0) / 60000).toFixed(1)} minutes (${(res.reduce((a, r) => a + r.s, 0) / 60).toFixed(1)} one after another)`);
if (bad.length) console.log('Failed: ' + bad.map((r) => r.id).join(' ') + '\nAgain, only these: node test/run.mjs failed');
process.exit(bad.length ? 1 : 0);
