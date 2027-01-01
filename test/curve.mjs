// The difficulty curve: whole missions, headless, at each level, flown by the sharp bot. An operation stays at the level picked
// (0.64), so a level is flown two ways: as an operation's first mission (a new kit), and as its sixth (what a run has bought by then).
//
//   node test/curve.mjs [levels=3,6,8,10,12,14,15,17,20] [reps=1] [workers=4]
//     OF_KIT=new | mid (default) | climb: a new kit; the sixth mission's; or, for RISING DIFFICULTY from level 3, what that run has
//     when it reaches the level, its minutes counted
//   node test/curve.mjs --campaign [level=3] [runs=4] [workers=4]     the ten chapters in order, flown on through losses, buying as it goes
//     (OF_KIT=climb: with RISING DIFFICULTY, and the bump every offer had before 0.64)
//   node test/curve.mjs --kits [missions=16]     flies three rising operations from level 3 to make test/curve-kits.json
//   OF_CFG='{"path.to.key": value}' changes CONFIG first (tuning experiments). OF_V=1 lists every mission. OF_JSON=file writes them.
//   OF_BOT=novice flies with a new player's reactions (bot.js NOVICE).
//
// Every level flies the five objectives against the three enemies once a rep (15 missions). A success is a mission the operation
// carries on from (session.js carriesOn). It is a bot: use it to compare one version with another, not to say how a level feels.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const SELF = fileURLToPath(import.meta.url), HERE = SELF.replace(/[^/\\]*$/, '');
const OBJ = ['nuke', 'evac', 'vip', 'fortress', 'op'], FAC = ['bugs', 'bots', 'squids'], BIO = ['grass', 'desert', 'ice', 'jungle', 'moon'];
const KIT = process.env.OF_KIT || 'mid', CLIMB = KIT === 'climb';
const ok = (o) => o === 'victory' || o === 'complete';

async function sim() {
  const { CONFIG: C } = await import('../js/config.js');
  const over = process.env.OF_CFG ? JSON.parse(process.env.OF_CFG) : {};
  for (const [path, v] of Object.entries(over)) { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], C)[last] = v; }
  const [{ Mission }, bot, kit, { OP_OF }, diff] = await Promise.all(['../js/sim/mission.js', '../js/sim/bot.js', '../js/data/kit.js', '../js/sim/ops.js', '../js/difficulty.js'].map((p) => import(p)));
  return { C, Mission, ...bot, ...kit, OP_OF, ...diff };
}
function fly(q, opts, kit, wallet) {
  const m = new q.Mission({ ...opts, kit, wallet, events: false, countdown: 0 }), bot = q.makeBot(process.env.OF_BOT === 'novice' ? q.NOVICE : {}), dt = 1 / q.C.world.tickHz;
  let objMin = null;
  for (let s = 0; !m.over && s < 30 * (m.limitSec + 30); s++) { q.botStep(m, bot); m.step(dt); if (objMin === null && m.objDone) objMin = +(m.t / 60).toFixed(1); }
  const r = m.result();
  return { outcome: r.outcome || 'unfinished', min: +(r.t / 60).toFixed(1), objMin, lostH: r.stats.lostH, livesLeft: r.livesLeft, kills: r.kills, boss: r.stats.bosses ? (r.stats.bossKills ? 'killed' : 'alive') : '' };
}

if (process.argv[2] === '--worker') {
  const q = await sim();
  const { STORY } = await import('../js/data/story.js');
  process.on('message', (job) => {
    if (job.camp !== undefined) {     // the campaign: run 0 on its own maps, the others on maps of their own
      const kit = q.newKit(), wallet = q.newWallet(), out = [];
      if (q.advanceAt) wallet.bal += q.advanceAt(job.level);
      let S = 0;
      for (const ch of STORY.chapters) {
        q.botShop(kit, wallet);
        const n = ch.n, P = ch.play, level = CLIMB ? q.levelAt(job.level, n) + (n > 1 ? 1 : 0) : job.level;
        const r = fly(q, { seed: P.seed + job.camp * 1009, faction: P.faction, biome: P.biome, objectives: [P.objective], sessionMinutes: CLIMB ? S : 0, missionN: n, opDone: n - 1, difficulty: level,
          ...(P.boss !== undefined ? { boss: P.boss } : {}), ...(P.jammer !== undefined ? { jammer: P.jammer } : {}) }, kit, wallet);
        S += r.min; out.push({ camp: job.camp, n, level, spent: wallet.spent, ...r });
      }
      process.send(out); return;
    }
    if (job.run !== undefined) {     // one operation from level 3, flown on through its losses, for the kits
      const kit = q.newKit(), wallet = q.newWallet(), out = [];
      let S = 0;
      for (let n = 1; n <= job.missions; n++) {
        q.botShop(kit, wallet);
        const level = q.levelAt(3, n);
        out.push({ run: job.run, n, level, S: Math.round(S), spent: wallet.spent, kit: JSON.parse(JSON.stringify(kit)), wallet: { ...wallet } });
        const r = fly(q, { seed: 2000 + job.run * 977 + n * 7919, faction: FAC[(n + job.run) % 3], biome: BIO[n % 5], sessionMinutes: S, missionN: n, difficulty: level }, kit, wallet);
        S += r.min; Object.assign(out[n - 1], { outcome: r.outcome });
      }
      process.send(out); return;
    }
    const k = job.kit, fresh = !k;
    const kit0 = q.newKit(), wal0 = q.newWallet();
    if (fresh) { wal0.bal += q.advanceAt ? q.advanceAt(job.level) : 0; q.botShop(kit0, wal0); }
    const r = fly(q, { seed: job.seed, faction: job.faction, biome: job.biome, sessionMinutes: CLIMB ? k.S : 0, missionN: fresh ? 1 : k.n, difficulty: job.level, objectives: [job.obj === 'op' ? q.OP_OF[job.faction] : job.obj] },
      fresh ? kit0 : JSON.parse(JSON.stringify(k.kit)), fresh ? wal0 : { ...k.wallet });
    delete job.kit; process.send({ ...job, ...r });
  });
  process.send('up');
} else if (process.argv[2] === '--kits') {
  const missions = Number(process.argv[3] || 18), file = process.argv[4] || HERE + 'curve-kits.json';
  const all = (await pool([0, 1, 2].map((run) => ({ run, missions })), 3)).flat().sort((a, b) => a.run - b.run || a.n - b.n);
  fs.writeFileSync(file, '[\n' + all.map((k) => JSON.stringify(k)).join(',\n') + '\n]\n');
  for (const k of all) console.log(`run ${k.run} mission ${k.n} level ${k.level}: ${k.S} min in, ${k.spent} CR spent, then ${k.outcome}`);
} else if (process.argv[2] === '--campaign') {
  const level = Number(process.argv[3] || 3), runs = Number(process.argv[4] || 4), W = Number(process.argv[5] || 4);
  const all = (await pool(Array.from({ length: runs }, (_, camp) => ({ camp, level })), W)).sort((a, b) => a[0].camp - b[0].camp);
  if (process.env.OF_JSON) fs.writeFileSync(process.env.OF_JSON, JSON.stringify(all));
  for (const run of all) console.log(`run ${run[0].camp}: ${run.filter((r) => ok(r.outcome)).length}/10 chapters   ` + run.map((r) => `${r.n}${ok(r.outcome) ? '+' : 'x'}(L${r.level} ${r.lostH}†)`).join(' '));
} else {
  const levels = (process.argv[2] || '3,6,8,10,12,14,15,17,20').split(',').map(Number), reps = Number(process.argv[3] || 1), W = Number(process.argv[4] || 4);
  const kits = KIT === 'new' ? null : JSON.parse(fs.readFileSync(HERE + 'curve-kits.json', 'utf8'));
  // the kit for a level: a run's first mission flown at it or past it, with the smallest bump an offer has (CONFIG.offers.bump: every
  // mission after the first is flown at least a level over the operation's climb); past the last mission flown, the last one's
  const kitFor = (level, i) => { if (!kits) return null; const run = kits.filter((k) => k.run === i % 3); if (!CLIMB) return run[5]; return run.find((k) => k.level + (k.n > 1 ? 1 : 0) >= level) || run[run.length - 1]; };
  const jobs = [];
  for (const level of levels) for (let rep = 0; rep < reps; rep++) FAC.forEach((faction, f) => OBJ.forEach((obj, o) => {
    const i = rep * 15 + f * 5 + o;
    jobs.push({ level, faction, obj, biome: BIO[(o + f + rep) % 5], seed: 31000 + i * 7919, kit: kitFor(level, f + o + rep) });
  }));
  const t0 = Date.now(), res = (await pool(jobs, W)).sort((a, b) => a.level - b.level || a.seed - b.seed), rows = {};
  if (process.env.OF_JSON) fs.writeFileSync(process.env.OF_JSON, JSON.stringify(res));
  if (process.env.OF_V) for (const r of res) console.log(`L${r.level} ${r.faction} ${r.obj} ${r.biome}: ${r.outcome} ${r.min} min (objective ${r.objMin ?? '-'}), ${r.lostH} lost${r.boss ? ', super heavy ' + r.boss : ''}`);
  const n = (a) => `${a.filter((r) => ok(r.outcome)).length}/${a.length}`, avg = (a, k) => (a.reduce((s, r) => s + (r[k] || 0), 0) / a.length).toFixed(1);
  for (const l of levels) {
    const a = res.filter((r) => r.level === l);
    rows['L' + l] = { won: n(a), extracted: `${a.filter((r) => r.outcome === 'victory').length}/${a.length}`, ...Object.fromEntries(FAC.map((f) => [f, n(a.filter((r) => r.faction === f))])), ...Object.fromEntries(OBJ.map((o) => [o, n(a.filter((r) => r.obj === o))])), lostH: avg(a, 'lostH'), min: avg(a, 'min') };
  }
  console.log(`(${((Date.now() - t0) / 1000).toFixed(0)}s) ${process.env.OF_CFG || ''}`);
  console.table(rows);
}

function pool(jobs, W) {
  return new Promise((resolve) => {
    const out = [], queue = jobs.slice(), total = jobs.length;
    let busy = 0;
    const next = (w) => { const job = queue.shift(); if (!job) { w.kill(); if (--busy === 0) resolve(out); return; } w.send(job); };
    for (let i = 0; i < Math.min(W, total); i++) {
      const w = fork(SELF, ['--worker']); busy++;
      w.on('message', (r) => { if (r !== 'up') { out.push(r); if (process.stderr.isTTY) process.stderr.write(`\r${out.length}/${total} `); } next(w); });
    }
  });
}
