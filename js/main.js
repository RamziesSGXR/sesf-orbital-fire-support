// Entry point: state machine (title -> armory -> briefing -> mission -> debrief -> armory ... -> final), fixed-step loop, wiring.
import { CONFIG as C } from './config.js';
import { COMMS } from './data/data.js';
import { Mission } from './sim/mission.js';
import { STRAT_IDS } from './data/strat.js';
import { buy, equip, unequip, loadoutIds, tierFor, tierItems, TIER_MAX, shopItems, payToward, mixOpen } from './data/kit.js';
import { makeBot, botStep, botShop } from './sim/bot.js';
import { Renderer } from './render/renderer.js';
import { buildTerrain } from './render/terrain.js';
import { Input } from './input.js';
import { setKey, resetKeys, isDefault, onKeysChange, label as keyLabel, canBind, keyLabel as codeLabel } from './keys.js';
import { Audio } from './audio.js';
import { TwitchChat } from './twitch.js';
import { ChatPlay } from './chatplay.js';
import { CHAT_HELP } from './sim/chat.js';
import { soundSources, resetScape } from './soundscape.js';
import { Music } from './music.js';
import { musicCredits } from './data/tracks.js';
import * as S from './session.js';
import { startTitleBg, titleAim, titleFire, titleLayout } from './render/titlebg.js';
import { setupMenu } from './titlemenu.js';
import { STORY, CAST, chapterFor } from './data/story.js';
import { castLines, CastRadio, RadioLog, aarMission, aarSession, aarStand } from './campaign.js';
import { feedEnd, feedOn, feedFeedback, feedbackCan, FB_MAX } from './feed.js';
import { rollPerks, addPerk, perkRoom } from './data/perks.js';
import * as UI from './ui.js';
import { sunAt, todName, todClock } from './render/sky.js';
import { acceptSupply, declineSupply, fillSupply, launchSupply, supplyFilling } from './sim/supply.js';
import { hbFilling, tapHellbomb } from './sim/ops.js';
const handsBusy = (m) => !!m && (supplyFilling(m) || hbFilling(m));     // the supply loader or the Hellbomb is open
import { t, tEn, setLang, getLang, applyDom, startLang } from './i18n.js';
import { clampLevel, LEVELS, levelName, TOP } from './difficulty.js';
import { answerTime } from './sim/planner.js';
import { spawnGroup } from './sim/director.js';
import { makePost, foxholeSlots, turns, wirePlan, chains, chainPlan, planChain, INSIDE } from './sim/posts.js';
import { addJammer } from './sim/sides.js';
import { squadCentres, targetSquads } from './sim/seaf.js';
import { fireSlot, refreshAim } from './sim/player.js';
import { LAST_STAND } from './sim/laststand.js';
import { Tutorial } from './tutorial.js';
import { Cinema } from './render/cinema.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEBUG = qs.has('debug');
const FAST = Math.max(1, Math.min(20, Number(qs.get('fast')) || 1));
const BOT = qs.has('bot');
const SMIN = qs.has('smin') ? Math.max(0, Number(qs.get('smin')) || 0) : null;   // ?smin=80 starts as if 80 minutes into a session (testing)
const STEP = 1 / C.world.tickHz;

const canvas = $('view');
const renderer = new Renderer(canvas);
const audio = new Audio();
const music = new Music(audio);     // the soundtrack: follows the fight in a mission, calm in the menus
// Browsers only let sound start from a click, a tap or a key: the first one anywhere unlocks it, so the title's music begins then.
// (0.62.28) Safari on an iPhone ignores user-scalable=no: a pinch on a menu would zoom the whole page. Pinches stay the map's.
for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, (e) => e.preventDefault(), { passive: false });
// (0.62.28) iPhones count only a finger lifting (touchend, click) as a gesture that may start sound, so those are listened for too, until
// the sound is running. iOS also stops it ('interrupted') for a call or while the game is in the background: the next touch resumes it.
{
  const KS = ['pointerdown', 'keydown', 'touchend', 'click'];
  const go = () => { audio.unlock(); if (audio.ctx && audio.ctx.state === 'running') for (const k of KS) window.removeEventListener(k, go, true); };
  const arm = () => { for (const k of KS) window.addEventListener(k, go, true); };
  for (const k of KS) window.addEventListener(k, () => { if (C.musicOn) music.unlock(); }, true);     // (does nothing once the music may play)
  arm();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && audio.ctx && audio.ctx.state !== 'running') { try { audio.ctx.resume(); } catch { /* */ } arm(); } });
}
const hud = new UI.Hud();
// (0.62.28) a button's name that does not fit its button (a small phone, a long word in French or Spanish) steps its type down
// until it does, never under 6.5 px. It goes back to full size when its text changes or the screen does, and is fitted again.
{
  const SEL = '#tactical .tco .n, #tactical .tco .s, #tactical .sqb .n, #tactical .sqb .s, #tactical .sqa .n, #weapons .wbtn .n, #weapons .wbtn .sub';
  const fit = () => {
    fit.q = 0;
    // (an order button under 34 px, as on an iPhone SE, drops its status line: dimmed or lit already says it, and its name gets the room)
    { const tc = document.getElementById('tactical'), o = tc && tc.querySelector('.tac-ord .tco:not(.seaf)'); if (o && o.offsetParent) tc.classList.toggle('tight', o.getBoundingClientRect().width < 34); }
    for (const el of document.querySelectorAll('#hud ' + SEL.split(', ').join(', #hud '))) {
      if (!el.offsetParent) continue;
      const txt = el.textContent;
      if (el._ft !== txt || fit.reset) { el._ft = txt; el.style.fontSize = ''; }
      if (!el.clientWidth) continue;
      let fs = parseFloat(getComputedStyle(el).fontSize) || 10, n = 0;
      while (el.scrollWidth > el.clientWidth + 0.5 && fs > 6.5 && n++ < 14) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
    }
    fit.reset = false;
  };
  const ask = () => { if (!fit.q) fit.q = requestAnimationFrame(fit); };
  const mo = new MutationObserver(ask);
  for (const id of ['tactical', 'weapons']) { const e = document.getElementById(id); if (e) mo.observe(e, { subtree: true, childList: true, characterData: true }); }
  window.addEventListener('resize', () => { fit.reset = true; ask(); });
}
const cam = { x: C.world.size / 2, y: C.world.size / 2, view: C.world.viewWidth, follow: true };
let settings = S.getSettings();
settings.lang = startLang(settings.lang);
setLang(settings.lang);
applyDom(document);

let state = 'title';          // title | shop | brief | play | debrief | final
let paused = false;
let soft = false;             // a soft pause: the game is frozen (paused is true too) but the menu stays shut, so the player can look around
let startSnap = null;         // the session as it was at the drop, for RETRY MISSION (same map, credits as they were)
let retryArm = false;         // RETRY MISSION asks for a second tap
let coinMode = false;         // (0.44) the armory: the next thing picked is paid with an SESF coin
let endArmed = null, endT = 0;     // (0.44) END OPERATION asks for a second tap (the button's id)
let menuSoft = false;         // the HUD menu stopped the game (closing it, or a panel opened from it, plays on)
let speed = 1;                // game speed: 1, or 0.5 (half speed: everything still works, only slower)
let session = null, info = null, mission = null, bot = null, lastRes = null;
let firePending = false;
let lagFor = 0;
let acc = 0, lastT = 0, overAt = 0, endHandled = false;
let focusT = 0, focusTo = 0.5;
let terrainKey = '', briefCtl = null, settingsReturn = null, namesReturn = null, armNote, armBal = 0;
let placing = null; // desktop placement mode for orders: 'seaf' | 'pickup' | 'move' | 'protect' | 'attack' | 'build:<what>'
// (0.39) while a build is being placed: which way it faces (null: away from the Helldivers' landing, as before) and, for the
// bastions, ring or line. Q / E (or the turn button) turn it; R (or the shape button) switches ring and line.
let placeFace = null, placeShape = 'ring';
let sel = null;      // the selected post, sentry or defence site (posts.js): a panel over it shows, and its reach on the map
let tac = false;     // the tactical screen (troops, builds, ship weapons, armory) is open; it runs in real time (0.18)
let armed = false;   // a weapon is armed: the reticle shows and a click calls it. Otherwise the cursor selects things.
let hideUi = false;  // F2: the HUD is hidden
let box = null;      // a selection box being dragged: { x0, y0, x1, y1 } in screen pixels
let boxArm = false;  // touch: the next drag draws a selection box
let drawing = false, stroke = null; // draw mode: drag on the map to draw a route, line or ring for the selected squad(s)
let ema = 16, slowFor = 0, fpsT = 0, fpsN = 0, fps = 0;
let wantAbort = false;
let lastFin = null;

// ---------------- settings ----------------
// (0.21) Three layouts for the HUD: phone, tablet and desktop. Settings > Layout picks one, or AUTO picks by the screen: a short side
// under 540 CSS pixels (after UI size) is a phone; a touch screen bigger than that is a tablet; anything else is a desktop.
// The body gets lay-phone, lay-tab or lay-desk, and lay-port or lay-land for which way the screen is held.
function pickLayout() {
  const z = Number(settings.uiScale) || 1, w = window.innerWidth / z, h = window.innerHeight / z, short = Math.min(w, h);
  const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || !!(input && input.touch);
  const want = settings.layout;
  return want === 'phone' || want === 'tab' || want === 'desk' ? want : short < 540 ? 'phone' : coarse ? 'tab' : 'desk';
}
// the screen's safe margins (the notch, the rounded corners, the home bar) in CSS px, read from a hidden probe
function safeInsets() {
  let p = safeInsets.p;
  if (!p) { p = safeInsets.p = document.createElement('div'); p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(p); }
  const c = getComputedStyle(p), f = (k) => parseFloat(c[k]) || 0;
  return { t: f('paddingTop'), r: f('paddingRight'), b: f('paddingBottom'), l: f('paddingLeft') };
}

function applyLayout() {
  const b = document.body, lay = pickLayout(), port = window.innerHeight > window.innerWidth;
  for (const k of ['phone', 'tab', 'desk']) b.classList.toggle('lay-' + k, k === lay);
  // (0.42) the HUD is as tall as what the browser shows (its own toolbars kept out), and a phone's minimap is folded away until MAP
  document.documentElement.style.setProperty('--appH', `${Math.round((window.visualViewport ? window.visualViewport.height : window.innerHeight) || window.innerHeight)}px`);
  b.classList.toggle('mini-off', lay === 'phone' && !settings.miniOpen);
  { const mb = document.querySelector('#btn-mini .n'); if (mb) mb.textContent = settings.miniOpen ? '−' : t('hud.miniBtn'); }
  if (renderer.phone !== (lay === 'phone')) { renderer.phone = lay === 'phone'; renderer.resize(); }     // (0.42: the phone's resolution cap)
  if (typeof state !== 'undefined' && state === 'play' && mission && hud.radioOn !== radioWanted()) hud.radioShow(radioWanted());     // (0.42.1)
  b.classList.toggle('lay-port', port); b.classList.toggle('lay-land', !port);
  // (0.62.28) an iPhone held sideways keeps the notch's margin on both sides, but the notch is on one side only: the other side
  // only needs room for the rounded corner, so the HUD gets that width back (window.orientation 90: turned left, the notch on the left)
  {
    const si = safeInsets(), ang = typeof window.orientation === 'number' ? window.orientation : (screen.orientation ? screen.orientation.angle : 0);
    const both = !port && si.l >= 30 && Math.abs(si.l - si.r) <= 2;
    b.classList.toggle('notch-l', both && ang === 90); b.classList.toggle('notch-r', both && (ang === -90 || ang === 270));
  }
  if (lay !== applyLayout.last) { applyLayout.last = lay; if (state === 'play') hud.layout(true); if (mission && tac && hud.tcTab === 'armory') drawArmory(); }
  return lay;
}

function applySettings() {
  renderer.setSettings(settings);
  renderer.quality = settings.quality === 'low' ? 'low' : 'high'; renderer.qset = settings.quality;     // (0.42: AUTO caps a phone's resolution; HIGH does not)
  audio.set(settings.volume, settings.muted, settings.music, settings.sfx);
  music.setStyle(C.musicOn ? settings.musicStyle : 'off');
  document.body.classList.toggle('lefty', !!settings.lefty);
  if (settings.cards !== 'off') settings.cards = 'side';     // (0.17.2: tips over the button, on or off)
  document.body.classList.toggle('cards-off', settings.cards === 'off');
  document.documentElement.style.setProperty('--ui', String(Number(settings.uiScale) || 1));
  document.documentElement.style.setProperty('--mm', String(Number(settings.mini) || 2));
  if (settings.cards === 'off') hud.tipHide();
  input.sens = settings.touchSens;
  applyLayout();
  S.save('settings', settings);
}

function terrainQuality() { return settings.quality === 'low' || renderer.perf.low ? 0.6 : 1; }
function buildFor(biome, seed, keepDecals = false) {
  terrainKey = `${biome}|${seed}`;
  const sun = info && info.tod !== undefined ? sunAt(info.tod) : null;   // lit from where the sun (or the moon) is at the hour of the drop
  renderer.setTerrain(buildTerrain(biome, seed, { polarity: settings.polarity, quality: terrainQuality(), relief: !!settings.relief, sun }), keepDecals);
}

function onSettingChange(key) {
  applySettings();
  if (key === 'sfx' || key === 'volume') { audio.unlock(); audio.ready(); }     // (0.29) a blip at the new level, so it can be heard
  if (key === 'lang') relang();
  if ((key === 'polarity' || key === 'relief') && info) buildFor(info.biome, info.seed, true);
  if (key === 'quality') { renderer.perf.low = false; renderer.perf.tier = 0; renderer.resize(); if (info) buildFor(info.biome, info.seed, true); }
}

// A new language: the static page, then whatever screen is up is drawn again in it.
function relang() {
  setLang(settings.lang);
  applyDom(document);
  hud.relang();
  UI.buildLangs(getLang(), pickLang);
  $('credits-ver').textContent = t('credits.ver', { v: C.share.version });
  UI.fillVersion();
  if (UI.isOn('s-settings')) UI.buildSettings(settings, onSettingChange);
  if (tac && mission) { hud.fillTactical(mission, sel); hud.setTacState(input.touch); }
  if (state === 'title') toTitle();
  else if (state === 'campaign') drawCampaign();
  if (UI.isOn('s-lock')) fillLockNow();
  else if (state === 'next') goNext();     // (0.51)
  else if (state === 'shop') { const n = session.missions.length + 1; $('shop-eyebrow').textContent = n === 1 ? t('arm.eyebrow1') : t('arm.eyebrowN', { n }); $('shop-go').textContent = t('arm.deploy', { n }); drawShop(); }
  else if (state === 'debrief' && lastRes) UI.fillDebrief(info, lastRes, session, aarMission(session, info, lastRes), startCredits());
  if (session && (state === 'shop' || state === 'brief' || state === 'debrief')) endLabels();     // (0.44)
  else if (state === 'glass' && lastRes) UI.fillGlass(lastRes, aarStand(lastRes, session && session.callsign));
  else if (state === 'final' && lastFin) UI.fillFinal(session, lastFin.fin, lastFin.block);
  if (UI.isOn('s-info') && mission) UI.fillMissionInfo(mission, info);
  if (tac && hud.tcTab === 'armory' && mission) drawArmory(armNote);
  if (UI.isOn('s-names')) UI.buildNames(session ? session.names : S.getNames());
  if (UI.isOn('s-manual')) UI.fillManual();
}
function pickLang(l) { audio.unlock(); audio.click(); settings.lang = l; onSettingChange('lang'); }
// The difficulty a new session starts at (a session keeps its own). ?difficulty=N sets it for one visit (testing).
function chosenDiff() { return clampLevel(qs.has('difficulty') ? qs.get('difficulty') : settings.difficulty ?? C.difficulty.start); }
function pickDiff(d) { audio.unlock(); audio.click(); settings.difficulty = clampLevel(d); qs.delete('difficulty'); S.save('settings', settings); drawDiff(); if (UI.isOn('s-lock')) fillLockNow(); }
// (0.64) RISING DIFFICULTY for the next new session (?climb=1 for one visit)
function climbOn() { return qs.has('climb') ? qs.get('climb') !== '0' : !!settings.climb; }
function pickClimb() { audio.unlock(); audio.click(); settings.climb = !climbOn(); qs.delete('climb'); S.save('settings', settings); drawDiff(); }
const resumable = (s) => !!(s && s.missions && (s.missions.length || s.held));
function drawDiff() {
  UI.buildDiff(chosenDiff(), climbOn(), pickDiff, pickClimb);
  UI.buildEnemy(settings.enemy || 'random', pickEnemy);
}
// The enemy for the session's missions (0.18): random, or one faction. Changed in Settings later, it counts from the next mission.
function pickEnemy(e) { audio.unlock(); audio.click(); settings.enemy = e; S.save('settings', settings); UI.buildEnemy(e, pickEnemy); }

// ---------------- input hooks ----------------
document.body.classList.add('rts');     // (0.20: the HUD as an RTS, css)
// (0.60) the sci-fi interface is the default; ?ui=classic goes back to the old green one (remembered in this browser), ?ui=scifi returns
{
  let ui = 'scifi';
  try {
    const q = new URLSearchParams(location.search).get('ui');
    if (q === 'scifi' || q === 'classic') localStorage.setItem('ofs.ui', q);
    if (localStorage.getItem('ofs.ui') === 'classic') ui = 'classic';
  } catch (e) { /* no storage: the default */ }
  if (ui === 'scifi') {
    document.body.classList.add('ui-scifi');
  }
  if (ui === 'scifi' && /^https?:$/.test(location.protocol)) {     // (the two web fonts: not from a file opened offline, which falls back to the system monospace)
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Share+Tech+Mono&display=swap';
    document.head.appendChild(l);
  }
}
const input = new Input(canvas, $('minimap'), cam, {
  weapon: (i) => { if (!act()) return; if (live() && hbFilling(mission)) { hbTap(i); return; } if (live() && supplyFilling(mission)) { supTap(i); return; } setDrawing(false); arm(i); },
  eagleRearm: () => eagleRearmNow(),
  cycle: (d) => {
    if (placeTurn(d * Math.PI / 12)) return;      // (0.39) placing a build: Q / E turn it
    if (!live() || handsBusy(mission)) return;
    const p = mission.player, n = p.slots.length;
    let i = armed ? p.weapon : d > 0 ? n - 1 : 0;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      const s = p.slots[i];
      if (s.type === 'empty' || (s.type === 'nuke' && !mission.nukeReady())) continue;   // the nuke only joins the rotation once it is armed
      arm(i); break;
    }
  },
  fire: (b) => {
    if (mission && handsBusy(mission)) { if (mission) mission.setFiring(false); return; }   // hands on the supply loader (or the Hellbomb)
    if (b && !armed) { if (touchCmd()) { audio.unlock(); cmdGo(); } else if (act() && input.touch) { audio.deny(); hud.toast(deny('noweapon'), 1600); } return; }   // nothing armed: (0.63) on the troops tab CALL is the order; else nothing to call
    if (b && plan()) { planFire(); return; }                                                                         // (0.22) paused: the call joins the plan
    if (b && live()) { audio.unlock(); firePending = true; keepArmed = shiftHeld(); }      // (Shift at the click keeps it armed after the call)
    if (mission && !bot) mission.setFiring(b && live() && armed);   // the ship gun fires for as long as the trigger is held
  },
  armed: () => armed && act(),
  disarm: () => disarm(),
  click: (x, y) => clickAt(x, y),
  holdTarget: (x, y) => { const o = mission && pickAt(x, y); return o && o.type === 'S' ? o : null; },
  hold: (o) => holdOn(o),
  command: (x, y) => commandAt(x, y),
  escape: () => escapeKey(),
  hideUi: () => setHideUi(!hideUi),
  debug: () => { settings.debug = !settings.debug; S.save('settings', settings); audio.click(); },     // (0.62.3) F3
  order: (kind, viaKey) => order(kind, viaKey),
  placing: () => !!placing && act(),
  place: () => placeNow(),
  cancelPlace: () => setPlacing(null),
  pause: () => togglePause(),
  soft: () => softPause(),
  speed: () => toggleSpeed(),
  tap: (type, x, y) => tapAt(type, x, y),
  tac: () => act(),                                    // (0.20: the command panel is always up; a left drag boxes troopers; 0.22: paused too)
  ctx: (c) => { if (c === 'armory') { if (live() || UI.isOn('s-armory')) openArmory(); return; } if (!act()) return; audio.unlock(); hud.setTcTab(hud.tcTab === c ? 'units' : c); setTac(true); },
  boxing: () => boxArm && act(),     // (0.53.4: in the pause too)
  boxBegin: (x, y) => { if (act()) cam.follow = false, box = { x0: x, y0: y, x1: x, y1: y }; },
  boxMove: (x, y) => { if (box) { box.x1 = x; box.y1 = y; } },
  boxEnd: () => boxEnd(),
  selectAll: () => {     // (0.31) Ctrl+A: every trooper on the map
    if (!act()) return;
    const r = mission.selectAllTroops();
    if (r && r.ok) { audio.click(); setDrawing(false); deselect(); hud.toast(t(r.k > 1 ? 'sel.allSquads' : 'sel.allTroops', { n: r.n, k: r.k }), 1500); if (tac) hud.fillTactical(mission, sel); }
    else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
  },
  boxCancel: () => { box = null; },
  armory: () => { if (live() || UI.isOn('s-armory') || UI.isOn('s-pause')) openArmory(); },
  polarity: () => { settings.polarity = settings.polarity === 'white' ? 'black' : 'white'; onSettingChange('polarity'); },
  relief: () => { settings.relief = !settings.relief; onSettingChange('relief'); if (mission) hud.notice(t(settings.relief ? 'set.reliefOn' : 'set.reliefOff'), 'info'); },
  info: () => openInfo(),
  radio: () => { if (state === 'play' && mission && hud.radioOn) hud.radioToggle(); },
  map: () => { if (state !== 'play' || !mission || (UI.anyOverlay() && !UI.isOn('s-map'))) return false; if (UI.isOn('s-map')) closeMap(); else openMap(); return true; },     // (0.20: Tab, M and L)
  follow: () => { if (live() && supplyFilling(mission)) { supTap(-1); return; } cam.follow = !cam.follow; },
  deployNow: () => hud.onDeployNow(),
  supplyTap: () => { if (live() && supplyFilling(mission)) { supTap(-1); return true; } return false; },
  tacToggle: () => { if (!live() && !(soft && state === 'play')) return; if (supplyFilling(mission)) { supTap(-1); return; } if (hbFilling(mission)) return; setTac(!tac); },
  toSquad: (i) => { if (!act()) return; audio.unlock(); const r = mission.toSquad(i); if (r && r.ok) audio.chirp(); else { audio.deny(); hud.toast(deny('tosquad'), 1400); } if (tac) hud.fillTactical(mission, sel); },
  supply: () => supplyCall('accept'),
  timeYes: () => supplyCall('time-yes'),
  look: () => lookLatest(),
  squad: (i) => selectSquad(i),
  squadCycle: (d) => cycleSquad(d),
  squadAct: (kind) => squadAct(kind, true),
  drawing: () => drawing && live(),
  drawBegin: (x, y) => strokeBegin(x, y),
  drawMove: (x, y) => strokeMove(x, y),
  drawEnd: () => strokeEnd(),
  drawCancel: () => { stroke = null; },
  drawExit: () => setDrawing(false),
}, () => state === 'play' && (!paused || soft) && !UI.anyOverlay());
input.setTouch(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
// (0.62.26) A laptop with a touch screen (a Surface with its keyboard on) starts on the desktop layout. The first finger on the
// screen moves it to the tablet layout, with buttons big enough to tap; the next mouse or trackpad click moves it back.
{ const set0 = input.setTouch.bind(input); input.setTouch = (on) => { const was = input.touch; set0(on); if (was !== on && settings.layout !== 'phone' && settings.layout !== 'tab' && settings.layout !== 'desk') applyLayout(); }; }
applyLayout();
hud.onWeapon = (i) => {     // (0.25.1: in the pause too, so a weapon call can be planned from the bar)
  audio.unlock(); if (!act()) return;
  // (0.53.2) an Eagle with no runs left: its button calls the Eagle back to rearm (the others come back full with it)
  const s = mission.player.slots[i];
  if (s && s.eu !== undefined && s.eu <= 0 && mission.t >= mission.player.eagle.rearmAt) { eagleRearmNow(); return; }
  arm(i);
};
// (0.53.2) EAGLE REARM (L, or the button of an Eagle out of runs): the Eagle flies back now and every Eagle comes back full
function eagleRearmNow() {
  if (!act() || !mission) return;
  const r = mission.eagleRearm();
  if (r.ok) { audio.chirp(); hud.toast(t('hud.eagleBack', { s: Math.round(r.sec) }), 1800); }
}
hud.onTac = (on, tab) => { audio.unlock(); if (tab) hud.setTcTab(tab); setTac(on === undefined ? !tac : on); };
hud.onArmoryTab = () => { if (tac && mission) drawArmory(); };
hud.onTabChange = () => { if (tut) tut.poke(); };
hud.onHideUi = (on) => setHideUi(on);
hud.onOrder = (kind) => order(kind, false);
let sqPrev = null;      // what was selected before the last tap on a squad button (a double tap moves it into that squad)
hud.onSquad = (i) => { audio.unlock(); if (mission) sqPrev = { sel: mission.seaf.sel, pick: mission.seaf.pick && mission.seaf.pick.slice() }; selectSquad(i); };
hud.onSquadDbl = (i) => {
  if (!live() || !sqPrev || sqPrev.sel === i || sqPrev.sel === -1) return false;
  const sf = mission.seaf; sf.sel = sqPrev.sel; sf.pick = sqPrev.pick; sqPrev = null;
  const r = mission.toSquad(i);
  if (r && r.ok) { audio.chirp(); if (tac) hud.fillTactical(mission, sel); return true; }
  return false;
};
hud.onSquadAct = (kind) => { audio.unlock(); squadAct(kind, false); };
hud.onHd = () => { audio.unlock(); };
hud.onFocus = (kind, i) => focusTeam(kind, i);
hud.onFocusAt = (x, y) => { if (!mission) return; cam.follow = false; camPan = null; cam.x = x; cam.y = y; audio.click(); };     // (a double tap on a build in the tactical screen's list)
// A build picked on the tactical screen: the next click (or tap) on the map puts it there. The screen stays open.
hud.onBuild = (what) => {
  if (hud.tcTab !== 'build') hud.setTcTab('build');
  audio.unlock();
  if (!act()) return;
  if (!tac) setTac(true);
  audio.click(); setPlacing(placing === 'build:' + what ? null : 'build:' + what);
};
hud.onDeployNow = () => { audio.unlock(); if (live() && mission.deployNow().ok) audio.ready(); };
// (0.18) the tactical console's modes
hud.onArmory = () => { audio.unlock(); if (live() || (soft && state === 'play')) openArmory(); };
hud.onToSquad = (i) => input.h.toSquad(i);
hud.onPickOne = (id) => { if (!live()) return; const a = mission.seafAlive.find((x) => x.id === id); if (!a) return; audio.click(); if (a.inside) { cam.follow = false; cam.x = a.x; cam.y = a.y; return; } deselect(); mission.pickSeaf([a]); hud.fillTactical(mission, sel); };
// The tactical build screen (O, or TACTICAL at the top left): what is selected, the builds and the formations, and a box dragged on
// the map picks troopers. The Helldivers and the SEAF squads fold away into two drop menus. It runs in real time (0.18): Space
// pauses, to look round without giving orders.
// (0.20) The command panel is always up in a mission: troops, build or armory, one at a time. "Shutting" it goes back to the troops.
function setTac(on) {
  if (!mission || state !== 'play') return;
  if (!on) { if (placing && placing.startsWith('build:')) setPlacing(null); if (hud.tcTab !== 'units') hud.setTcTab('units'); if (tut) tut.poke(); return; }
  tac = true; box = null;
  $('tactical').classList.remove('hidden');
  hud.fillTactical(mission, sel); hud.setTacState(input.touch); if (hud.tcTab === 'armory') drawArmory();
  hud.layout(true);
  if (tut) tut.poke();
}
const buildMenu = (on) => setTac(on);     // (older name, still used by tests)
// ---- the cursor: with no weapon armed it selects; a weapon key or the weapon bar arms one (the reticle), and after one call the
// cursor goes back to selecting (hold Shift to keep it armed). The ship gun stays armed until Esc or a right click.
const gunArmed = () => armed && mission && mission.player.slots[mission.player.weapon] && mission.player.slots[mission.player.weapon].type === 'gun';
function arm(i) {
  if (!act()) return;
  // (0.62.4) the ship gun stays armed after it fires, and a touch screen has no Esc: its own card, tapped again, puts it away
  if (input.touch && gunArmed() && mission.player.weapon === i) { disarm(); audio.click(); return; }
  if (placing && placing.startsWith('build:')) setPlacing(null);
  mission.selectWeapon(i);
  if (mission.player.weapon !== i) return;      // (the nuke before it is armed, an empty slot)
  armed = true; hud.setArmed(true); setPlacing(null);
  hud.weaponTip(i);
}
function disarm() {
  if (!armed) return;
  armed = false; hud.setArmed(false); firePending = false;
  if (mission) { mission.setFiring(false); mission.player.queued = -1; }
}
// (0.62.4) and anything pressed in the troop panel (a squad, an order, a tab) puts the ship gun away first
{ const tc = $('tactical'); if (tc) tc.addEventListener('click', () => { if (gunArmed()) disarm(); }, true); }
const shiftHeld = () => input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
let keepArmed = false;
function afterCall(ev) { if (ev && ev.planned) return; if (armed && !keepArmed && !shiftHeld() && mission.player.slots[mission.player.weapon].type !== 'gun') disarm(); keepArmed = false; }
// Esc steps back one thing at a time: a play being drawn, a placement, the tactical screen, an armed weapon, then the menu.
function escapeKey() {
  if (UI.anyOverlay() || state !== 'play') { togglePause(); return; }
  if (drawing) { setDrawing(false); return; }
  if (placing) { setPlacing(null); return; }
  if (hud.tcTab !== 'units') { setTac(false); return; }     // (0.20: back from build or the armory to the troops)
  if (armed) { disarm(); return; }
  if (sel || mission.seaf.sel !== -1) { deselect(); mission.selectSquad(-1); if (tac) hud.fillTactical(mission, sel); return; }
  togglePause();
}
// F2: hide the HUD (SHOW UI, or F2 again, brings it back)
function setHideUi(on) {
  hideUi = !!on && state === 'play';
  document.body.classList.toggle('hide-ui', hideUi);
  if (hideUi && UI.isOn('s-settings')) {           // (HIDE UI is in Settings): close it, and play on
    const from = settingsReturn; UI.overlay('s-settings', false); settingsReturn = null;
    if (from === 'soft') afterPanel(); else if (paused && !soft) togglePause(false);
  } else if (hideUi && UI.isOn('s-pause')) togglePause(false);
}
// (0.63) Formations are gone (players found they did not matter: a squad in a fight is pinned where it stands). Every squad
// moves loose, as they always did by default.
// ---- selecting (the cursor, with no weapon armed): what SEAF built, a sentry or a walled defence site, or a SEAF trooper (which
// selects his squad). What is under (sx, sy), or null.
function pickAt(sx, sy) {
  if (!mission || mission.over) return null;
  const w = renderer.screenToWorld(sx, sy, canvas); if (!w) return null;
  return pickWorld(w);
}
function pickWorld(w) {
  const m = mission, r = Math.max(5, cam.view * 0.022);
  let best = null, bd = Infinity;
  const take = (o, d, lim) => { if (d <= lim && d < bd) { bd = d; best = o; } };
  for (const p of m.posts) {
    if (p.dead) continue;
    const trench = p.what === 'foxhole' && p.cap > 3 && p.slots;     // (0.28) a trench is picked anywhere along it
    take(p, trench ? Math.min(...p.slots.map((q) => Math.hypot(q.x - w.x, q.y - w.y))) : Math.hypot(p.x - w.x, p.y - w.y), p.what === 'bastion' ? Math.max(r, 5) : p.what === 'site' ? Math.max(r + 2, p.r) : r + 2);     // (0.52: the work site anywhere on its yard)
  }
  for (const s of m.assets) if (!s.dead && s.kind === 'turret') take(s, Math.hypot(s.x - w.x, s.y - w.y), r);
  for (const s of m.coverSites) if (s.kind !== 'built') take(s, Math.hypot(s.x - w.x, s.y - w.y), Math.max(r, s.R * 0.4));
  // (0.20) like an RTS, the trooper under the cursor wins over the building he stands by, unless the click is nearer the building's middle
  let man = null, md = Infinity;
  for (const a of m.seafAlive) if ((a.sq >= 0 || a.sq === -3) && !a.inside) { const d = Math.hypot(a.x - w.x, a.y - w.y); if (d <= Math.max(3, r * 0.6) && d < md) { md = d; man = a; } }
  if (man && (!best || md < bd)) return man;
  if (best) return best;
  // (0.58) nothing of ours there: an enemy in sight under the cursor is picked, to see what it is (its armour, its health)
  let foe = null, fd = Infinity;
  for (const e of m.enemies) if (!e.dead && e.vis > 0) { const d = Math.hypot(e.x - w.x, e.y - w.y), lim = Math.max(3, r * 0.6) + (e.boss ? e.r * 1.4 : e.r || 1); if (d <= lim && d < fd) { fd = d; foe = e; } }
  if (foe) return foe;
  // (0.63) a place on the map that has been in sight: an enemy base, a side objective, a point of interest, the objective
  let pl = null, pd = Infinity;
  for (const o of placesNow()) { const d = Math.hypot(o.x - w.x, o.y - w.y), lim = Math.max(r + 2, (o.ref.r || 10) * 0.9); if (d <= lim && d < pd) { pd = d; pl = o; } }
  return pl;
}
// ---------------- (0.63) the places on the map ----------------
// Players wanted every building they can see to be something they can tap: what it is, and a way to send troops there. Each
// enemy base, side objective and point of interest once it has been in sight, the objective, and the extraction once it is live,
// is a place: tapped (or clicked) its card says what it is, and SEND sends the squad picked (or the nearest one) there.
const PLACE_NAME = { base: 'lab.base', radio: 'lab.radio', propaganda: 'lab.prop', rescue: 'lab.rescue', arty: 'lab.artySite', jammer: 'lab.jam', spore: 'lab.spore' };
const placeMemo = new WeakMap();
function placeOf(ref, pk, foe) {
  let o = placeMemo.get(ref);
  if (!o) { o = { place: true, pk, ref, foe, get x() { return this.ref.x; }, get y() { return this.ref.y; } }; placeMemo.set(ref, o); }
  return o;
}
function placesNow() {
  const m = mission, out = [];
  if (!m) return out;
  const eyed = (o) => !!(o._eyed || (m.visLevel(o.x, o.y) > 0 && (o._eyed = true)));
  for (const b of m.bases) if (!b.destroyed && Number.isFinite(b.x) && (b.seen || eyed(b))) out.push(placeOf(b, 'base', true));
  for (const p of m.pois) if (!p.done && !p.hidden && eyed(p)) out.push(placeOf(p, p.side ? p.kind : 'poi', true));
  for (const q of m.sides || []) if (!q.isPoi && !q.done && !q.failed && !q.hidden && eyed(q)) out.push(placeOf(q, q.kind, q.kind === 'jammer'));
  const ao = m.phase === 'objective' && m.objectives.find((o) => !o.done);
  if (ao && Number.isFinite(ao.x) && ao.type !== 'vip') out.push(placeOf(ao, 'obj', false));
  if (m.extraction && m.extraction.revealed && m.phase === 'extract') out.push(placeOf(m.extraction, 'extract', false));
  return out;
}
const placeGone = (o) => !o || !o.place || !placesNow().includes(o);
function placeName(o) {
  const m = mission, r = o.ref;
  if (o.pk === 'poi' || r.isPoi) return r.name || t('lab.base');
  if (o.pk === 'obj') return t(r.type === 'nuke' ? 'lab.launch' : r.type === 'evac' ? 'lab.evac' : r.type === 'oil' ? 'lab.oil' : r.type === 'cannon' ? 'lab.cannon' : r.type === 'dome' ? 'lab.dome' : r.type === 'gun' ? 'lab.gun' : 'lab.citadel');
  if (o.pk === 'extract') return t('lab.extract');
  if (o.pk === 'base' && m) return t('fac.' + m.faction.id + '.base');
  return t(PLACE_NAME[o.pk] || 'lab.base');
}
// SEND: the squad picked goes there (an enemy place: to attack it; anywhere else, to stand by it). With no squad picked, the nearest.
function sendTo(o) {
  if (!act() || !o) return;
  const m = mission, sf = m.seaf;
  if (sf.sel === -1 && !(sf.multi && sf.multi.length)) {
    let b = null, bd = Infinity;
    for (const q of sf.squads) if (q.n > 0) { const d = Math.hypot(q.cx - o.x, q.cy - o.y); if (d < bd) { bd = d; b = q; } }
    if (!b) { audio.deny(); hud.toast(deny('noseaf'), 1400); return; }
    m.selectSquad(b.i);
  }
  const kind = o.foe ? 'attack' : 'move', go = () => m.seafOrder(kind, o.x, o.y);
  const res = plan() ? queuePlan(kind, o.x, o.y, go) : go();
  if (res && res.ok === false) { audio.deny(); hud.toast(deny(res.reason)); return; }
  if (!res || !res.queued) audio.chirp();
  if (tac) hud.fillTactical(mission, sel);
  placeInsp(true);
}
function select(o) { insp = null; sel = o; audio.click(); placeSel(true); if (tac) hud.fillTactical(mission, sel); }
function deselect() { if (insp) { insp = null; hud.selPop(mission, null); } if (!sel) return; sel = null; hud.selPop(mission, null); if (tac) hud.fillTactical(mission, null); }
// (0.58.1) An enemy tapped: only its popup (armour, health), never a selection. Selecting it made the troop panel take it for a
// defence site ("Work site") and lost the player's place; the selection and the panel are left as they were.
let insp = null;
const isFoe = (o) => o && o.g !== undefined && !o.type && (o.kind === 'L' || o.kind === 'M' || o.kind === 'H');
function placeInsp(force = false) {
  if (!insp || !mission) return;
  if (insp.place ? placeGone(insp) : (insp.dead || insp.vis <= 0)) { insp = null; hud.selPop(mission, null); return; }
  const q = renderer.worldToScreen(insp.x, insp.y - (insp.place ? Math.min(30, (insp.ref.r || 10) * 0.8) : insp.boss ? insp.r * 1.5 : 3), canvas);
  hud.selPop(mission, insp, q ? { x: q.x, y: q.y - 10 } : null, force);
}
// A click (or a tap) that is not a command: a post, sentry or site is selected; a trooper is picked alone; open ground clears it.
// (0.19.5) One click (or tap) picks just that trooper, so one man can be sent somewhere; a double click (or double tap) picks his
// whole squad; Shift+click (on a phone, a finger held on him) adds him to the troopers picked, or takes him out.
function clickAt(sx, sy) {
  if (!mission || mission.over || !(live() || soft)) return;
  const o = pickAt(sx, sy);
  if (!o) { deselect(); return; }
  if (isFoe(o) || o.place) { if (sel) { sel = null; if (tac) hud.fillTactical(mission, null); } insp = o; audio.click(); placeInsp(true); return; }
  if (o.type === 'S') {
    cam.follow = false; deselect(); audio.click();     // (working with troops, the player wants the map to stay put)
    const now = performance.now(), again = clickAt.id === o.id && now - (clickAt.t || 0) < 450;
    clickAt.t = now; clickAt.id = o.id;
    // (0.63) on a touch screen one tap picks the trooper's whole squad (what players reached for first) and a second tap narrows it
    // to him alone; with a mouse a click is still the one man and a double click his squad
    if (input.touch && !shiftHeld()) {
      if (again) { mission.pickSeaf([o]); clickAt.id = null; }
      else if (o.sq >= 0) { mission.selectSquad(o.sq); if (drawing) hud.setDrawing(true, t('hud.p.forSquad', { n: o.sq + 1 })); }
      else mission.pickSeaf([o]);
    }
    else if (again && o.sq >= 0) { mission.selectSquad(o.sq); if (drawing) hud.setDrawing(true, t('hud.p.forSquad', { n: o.sq + 1 })); clickAt.id = null; }   // (paused too)
    else if (shiftHeld()) addPick(o);
    else mission.pickSeaf([o]);
    if (tac) hud.fillTactical(mission, sel);
    return;
  }
  select(o);
}
// The troopers selected now (a pick, or a squad), with o added, or taken out if he was in already.
function addPick(o) {
  const sf = mission.seaf;
  const cur = sf.sel === -2 && sf.pick ? mission.seafAlive.filter((a) => sf.pick.includes(a.id)) : sf.sel >= 0 ? mission.seafAlive.filter((a) => a.sq === sf.sel && !a.inside) : [];
  const has = cur.includes(o), list = has ? cur.filter((a) => a !== o) : [...cur, o];
  if (list.length) mission.pickSeaf(list); else mission.selectSquad(-1);
  return !has;
}
// A finger held on a trooper (touch): he joins the troopers picked, or leaves them.
function holdOn(o) {
  if (!mission || mission.over || !(live() || soft) || placing || !o || o.dead || o.type !== 'S') return false;
  deselect(); addPick(o); audio.click();
  try { navigator.vibrate && navigator.vibrate(12); } catch { /* no vibration */ }
  if (tac) hud.fillTactical(mission, sel);
  return true;
}
// A right click (or, on the tactical screen, a tap) with a SEAF squad selected: an order where it lands. On a post or a defence site
// they man it, on an enemy, a bug hole or a target they attack it, anywhere else they move there.
// A crate on the ground (or a foxhole being dug) at (x, y) in the world, or null.
function crateAt(x, y) {
  const r = Math.max(6, cam.view * 0.03);
  let best = null, bd = r;
  for (const c of mission.crates) { if (c.used || !c.landed) continue; const d = c.dig ? Math.min(...foxholeSlots(c.x, c.y, c.face || 0, c.size).map((q) => Math.hypot(q.x - x, q.y - y))) : Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } }
  return best;
}
function commandAt(sx, sy) {
  if (!act()) return;
  const w = renderer.screenToWorld(sx, sy, canvas); if (!w) return;
  commandWorld(w, pickAt(sx, sy));
}
// What an order at w (o: what is there) would be. (0.62.3) only a post or a defence site is somewhere to man; an enemy under it is
// attacked. (0.63) A post with room inside is gone into straight away: players sent troops to a building expecting them to take
// it, and the GO INSIDE button that came up afterwards was missed. Any enemy place is attacked.
function orderAt(w, o) {
  const m = mission, r = Math.max(5, cam.view * 0.025), cr = crateAt(w.x, w.y);
  const man = !cr && o && (o.kind === 'post' || m.coverSites.includes(o)) ? o : null;
  const inside = !!(man && man.kind === 'post' && man.cap && INSIDE.has(man.what) && man.garrison < man.cap && !man.fallen);
  const pl = !cr && !man && o && o.place ? o : null;
  const e = !cr && !man ? (o && isFoe(o) ? o : m.eGrid.nearest(w.x, w.y, r)) : null, p = snap(w.x, w.y);
  const hit = !pl && (!!e || p.x !== w.x || p.y !== w.y);
  const kind = cr ? 'build' : man ? (inside ? 'occupy' : 'post') : pl ? (pl.foe ? 'attack' : 'move') : hit ? 'attack' : 'move';
  const at = man || cr || pl || (e ? { x: e.x, y: e.y } : hit ? p : w);
  const go = () => {
    if (cr) return m.seafBuildCrate(cr);                                  // a crate (or a foxhole being dug): they go and build it
    if (man) return inside ? m.garrisonGo(man) : m.seafMan(man);
    if (pl) return m.seafOrder(kind, pl.x, pl.y);
    return hit ? m.seafOrder('attack', e && !e.dead ? e.x : p.x, e && !e.dead ? e.y : p.y) : m.seafOrder('move', w.x, w.y);
  };
  return { kind, at, go, man, target: man || cr || pl || e || null };
}
function commandWorld(w, o) {
  if (mission.seaf.sel === -1 && !(mission.seaf.multi && mission.seaf.multi.length)) { if (mission.seafAlive.length) { audio.deny(); hud.toast(deny('picksquad'), 1600); } return null; }
  cam.follow = false;
  const od = orderAt(w, o);
  const res = plan() ? queuePlan(od.kind === 'occupy' ? 'post' : od.kind, od.at.x, od.at.y, od.go) : od.go();
  if (res && res.ok === false) { audio.deny(); hud.toast(deny(res.reason)); return res; }
  if (!res || !res.queued) audio.chirp();
  if (res && res.canGarrison) doorPin(od.man, res.squad);      // (0.27.3: a small GO INSIDE over it, no question; 0.63: only if they could not go in)
  return res || { ok: true };
}
// (0.63) A squad sent to a building goes in by itself (orderAt). When it couldn't, as when the building is full, a
// small GO INSIDE button sits over the building for a few seconds (the selected building's door does the same any time).
function doorPin(post, squad) {
  if (!post || post.dead || bot) return;
  hud.doorPin(post, () => {
    if (!mission || post.dead) return;
    const sf = mission.seaf, k = { sel: sf.sel, multi: sf.multi };
    sf.sel = squad; sf.multi = null; const r = mission.garrisonGo(post); sf.sel = k.sel; sf.multi = k.multi;
    if (r && r.ok) audio.chirp(); else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
  });
}
// The selected post's panel sits just above it on the map (and follows it as the camera moves).
function placeSel(force = false) {
  if (!sel || !mission) return;
  if (sel.dead) { deselect(); return; }
  const R = sel.kind === 'post' ? (sel.what === 'bastion' ? sel.r + 2 : sel.what === 'site' ? sel.r * 0.6 : 5) : sel.pieces ? (sel.R || 8) * 0.7 : 5;
  const q = renderer.worldToScreen(sel.x, sel.y - R, canvas);
  hud.selPop(mission, sel, q ? { x: q.x, y: q.y - 10 } : null, force);
}
// The door on the panel: in (the selected squad goes and garrisons it; on a defence site, mans its walls) or out (the garrison
// comes back to the selected squad).
hud.onSelAct = (k) => {
  audio.unlock();
  if (k === 'send') { if (insp && insp.place) sendTo(insp); return; }     // (0.63) a place's card: SEND
  if (!sel || !mission) return;
  const r = k === 'man' ? mission.seafMan(sel) : k === 'in' ? mission.garrisonGo(sel) : k === 'out' ? mission.ungarrison(sel) : k === 'demo' ? mission.demolishPost(sel) : null;     // (0.36: demo, blow it up)
  if (r && r.ok) audio.chirp(); else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
  placeSel(true);
};
function boxEnd() {
  const b = box; box = null; boxArm = false; hud.setBoxArm(false);
  if (!b || !act()) return;     // (0.53.4: a box picks troopers in the pause too, as a click does)
  if (Math.abs(b.x1 - b.x0) < 8 && Math.abs(b.y1 - b.y0) < 8) return;
  const p = renderer.screenToWorld(b.x0, b.y0, canvas), q = renderer.screenToWorld(b.x1, b.y1, canvas);
  if (!p || !q) return;
  const r = mission.seafBox(p.x, p.y, q.x, q.y);
  if (r && r.ok) { audio.chirp(); setDrawing(false); deselect(); if (tac) hud.fillTactical(mission, sel); }
  else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
}
hud.onCallout = (k) => { audio.unlock(); supplyCall(k); };
// MENU: the pause menu, straight away (it has the settings, the controls and the field manual).
hud.placeName = (o) => placeName(o);     // (0.63) a place's name, for its card
hud.onMenu = () => { if (state === 'play' && mission && !mission.over) togglePause(true); };
// A tap on the map (touch; not a drag). With a build picked on the tactical screen it goes there. With the squad panel open the tap
// only closes it. Otherwise it selects what is there (a trooper selects his squad); on the tactical screen, with a squad selected,
// a tap on open ground (or an enemy) is an order for it.
function tapAt(type, x, y) {
  if (state !== 'play' || type === 'mouse' || x === undefined) return;
  if (placing && act()) {     // (0.22) the ghost goes where the tap was; PLACE puts it down
    const w = renderer.screenToWorld(x, y, canvas);
    if (w) { ghostAt = { x: w.x, y: w.y }; audio.click(); }
    return;
  }
  // (0.42) a stratagem or weapon armed: the tap aims it (the map slides so the reticle sits on the spot). It never orders the
  // SEAF or picks anything: CALL is what throws it.
  // (0.62.4) the ship gun still armed and one of your own tapped (a trooper, a post, a work site): the gun is put away and the
  // tap selects it. Before, the tap slid the reticle onto the trooper, so nothing could be selected after the gun had been
  // used, and the next burst went into your own squad.
  if (gunArmed() && act()) { const own = pickAt(x, y); if (own && !isFoe(own)) { disarm(); clickAt(x, y); return; } }
  if (armed && act()) {
    const w = renderer.screenToWorld(x, y, canvas), a = aimWorld();
    if (w && a) { cam.x += w.x - a.x; cam.y += w.y - a.y; cam.follow = false; input._clamp(); audio.click(); }
    return;
  }
  if (!tac && $('hud').classList.contains('tray-open')) { hud.trayToggle(false); return; }
  if (touchCmd()) { cmdTap(x, y); return; }     // (0.63) the troops tab on a touch screen: a tap marks the spot, CALL gives the order
  const o = pickAt(x, y), w = renderer.screenToWorld(x, y, canvas);
  const none = mission.seaf.sel === -1 && !(mission.seaf.multi && mission.seaf.multi.length);
  if (tac && !none && w && crateAt(w.x, w.y)) { commandAt(x, y); return; }   // a crate: the selected squad builds it
  if (o || !tac || none) { clickAt(x, y); return; }
  commandAt(x, y);
}
// ---------------- (0.63) TOUCH COMMAND ----------------
// Players found troops nearly impossible to handle on a touch screen: the controls were a PC game's (right-click orders, a MOVE button
// that put down a ghost to place). Now, with the troops tab open on a touch screen and nothing armed, it works like a mouse:
//   - a tap on a trooper picks his squad (a second tap: just him); a tap anywhere else marks that spot (and shows what is there:
//     a building's card, an enemy's, a place's);
//   - CALL says what the squad picked will do at the spot (MOVE, ATTACK, GO IN, MAN, BUILD) and does it; a double tap does it at once;
//   - PAUSE sits by CALL: paused, the orders queue up and go out together when the game goes on.
let cmdCur = null;     // { x, y, o, tap }: the spot marked, in the world, and what was there
const touchCmd = () => !!(mission && input.touch && act() && !armed && !placing && !drawing && !boxArm && hud.tcTab === 'units' && !handsBusy(mission));
const haveSquad = () => { const sf = mission.seaf; return sf.sel !== -1 || !!(sf.multi && sf.multi.length); };
function whoSel() {
  const sf = mission.seaf;
  if (sf.sel >= 0) return `S${sf.sel + 1}`;
  if (sf.multi && sf.multi.length) return sf.multi.map((i) => `S${i + 1}`).join('+');
  if (sf.sel === -2 && sf.pick) return t('cmd.men', { n: sf.pick.length });
  return '';
}
// what was marked, as it is now: an enemy that moved is followed, one dead or out of sight leaves the spot
function cmdObj() {
  const o = cmdCur && cmdCur.o;
  if (!o) return null;
  if (o.place) return placeGone(o) ? null : o;
  if (isFoe(o)) return o.dead || o.vis <= 0 ? null : o;
  return o.dead ? null : o;
}
function cmdTap(x, y) {
  cam.follow = false;
  const o = pickAt(x, y), w = renderer.screenToWorld(x, y, canvas);
  if (o && o.type === 'S') { cmdCur = null; clickAt(x, y); return; }     // a trooper: his squad (clickAt)
  if (!w) return;
  const now = performance.now();
  if (cmdCur && now - cmdCur.tap < 420 && Math.hypot(cmdCur.x - w.x, cmdCur.y - w.y) < Math.max(6, cam.view * 0.04) && haveSquad()) { cmdGo(); return; }     // a double tap: at once
  cmdCur = { x: w.x, y: w.y, o: o || null, tap: now };
  if (o && (o.kind === 'post' || o.kind === 'turret' || mission.coverSites.includes(o))) select(o);
  else if (o && (isFoe(o) || o.place)) { if (sel) { sel = null; hud.selPop(mission, null); if (tac) hud.fillTactical(mission, null); } insp = o; placeInsp(true); }
  else deselect();
  audio.click();
}
function cmdGo() {
  if (!mission) return;
  if (!haveSquad()) { audio.deny(); hud.toast(mission.seafAlive.length ? t('cmd.pickFirst') : deny('noseaf'), 1800); return; }
  if (!cmdCur) { audio.deny(); hud.toast(t('cmd.tapFirst'), 1800); return; }
  const o = cmdObj(), w = o && !o.place && Number.isFinite(o.x) ? { x: o.x, y: o.y } : { x: cmdCur.x, y: cmdCur.y };
  const r = commandWorld(w, o);
  if (r && r.ok !== false) { cmdCur = null; deselect(); }     // (the order is out: the card it came from closes, so it covers nothing)
}
// What CALL says now, and the mark on the map. null: CALL is the weapon's (or nothing).
function cmdPreview() {
  if (!touchCmd()) return null;
  const who = whoSel();
  if (!haveSquad()) return { verb: 'pick', who: '' };
  if (!cmdCur) return { verb: 'tap', who };
  const o = cmdObj(), w = o && !o.place && Number.isFinite(o.x) ? { x: o.x, y: o.y } : { x: cmdCur.x, y: cmdCur.y };
  const od = orderAt(w, o);
  return { verb: od.kind, who, x: od.at.x, y: od.at.y, foe: od.kind === 'attack' };
}

// Half speed: the whole game runs at half speed; every control works as normal.
function toggleSpeed(force) {
  if (state !== 'play' || !mission) return;
  speed = force !== undefined ? force : speed === 1 ? 0.5 : 1;
  const b = $('btn-speed'); b.textContent = speed === 1 ? '1×' : '½×'; b.classList.toggle('on', speed !== 1);
  document.body.classList.toggle('halfspeed', speed !== 1);
  audio.click();
}
// Panels that open over whatever is showing (controls, the field manual): where they came from is where they go back to.
const panelFrom = {};
function openPanel(id, from, fill) {
  panelFrom[id] = from;
  if (fill) fill();
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'settings') UI.overlay('s-settings', false);     // (0.50.1) CHANGE KEYS from the settings
  UI.overlay(id, true);
}
function closePanel(id) {
  UI.overlay(id, false);
  const f = panelFrom[id]; panelFrom[id] = null;
  if (f === 'pause') UI.overlay('s-pause', true); else if (f === 'settings') UI.overlay('s-settings', true); else if (f === 'soft') afterPanel();
}
// Back from a panel opened while soft-paused: if the menu stopped the game, it plays on.
function afterPanel() { if (menuSoft) { menuSoft = false; if (soft) softPause(false); } }
function fillControls(tab) {
  const tch = tab ? tab === 'touch' : input.touch;
  $('controls-desktop').classList.toggle('hidden', tch); $('controls-touch').classList.toggle('hidden', !tch);
  $('ctl-tab-d').classList.toggle('on', !tch); $('ctl-tab-t').classList.toggle('on', tch);
  $('keys-bar').classList.toggle('hidden', tch);
  keysEditing(false);
}
// (0.50.1) CHANGE KEYS: the list of actions and their keys; pick one, then press its new key (ESC cancels)
let keysOpen = false, keysWait = null;
function keysEditing(on, note) {
  keysOpen = on; keysWait = null;
  $('keys-edit').classList.toggle('hidden', !on); $('controls-desktop').classList.toggle('hidden', on || !$('ctl-tab-d').classList.contains('on'));     // (the touch tab shows its own)
  $('keys-btn').textContent = t(on ? 'keys.done' : 'keys.change');
  $('keys-reset').classList.toggle('hidden', !on || isDefault());
  $('keys-note').textContent = note !== undefined ? note : isDefault() ? '' : t('keys.custom');
  if (on) drawKeys();
}
function drawKeys() { UI.renderKeys($('keys-edit'), { listening: keysWait, onPick: (a) => { audio.click(); keysWait = keysWait === a ? null : a; $('keys-note').textContent = keysWait ? t('keys.pressFor', { a: t('keys.a.' + keysWait) }) : ''; drawKeys(); } }); }
window.addEventListener('keydown', (e) => {
  if (!keysWait) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.repeat) return;
  const a = keysWait;
  if (e.code === 'Escape') { keysWait = null; $('keys-note').textContent = ''; drawKeys(); return; }
  if (!canBind(e.code)) { audio.deny(); $('keys-note').textContent = t('keys.cant', { k: codeLabel(e.code) }); return; }
  const r = setKey(a, e.code);
  keysWait = null; audio.ready();
  $('keys-note').textContent = r.swapped ? t('keys.swapped', { a: t('keys.a.' + a), k: keyLabel(a), b: t('keys.a.' + r.swapped), k2: keyLabel(r.swapped) }) : t('keys.set', { a: t('keys.a.' + a), k: keyLabel(a) });
  $('keys-reset').classList.toggle('hidden', isDefault());
  drawKeys();
}, true);
$('keys-btn').onclick = () => { audio.click(); keysEditing(!keysOpen); };
$('keys-reset').onclick = () => { audio.click(); resetKeys(); keysEditing(true, t('keys.wasReset')); };
// the keys shown on the HUD's buttons follow the player's own
function keyHints() {
  document.querySelectorAll('[data-k]').forEach((k) => { if (k.tagName === 'INPUT') return; k.textContent = k.dataset.k === 'pickup' ? '⇧' + keyLabel('seaf') : keyLabel(k.dataset.k); });
  document.querySelectorAll('#tactical .tco[data-o] .k').forEach((k) => { k.textContent = UI.orderKey(k.parentElement.dataset.o); });
  document.querySelectorAll('#weapons .wbtn .k').forEach((k, i) => { k.textContent = keyLabel('w' + (i + 1)); });
  const tw = document.querySelector('#tactical .tac-ship'); if (tw) tw._k = null;      // (the panel's weapon row is drawn again with them)
}
onKeysChange(keyHints);
keyHints();
hud.onSupTap = (i) => { audio.unlock(); supTap(i); };
hud.onSupLaunch = () => { if (live() && launchSupply(mission)) audio.click(); };
hud.onHbTap = (i) => { audio.unlock(); hbTap(i); };
function hbTap(i) { if (live() && i >= 0 && i < 4) tapHellbomb(mission, i); }

// ---------------- supply requests, the loading game and pulling the camera to a callout ----------------
let camPan = null;     // { x, y, w (how much of the way from the squad), untilT (mission time), track() (a moving target) }
// (0.40) the nuke's landing: just before it hits the camera goes there (pulled back to take in the blast), holds a moment after,
// then goes back where it was
let nukeCue = null;
const CUE = { lead: 1.3, hold: 1.6, back: 1.0 };
function lookAt(x, y, sec = 3.5, w = 1, track = null) {
  if (!mission) return;
  // (0.53.4) in the soft pause the clock stands, so the camera goes straight there (as a double tap on a team does there): LOOK
  // on a warning did nothing in the pause
  if (soft) { cam.follow = false; cam.x = x; cam.y = y; camPan = null; return; }
  camPan = { x, y, w, untilT: mission.t + sec, track };
}
function supTap(i) { if (live() && fillSupply(mission, i)) { /* sounds come with the event */ } }
function supplyCall(k) {
  if (!mission || state !== 'play') return;
  if (paused && !(soft && k.startsWith('look'))) return;     // (0.53.4: LOOK works in the soft pause; the rest waits for RESUME)
  const S = mission.supply;
  if (k === 'accept') { if (acceptSupply(mission)) { hud.wake(); setPlacing(null); setDrawing(false); mission.setFiring(false); } else lookLatest(); }
  else if (k === 'decline') declineSupply(mission);
  else if (k === 'look-boss' && mission.boss && !mission.boss.dead) lookAt(mission.boss.x, mission.boss.y, 4, 1, () => (mission.boss && !mission.boss.dead ? mission.boss : null));
  else if (k === 'look-sup') { const d = S && (S.drop || S.last); if (d) lookAt(d.x, d.y, 3.5); }
  else if (k === 'time-yes' || k === 'time-no') { const r = answerTime(mission, k === 'time-yes'); if (r.ok) audio.click(); else audio.deny(); }
}
// A double tap on a team: the camera goes there and stays (it stops following the squad).
function focusTeam(kind, i) {
  if (!mission || !(live() || (soft && !mission.over))) return;
  let p = null;
  if (kind === 'hd') {
    const tm = mission.teams[i], a = tm && tm.hd && !tm.hd.dead ? tm.hd : null;
    const pod = !a && mission.pods.find((q) => q.type === 'H' && q.team === i);
    p = a || pod || null;
  } else {
    let x = 0, y = 0, n = 0;
    for (const a of mission.seafAlive) if (i < 0 || a.sq === i) { x += a.x; y += a.y; n++; }
    if (n) p = { x: x / n, y: y / n };
  }
  if (!p) { audio.deny(); return; }
  cam.follow = false; audio.click();
  if (soft) { cam.x = p.x; cam.y = p.y; camPan = null; return; }
  lookAt(p.x, p.y, 1.4);
}
// J: look at whatever was called most recently (a falling or fresh supply pod, else whoever asked for one).
function lookLatest() {
  if (!mission || !act()) return;     // (0.53.4: J in the soft pause too)
  const S = mission.supply, d = S && (S.drop || (S.last && mission.t - S.last.at < 10 ? S.last : null));
  if (d) { lookAt(d.x, d.y, 3.5); return; }
  if (S && S.state === 'ask') { const a = mission.allies.find((x) => x.id === S.ask.by && !x.dead); if (a) lookAt(a.x, a.y, 3); }
}

const live = () => state === 'play' && !paused && mission && !mission.over;
// (0.22) Planning in the soft pause: orders, builds, SEAF drops and weapon calls given while it is paused wait in planQ and go out,
// in order, as soon as the game runs again. Picking (squads, troopers, posts) works as usual; the plan shows on the map.
const plan = () => state === 'play' && soft && !!mission && !mission.over;
const act = () => live() || plan();
let planQ = [];
function selNow() { const sf = mission.seaf; if (sf.sel === -2) targetSquads(mission); return { sel: sf.sel, multi: sf.multi ? sf.multi.slice() : null }; }
function queuePlan(kind, x, y, run, o = null) {
  if (planQ.length >= 24) { audio.deny(); hud.toast(t('plan.full'), 1400); return { ok: false, reason: 'planfull' }; }
  const s0 = selNow();
  planQ.push({ kind, x, y, sq: s0.sel >= 0 ? [s0.sel] : s0.multi || [], sel: s0, run, face: o ? o.face : undefined, shape: o ? o.shape : undefined, size: o ? o.size : undefined });
  audio.chirp(); hud.setPlanCount(planQ.length); if (tac) hud.fillTactical(mission, sel);
  return { ok: true, queued: true };
}
function runPlan() {
  if (!planQ.length || !live()) return;
  const q = planQ; planQ = []; hud.setPlanCount(0);
  const sf = mission.seaf, keep = { sel: sf.sel, pick: sf.pick, multi: sf.multi }, w0 = mission.player.weapon, e0 = mission.events.length;
  let bad = 0;
  for (const it of q) {
    sf.sel = it.sel.sel; sf.pick = null; sf.multi = it.sel.multi;
    let r = null; try { r = it.run(); } catch (e) { console.error(e); }
    if (!r || r.ok === false) bad++;
  }
  // (0.53.4) the calls the plan made are marked: they do not put down the weapon the player has in hand (a planned stratagem going
  // out on RESUME emptied the cursor of the one picked after it; only the ship gun was spared)
  for (let k = e0; k < mission.events.length; k++) mission.events[k].planned = true;
  sf.sel = keep.sel; sf.pick = keep.pick; sf.multi = keep.multi;
  // (0.47) the weapons the plan called were picked to call them: the one in hand when the game ran again (the ship gun, say) is
  // put back, so it is not dropped for the last stratagem called
  if (mission.player.weapon !== w0 && mission.player.slots[w0] && mission.player.slots[w0].type !== 'empty') { mission.player.weapon = w0; mission.player.swapUntil = mission.t; mission.player.queued = -1; }
  hud.toast(t(bad ? 'plan.ranSome' : 'plan.ran', { n: q.length - bad, all: q.length }), 1800);
  if (tac) hud.fillTactical(mission, sel);
}
function undoPlan() { if (!planQ.length) return; planQ.pop(); hud.setPlanCount(planQ.length); audio.click(); }
function clearPlan() { planQ = []; hud.setPlanCount(0); }
hud.onPlanUndo = () => undoPlan();
// A weapon called in the pause: where it was aimed joins the plan (the ship gun is held, not called, so it cannot wait).
function planFire() {
  const p = mission.player, i = p.weapon, s0 = p.slots[i];
  if (!s0 || s0.type === 'gun' || s0.type === 'empty') { audio.deny(); hud.toast(t('plan.noGun'), 1600); return; }
  const w = aimWorld(); if (!w) return;
  queuePlan('fire:' + i, w.x, w.y, () => { mission.selectWeapon(i); mission.setAim(w.x, w.y); return { ok: fireSlot(mission, i) }; });
  if (!shiftHeld()) disarm();
}
// (0.22) Shift+click (a finger held) on a squad's button: that squad as well; MERGE's popup: those squads become one.
hud.onSquadAdd = (i) => {
  if (!act()) return;
  const sf = mission.seaf, cur = sf.sel >= 0 ? [sf.sel] : sf.multi ? sf.multi.slice() : [];
  const L = cur.includes(i) ? cur.filter((k) => k !== i) : [...cur, i];
  deselect(); mission.selectSquads(L); audio.click();
  if (tac) hud.fillTactical(mission, sel);
};
hud.onMerge = (L) => {
  if (!act()) return;
  const r = mission.mergeSquads(L);
  if (r && r.ok) audio.ready(); else { audio.deny(); hud.toast(deny('merge'), 1600); }
  if (tac) hud.fillTactical(mission, sel);
};

// ---------------- orders: SEAF drop and SEAF orders ----------------
// Why a call or a purchase was refused: deny.<reason> in the language tables.
const DENY_KEYS = new Set(['onbase', 'artyrange', 'nocoverage', 'nearlz', 'cooldown', 'full', 'noseaf', 'nohd', 'noallies', 'nomark', 'funds', 'between', 'maxed', 'locked', 'novisual', 'gundry',
  'short', 'water', 'nocrew', 'nogarrison', 'eaglefull', 'eagleempty', 'noeagle', 'aasite', 'boxnone', 'boxnosquad', 'noweapon', 'picksquad', 'postfull', 'nosight', 'nospan', 'merge', 'planfull', 'shielded', 'rearm', 'nodemo', 'jamsite', 'coin']);
const deny = (r) => (DENY_KEYS.has(r) ? t('deny.' + r) : '');
function setPlacing(kind) {
  if (kind) { setDrawing(false); disarm(); }
  if (kind !== placing) placeFace = null;           // (0.39) a new build starts facing the default way (the bastions keep their shape)
  placing = kind; hud.setPlacing(kind); document.body.classList.toggle('placing', !!kind);
  placeTools();
  ghostAt = kind && input.touch ? aimWorld() : null;
  hud.placeOk(kind && input.touch ? t('place.tapTo', { what: kind.startsWith('build:') ? t('build.' + kind.slice(6)) : t('hud.p.' + kind) }) : '');
  // (0.21) phones: the build drawer folds away once a build is picked, so the map is clear to place it
  if (kind && kind.startsWith('build:') && document.body.classList.contains('lay-phone') && hud.tcTab === 'build') hud.setTcTab('units');
}
function setDrawing(on) {
  if (on && !live()) on = false;
  if (on) { placing = null; hud.setPlacing(null); disarm(); }
  drawing = on; stroke = null;
  hud.setDrawing(on, mission && mission.seaf.sel >= 0 ? t('hud.p.forSquad', { n: mission.seaf.sel + 1 }) : t('hud.p.forAll'));
}
function selectSquad(i) {
  if (!act()) return;
  audio.click(); deselect(); mission.selectSquad(i);     // (0.53.1) a squad picked: the panel shows it, not the post selected before
  if (drawing) hud.setDrawing(true, i >= 0 ? t('hud.p.forSquad', { n: i + 1 }) : t('hud.p.forAll'));
}
function cycleSquad(d) {
  if (!act()) return;
  const n = mission.seaf.squads.length, cur = mission.seaf.sel;   // -1 is ALL
  let next = cur + d; if (next < -1) next = n - 1; if (next >= n) next = -1;
  selectSquad(next);
}
function squadAct(kind, viaKey) {
  // (0.39) placing a build: R is the bastions' ring, line or corner. (0.53.4) In the pause too, and SELECT (a box round troopers),
  // which only picks: both were shut out of the pause with everything else here.
  if (kind === 'draw' && viaKey && placing && placing.startsWith('build:')) { if (act()) placeShapeToggle(); return; }
  if (kind === 'box' ? !act() : !live()) return;
  audio.unlock();
  if (kind === 'draw') {
    if (!drawing && !mission.seafAlive.length) { audio.deny(); hud.toast(deny('noseaf')); return; }
    setDrawing(!drawing);
  } else if (kind === 'disband' && viaKey && sel && sel.kind === 'post' && !sel.dead) { const r = mission.demolishPost(sel); if (r && r.ok) audio.chirp(); else { audio.deny(); hud.toast(deny(r && r.reason), 1400); } if (tac) hud.fillTactical(mission, sel); }     // (0.36) Delete with a building selected: blow it up
  else if (kind === 'disband') { setDrawing(false); const r = mission.disbandSeaf(); if (r && r.ok) audio.ready(); else { audio.deny(); hud.toast(deny('disband'), 1400); } if (tac) hud.fillTactical(mission, sel); }
  else if (kind === 'box') {
    // SELECT: the next drag on the map draws a box round the troopers to pick (on a computer, Shift + drag does it any time)
    if (!mission.seafAlive.length) { audio.deny(); hud.toast(deny('noseaf')); return; }
    setDrawing(false); boxArm = !boxArm; hud.setBoxArm(boxArm);
    if (boxArm) hud.toast(t(input.touch ? 'hud.boxTouch' : 'hud.boxDesk'), 2200);
  }
}
// ---- draw mode: a finger or the mouse traces a play on the map ----
function strokePoint(sx, sy) { return renderer.screenToWorld(sx, sy, canvas); }
function strokeBegin(sx, sy) {
  if (!live() || !drawing) return;
  const w = strokePoint(sx, sy); if (!w) return;
  stroke = { pts: [{ x: w.x, y: w.y }] };
}
function strokeMove(sx, sy) {
  if (!stroke) return;
  const w = strokePoint(sx, sy); if (!w) return;
  const l = stroke.pts[stroke.pts.length - 1];
  if (Math.hypot(w.x - l.x, w.y - l.y) >= 2 && stroke.pts.length < 500) stroke.pts.push({ x: w.x, y: w.y });
}
function strokeEnd() {
  const st = stroke; stroke = null;
  if (!st || !live()) return;
  if (st.pts.length < 2) { audio.deny(); hud.toast(deny('short'), 1200); return; }
  const r = mission.seafDraw(st.pts);
  if (r && r.ok) { audio.chirp(); hud.toast(t('hud.p.played', { kind: t('hud.p.kind.' + r.kind) }), 1100); }
}
function aimWorld() { const sa = input.screenAim(), w = renderer.screenToWorld(sa.x, sa.y, canvas); return w; }
// Clicking on a breach or a point of interest sends SEAF straight at it.
function snap(x, y) {
  const m = mission, r2 = Math.max(24, cam.view * 0.06) ** 2;
  let best = null, bd = r2;
  for (const b of m.breaches) { if (b.dead) continue; const d = (b.x - x) ** 2 + (b.y - y) ** 2; if (d < bd) { bd = d; best = b; } }
  for (const p of m.pois) { if (p.done) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } }
  return best ? { x: best.x, y: best.y } : { x, y };
}
function runOrder(kind, x, y) {
  const o = kind.startsWith('build:') ? buildOpts(kind.slice(6), x, y) : null;
  if (plan()) {
    // (0.47) wire and foxholes planned in the pause snap to each other (and to what is already there) as they are planned, and go
    // out exactly where the plan shows them (it used to snap only to what was built, so a paused fence went wrong after one section)
    const what = kind.startsWith('build:') ? kind.slice(6) : null;
    if (what && chains(what)) {
      const size = what === 'foxhole' ? mission.digPlan(x, y).size : undefined;
      const w = chainPlan(mission, what, x, y, o.face, { size, extra: planChain(planQ, what) });
      x = w.x; y = w.y; o.face = w.face; o.exact = true; o.size = size;
    }
    return queuePlan(kind, x, y, () => runOrderNow(kind, x, y, o), o);
  }
  return runOrderNow(kind, x, y, o);
}
// (0.39) how a build is put down: which way it faces and (bastions) its shape
function buildOpts(what, x, y) {
  return { face: Number.isFinite(placeFace) ? placeFace : Math.atan2(y - mission.hy, x - mission.hx), shape: what === 'bastion' ? placeShape : undefined };
}
function placeTurn(d) {
  if (!placing || !placing.startsWith('build:') || !act() || !turns(placing.slice(6))) return false;
  const g = ghostAt || aimWorld();
  const base = Number.isFinite(placeFace) ? placeFace : g ? Math.atan2(g.y - mission.hy, g.x - mission.hx) : 0;
  placeFace = base + d; audio.click(); placeTools();
  return true;
}
function placeShapeToggle() {
  if (!placing || placing !== 'build:bastion' || !act()) return false;
  placeShape = placeShape === 'ring' ? 'line' : placeShape === 'line' ? 'corner' : 'ring'; audio.click(); placeTools();     // (0.47: ring, line, corner)
  return true;
}
// the turn and shape buttons for what is being placed (and, on a computer, the keys for them)
function placeTools() {
  const what = placing && placing.startsWith('build:') ? placing.slice(6) : null;
  hud.placeTools(what && turns(what) ? { turn: true, shape: what === 'bastion' ? placeShape : null } : null);
}
function runOrderNow(kind, x, y, o = null) {
  const m = mission;
  if (kind.startsWith('build:')) return m.seafBuild(kind.slice(6), x, y, o || {});
  if (kind === 'seaf') return m.callSeaf(x, y);
  if (kind === 'pickup') return m.callPickup(x, y);      // (0.39) a pickup point
  if (kind === 'auto' || kind === 'escort') return m.seafOrder(kind);
  const p = snap(x, y);
  return m.seafOrder(kind, p.x, p.y);
}
// A key press or a touch button acts at the cursor / crosshair. A mouse click on a button starts placement mode.
function order(kind, viaKey) {
  if (kind === 'pause') { audio.unlock(); softPause(); return; }     // (0.63) PAUSE on the troops tab (touch)
  if (!act()) return;
  audio.unlock();
  if (kind === 'auto' || kind === 'escort') { runOrder(kind); return; }
  if (kind === 'build') { hud.setTcTab(hud.tcTab === 'build' ? 'units' : 'build'); setTac(true); return; }
  if (!viaKey || input.touch) { disarm(); setPlacing(placing === kind ? null : kind); return; }     // (0.22: a button, or any touch: its ghost first)
  const w = aimWorld();
  if (w) runOrder(kind, w.x, w.y);
}
function placeNow() {
  if (!placing || !act()) return;
  const w = aimWorld(); if (!w) return;
  placeAt(w.x, w.y);
}
// Put what is being placed at (x, y): live it goes now (and placement ends); in the pause it joins the plan and placement stays,
// so a row of builds is a click (or PLACE) each.
function placeAt(x, y) {
  const r = runOrder(placing, x, y), planning = plan();
  if (r && r.ok === false) { if (r.reason !== 'nocoverage') { audio.deny(); hud.toast(deny(r.reason) || t('deny.generic'), 1400); } return; }
  if (!planning) setPlacing(null);
}
// (0.22) Touch: the ghost sits where the crosshair was when placement began; a tap on the map moves it; PLACE puts it there.
let ghostAt = null;
hud.onPlaceOk = () => { if (!placing || !ghostAt || !act()) return; audio.unlock(); placeAt(ghostAt.x, ghostAt.y); };
hud.onPlaceCancel = () => { setPlacing(null); audio.click(); };
hud.onPlaceTurn = () => { audio.unlock(); placeTurn(Math.PI / 4); };      // (0.39) the turn button: an eighth of a turn
hud.onPlaceShape = () => { audio.unlock(); placeShapeToggle(); };

// ---------------- screens and flow ----------------
// (0.65) the main menu: its arrows can be dialled like a stratagem, and the gunsight beside it takes a click or a tap as an order to fire
const menu = setupMenu({
  shown: () => state === 'title' && $('s-title').classList.contains('on') && !document.querySelector('.screen.overlay.on'),
  snd: { tap: () => audio.click(), call: () => audio.stratCall(), no: () => audio.deny() },
});
{
  const scr = $('s-title'), free = (e) => !e.target.closest('button, a, summary, details');
  scr.addEventListener('pointermove', (e) => scr.classList.toggle('aim', free(e) && titleAim(e.clientX, e.clientY)));
  scr.addEventListener('pointerleave', () => { titleAim(-1, -1); scr.classList.remove('aim'); });
  scr.addEventListener('pointerdown', (e) => { if (free(e) && titleFire(e.clientX, e.clientY, () => { if (state === 'title') audio.boom(22, 0.5); })) audio.click(); });
}
function toTitle() {
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  state = 'title'; paused = false; soft = false; mission = null; bot = null; clearPlan();
  hud.setSoft(false); setHideUi(false); audio.humStop(); hud.reset(); $('s-pause').classList.remove('out');
  UI.hideOverlays(); UI.milestone(null); UI.showScreen('s-title'); UI.setupBest(); startTitleBg();
  const saved = S.load('session', null);
  const rb = $('btn-resume');
  rb.classList.toggle('hidden', !resumable(saved));
  if (saved && saved.missions) {
    const o = { op: S.opOf(saved).replace(/^Operation\s+/i, '').toUpperCase(), n: saved.missions.length, score: S.fmtNum(saved.score), d: S.levelNow(saved) };
    $('tt-rs-sub').textContent = o.op; $('tt-rs-full').textContent = t('title.resume', o);
  }
  $('tt-cp-sub').textContent = campSub(); drawLoadBtn();
  UI.buildLangs(getLang(), pickLang);
  drawDiff();
  $('tut-new').classList.toggle('hidden', !!S.load('tutSeen', false));      // (0.19) NEW on the tutorial until it has been opened
  menu.say(''); menu.reset(); titleLayout();
  if (tut) { tut.close(); tut = null; }
  lsReset();
  if (!renderer.terrain) setTimeout(() => buildFor('ice', 4242), 30);
}

// (0.37) the campaign's line on the title screen: where it stands on this browser
function campSub() {
  const prog = S.getCampaign(), run = S.load('campRun', null), N = STORY.chapters.length;
  if (run && run.story) {
    const n = (run.missions ? run.missions.length : 0) + 1, ch = chapterFor(run, n);
    if (ch) return t('title.cpRun', { n: ch.n, of: N });
    if (resumable(run)) return t('title.cpEndless', { n });     // (0.41) the story flown, the run goes on: endless, with its armory
  }
  const next = STORY.chapters.find((c) => !prog.done.includes(c.n));
  if (!prog.done.length) return t('title.campaignSub');
  return next ? t('title.cpNext', { n: next.n, of: N, done: prog.done.length }) : t('title.cpAll', { of: N });
}
// (0.37) NEW OPERATION: QUICK PLAY and a campaign chapter ask for the callsign, squad names, the starting level (and for QUICK PLAY
// the enemy) and say how an operation works; START begins it, BACK goes back. The tutorial asks only the callsign.
let lockMode = 'quick', lockCtx = {};
function askLock(mode = 'quick', o = {}) {
  lockMode = mode; lockCtx = o;
  $('callsign').value = S.load('callsign', '');
  rollOpName();     // (0.45) QUICK PLAY: a name ready to keep, change or roll again
  drawDiff(); fillLockNow();
  UI.overlay('s-lock', true);
  $('btn-lock').focus({ preventScroll: true });
}
function fillLockNow() {
  const replaces = lockMode === 'quick' ? resumable(S.load('session', null)) : lockMode === 'camp' ? !!S.load('campRun', null) : false;
  UI.fillLock(lockMode, { ...lockCtx, level: chosenDiff(), replaces });
}
// (0.45) the operation's name on the lock-in (QUICK PLAY): a rolled one to start with; ROLL picks another, or type your own
function rollOpName() { $('op-name').value = S.makeNames().op.replace(/^Operation\s+/, ''); }
const typedCallsign = () => { const cs = $('callsign').value.trim().toUpperCase().replace(/[^\w \-.]/g, '').slice(0, 16); S.save('callsign', cs); return cs; };
// key: where a run is kept ('session' for QUICK PLAY, 'campRun' for the campaign's)
function beginSession(resume, key = 'session') {
  audio.unlock(); audio.click();
  if (resume) session = S.fixSession(S.load(key, null));
  if (!session || !resume) {
    const cs = typedCallsign();
    if (storyPick) {
      // (0.37) a campaign chapter: from the start, or from where the chapter before it was cleared (the run as it was then: the
      // kit, credits and ranks), at the level picked now
      const ck = storyPick.n > 1 ? S.getCampaign().ck[storyPick.n - 1] : null;
      session = ck ? S.fixSession(JSON.parse(JSON.stringify(ck))) : S.newSession(cs, chosenDiff(), tEn(`cp.${STORY.id}.t`), climbOn());
      session.callsign = cs; session.difficulty = chosenDiff(); session.climb = climbOn(); session.held = null; session.op = tEn(`cp.${STORY.id}.t`); delete session.slot;     // (0.41: a new run, in no slot until saved to one)
      session.story = { id: STORY.id, ch: storyPick.n - session.missions.length };     // (its next mission is the chapter picked)
    } else session = S.newSession(cs, chosenDiff(), S.opName($('op-name').value), climbOn());     // (0.45: the name typed, or a rolled one if blank)
    session.feed = 1;     // (0.43) a new operation: the SESF feed hears of it at its first drop
    session.opId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;     // (0.48.1) posted once per id
  }
  storyPick = null;
  goShop();
}

// (0.51) MISSION COMPLETE: a commendation (if there is room for one), then the next mission. Then the armory.
let nextAfter = null;
function goNext() {
  const p = session.pend;
  if (!p) { const a = nextAfter || {}; nextAfter = null; goShop(a.focus, a.note); return; }
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  state = 'next'; mission = null; paused = false; audio.humStop(); hud.reset(); setPlacing(null); setHideUi(false);
  UI.hideOverlays(); UI.showScreen('s-next');
  const done = session.missions.length, step = p.perks && p.perks.length ? 'perk' : 'offer';
  const ch = p.story ? chapterFor(session, done + 1) : null;
  UI.renderNext({
    step, done, kit: session.kit, perks: p.perks || [], offers: p.offers || [], level: S.levelNow(session), story: !!ch,
    // (0.62.8) the level of the mission just flown, its bump included: the cards say how much harder the next one is than that
    prev: (() => { const M = session.missions || [], l = M[M.length - 1]; return l ? S.levelOf(session, M.length - 1) : null; })(),
    storyFac: ch ? ch.play.faction : null, storyBiome: ch ? ch.play.biome : null, storyObj: ch ? tEn(`cp.${STORY.id}.c${ch.n}`) : '',
    onPick: (i) => {
      audio.ready();
      if (step === 'perk') { addPerk(session.kit, p.perks[i]); p.perks = []; }
      else { session.next = { ...p.offers[i] }; session.pend = null; session.held = null; }
      persist(); goNext();
    },
  });
}
// The armory: before every mission. Buy and equip orbitals, UAV, SEAF and squad upgrades with the session's credits.
function goShop(focus = false, note) {
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  if (session && session.pend && !session.tutorial) { nextAfter = { focus, note }; goNext(); return; }     // (0.51) the choices come first
  state = 'shop'; mission = null; paused = false; audio.humStop(); hud.reset(); setPlacing(null); setHideUi(false); $('s-pause').classList.remove('out');
  UI.hideOverlays(); UI.showScreen('s-shop');
  const n = session.missions.length + 1;
  $('shop-eyebrow').textContent = n === 1 ? t('arm.eyebrow1') : session.story && !chapterFor(session, n) ? t('arm.eyebrowEnd', { n }) : t('arm.eyebrowN', { n });     // (0.41: past the campaign's last chapter)
  $('shop-go').textContent = t('arm.deploy', { n });
  if (BOT) botShop(session.kit, session.wallet);
  coinMode = false; endLabels();
  drawShop(note, focus);
}
// (0.37) QUICK PLAY's run and the campaign's are kept apart, so starting one never loses the other
const runKey = (s) => (s && s.story ? 'campRun' : 'session');
// (0.41) What is kept of the run: between missions, the run as it is; during one, the run as it was at the drop (with that mission
// held, so it is the one that comes back after a reload), never credits half earned. A run with a save slot is saved there too,
// so it saves itself after every mission.
function keptRun() {
  if (state === 'play' && mission && !mission.over && startSnap) return JSON.parse(startSnap);
  return session;
}
// (0.46) Every operation saves itself: one with no slot takes the first free one before it drops (persist() then writes it after
// every mission). false: every slot is in use, so the player is asked (LOAD GAME's list, mode 'auto') which to overwrite, or to
// deploy without saving (session.noSave, so it isn't asked again).
function autoSlot() {
  if (!session || session.tutorial || BOT || session.slot || session.noSave) return true;
  const free = S.getSlots().findIndex((x) => !x);
  if (free < 0) return false;
  session.slot = free + 1;
  return true;
}
function persist() {
  if (!session || session.tutorial) return;
  const key = runKey(session), run = { ...keptRun(), slot: session.slot || undefined };
  S.save(key, run);
  if (session.slot) S.putSlot(session.slot, key, run);
}
// (0.24) Milestones: missions done this session (a failed one ends it, so it is every mission that carried on) and the
// milestone that makes. The tutorial has the whole armory.
const doneN = (s) => (s && s.missions ? s.missions.filter((r) => S.carriesOn(r.outcome)).length : 0);
// (0.26) the tutorial is one mission: its ranks come with kills
const killsN = () => (mission && mission.stats ? mission.stats.kills.L + mission.stats.kills.M + mission.stats.kills.H : 0);
function tierNow() { if (!session) return TIER_MAX; return session.tutorial ? 0 : tierFor(doneN(session)); }     // (0.53: the tutorial's armory is the standard one, at the first rank)
let armFocus = false;
function msShow(focus) { goShop(focus); }     // (the tutorial's session is never kept)
// (0.26) the rank, one line, for the armory in a mission: where you are and what the next one needs
function rankLine() {
  if (!session) return '';
  const tut = !!session.tutorial, k = tierNow(), at = tut ? C.ranks.tutKills : C.ranks.at, n = tut ? killsN() : doneN(session);
  return `${t('arm.rankN', { n: k })} ${t('rank.' + k)}` + (k < at.length ? ` · ${t(tut ? 'arm.rankNextKills' : 'arm.rankNext', { n: k + 1, name: t('rank.' + (k + 1)), m: at[k], left: at[k] - n })}` : '');
}
// (0.61) the sound of credits going in while "+" is held: a click, no more often than eight a second
let payTickAt = 0;
function payTick() { const n = performance.now(); if (n - payTickAt > 120) { payTickAt = n; audio.click(); } }
function drawShop(note, focus = false) {
  UI.renderShop($('shop-root'), {
    kit: session.kit, wallet: session.wallet, live: false, note, tier: tierNow(), done: doneN(session), fresh: session.fresh, focus,
    coins: session.tutorial ? 0 : S.getCoins(), coinVal: session.tutorial ? 0 : S.coinVals()[0] || 0, coinMode,
    onCoin: () => { coinMode = !coinMode; audio.click(); drawShop(coinMode ? t('arm.coinPickNote', { v: S.fmtNum(S.coinVals()[0] || 0) }) : undefined); },     // (0.44) SPEND A COIN / CANCEL
    onBuy: (id) => {
      const nm = (r) => String(r.item.name).toUpperCase();
      if (coinMode && !session.tutorial && S.getCoins() > 0) {      // (0.50) an SESF coin: its credits paid toward the item
        const r = payToward(session.kit, session.wallet, id, S.coinVals()[0], false, tierNow(), true);
        if (!r.ok) { audio.deny(); drawShop(deny(r.reason)); return; }
        S.spendCoin(); coinMode = false;
        if (r.bought && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
        audio.ready(); persist(); drawShop(t(r.bought ? 'arm.coinBought' : 'arm.coinPaid', { name: nm(r), n: S.fmtNum(r.paid) }));
        return;
      }
      const r = buy(session.kit, session.wallet, id, false, tierNow());
      if (r.ok && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);      // (bought: no longer new)
      if (r.ok) { audio.ready(); persist(); drawShop(t('arm.bought', { name: r.item.name.toUpperCase() }) + (r.gift ? ' · ' + t(r.equipped ? 'arm.gift' : 'arm.giftOwned', { name: String(r.giftName).toUpperCase() }) : '')); } else { audio.deny(); drawShop(deny(r.reason)); }
    },
    // (0.50) PAY IN: credits put toward it, kept on it. (0.61) a "+": a credit a tap, more and faster while it is held
    onPayStep: (id, n) => { const r = payToward(session.kit, session.wallet, id, n, false, tierNow()); if (r.ok) payTick(); return r; },
    onPayEnd: (id, total, r) => {
      if (!r || (!r.ok && !total)) { audio.deny(); drawShop(deny(r ? r.reason : 'unknown')); return; }
      if (r.bought && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      if (r.bought) audio.ready();
      persist();
      const it = shopItems(session.kit).find((x) => x.id === id), nm = String((r.item || it || {}).name || '').toUpperCase();
      drawShop(r.bought ? t('arm.bought', { name: nm }) : t('arm.paidIn', { n: S.fmtNum(total), name: nm, left: S.fmtNum(it ? it.due : 0) }));
    },
    // (0.50) the troop mix for the next drop
    onMix: (k) => { if (!mixOpen(session.kit, k)) { audio.deny(); return; } session.kit.mix = k; audio.click(); persist(); drawShop(t('arm.mixSet', { name: t('mix.' + k) })); },
    onEquip: (id) => { if (equip(session.kit, id)) { audio.click(); persist(); drawShop(); } else { audio.deny(); drawShop(t('arm.noSlot')); } },
    onUnequip: (slot) => { unequip(session.kit, slot); audio.click(); persist(); drawShop(); },
  });
}

// again: RETRY MISSION, the same mission (map, seed, enemy, hour) flown from the start.
function goBrief(again = false) {
  state = 'brief'; mission = null; paused = false; soft = false; hud.setSoft(false); audio.humStop(); hud.reset(); setPlacing(null);
  UI.hideOverlays(); UI.showScreen('s-brief');
  const prev = session.missions.length ? session.missions[session.missions.length - 1] : null;
  const keep = again && info ? info : null;
  const held = session.held;
  const back = !keep && held && held.n === session.missions.length + 1 ? held.info : null;     // CANCEL (or MAIN MENU) left this one waiting
  session.held = null;
  const nx = !keep && !back && session.next ? session.next : null;     // (0.51) the offer picked after the last mission
  info = keep ? { op: keep.op, faction: keep.faction, biome: keep.biome, seed: keep.seed, tod: keep.tod, chapter: keep.chapter, bump: keep.bump } : back ? { ...back } : nx && !nx.story ? { op: nx.op, faction: nx.faction, biome: nx.biome, seed: nx.seed, obj: nx.obj, bump: nx.bump } : S.rollMission(prev, Math.random, settings.enemy);   // (the enemy picked on the title screen or in Settings)
  if (nx && nx.story) info.bump = nx.bump;
  // (0.27) a story session: its missions are the chapters, in order, from the one picked
  const ch = chapterFor(session, session.missions.length + 1);
  if (!keep && !back && !ch) info.op = S.opOf(session);     // (0.37) one operation a session: every mission flies under its name
  if (!keep && !back && ch) { info.faction = ch.play.faction; info.biome = ch.play.biome; info.seed = ch.play.seed; info.chapter = ch.n; info.op = tEn(`cp.${STORY.id}.op`, { name: tEn(`cp.${STORY.id}.c${ch.n}`) }); }
  if (!keep && !back && session.missions.length === 0) { // URL overrides for testing: ?seed= ?faction= ?biome= (first mission only)
    if (qs.get('seed')) info.seed = Number(qs.get('seed')) >>> 0;
    if (FACTION_OK(qs.get('faction'))) info.faction = qs.get('faction');
    if (BIOME_OK(qs.get('biome'))) info.biome = qs.get('biome');
  }
  const n = session.missions.length + 1;
  // The groups and objective come from the mission seed, so the briefing can show them before the drop.
  // ?loadout=id,id,... and ?objective=nuke|vip|fortress force a loadout or objective for testing.
  const ovLoad = (qs.get('loadout') || '').split(',').filter((id) => STRAT_IDS.includes(id)), ovObj = (qs.get('objective') || '').split(',').filter(Boolean);
  if (!ovObj.length && ch && ch.play && ch.play.objective) ovObj.push(ch.play.objective);
  if (!ovObj.length && info.obj) ovObj.push(info.obj);     // (0.51) the offer's objective
  info.ovObj = ovObj;
  const pre = new Mission({ seed: info.seed, faction: info.faction, biome: info.biome, sessionMinutes: SMIN ?? S.warClock(session), events: false, missionN: n, opDone: n - 1, difficulty: levelFor(info), strain: qs.get('strain') ?? undefined, bump: (info && info.bump) | 0,
    loadout: ovLoad.length ? ovLoad : undefined, objectives: ovObj, kit: session.kit, wallet: session.wallet, names: session.names, defenders: !qs.has('skipstart') });
  info.loadout = pre.loadout.slice();
  if (keep) { info.ovObj = keep.ovObj || []; info.loadout = keep.loadout.slice(); }
  else if (!back) info.tod = qs.has('tod') ? ((Number(qs.get('tod')) % 24) + 24) % 24 : ch && ch.play.tod !== undefined ? ch.play.tod : pre.tod0;   // ?tod=14 forces the hour (testing)
  UI.setBriefHeader(n, session.score);
  if (briefCtl) briefCtl.cancel();
  const ctl = briefCtl = UI.runBriefing({
    info, mission: n, touch: input.touch, canEnd: session.missions.length > 0, again: !!keep,
    pre: { strain: pre.strain, objectives: pre.objectives.map((o) => o.type), defenders: pre.defenders, teams: pre.teams, ao: Math.round(pre.ao.size), difficulty: pre.difficulty, start: session.difficulty, climb: !!session.climb, lives: pre.hd.max, opBonus: pre.opBonus, opDone: pre.opDone },
    onReveal: () => audio.chirp(),
    onContinue: () => { briefCtl = null; audio.click(); deploy(); },
    onEnd: (stop) => endTap('btn-end', () => { stop(); briefCtl = null; endSession(true); }),     // (0.44: a second tap; ending by choice pays an SESF coin)
    // CANCEL: back to the armory. The mission keeps its map, enemy and hour for when you deploy again.
    onCancel: () => { briefCtl = null; audio.click(); holdMission(); persist(); goShop(); },
    onMenu: () => { audio.unlock(); audio.click(); outMenu(true); },
  });
  endLabels();
  // Build the terrain while the loading bar runs. The bar always lasts at least C.ui.minLoadSec.
  setTimeout(() => { if (briefCtl !== ctl) return; buildFor(info.biome, info.seed); ctl.terrainReady(); }, 80);
}
// MENU on the armory and the briefing: the same menu as in a mission (settings, controls, the field manual, squad names, the main
// menu), without what only makes sense in one.
function outMenu(on) {
  $('s-pause').classList.toggle('out', !!on); saveBtn();
  $('home-confirm').classList.add('hidden'); wantHome = false;
  UI.overlay('s-pause', !!on);
}
// The mission rolled for this briefing waits on the session: CANCEL, the main menu or a reload bring the same one back.
function holdMission() {
  if (!info || !session) return;
  session.held = { n: session.missions.length + 1, info: { op: info.op, faction: info.faction, biome: info.biome, seed: info.seed, tod: info.tod, obj: info.obj, bump: info.bump } };     // (0.51: and the offer's objective and bump)
}
// MAIN MENU (the pause menu, from anywhere). Out of a mission it just goes; the session is kept to resume (a new one that has not
// flown or rolled anything is simply dropped). In a mission it asks twice: the mission is not counted, the session goes back to how
// it was at the drop, and the same mission waits for RESUME (so it cannot be used to skip one).
let wantHome = false;
function goHome() {
  if (session && session.tutorial) {
    if (state === 'play' && mission && !mission.over && !wantHome) { wantHome = true; $('home-confirm').classList.remove('hidden'); audio.click(); return; }
    audio.click(); wantHome = false; quitTutorial(); toTitle(); return;
  }
  if (state === 'play' && mission && !mission.over) {
    if (!wantHome) { wantHome = true; $('home-confirm').classList.remove('hidden'); audio.click(); return; }
    if (startSnap) { const slot = session.slot; session = S.fixSession(JSON.parse(startSnap)); session.slot = slot; }     // (0.41: it stays in its slot)
    holdMission();
  } else if (state === 'brief') holdMission();
  audio.click(); wantHome = false;
  if (session && resumable(session)) persist();
  session = null; mission = null;
  toTitle();
}
const FACTION_OK = (f) => ['bugs', 'bots', 'squids'].includes(f);
const BIOME_OK = (b) => ['ice', 'grass', 'desert', 'jungle', 'moon', 'mars', 'city'].includes(b);

function deploy() {
  audio.unlock();
  holdMission();     // (0.41) the run is kept as it is now, with this mission waiting in it, until the mission is over
  // (0.48.1) every run has an id the SESF feed posts by, once each for its start and its end (feed.js)
  if (!session.opId) session.opId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
  if (session.feed === 1) session.feed = 2;     // (0.50.1: the start is no longer posted; one post an operation, at its end)
  startSnap = JSON.stringify(session);      // what RETRY MISSION puts back: credits, kit, score and time as they were at the drop
  persist();
  if (terrainKey !== `${info.biome}|${info.seed}`) buildFor(info.biome, info.seed);
  shots.length = 0; resetScape();
  mission = new Mission({ seed: info.seed, faction: info.faction, biome: info.biome, sessionMinutes: SMIN ?? S.warClock(session), events: true, missionN: session.missions.length + 1, opDone: session.missions.length, difficulty: levelFor(info), strain: qs.get('strain') ?? undefined, bump: (info && info.bump) | 0,
    loadout: info.loadout, keepOrder: true, objectives: info.ovObj, kit: session.kit, wallet: session.wallet, names: session.names, tod: info.tod,
    countdown: qs.has('skipstart') || BOT ? 0 : C.helldivers.countdown, defenders: !qs.has('skipstart'), ...chapterOpts() });
  bot = BOT ? makeBot() : null;
  enterPlay();
}
// Into the mission just made: the camera on the landing zone, the HUD, and (0.18) the tactical screen open for the countdown.
function enterPlay() {
  cam.x = mission.lz.x; cam.y = mission.lz.y; cam.follow = !mission.ls; cam.ao = mission.ao; nukeCue = null;   // it follows the squad until the player moves it (the last stand's cards aim it themselves)
  cam.view = window.innerWidth >= window.innerHeight ? C.world.viewWidth : 280;
  firePending = false; acc = 0; endHandled = false; overAt = 0; wantAbort = false;
  drawing = false; stroke = null; armed = false; tac = false; sel = null; box = null;
  document.body.classList.remove('tac-open', 'tac-hd', 'tac-sf', 'placing'); $('s-pause').classList.remove('out');
  hud.reset(); hud.setOp(info.op); hud.setMission(mission); UI.showScreen(null); UI.hideOverlays();
  state = 'play'; paused = false; soft = false; hud.setSoft(false); menuSoft = false; toggleSpeed(1); clearPlan();
  audio.humStart();
  castRadio = null; radioLog.clear(); hud.radioShow(radioWanted());     // (0.42.1: first, so the opening lines go in a phone's radio tab too)
  hud.message(t('msg.start', { op: info.op.toUpperCase(), tod: todName(info.tod), clock: todClock(info.tod) }), 2600);
  hud.radio(COMMS.startDrop);
  if (input.touch && window.innerHeight > window.innerWidth) mission.notice(t('ui.rotate'), 'info');     // (0.19.1: in the feed, not over the map)
  // (0.19.1) the panels start shut: the drop countdown and DEPLOY NOW wait above the dock, and TACTICAL (Tab) opens the sheet.
  // ?skipstart (tests) drops straight in.
  if ((!qs.has('skipstart') && !BOT) || mission.ls) {
    if (mission.defenders) { const d = mission.defenders; mission.notice(t('n.defenders', { n: d.n, place: t('place.' + (d.type === 'nuke' ? 'launch' : d.type === 'vip' ? 'pickup' : d.type)) }), 'good'); }
    if (mission.strain) mission.notice(t('strain.on', { name: t('strain.' + mission.strain) }), 'bad');     // (0.64)
    if (!mission.ls) hud.notice(t('tac.startNote'), 'info');     // (0.21: a line in the log, not a card over the squad; the tutorial teaches the rest)
  }
  hud.setTcTab('units'); setTac(true);     // (0.20: the command panel is up from the start, on the troops)
  // (0.27) a campaign chapter: the briefing first (the game waits under it), then the cast on the radio through the mission
  // (the radio was set up above: on a phone, every mission has it, since the feed lives there)
  const ch = storyChapter();
  if (ch && !BOT) {
    castRadio = new CastRadio(castSay, { chat: ['chat.camp', `chat.camp.c${ch.n}`], teach: ch.teach || [], tip: (txt) => { radioLog.add('mission', { tag: '', col: '', text: txt, narr: true }); hud.notice(txt, 'info'); } });
    hud.radioShow(true);
    audio.humStop();
    const lines = castLines(ch, 'brief'); radioLog.addLines('brief', lines);
    cinema.play('camp', lines, () => { if (state === 'play' && mission) audio.humStart(); }, campOpts(ch, 'brief'));
  }
}
// (0.28) the command radio: what the cast says goes in its log (and the feed, unless it is just chatter); tutorial and campaign only
const radioLog = new RadioLog();
radioLog.onAdd = (it) => { hud.radioAdd(radioLog, it); if (UI.isOn('s-radio')) UI.fillRadio(radioLog); };
// (0.42.1) a phone's feed (the notices and radio lines that went over the map) goes in the radio tab instead
hud.feed = (text, tone) => radioLog.add('mission', { tag: '', col: '', text, narr: true, tone });
const radioWanted = () => !BOT && !!mission && (!!mission.ls || !!(session && session.story) || applyLayout.last === 'phone');
function castSay(c, text, line) { radioLog.add('mission', line); if (!line.flavor) { audio.chirp(); hud.cast(c, text); } }
let radioFrom = null;
function openRadioLog(from) {
  if (!radioLog.items.length && !hud.radioOn) return;
  radioFrom = from;
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'play') { if (state !== 'play' || !mission || mission.over) return; paused = true; firePending = false; setPlacing(null); setDrawing(false); mission.setFiring(false); }
  UI.fillRadio(radioLog); UI.overlay('s-radio', true); hud.radioRead(radioLog);
}
function closeRadioLog() {
  UI.overlay('s-radio', false);
  if (radioFrom === 'pause') UI.overlay('s-pause', true); else if (radioFrom === 'play') { paused = false; audio.unlock(); }
  radioFrom = null;
}
// (0.38) what a chapter sets on its mission besides the map: no super heavy, a jammer site
function chapterOpts() { const ch = storyChapter(), p = ch && ch.play; return p ? { ...(p.boss === false ? { boss: false } : {}), ...(p.jammer ? { jammer: true } : {}), ...(p.hb === false ? { hellbombSides: false } : {}) } : {}; }
// (0.27) the chapter this mission is, in a story session (null otherwise), and the cinematic's options for it
let castRadio = null;
function storyChapter() { return session && session.story && info && info.chapter ? STORY.chapters.find((c) => c.n === info.chapter) || null : null; }
function campOpts(ch, mood) { return { mood, night: !!ch.night, planet: ch.arc || 'fronteria', head: t('cine.chapter', { n: ch.n, name: t(`cp.${STORY.id}.c${ch.n}`) }), tag: t(mood === 'brief' ? 'cine.brief' : 'cine.debrief') }; }

// ---------------- (0.19) the tutorial: the last stand on Mars ----------------
// A mission of its own, outside any session: a throwaway session holds its kit and credits (never saved), and a saved session is
// left as it was. A cinematic opens it (render/cinema.js); then the card (tutorial.js) walks through the controls. Once the base
// falls the Great Host glasses the plain while the camera pulls back, and a second cinematic shows Mars burning (finishLastStand).
let tut = null, glassCam = null, lsEnding = false;
const cinema = new Cinema(audio);
const lsLines = (kind, res) => (kind === 'intro' ? [1, 2, 3, 4, 5].map((k) => t('cine.in.' + k))
  : [t('cine.out.1'), t('cine.out.2', { saved: res ? res.civSaved || 0 : 0 }), t('cine.out.3'), t('cine.out.4')]);
function lsReset() {
  glassCam = null; lsEnding = false; cinema.stop(); armFocus = false;
  document.body.classList.remove('ls-warn', 'ls-glass'); $('glassfx').classList.remove('on', 'white', 'soft');
}
// (0.53) The tutorial is MISSION COMPLETE: the game stops and the player picks: fight on to the end (the stand goes on until the
// last Helldiver falls), or move on (straight into the campaign's first mission, or to the main menu). There is no extraction.
function lsComplete(saved) {
  S.save('tutDone', true);
  if (!soft) softPause(true);
  hud.ask(t('tut.done', { saved }), [
    { label: t('tut.fightOn'), primary: true, fn: () => { audio.click(); if (soft) softPause(false); } },
    { label: t('tut.toCampaign'), fn: () => leaveTutorial(true) },
    { label: t('tut.toMenu'), fn: () => leaveTutorial(false) },
  ], 1e9);
}
function leaveTutorial(campaign) {
  audio.click(); endHandled = true;
  setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  if (tut) { tut.close(); tut = null; }
  lsReset(); session = null; info = null;
  toTitle();
  if (campaign) { openCampaign(); playChapter(STORY.chapters[0]); }
}
function startLastStand() {
  lsReset();
  audio.unlock(); audio.click();
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  const L = LAST_STAND;
  session = S.newSession(S.load('callsign', ''), L.level); session.tutorial = true;
  info = { seed: L.seed, faction: L.faction, biome: L.biome, op: t('ls.op'), tod: L.tod, ovObj: [], loadout: null };
  buildFor(info.biome, info.seed);
  startSnap = null;
  shots.length = 0; resetScape();
  mission = new Mission({ seed: L.seed, faction: L.faction, biome: L.biome, sessionMinutes: 0, events: true, missionN: 2, difficulty: L.level, kit: session.kit, wallet: session.wallet,
    names: session.names, tod: L.tod, countdown: C.lastStand.countdown, lastStand: true, defenders: false, boss: false });
  info.loadout = mission.loadout.slice();
  bot = BOT ? makeBot() : null;
  enterPlay();
  if (tut) tut.close();
  tut = new Tutorial({
    get mission() { return mission; }, get touch() { return input.touch; }, get tac() { return tac; }, get tab() { return hud.tcTab; }, get soft() { return soft; }, cam,
    look: (g) => { if (!g || !mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = o.x + (g.cx - o.x) * 0.65; cam.y = o.y + (g.cy - o.y) * 0.65; },     // (the group, and the base at the edge of the view)
    lookAt: (x, y) => { if (!mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = (o.x + x) / 2; cam.y = (o.y + y) / 2; },     // (0.37: a spot and the base)
    lookBase: () => { if (!mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = o.x; cam.y = o.y; },
    onStep: () => { audio.chirp(); },     // (0.42.1: no HOLD THARSIS toast; the objective line says it)
    log: (h, b) => radioLog.add('mission', { tag: '', col: '', text: `${h}. ${b}`, narr: true }),     // (0.42.1) a card in the hold, kept in the radio tab
  });
  S.save('tutSeen', true);
  // the story first (the game waits under it), then the lessons
  const tu = tut;
  radioLog.addLines('brief', lsLines('intro')); castRadio = BOT ? null : new CastRadio(castSay, { cues: false, chat: ['chat.tut'] });     // (0.28: Base Tharsis on the command radio)
  cinema.play('intro', lsLines('intro'), () => { if (tut === tu && mission) { tut.start(); audio.humStart(); } });
}
function quitTutorial() {
  if (tut) { tut.close(); tut = null; }
  lsReset();
  session = null; mission = null;
}
// The base has fallen: the plain burns, the camera pulls back over the whole map, the HUD steps aside.
function lsGlass(now) {
  setPlacing(null); setDrawing(false); setTac(false); disarm(); deselect();
  if (soft) softPause(false);
  glassCam = { t0: now, view0: cam.view, x0: cam.x, y0: cam.y };
  document.body.classList.add('ls-glass', 'ls-warn');
}
function finishLastStand() {
  endHandled = true; setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  soft = false; hud.setSoft(false);
  const res = lastRes = mission.result();
  if (tut) { tut.close(); tut = null; }
  S.save('tutDone', true);
  UI.fillGlass(res, aarStand(res, session && session.callsign));
  castRadio = null; UI.radioBtn('btn-radio-g', radioLog.items.length > 0);
  state = 'glass'; audio.humStop(); lsEnding = true;      // (the map keeps drawing under the white-out)
  const end = () => { lsReset(); hud.reset(); UI.showScreen('s-glass'); };
  if (res.outcome !== 'glassed') { end(); return; }        // (left early: straight to the end screen)
  // a white-out, then Mars burning from space, then the end screen
  const fx = $('glassfx'); fx.classList.toggle('soft', !!settings.reduceFlash); fx.classList.add('white');
  audio.cineHit();
  radioLog.addLines('debrief', lsLines('outro', res));
  setTimeout(() => { if (state === 'glass') cinema.play('outro', lsLines('outro', res), () => { if (state === 'glass') end(); }); }, 1400);
}

function finishMission() {
  endHandled = true; setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  soft = false; hud.setSoft(false);
  const res = lastRes = mission.result();
  endMood = S.carriesOn(res.outcome) ? 'win' : 'lose';     // (0.30) the debrief's music: the win's or the loss's
  const t0 = tierNow();
  S.recordMission(session, info, res);
  // (0.24) a milestone reached: the level bonus, and what it opens in the armory (marked NEW there until bought)
  const t1 = tierNow();
  let ms = null;
  if (t1 > t0 && S.carriesOn(res.outcome)) {
    let bonus = 0; const fresh = [];
    for (let k = t0 + 1; k <= t1; k++) { bonus += C.ranks.bonus[k - 1] || 0; fresh.push(...tierItems(session.kit, k)); }
    session.wallet.bal += bonus; session.score += bonus; session.fresh = fresh;     // (0.51: credits earned, so score)
    const names = fresh.map((id) => shopItems(session.kit).find((it) => it.id === id)).filter(Boolean).map((it) => ({ n: it.orb ? UI.shortName(it.orb) : it.name, k: t('kit.tag.' + it.section) }));
    ms = { k: t1, of: TIER_MAX, done: doneN(session), bonus, names, next: C.ranks.at[t1] || 0, level: S.levelNow(session) };     // (0.31: and the next mission's level)
  }
  // Extracted, or the primary objective done: the session goes on. A failed mission ends it, unless the player retries it.
  // (0.46) A failed mission ends the operation: its slot is cleared too, so an ended operation can't be loaded again. RETRY
  // MISSION saves it back (the run keeps its slot number), so a retried mission is still kept.
  // (0.51) what comes next: a commendation to pick (while there is room for one) and the next mission's offers, kept with the run
  // so a reload asks the same; the bot takes the first of each
  if (S.carriesOn(res.outcome) && !session.tutorial) {
    const st = !!(session.story && chapterFor(session, session.missions.length + 1));
    session.pend = { perks: perkRoom(session.kit) ? rollPerks() : [], offers: S.rollOffers(session, Math.random, settings.enemy, st), story: st };
    if (BOT) { if (session.pend.perks.length) addPerk(session.kit, session.pend.perks[0]); session.next = session.pend.offers[0]; session.pend = null; }
  }
  if (S.carriesOn(res.outcome)) persist(); else { S.drop(runKey(session)); if (session.slot) S.clearSlot(session.slot); }
  // (0.37) a campaign chapter cleared: kept on this browser, with the run as it stands, to carry on from (or replay the next)
  if (session.story && info.chapter && S.carriesOn(res.outcome)) S.chapterCleared(session, info.chapter);
  retryArm = false;
  UI.fillDebrief(info, res, session, aarMission(session, info, res), startCredits());
  endArmed = null; endLabels();
  state = 'debrief'; audio.humStop(); hud.reset(); castRadio = null;
  const show = () => {
    if (state !== 'debrief') return;
    UI.showScreen('s-debrief');
    if (ms) UI.milestone(ms, { onShow: () => { audio.click(); UI.milestone(null); msShow(true); }, onLater: () => { audio.click(); UI.milestone(null); } });
  };
  // (0.27) a campaign chapter: its debrief plays first (won or lost), then the screen
  const ch = storyChapter();
  if (ch && !BOT) { const lines = castLines(ch, S.carriesOn(res.outcome) ? 'win' : 'lose', res); radioLog.addLines('debrief', lines); cinema.play('camp', lines, show, campOpts(ch, S.carriesOn(res.outcome) ? 'win' : 'lose')); }
  else show();
  UI.radioBtn('btn-radio-d', !!ch && radioLog.items.length > 0);
}
// (0.51) the level a mission flies at: the operation's climb, and the offer's bump on top for that mission only
function levelFor(i) { return Math.min(TOP, S.levelNow(session) + ((i && i.bump) | 0)); }
function startCredits() { try { return JSON.parse(startSnap).wallet.bal; } catch { return null; } }
// RETRY MISSION: the session goes back to how it was at the drop (credits, kit, score, time) and the same mission loads again.
// The result just flown is dropped.
function retryMission() {
  if (!startSnap || !info) return;
  if (!retryArm) { retryArm = true; audio.click(); UI.armRetry(true); return; }
  audio.click(); retryArm = false;
  { const slot = session.slot; session = S.fixSession(JSON.parse(startSnap)); session.slot = slot; }     // (0.41: it stays in its slot)
  lastRes = null;
  persist();
  goBrief(true);
}

// (0.44) END OPERATION: in the armory, the briefing (from the second mission) and the debrief after a mission that carried on. It
// takes a second tap, and ending by choice pays an SESF coin (session.js earnCoin) for a later operation's armory.
function coinNow() { const last = session && session.missions[session.missions.length - 1]; return !session || session.tutorial || !last || !S.carriesOn(last.outcome) ? null : S.coinPreview(session); }
function endLabels() {
  if (!session) return;
  const cn = coinNow(), sub = cn ? t('end.' + cn, { n: S.COIN_MAX, v: S.fmtNum(S.coinWorth(session)) }) : '';
  for (const id of ['shop-end', 'btn-end', 'btn-end-d']) UI.endBtn($(id), endArmed === id, sub);
  $('shop-end').classList.toggle('hidden', !session.missions.length || !!session.tutorial);
}
function endTap(id, go) {
  if (endArmed !== id) {
    endArmed = id; audio.click(); endLabels(); clearTimeout(endT);
    endT = setTimeout(() => { if (endArmed === id) { endArmed = null; endLabels(); } }, 5000);
    return;
  }
  clearTimeout(endT); endArmed = null; audio.click(); go();
}
function endSession(byChoice = false) {
  state = 'final'; audio.humStop(); endArmed = null; coinMode = false;
  const coin = byChoice && coinNow() ? S.earnCoin(session) : null;      // (0.44) an SESF coin for ending it by choice
  const fin = S.finalise(session);
  const block = aarSession(session, fin);      // (0.27: the after action report, ready for Discord)
  if (session.feed !== 3 && !BOT) { session.feed = 3; feedEnd(session, fin, settings); }     // (0.43) the SESF feed: the score, and how far it got
  lastFin = { fin, block };
  UI.fillFinal(session, fin, block, coin);
  // (0.50.1) said on the final screen: this operation's result went to the SESF Discord (Settings > SESF feed)
  const shared = !session.tutorial && session.missions.length > 0 && feedOn(settings) && !BOT;
  $('f-feed').classList.toggle('hidden', !shared); if (shared) $('f-feed').textContent = t('fin.posted');
  S.drop(runKey(session));
  if (session.slot) { S.clearSlot(session.slot); drawLoadBtn(); }     // (0.46) an ended operation leaves its slot empty
  UI.showScreen('s-final');
}

function togglePause(force) {
  if (UI.isOn('s-saves')) { closeSaves(); return; }
  if (UI.isOn('s-controls')) { closePanel('s-controls'); return; }
  if (UI.isOn('s-manual')) { closePanel('s-manual'); return; }
  if (UI.isOn('s-map')) { closeMap(); return; }
  if (UI.isOn('s-info')) { closeInfo(); return; }
  if (UI.isOn('s-armory')) { closeArmory(); return; }
  if (UI.isOn('s-twitch')) { closeTwitch(); return; }
  if (UI.isOn('s-feedback')) { closeFeedback(); return; }
  if (UI.isOn('s-credits')) { closeCredits(); return; }
  if (UI.isOn('s-radio')) { closeRadioLog(); return; }
  if (UI.isOn('s-names')) { closeNames(false); return; }
  if (state === 'brief' || state === 'shop' || state === 'next') { if (!UI.isOn('s-settings')) outMenu(force !== undefined ? force : !UI.isOn('s-pause')); return; }
  if (state !== 'play' || !mission || mission.over) return;
  if (UI.isOn('s-settings')) return;
  if (soft) { soft = false; hud.setSoft(false); paused = false; force = true; }   // a soft pause opens into the full menu
  paused = force !== undefined ? force : !paused;
  firePending = false; setPlacing(null); setDrawing(false); disarm(); setTac(false); if (mission) mission.setFiring(false);
  $('s-pause').classList.remove('out'); saveBtn();
  UI.overlay('s-pause', paused);
  $('abort-confirm').classList.add('hidden'); wantAbort = false; $('home-confirm').classList.add('hidden'); wantHome = false;
  if (paused) audio.humStop(); else { audio.unlock(); audio.humStart(); }
}

// The soft pause (the pause button, or P): the game stops, nothing opens. Pan, zoom, look at the map and the squads, then go on.
function softPause(force) {
  if (UI.isOn('s-pause') && !soft) { togglePause(false); return; }   // P with the menu open resumes, as it did before
  if (UI.anyOverlay()) { togglePause(); return; }                      // with a panel open, it closes the panel first
  if (state !== 'play' || !mission || mission.over) return;
  const on = force !== undefined ? !!force : !soft;
  if (on === soft) return;
  if (!on) menuSoft = false;
  soft = on; paused = on;
  // (0.22: in the pause, orders, builds and calls are planned: they go out on RESUME) (0.53.4: a build picked stays picked across
  // the pause and RESUME, so it can be put down either way)
  firePending = false; if (!(placing && placing.startsWith('build:'))) setPlacing(null); setDrawing(false); mission.setFiring(false); camPan = null;
  hud.setSoft(on);
  if (on) { audio.humStop(); audio.click(); } else { audio.unlock(); audio.humStart(); audio.click(); }
}

function openSettings(from) {
  settingsReturn = from;
  UI.buildSettings(settings, onSettingChange);
  $('btn-hideui-m').classList.toggle('hidden', state !== 'play');
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'notice') UI.overlay('s-notice', false);
  UI.overlay('s-settings', true);
}
function closeSettings() {
  UI.overlay('s-settings', false);
  if (settingsReturn === 'pause') UI.overlay('s-pause', true);
  if (settingsReturn === 'notice') UI.overlay('s-notice', true);
  if (settingsReturn === 'soft') afterPanel();
  settingsReturn = null;
}

// ---------------- squad names ----------------
function openNames(from) {
  namesReturn = from;
  UI.buildNames(session ? session.names : S.getNames());
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'settings') UI.overlay('s-settings', false);
  if (from === 'lock') UI.overlay('s-lock', false);
  UI.overlay('s-names', true);
}
function closeNames(saveIt) {
  if (saveIt) {
    const n = UI.readNames(S.cleanName);
    S.saveNames(n);
    if (session) { session.names = n; if (state !== 'title') persist(); }
    if (mission) mission.setNames(n);
    if (mission) hud.notice(t('names.updated'), 'info');
  }
  UI.overlay('s-names', false);
  if (namesReturn === 'pause') UI.overlay('s-pause', true);
  if (namesReturn === 'settings') UI.overlay('s-settings', true);
  if (namesReturn === 'lock') UI.overlay('s-lock', true);
  namesReturn = null;
}

// ---------------- the armory during a mission ----------------
function drawArmory(note) {
  armNote = note; armBal = mission ? mission.wallet.bal : 0;
  UI.renderLiveArmory($('tc-arm'), {
    kit: session.kit, wallet: mission ? mission.wallet : session.wallet, note, tier: tierNow(), any: false, fresh: session.fresh, focus: armFocus,
    rank: rankLine(),
    onBuy: (id) => {
      armFocus = false;
      const r = mission.spend(id, tierNow());
      if (r.ok && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      const out = r.swapped ? shopItems(session.kit).find((it) => it.orb === r.swapped || it.id === 'own:' + r.swapped) : null;
      const msg = r.slot >= 0 && r.slot !== undefined ? t(out ? 'arm.swapped' : 'arm.slotted', { name: r.item.name.toUpperCase(), n: r.slot + 2, old: out ? out.name.toUpperCase() : '' }) : t('arm.bought', { name: r.item.name.toUpperCase() });
      if (r.ok) { audio.ready(); persist(); hud.toast(msg, 2200); drawArmory(); } else { audio.deny(); drawArmory(deny(r.reason)); }
    },
    // (0.47) the tutorial: put a stratagem back in the bar (one a new purchase took the slot of)
    onEquip: session.tutorial ? (sid) => {
      const r = mission.equipLive(sid);
      if (!r.ok) { audio.deny(); drawArmory(); return; }
      const nm = (k) => (shopItems(session.kit).find((it) => it.orb === k) || {}).name || k;
      audio.ready(); hud.toast(t(r.swapped ? 'arm.eqSwap' : 'arm.eqIn', { name: String(nm(sid)).toUpperCase(), n: r.slot + 2, old: r.swapped ? String(nm(r.swapped)).toUpperCase() : '' }), 2200); drawArmory();
    } : null,
    onPoor: () => { audio.deny(); hud.toast(deny('funds'), 1400); },
    onTip: (b, it, ms) => hud.tip(b, () => `<b>${it.orb ? it.orb.toUpperCase() : it.name.toUpperCase()}</b> ${it.blurb}`, null, ms),
    onTipLeave: () => hud.tipLeave(),
  });
}
// (0.61) ARMORY in a mission (the command panel's tab, Y, the pause menu's) opens the armory as a window, like the one before
// each mission, and the mission waits while it is open. What can be bought in the field is bought (or paid toward with "+")
// and works at once; the rest says BETWEEN MISSIONS. The tutorial has no between-missions: everything open can be bought.
let armFrom = null;
function drawArm(note) {
  const tutM = !!session.tutorial;
  $('arm-eyebrow').textContent = t('arm.liveEye');
  UI.renderShop($('arm-root'), {
    kit: session.kit, wallet: mission.wallet, live: true, any: tutM, liveEquip: tutM, note, tier: tierNow(), fresh: session.fresh, focus: armFocus,
    onBuy: (id) => {
      armFocus = false;
      const r = mission.spend(id, tierNow());
      if (r.ok && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      const out = r.swapped ? shopItems(session.kit).find((it) => it.orb === r.swapped || it.id === 'own:' + r.swapped) : null;
      const msg = r.ok && r.slot >= 0 && r.slot !== undefined ? t(out ? 'arm.swapped' : 'arm.slotted', { name: r.item.name.toUpperCase(), n: r.slot + 2, old: out ? out.name.toUpperCase() : '' }) : r.ok ? t('arm.bought', { name: r.item.name.toUpperCase() }) : '';
      if (r.ok) { audio.ready(); persist(); drawArm(msg); } else { audio.deny(); drawArm(deny(r.reason)); }
    },
    onPayStep: (id, n) => { const r = mission.payIn(id, n, tierNow()); if (r.ok) payTick(); return r; },
    onPayEnd: (id, total, r) => {
      armFocus = false;
      if (!r || (!r.ok && !total)) { audio.deny(); drawArm(deny(r ? r.reason : 'unknown')); return; }
      if (r.bought && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      if (r.bought) audio.ready();
      persist();
      const it = shopItems(session.kit).find((x) => x.id === id), nm = String((r.item || it || {}).name || '').toUpperCase();
      drawArm(r.bought ? t('arm.bought', { name: nm }) : t('arm.paidIn', { n: S.fmtNum(total), name: nm, left: S.fmtNum(it ? it.due : 0) }));
    },
    // (0.47) the tutorial: put a stratagem back in the bar (one a new purchase took the slot of)
    onEquip: tutM ? (sid) => {
      const r = mission.equipLive(sid);
      if (!r.ok) { audio.deny(); drawArm(); return; }
      const nm = (k) => (shopItems(session.kit).find((it) => it.orb === k) || {}).name || k;
      audio.ready(); drawArm(t(r.swapped ? 'arm.eqSwap' : 'arm.eqIn', { name: String(nm(sid)).toUpperCase(), n: r.slot + 2, old: r.swapped ? String(nm(r.swapped)).toUpperCase() : '' }));
    } : null,
    onUnequip: () => {},
  });
}
function openArmory(from) {
  if (state !== 'play' || !mission || mission.over) return;
  if (UI.isOn('s-armory')) { closeArmory(); return; }
  if (UI.anyOverlay() && !UI.isOn('s-pause')) return;
  armFrom = from === 'pause' || UI.isOn('s-pause') ? 'pause' : soft ? 'soft' : paused ? 'pause' : 'play';
  paused = true; firePending = false; setPlacing(null); setDrawing(false); disarm(); mission.setFiring(false);
  UI.overlay('s-pause', false);
  drawArm(); armFocus = false;
  UI.overlay('s-armory', true);
  audio.click();
}
function closeArmory() {
  if (!UI.isOn('s-armory')) return;
  UI.overlay('s-armory', false);
  if (mission && tac) hud.fillTactical(mission, sel);      // (what was bought shows in the panel)
  if (armFrom === 'pause') UI.overlay('s-pause', true); else if (armFrom === 'soft') afterPanel(); else { paused = false; audio.unlock(); }
  armFrom = null;
}

// ---------------- mission info and the project page ----------------
// MISSION INFO: what this mission is and how to finish it, step by step, with the current step lit. The game waits while it is open.
let infoFrom = null, creditsFrom = null;
function openInfo(from) {
  if (state !== 'play' || !mission || UI.isOn('s-info')) return;
  infoFrom = from || (soft ? 'soft' : paused ? 'pause' : 'play');
  paused = true; firePending = false; setPlacing(null); setDrawing(false); mission.setFiring(false);
  UI.fillMissionInfo(mission, info);
  UI.overlay('s-pause', false); UI.overlay('s-info', true);
}
function closeInfo() {
  UI.overlay('s-info', false);
  if (infoFrom === 'pause') UI.overlay('s-pause', true); else if (infoFrom === 'soft') afterPanel(); else { paused = false; audio.unlock(); }
  infoFrom = null;
}
// ---------------- the tactical map ----------------
let mapFrom = null;
function openMap() {
  if (state !== 'play' || !mission || UI.isOn('s-map')) return;
  mapFrom = soft ? 'soft' : paused ? 'pause' : 'play';
  paused = true; firePending = false; setPlacing(null); setDrawing(false); mission.setFiring(false);
  UI.overlay('s-pause', false); UI.overlay('s-map', true);
  renderer.drawBigMap($('bigmap'), mission, cam);
  audio.click();
}
function closeMap() {
  UI.overlay('s-map', false);
  if (mapFrom === 'pause') UI.overlay('s-pause', true); else if (mapFrom === 'soft') afterPanel(); else { paused = false; audio.unlock(); }
  mapFrom = null;
}
{
  const bm = $('bigmap');
  bm.addEventListener('pointerdown', (e) => {
    if (!mission) return;
    const r = bm.getBoundingClientRect();
    const a = mission.ao;
    cam.x = Math.max(a.x0, Math.min(a.x1, a.x0 + ((e.clientX - r.left) / r.width) * a.size));
    cam.y = Math.max(a.y0, Math.min(a.y1, a.y0 + ((e.clientY - r.top) / r.height) * a.size));
    cam.follow = false;
    closeMap();
  });
  $('map-follow').onclick = () => { cam.follow = true; closeMap(); };
  $('map-close').onclick = () => closeMap();
}

// ---------------- (0.41) SAVE GAME and LOAD GAME: three slots on this browser ----------------
// SAVE GAME (the menu, in an operation): the run as it stands between missions, or during one as it was at the drop. Saved to a
// slot, the run keeps saving itself there after every mission. LOAD GAME (the title): a slot's run carries on from the armory.
let svMode = 'load', svArm = null, svNote = '';
const saveBtn = () => $('btn-save-m').classList.toggle('hidden', !session || !!session.tutorial);
function slotInfo(s, n) {
  if (!s) return null;
  const r = s.run, ch = r.story ? chapterFor(r, r.missions.length + 1) : null;
  return { n, at: s.at, camp: !!r.story, ch: ch ? ch.n : 0, chT: ch ? t(`cp.${STORY.id}.c${ch.n}`) : '', op: S.opOf(r), cs: r.callsign || '',
    done: doneN(r), next: r.missions.length + 1, level: S.levelNow(r), rank: tierFor(doneN(r)), cr: (r.wallet && r.wallet.bal) || 0, cur: !!(session && session.slot === n) };
}
function drawSaves() {
  const slots = S.getSlots(), mid = svMode === 'save' && state === 'play' && mission && !mission.over;
  const live = (k) => S.load(k, null);
  UI.fillSaves(svMode, slots.map((s, i) => slotInfo(s, i + 1)), {
    arm: svArm, note: svNote, mid,
    replaces: (n) => { const s = slots[n - 1], cur = s && live(s.key); return !!(cur && resumable(cur) && cur.slot !== n) ? (s.key === 'campRun' ? 'camp' : 'quick') : null; },
    onSave: (n) => {
      if (slots[n - 1] && svArm !== `save${n}`) { svArm = `save${n}`; svNote = ''; audio.click(); drawSaves(); return; }
      svArm = null;
      if (svMode === 'auto') { session.slot = n; UI.overlay('s-saves', false); audio.click(); persist(); goBrief(); return; }     // (0.46) on to the drop
      const ok = S.putSlot(n, runKey(session), keptRun());
      if (ok) { session.slot = n; persist(); audio.ready(); svNote = t('sv.saved', { n }); } else { audio.deny(); svNote = t('sv.fail'); }
      drawSaves();
    },
    onLoad: (n) => {
      const s = slots[n - 1]; if (!s) return;
      const rep = live(s.key);
      if (rep && resumable(rep) && rep.slot !== n && svArm !== `load${n}`) { svArm = `load${n}`; svNote = ''; audio.click(); drawSaves(); return; }
      svArm = null;
      S.save(s.key, s.run); storyPick = null;
      UI.overlay('s-saves', false);
      beginSession(true, s.key);
    },
    onCode: async (n) => {
      const s = slots[n - 1]; if (!s) return;
      audio.click(); svCodeArm = false; codeArmBtn();
      $('sv-code-ta').value = await S.runToCode(s.key, s.run);
      await copyCode(t('sv.slotCoded', { n }));
    },
    onSkip: () => { session.noSave = true; UI.overlay('s-saves', false); audio.click(); persist(); goBrief(); },     // (0.46) deploy without saving
    onDelete: (n) => {
      if (svArm !== `del${n}`) { svArm = `del${n}`; svNote = ''; audio.click(); drawSaves(); return; }
      svArm = null; S.clearSlot(n);
      if (session && session.slot === n) { session.slot = null; persist(); }
      audio.click(); svNote = t('sv.deleted', { n }); drawSaves(); drawLoadBtn();
    },
  });
}
// (0.53.12) SAVE CODE, under the slots: in SAVE GAME, this operation as a code to copy; in LOAD GAME, a box to paste one into
// (or a slot's, from its CODE button). A code loads as LOAD does: the run carries on from the armory, and takes a free slot.
let svCodeArm = false;
const codeArmBtn = () => { $('sv-code-load').textContent = t(svCodeArm ? 'sv.loadArm' : 'sv.loadCode'); $('sv-code-load').classList.toggle('danger', svCodeArm); };
async function copyCode(pre = '') {
  const ta = $('sv-code-ta'), msg = $('sv-code-msg'), ro = ta.readOnly;
  let ok = false;
  try { await navigator.clipboard.writeText(ta.value); ok = true; }
  catch { ta.readOnly = false; ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } ta.readOnly = ro; }
  if (!ok) { ta.focus(); ta.select(); }
  msg.textContent = [pre, t(ok ? 'sv.codeCopied' : 'sv.codeHand')].filter(Boolean).join(' ');
}
async function fillCode() {
  const save = svMode === 'save', ta = $('sv-code-ta');
  $('sv-code').classList.toggle('hidden', !!(svMode === 'auto' || (save && (!session || session.tutorial))));
  $('sv-code-load').classList.toggle('hidden', save);
  $('sv-code-copy').classList.toggle('hidden', !save);
  ta.readOnly = save; ta.value = ''; $('sv-code-msg').textContent = ''; svCodeArm = false; codeArmBtn();
  const mid = save && state === 'play' && mission && !mission.over;
  $('sv-code-p').textContent = save ? t('sv.codeSave') + (mid ? ' ' + t('sv.codeMid') : '') : t('sv.codeLoad');
  ta.placeholder = save ? '' : 'OFS1-…';
  if (save && session && !session.tutorial) ta.value = await S.runToCode(runKey(session), keptRun());
}
$('sv-code-copy').onclick = () => { audio.click(); copyCode(); };
$('sv-code-ta').oninput = () => { if (svCodeArm) { svCodeArm = false; codeArmBtn(); } $('sv-code-msg').textContent = ''; };
$('sv-code-load').onclick = async () => {
  const r = await S.codeToRun($('sv-code-ta').value), msg = $('sv-code-msg');
  if (r.err) { audio.deny(); svCodeArm = false; codeArmBtn(); msg.textContent = t('sv.code.' + r.err); return; }
  const rep = S.load(r.key, null);
  if (rep && resumable(rep) && !svCodeArm) { svCodeArm = true; codeArmBtn(); audio.click(); msg.textContent = t(r.key === 'campRun' ? 'sv.replaceCamp' : 'sv.replaceQuick'); return; }
  svCodeArm = false; codeArmBtn();
  S.save(r.key, r.run); storyPick = null;
  UI.overlay('s-saves', false);
  beginSession(true, r.key);
};
function openSaves(mode) {
  audio.unlock(); audio.click();
  svMode = mode; svArm = null; svNote = '';
  if (mode === 'save') UI.overlay('s-pause', false);
  drawSaves(); fillCode();
  $('sv-skip').classList.toggle('hidden', mode !== 'auto');
  UI.overlay('s-saves', true);
}
function closeSaves() {
  UI.overlay('s-saves', false); audio.click();
  if (svMode === 'save') UI.overlay('s-pause', true); else drawLoadBtn();
}
// the title's LOAD GAME: how many of the slots hold an operation
function drawLoadBtn() { const n = S.getSlots().filter(Boolean).length; $('tt-load-sub').textContent = n ? t('title.loadSub', { n, of: S.SLOTS }) : t('title.loadNone'); }
$('btn-save-m').onclick = () => openSaves('save');
$('btn-load-t').onclick = () => openSaves('load');
$('sv-back').onclick = closeSaves; $('sv-x').onclick = closeSaves;

function openCredits(from) {
  creditsFrom = from;
  if (from === 'pause') UI.overlay('s-pause', false);
  for (const e of document.querySelectorAll('.cr-music')) e.innerHTML = musicCredits();
  UI.overlay('s-credits', true);
}
function closeCredits() {
  UI.overlay('s-credits', false);
  if (creditsFrom === 'pause') UI.overlay('s-pause', true);
  creditsFrom = null;
}
hud.onInfo = () => openInfo();
for (const a of document.querySelectorAll('a.fb')) a.href = C.share.feedbackUrl;
// (0.62.8) FEEDBACK opens a form in the game: what is typed goes to the SESF Discord through the feed (feed.js feedFeedback),
// with the debug report if the box is ticked. The links keep the Discord's address, for a middle click and for copies of the
// game that cannot send; the form has OPEN THE DISCORD too.
let fbUnder = null;
function fbDevice() {
  const ua = navigator.userAgent, touch = document.body.classList.contains('touch');
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return `${touch ? (Math.min(innerWidth, innerHeight) < 600 ? 'phone' : 'tablet') : 'computer'} (${[os, br].filter(Boolean).join(' ')}, ${innerWidth}x${innerHeight})`;
}
function fbCount() { $('fb-count').textContent = t('fb.count', { n: $('fb-text').value.length, max: FB_MAX }); }
function openFeedback() {
  fbUnder = ['s-pause', 's-credits'].find((id) => UI.isOn(id)) || null;
  if (fbUnder) UI.overlay(fbUnder, false);
  const can = feedbackCan() === 'ok';
  $('fb-msg').className = 'fine fb-msg'; $('fb-msg').textContent = can ? '' : t('fb.offline');
  $('fb-send').disabled = !can; $('fb-discord').href = C.share.feedbackUrl;
  fbCount(); UI.overlay('s-feedback', true);
  if (!document.body.classList.contains('touch')) setTimeout(() => $('fb-text').focus(), 30);
}
function closeFeedback() { UI.overlay('s-feedback', false); if (fbUnder) UI.overlay(fbUnder, true); fbUnder = null; }
for (const a of document.querySelectorAll('a.fb')) a.addEventListener('click', (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); openFeedback(); });
// (0.62.9) Folds: on a phone the long reading on the way into a mission (how an operation works, the situation, the squad's
// stratagems) is shut behind its heading, so the screen fits without scrolling; a tap on the heading opens it.
for (const h of document.querySelectorAll('[data-fold]')) {
  const flip = () => { const box = $(h.dataset.fold); if (box) { box.classList.toggle('open'); h.setAttribute('aria-expanded', box.classList.contains('open')); audio.click(); } };
  h.addEventListener('click', flip); h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
}
$('fb-text').addEventListener('input', fbCount);
for (const k of ['keydown', 'keyup', 'keypress']) $('fb-text').addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Escape') closeFeedback(); });     // typing is not the game's keys; Escape shuts the form
$('fb-x').onclick = closeFeedback; $('fb-cancel').onclick = closeFeedback;

// ---------------------------------------------------------------- (0.62.22) Twitch chat
// A streamer connects their channel (Settings > TWITCH); the game reads its chat, nothing more. Chatters name the SEAF troopers
// coming down, and every couple of minutes chat votes for help or trouble (chatplay.js; what each does: sim/chat.js).
const TW_KEY = 'ofs.twitch';
const twOpt = { ch: '', on: false, names: true, votes: true };
try { Object.assign(twOpt, JSON.parse(localStorage.getItem(TW_KEY) || '{}')); } catch { /* defaults */ }
const twSave = () => { try { localStorage.setItem(TW_KEY, JSON.stringify(twOpt)); } catch { /* not remembered */ } };
const chatPlay = new ChatPlay(); chatPlay.names = twOpt.names !== false; chatPlay.votes = twOpt.votes !== false;
const twitch = new TwitchChat((user, text, name) => chatPlay.onChat(user, text, name), () => twShow());
function twShow() {
  const s = twitch.state, on = s === 'on' || s === 'connecting';
  $('tw-go').textContent = t(on ? 'tw.disconnect' : 'tw.connect');
  $('tw-go').classList.toggle('primary', !on);
  $('tw-msg').className = 'fine fb-msg' + (s === 'error' || s === 'bad' ? ' bad' : s === 'on' ? ' ok' : '');
  $('tw-msg').textContent = t('tw.st.' + s, { ch: twitch.channel, n: chatPlay.pool.length });
}
let twUnder = null;
function openTwitch() {
  twUnder = ['s-settings'].find((id) => UI.isOn(id)) || null;
  if (twUnder) UI.overlay(twUnder, false);
  $('tw-ch').value = twitch.channel || twOpt.ch || ''; $('tw-names').checked = chatPlay.names; $('tw-votes').checked = chatPlay.votes;
  twShow(); UI.overlay('s-twitch', true);
}
function closeTwitch() { UI.overlay('s-twitch', false); if (twUnder) UI.overlay(twUnder, true); twUnder = null; }
function twToggle() {
  audio.click();
  if (twitch.state === 'on' || twitch.state === 'connecting') { twitch.disconnect(); twOpt.on = false; chatPlay.reset(); }
  else { const ok = twitch.connect($('tw-ch').value); if (ok) { twOpt.ch = twitch.channel; twOpt.on = true; chatPlay.reset(); } }
  twSave(); twShow();
}
$('btn-twitch-m').onclick = openTwitch; $('tw-x').onclick = closeTwitch; $('tw-close').onclick = closeTwitch; $('tw-go').onclick = twToggle;
$('tw-ch').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') twToggle(); else if (e.key === 'Escape') closeTwitch(); });
$('tw-names').onchange = (e) => { chatPlay.names = twOpt.names = e.target.checked; twSave(); };
$('tw-votes').onchange = (e) => { chatPlay.votes = twOpt.votes = e.target.checked; twSave(); };
if (twOpt.on && twOpt.ch) twitch.connect(twOpt.ch);     // the channel from last time
// each frame of play: names waiting for the next troopers, the vote, and its readout at the top of the screen
let twDrawT = 0, twLast = '';
function twTick(m, dt) {
  const box = $('tw-vote'), live = twitch.state === 'on' && !tut;
  if (!live) { if (twLast !== 'off') { box.classList.add('hidden'); twLast = 'off'; } if (m.guests.length) m.guests.length = 0; return; }
  chatPlay.topUp(m);
  const r = chatPlay.tick(m, true);
  if (r) {
    const what = r.kind ? t('tw.opt.' + r.kind) : '';
    m.notice(!r.kind ? t('tw.none') : t(r.ok ? 'tw.won' : 'tw.fail', { what }), !r.kind ? 'dim' : r.ok ? (CHAT_HELP[r.kind] ? 'good' : 'bad') : 'dim');
    if (r.kind && r.ok) audio.click();
  }
  twDrawT -= dt; if (twDrawT > 0 && !r) return; twDrawT = 0.25;
  const v = chatPlay.view(m), mmss = (s) => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
  let key, head, time, rows = '', foot = '';
  if (v.open) {
    const top = Math.max(1, ...v.options.map((o) => o.n));
    head = t('tw.vote'); time = mmss(Math.min(v.left, C.twitch.voteSec - 0.01)); foot = t('tw.how');
    rows = v.options.map((o, i) => `<div class="tw-o${CHAT_HELP[o.kind] ? '' : ' bad'}"><i style="width:${Math.round(o.n / top * 100)}%"></i><span><kbd>!${i + 1}</kbd>${t('tw.opt.' + o.kind)}</span><b>${o.n}</b></div>`).join('');
    key = 'v' + time + v.options.map((o) => o.n).join(',');
  } else if (chatPlay.votes && !m.over) { head = t('tw.next'); time = mmss(Math.min(v.next, 5999)); key = 'n' + time; }
  else { head = t('tw.idle', { n: chatPlay.pool.length }); time = ''; key = 'i' + chatPlay.pool.length; }
  if (key === twLast) return; twLast = key;
  box.classList.remove('hidden'); $('tw-vh').textContent = head; $('tw-t').textContent = time; $('tw-rows').innerHTML = rows; $('tw-f').textContent = foot;
}
$('fb-send').onclick = () => {
  const m = mission, where = state === 'play' && m ? `mission ${m.missionN}, ${m.faction.id}, level ${m.difficulty}` : state;
  const r = feedFeedback($('fb-text').value, { callsign: (session && session.callsign) || S.load('callsign', ''), version: C.share.version, device: fbDevice(), where,
    report: $('fb-report').checked ? debugReport() : '' });
  const el = $('fb-msg'); el.className = 'fine fb-msg' + (r === 'sent' ? ' ok' : ''); el.textContent = t('fb.' + r);
  if (r === 'sent') { $('fb-text').value = ''; fbCount(); audio.click(); setTimeout(() => { if (UI.isOn('s-feedback')) closeFeedback(); }, 1400); }
};
for (const a of document.querySelectorAll('a.sp')) { a.href = C.share.sponsorUrl; a.classList.toggle('hidden', !C.share.sponsorUrl); }     // (0.37) GitHub Sponsors
// (0.62.26) Playing offline. The website keeps a copy of itself (sw.js) so it opens with no connection once it has been opened
// once; on a phone, adding it to the home screen makes that an app. On a computer, PLAY OFFLINE downloads the one-file game.
// Opened from that file there is nothing to do, so the button is hidden.
{
  const web = /^https?:$/.test(location.protocol), btn = $('btn-offline-t'), sub = $('tt-off-sub');
  let ask = null;     // the browser's own install prompt, where it offers one (Chrome, Edge, Android)
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); ask = ev; });
  if (web && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
      // everything this first visit loaded before the worker was in charge: it keeps a copy of each
      const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map((e) => e.name)];
      (reg.active || navigator.serviceWorker.controller)?.postMessage({ keep: urls });
    }).catch(() => { /* no offline copy: the game still plays online */ });
  }
  if (btn) {
    btn.classList.toggle('hidden', !web);
    // a phone or tablet OS gets the browser's own install (or how to do it by hand); a computer, even with a touch screen, the download
    const phone = () => /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    btn.addEventListener('click', async () => {
      audio.click();
      if (phone() && ask) { ask.prompt(); try { await ask.userChoice; } catch (e) { /* */ } ask = null; return; }
      if (phone()) { if (sub) menu.say(sub.textContent = t(/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'title.offIos' : 'title.offPhone')); return; }
      const a = document.createElement('a'); a.href = /Windows/.test(navigator.userAgent) ? C.share.offlineWin : C.share.offlineUrl; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
      if (sub) menu.say(sub.textContent = t('title.offPc'));
    });
  }
}
$('lnk-proj').href = C.share.projectUrl;
$('credits-ver').textContent = t('credits.ver', { v: C.share.version });
$('btn-info').onclick = () => openInfo();
$('btn-info-m').onclick = () => openInfo('pause');
$('info-close').onclick = closeInfo;
$('arm-close').onclick = closeArmory;
$('btn-credits-t').onclick = () => { audio.unlock(); openCredits('title'); };
$('btn-credits-m').onclick = () => openCredits('pause');
$('btn-radio-m').onclick = () => openRadioLog('pause');
$('btn-radio-d').onclick = () => openRadioLog('end');
$('btn-radio-g').onclick = () => openRadioLog('end');
$('radio-close').onclick = closeRadioLog;
hud.onRadioFull = () => openRadioLog('play');
$('credits-close').onclick = closeCredits;
// Every panel's close (X) button does what that panel's own back button does.
const CLOSE = {
  's-pause': () => togglePause(false), 's-names': () => closeNames(false), 's-settings': () => closeSettings(),
  's-notice': () => $('btn-notice').click(), 's-lock': () => closeLock(),
  's-controls': () => closePanel('s-controls'), 's-manual': () => closePanel('s-manual'), 's-info': () => closeInfo(), 's-armory': () => closeArmory(), 's-credits': () => closeCredits(), 's-map': () => closeMap(), 's-radio': () => closeRadioLog(),
};
for (const b of document.querySelectorAll('.x-close[data-close]')) { const f = CLOSE[b.dataset.close]; if (f) b.addEventListener('click', f); }

// ---------------- buttons ----------------
// (0.37) the flashing-lights notice comes once, before the first thing played; then what was asked for
let afterNotice = null;
function noticeFirst(go) { if (!S.load('notice', false)) { afterNotice = go; UI.overlay('s-notice', true); return; } go(); }
$('btn-play').onclick = () => { audio.unlock(); audio.click(); storyPick = null; noticeFirst(() => askLock('quick')); };
$('btn-notice').onclick = () => { S.save('notice', true); UI.overlay('s-notice', false); const go = afterNotice; afterNotice = null; if (go) go(); else askLock('quick'); };
function closeLock() { UI.overlay('s-lock', false); audio.click(); if (lockMode === 'camp') storyPick = null; }
$('btn-lock').onclick = () => { UI.overlay('s-lock', false); if (lockMode === 'tut') { typedCallsign(); startLastStand(); } else beginSession(false); };
// (0.24) CAMPAIGN: Operation Freedom Vista. (0.37) Its progress is kept on this browser: the chapters cleared (each with the run as
// it stood, to carry on from) and the run under way (CONTINUE).
let storyPick = null;
function playChapter(c) {
  audio.click(); storyPick = c;
  const ck = c.n > 1 && S.getCampaign().ck[c.n - 1];
  noticeFirst(() => askLock('camp', { chapter: c, from: ck ? c.n - 1 : 0 }));
}
function resumeCampaign() { audio.unlock(); storyPick = null; beginSession(true, 'campRun'); }
function drawCampaign() {
  const run = S.load('campRun', null), n = run && run.missions ? run.missions.length + 1 : 1;
  // (0.41) a run that has flown the story goes on as an endless one, its armory and all: the campaign screen carries it on
  const end = run && run.story && !chapterFor(run, n) && resumable(run) ? { n, level: S.levelNow(run), cr: (run.wallet && run.wallet.bal) || 0, rank: tierFor(doneN(run)) } : null;
  UI.fillCampaign(STORY, playChapter, { prog: S.getCampaign(), run, end, onResume: resumeCampaign });
}
function openCampaign() {
  audio.unlock(); audio.click(); state = 'campaign';
  drawCampaign();
  UI.showScreen('s-campaign'); startTitleBg();
  $('cp-back').focus({ preventScroll: true });
}
$('btn-campaign').onclick = openCampaign;
$('cp-back').onclick = () => { audio.click(); storyPick = null; toTitle(); };
$('btn-lock-change').onclick = () => closeLock();
$('btn-notice-set').onclick = () => openSettings('notice');
$('btn-resume').onclick = () => beginSession(true);
$('btn-settings').onclick = () => { audio.unlock(); openSettings('title'); };
$('btn-settings-m').onclick = () => openSettings('pause');
$('btn-settings-close').onclick = closeSettings;
$('btn-names-t').onclick = () => { audio.click(); openNames('lock'); };
$('btn-op-roll').onclick = () => { audio.click(); rollOpName(); };     // (0.45)
$('shop-menu').onclick = () => { audio.unlock(); audio.click(); outMenu(true); };
$('shop-back').onclick = () => { audio.unlock(); goHome(); };
$('btn-home-m').onclick = () => goHome();
$('btn-names-m').onclick = () => openNames('settings');
$('btn-keys-m').onclick = () => { audio.click(); openPanel('s-controls', 'settings', () => { fillControls('desk'); keysEditing(true); }); };     // (0.50.1)
$('names-save').onclick = () => closeNames(true);
$('names-cancel').onclick = () => closeNames(false);
$('names-clear').onclick = () => UI.clearNames();
$('shop-go').onclick = () => {
  audio.unlock();
  if (!loadoutIds(session.kit).length) { audio.deny(); drawShop(t('arm.needOrb')); return; }
  if (!autoSlot()) { audio.click(); openSaves('auto'); return; }      // (0.46) every slot in use: ask which to overwrite
  audio.click(); persist(); goBrief();
};
$('btn-resume-m').onclick = () => togglePause(false);
$('btn-hideui-m').onclick = () => { audio.click(); setHideUi(true); };
$('btn-speed').onclick = () => toggleSpeed();
// Controls and the field manual: from the briefing, the armory, the pause menu (and the HUD menu, above)
const where = () => (UI.isOn('s-pause') ? 'pause' : state === 'play' ? (soft ? 'soft' : 'pause') : state);
// FIELD MANUAL is on the controls panel (HELP): it takes the controls' place, and BACK goes where the controls would have
$('btn-man-m').onclick = () => { audio.click(); const f = panelFrom['s-controls']; UI.overlay('s-controls', false); panelFrom['s-controls'] = null; openPanel('s-manual', f, () => UI.fillManual()); };
for (const [b, id, fill] of [['btn-ctl-m', 's-controls', fillControls]]) {
  $(b).onclick = () => { audio.unlock(); audio.click(); openPanel(id, where(), fill); };
}
$('ctl-close').onclick = () => closePanel('s-controls');
$('man-close').onclick = () => closePanel('s-manual');
$('ctl-tab-d').onclick = () => fillControls('desk');
$('ctl-tab-t').onclick = () => fillControls('touch');
$('sp-resume').onclick = () => softPause(false);
$('sp-menu').onclick = () => togglePause();
$('btn-armory-m').onclick = () => openArmory('pause');
$('btn-abort').onclick = () => {
  if (!wantAbort) { wantAbort = true; $('abort-confirm').classList.remove('hidden'); return; }
  UI.overlay('s-pause', false); paused = false;
  mission.retire();
  if (mission.ls) finishLastStand(); else finishMission();
};
$('btn-continue').onclick = () => { audio.click(); if (lastRes && S.carriesOn(lastRes.outcome)) goShop(false, session.slot ? t('sv.autoSaved', { n: session.slot }) : undefined); else endSession(); };
$('btn-retry').onclick = () => retryMission();
$('btn-end-d').onclick = () => endTap('btn-end-d', () => endSession(true));
$('shop-end').onclick = () => { audio.unlock(); endTap('shop-end', () => endSession(true)); };     // (0.44)
$('btn-again').onclick = () => { audio.click(); session = null; toTitle(); };
$('btn-tutorial').onclick = () => { audio.unlock(); audio.click(); askLock('tut'); };
$('glass-title').onclick = () => { audio.click(); session = null; toTitle(); };
$('glass-again').onclick = () => startLastStand();
$('glass-play').onclick = () => { audio.click(); session = null; toTitle(); $('btn-play').click(); };
// Copy a report: the session's at the end (f-text), or the mission's after each one (d-text).
async function copyScore(box = 'f-text', out = 'f-msg') {
  const ta = $(box), text = ta.value, msg = $(out);
  try { await navigator.clipboard.writeText(text); msg.textContent = t('fin.copied'); }
  catch {
    ta.removeAttribute('readonly'); ta.focus(); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.setAttribute('readonly', ''); window.getSelection()?.removeAllRanges();
    msg.textContent = t(ok ? 'fin.copied' : 'fin.copyHand');
  }
}
$('btn-copy').onclick = () => copyScore();
$('btn-copy-d').onclick = () => { audio.click(); copyScore('d-text', 'd-msg'); };
$('btn-copy-g').onclick = () => { audio.click(); copyScore('g-text', 'g-msg'); };
$('btn-post').onclick = async () => { await copyScore(); window.open(C.share.channelUrl, '_blank', 'noopener'); };
$('btn-share').onclick = async () => { try { await navigator.share({ text: $('f-text').value }); } catch { /* user cancelled */ } };
$('callsign').value = S.load('callsign', '');
document.addEventListener('visibilitychange', () => { if (document.hidden && live()) togglePause(true); });
// (0.46) A failed mission ends the operation unless it is retried. If the page is closed on that debrief, before CONTINUE, the
// SESF feed still hears it ended (fetch keepalive outlives the page). (0.48.1: only when the page is closed, not when it is just
// put away for a moment)
function failedOut() {
  if (state !== 'debrief' || !session || BOT || !lastRes || S.carriesOn(lastRes.outcome) || session.feed === 3) return;
  session.feed = 3; feedEnd(session, null, settings);
}
window.addEventListener('pagehide', failedOut);
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => applyLayout());     // (0.42: the browser's toolbars come and go)
// (0.62.28) turning a phone from one side to the other changes no size, so nothing else would notice; iOS settles its margins a moment later
for (const tgt of [window, screen.orientation].filter(Boolean)) tgt.addEventListener(tgt === window ? 'orientationchange' : 'change', () => { applyLayout(); setTimeout(applyLayout, 350); });
// (0.42) MAP on a phone: the minimap opens, or folds away again (kept in the settings)
$('btn-mini').addEventListener('click', (e) => { e.stopPropagation(); audio.click(); settings.miniOpen = !settings.miniOpen; S.save('settings', settings); applyLayout(); if (state === 'play') { hud.layout(true); hud.layout(true); } if (tut) tut.poke(); });
window.addEventListener('resize', () => { applyLayout(); renderer.resize(); if (soft) hud.placeSoft(); if (state === 'play') { hud.layout(true); hud.layout(true); } if (mission && tac && hud.tcTab === 'armory') drawArmory(); if (tut) tut.poke(); });
window.addEventListener('orientationchange', () => setTimeout(() => renderer.resize(), 200));

// ---------------- events from the sim ----------------
// How loud a sound at (x, y) is: full near the middle of the screen, quieter toward and beyond the edge.
function loudness(x, y) {
  const d = Math.hypot(x - cam.x, y - cam.y);
  return Math.max(0.12, Math.min(1, 1.15 - d / (cam.view * 0.9)));
}
// Left or right of where the camera looks (-1 .. 1), for stereo.
function pan(x) { return Math.max(-1, Math.min(1, (x - cam.x) / (cam.view * 0.55))); }
// Now and then an enemy on screen makes the noise its kind makes (a chitter, servos, a whisper), and civilians call out.
let idleT = 0, scapeT = 0;
const shots = [];     // (0.62.10) where shots were fired lately: a fight is heard from where it is
function ambient(m, dt) {
  // (0.62.10) the field's own sound: packs, squads, fights and buildings, each from where it is
  scapeT -= dt;
  if (scapeT <= 0) {
    scapeT = C.scape.everySec;
    while (shots.length && (shots[0].t < m.t - 4 || shots[0].t > m.t)) shots.shift();
    audio.listen(cam.x, cam.y, cam.view);
    audio.emitters(soundSources(m, shots), input.touch ? C.scape.voicesTouch : C.scape.voices);
  }
  idleT -= dt;
  if (idleT > 0) return;
  idleT = 0.3;
  const half = cam.view * 0.55, fac = m.faction.id;
  const near = m.enemies.filter((e) => !e.dead && e.vis > 0 && Math.abs(e.x - cam.x) < half && Math.abs(e.y - cam.y) < half);
  for (let i = 0; i < Math.min(2, near.length); i++) { const e = near[Math.floor(Math.random() * near.length)]; audio.snd(`idle_${fac}${e.kind}`, loudness(e.x, e.y) * 0.9, pan(e.x)); }
  const civ = m.civs.find((c) => !c.dead && !c.safe && Math.abs(c.x - cam.x) < half && Math.abs(c.y - cam.y) < half);
  if (civ && Math.random() < 0.3) audio.snd('civ', loudness(civ.x, civ.y), pan(civ.x));
}
// (0.29, 0.30) What the music is playing under: the menus, the briefing (the loading screen), a mission (or its pause), a
// cinematic, or the end of one (from the moment a mission is won or lost, through its debrief).
let endMood = 'lose';
// (0.53) the boss fight: from the moment the squad sets up the defence gun until the mothership comes down, it has its own track
const gunFight = () => !!mission && mission.objectives.some((o) => o.type === 'gun' && o.state !== 'travel' && !o.doneAt && !o.lost);
function musicScene() {
  if (cinema.on) return 'cine';
  if (state === 'brief') return 'loading';
  if (state === 'play') return mission && mission.over ? 'end' : paused ? 'pause' : 'play';
  return state === 'debrief' || state === 'next' || state === 'final' || state === 'glass' ? 'end' : 'menu';     // (0.51: MISSION COMPLETE keeps the debrief's music)
}
// How hot the fight is, 0..1, for the music: the enemy close to the squad (a heavy counts for more), a super heavy on the field,
// and a kick from things going wrong (a Helldiver down, an alarm) that fades over a few seconds. Counted every 0.3 s.
// (0.30) And how crowded the screen is, for the swarm music: the enemy in the camera's view that can be seen (weighted the same
// way), scaled back when the view is zoomed out wider than the usual 400 m (so zooming out doesn't fill it on its own).
let heatT = 0, heatV = 0, heatKick = 0, crowdV = 0, hypeT = 0;
// (0.55) a super heavy or a mothership in the camera's view: the boss's track, held 6 s after it leaves
const hype = () => state === 'play' && mission && !mission.over && hypeT > 0;
function musicHeat(dt) {
  heatKick = Math.max(0, heatKick - dt * 0.05);
  if (!mission || state !== 'play') { heatV = 0; crowdV = 0; return 0; }
  heatT -= dt;
  if (heatT <= 0) {
    heatT = 0.3;
    const hs = mission.hdAlive || [];
    const vw = cam.view, vh = cam.view * ((renderer.H || 9) / (renderer.W || 16)), hw = vw / 2, hh = vh / 2;
    let w = 0, c = 0, boss = false, seen = false;
    const inView = (x, y, pad = 0) => Math.abs(x - cam.x) < hw + pad && Math.abs(y - cam.y) < hh + pad;
    for (const d of mission.drops || []) if (d.mom && !d.dead && d.state !== 'down' && inView(d.x, d.y, 60)) seen = true;
    for (const e of mission.enemies) {
      if (e.dead) continue;
      if (e.boss) { boss = true; if (e.vis > 0 && inView(e.x, e.y, 10)) seen = true; }
      const k = e.kind === 'H' ? 3 : e.kind === 'M' ? 1.6 : 1;
      for (const a of hs) { const dx = e.x - a.x, dy = e.y - a.y; if (dx * dx + dy * dy < 90 * 90) { w += k; break; } }
      if (Math.abs(e.x - cam.x) < hw && Math.abs(e.y - cam.y) < hh && mission.visLevel(e.x, e.y) > 0) c += k;
    }
    if (seen) hypeT = 6; else hypeT = Math.max(0, hypeT - 0.3);
    heatV = Math.min(1, w / 30);
    if (boss) heatV = Math.max(heatV, 0.7);
    crowdV = c / Math.max(1, vw / 400);     // (zoomed out past the usual view, the count is scaled back; a tall phone screen counts as it is)
  }
  // (0.48) the alert level sets a floor under the score: each star brings more of it in (battle level 1 at one star, 2 at three,
  // 3 at five), and a star going up kicks it (onEvent 'alert'), landing on the bar like any level change
  const st = mission.alert ? mission.alert.stars : 0, floor = [0, 0.12, 0.2, 0.36, 0.48, 0.62][Math.min(5, st)];
  if (hype()) return 1;
  return Math.min(1, Math.max(heatV, floor) + heatKick);
}

function onEvent(ev, now) {
  renderer.handle(ev, now, mission);
  if (tut) tut.onEvent(ev);
  if (castRadio) castRadio.onEvent(ev, mission);
  if (ev.type === 'ls_stage' && ev.stage === 'breaking') { document.body.classList.add('ls-warn'); audio.siren(); }
  if (ev.type === 'ls_stage' && ev.stage === 'glass') { lsGlass(now); audio.nukeBlast(); }
  if (ev.type === 'ls_stage' && ev.stage === 'complete' && !BOT) lsComplete(ev.saved);     // (0.53) the tutorial won
  if (ev.type === 'ls_stage' && ev.stage === 'truth') { const c = CAST.tharsis; radioLog.add('mission', { tag: c.tag, col: c.col, unit: t(c.unit), text: t('tut.truth.b', { saved: ev.saved }) }); audio.cineSwell(6); }     // (0.40)
  const L = ev.x !== undefined ? loudness(ev.x, ev.y) : 1, P = ev.x !== undefined ? pan(ev.x) : 0;
  if (ev.type === 'glassbeam') audio.glassBeam(Math.max(0.35, L), P);
  if (ev.type === 'alert' && ev.up) heatKick = Math.min(0.35, heatKick + 0.15);     // (0.48) the spike is audible
  if (ev.type === 'ls_level') { hud.toast(t('ls.levelUp', { n: ev.level, name: t(...levelName(ev.level)).toUpperCase() }), 1800); audio.chirp(); }
  switch (ev.type) {
    case 'boom':
      if (ev.nuke) audio.nukeBlast(); else audio.boom(ev.r, L, P);
      if (ev.r >= 10 && input.touch && !settings.reduceFlash && navigator.vibrate) navigator.vibrate(ev.nuke ? 80 : 12);
      break;
    case 'burn': if (mission.visLevel(ev.x, ev.y) > 0 || mission.visLevel(ev.tx, ev.ty) > 0) audio.snd('flame', L, P); break;     // (0.64)
    case 'tracer': if (shots.length < 600) shots.push({ x: ev.x, y: ev.y, t: mission.t }); if (mission.visLevel(ev.x, ev.y) > 0 || mission.visLevel(ev.tx, ev.ty) > 0) audio.snd(ev.snd || ev.s, L, P); break;
    // (0.62.10) a line said has a voice: each Helldiver their own, SEAF over the handset
    case 'bark': { const a = mission.alive.find((q) => q.id === ev.id); if (a) audio.say(a.x, a.y, { pitch: ev.h ? 100 + (a.id * 37) % 90 : 120 + (a.id * 53) % 100, radio: !ev.h, syll: 5 + Math.min(8, ((a.say && a.say.text.length) || 20) / 9 | 0), vol: ev.h ? 0.17 : 0.11 }); break; }
    case 'beam': case 'beam_walk': audio.beam(); break;
    case 'gun': audio.snd('shipgat', L, P); break;
    case 'heal': audio.snd('heal', L, P); break;
    case 'util_call': audio.stratCall(); afterCall(ev); break;
    case 'util_land': if (ev.util === 'med') audio.supFull(2); else audio.podLand(); break;
    case 'stim': audio.snd('stim', L, P); break;
    case 'dodge': audio.snd('dodge', L, P); break;
    case 'crit': if ((ev.by === 'player' && (ev.f & 3)) || (ev.f & 1)) audio.crit(ev.f & 1, L, P); break;
    case 'flare': audio.flare(L, P); break;
    case 'flare_out': audio.ready(); break;
    case 'reinf': audio.reinf(mission.faction.id, Math.max(0.5, L), P); break;
    case 'reinf_spawn': audio.arrive(ev.src === 'hole' ? 'bugs' : ev.src, L, P); break;
    case 'drop_down': audio.dropDown(Math.max(0.6, L), P); break;
    case 'boss':
      audio.siren(); hud.message(t('msg.boss', { name: ev.name }), 3200);
      break;
    case 'boss_down': audio.baseDown(); audio.objective(); hud.message(t('msg.bossDown', { name: ev.name }), 3000); break;
    case 'boss_block': audio.deny(); break;
    case 'boss_land': if (ev.kind === 'squids') audio.beam(); audio.boom(14, 1, P); break;     // (0.55.1) a super heavy's arrival lands
    case 'boss_leave': audio.ready(); hud.message(t('msg.bossLeft', { name: ev.name }), 2600); break;
    case 'supply_ask': audio.supAsk(); hud.wake(6000); break;
    case 'supply_fill': audio.slowIn(); break;
    case 'supply_tap': audio.supTap(ev.i); if (ev.full) audio.supFull(ev.i); break;
    case 'hellbomb_tap': audio.supTap(ev.i % 3); break;
    case 'hellbomb_wrong': audio.deny(); break;
    case 'hellbomb_fill': audio.chirp(); break;
    case 'hellbomb_armed': audio.chirp(); break;
    case 'cannon_fire': renderer.shake = Math.min(10, renderer.shake + 4); audio.chirp(); break;
    case 'supply_launch': audio.slowOut(); audio.supLaunch(ev.fast); break;
    case 'supply_down': audio.supDown(L, P); break;
    case 'supply_no': audio.deny(); break;
    case 'board': case 'seaf_pickup': audio.board(); break;     // (0.39: a trooper going up into a pickup pelican too)
    case 'shuttle': audio.shuttle(Math.max(0.5, L), P); break;
    case 'civ_down': audio.civDown(L, P); break;
    case 'extract_call': audio.alarm(); hud.message(t('msg.exCall'), 2400); break;
    case 'extract_landing': audio.rotor(); break;
    case 'extract_down': audio.chirp(); hud.message(t('msg.exDown'), 2200); break;
    case 'pelican_arrive': audio.rotor(); break;
    case 'pelican_drop': audio.snd('thud', L, P); break;
    case 'radar': break;
    // (0.25.1) a squad has just built something with room inside (a turret nest, a lookout, a tower, the cannon): ask, as when
    // they are sent to one. Nobody goes in unless told to.
    case 'built': break;      // (0.27.3: no question when a building goes up; its door, or a right click on it, sends troops in)     // (0.22: the radar sweep is silent; its ping every few seconds all mission long was too much)
    case 'time_ask': audio.supAsk(); hud.wake(6000); break;
    case 'time_yes': audio.ready(); break;
    case 'side_done': audio.sideDone(); break;
    case 'side_failed': audio.sideLost(); break;
    case 'side_state': if (ev.state === 'siege') audio.alarm(); else audio.ready(); break;
    case 'beacons_lit': audio.beacons(); break;
    case 'rally': if (mission.visLevel(ev.x, ev.y) > 0) audio.siren(); break;
    case 'full_clear': audio.objective(); hud.message(t('msg.fullClear'), 2600); break;
    case 'area_clear': audio.win(); hud.message(t('msg.areaClear'), 2600); break;
    case 'strat_call': audio.stratCall(); break;
    case 'strike_call': audio.strikeCall(ev.id); afterCall(ev); break;
    case 'uav': audio.uav(); afterCall(ev); break;
    case 'nuke_call': audio.siren(); audio.nukeLaunch(); hud.message(t('msg.nukeCall'), 2400); afterCall(ev); if (!BOT) nukeCue = { x: ev.x, y: ev.y, r: ev.r || 230, at: mission.t + ev.delay, on: false }; break;     // (0.40)
    case 'obj_state':
      if (ev.type === 'nuke' && ev.state === 'armed') {
        audio.siren(); hud.message(t('msg.nukeArmed'), 3200);
        if (live()) mission.selectWeapon(6);
      } else if (ev.type === 'vip' || ev.type === 'evac') audio.chirp();
      break;
    case 'objective_done': audio.objective(); hud.message(t('msg.objDone'), 3000); break;
    case 'extract_live': audio.alarm(); hud.message(t('msg.exLive'), 2600); break;
    case 'asset_new': case 'mount': audio.ready(); break;
    case 'asset_down': if (ev.why === 'killed') audio.allyDown(); break;
    case 'deny': audio.deny(); if (deny(ev.reason)) hud.toast(deny(ev.reason), 1600); break;
    case 'radio': audio.chirp(); hud.radio(ev.text, ev.key); break;
    case 'notice': hud.notice(ev.text, ev.tone); break;
    case 'credit': audio.coin(); break;
    case 'pod_call': case 'seaf_order': audio.chirp(); break;
    case 'pod_land': audio.podLand(); break;
    case 'breach_open': audio.reinf('bugs', Math.max(0.5, L), P); break;
    case 'breach_close': if (ev.destroyed) audio.baseDown(); break;
    case 'poi_down': audio.baseDown(); break;
    case 'ally_down': audio.allyDown(); heatKick = Math.min(0.35, heatKick + 0.15); break;
    case 'base_down':
      audio.baseDown();
      if (ev.fortress) hud.message(t('msg.citadel'), 2400); else hud.notice(t('msg.baseDown'), 'good');
      break;
    case 'arty_fire': afterCall(ev); break;
    case 'end':
      if (ev.outcome === 'victory' || ev.outcome === 'complete') { audio.win(); endMood = 'win'; } else { audio.lose(); endMood = 'lose'; }
      hud.message(t(ev.outcome === 'victory' ? (mission.extracted ? 'msg.end.extracted' : 'msg.end.victory') : 'msg.end.' + ev.outcome), 4000);
      break;
    default:
  }
}

// ---------------- main loop ----------------
// (0.42) The frame rate cap (Settings > Frame rate): AUTO is 30 a second on a phone and 60 elsewhere, so a 90 or 120 Hz screen does
// not draw the game twice as often as it needs, and a phone does not run hot. A frame that comes too soon is skipped whole.
let frameAt = 0;
// (0.61.4) AUTO on a computer: as fast as the screen, up to 144 (it was 60); 30 on a phone. 144 is a choice too.
function fpsCap() { const f = settings.fps; return f === 'max' ? 0 : f === '30' ? 30 : f === '60' ? 60 : f === '144' ? 144 : applyLayout.last === 'phone' ? 30 : 144; }
// (0.62.2) The soft-lock guard. The game waits under a cinematic and under a tutorial card: it keeps drawing, so animations
// play on, but nothing moves. That is right while there is something on screen to let go of, and a freeze when there is not —
// a card hidden behind another panel, or a cinematic that never ended. So each hold gets a ceiling, and a hold with no card
// showing is let go after a moment. The player's only way out used to be to stumble on whatever the card was waiting for.
// (0.62.2) Anything thrown by a step or by the smoothing: logged the first few times, then counted. The frame goes on.
// (0.62.3) They are also kept: the last few, each with where it was thrown and what the game was doing, in the debug readout
// (F3, or Settings) and in the browser's storage, so a player can copy a report after the fact — even after a reload.
let simFails = 0;
const ERRLOG_KEY = 'ofs.errlog', ERRLOG_MAX = 12;
let errLog = [];
try { errLog = JSON.parse(localStorage.getItem(ERRLOG_KEY) || '[]') || []; } catch { errLog = []; }
let debugBroke = false;     // something went wrong this visit: the readout opens by itself, with a line saying so
function gameLine() {
  const m = mission;
  if (!m) return `state ${state}`;
  return `state ${state}  t ${m.t.toFixed(1)}  seed ${m.seed}  ${m.faction && m.faction.id}/${m.biome && m.biome.id}  L${m.difficulty} #${m.missionN}` +
    `  obj ${(m.objectives || []).map((o) => o.type + (o.done ? '+' : '-')).join(',')}` + (m.ls ? '  last-stand' : '') + (tut ? `  tutorial ${tut.stage}:${tut.i}` : '');
}
function logError(err, where) {
  const msg = String((err && err.message) || err), stack = String((err && err.stack) || '').split('\n').slice(0, 9).join('\n');
  const last = errLog[errLog.length - 1];
  if (last && last.msg === msg && last.where === where && last.v === C.share.version) { last.n = (last.n || 1) + 1; last.at = new Date().toISOString(); }
  else { errLog.push({ at: new Date().toISOString(), v: C.share.version, where, msg, stack, game: (() => { try { return gameLine(); } catch { return '?'; } })(), n: 1 }); if (errLog.length > ERRLOG_MAX) errLog.shift(); }
  debugBroke = true;
  // the first is kept at once; any more in the next two seconds are kept together at the end of them, so the last is never lost
  if (logError.timer) return;
  const keep = () => { try { localStorage.setItem(ERRLOG_KEY, JSON.stringify(errLog)); } catch { /* storage full or off: the log stays in memory */ } };
  keep(); logError.timer = setTimeout(() => { logError.timer = 0; keep(); }, 2000);
}
function simBroke(err, part = 'step') { simFails++; if (simFails <= 5) console.error('[sim] ' + part + ' failed (' + simFails + ')', err); logError(err, 'sim:' + part); }
// (0.62.3) and a frame that throws while drawing: logged, and the canvas is put back as it was before the frame (a throw part
// way through leaves its saves and transforms behind), so the next frame has a fair go and the HUD and the readout stay up.
function drawBroke(err) {
  logError(err, 'draw');
  try { const c = canvas.getContext('2d'); if (c && c.reset) { c.reset(); renderer.resize(); } } catch { /* nothing more to do here */ }
}
window.addEventListener('error', (e) => { logError(e.error || e.message, 'page'); });
window.addEventListener('unhandledrejection', (e) => { logError(e.reason, 'promise'); });
// The report a player sends: nothing personal in it. The version, the browser, the settings that change how the game runs,
// what the mission was, what was holding the game if anything, and the errors.
function debugReport() {
  const m = mission, L = [];
  L.push(`Orbital Fury ${C.share.version}  ${new Date().toISOString()}`);
  L.push(navigator.userAgent);
  L.push(`screen ${innerWidth}x${innerHeight} @${devicePixelRatio}  layout ${applyLayout.last || '?'}  lang ${settings.lang}`);
  L.push(`settings quality ${settings.quality} fps ${settings.fps || 'auto'} 3d ${settings.relief3d} smooth ${settings.smooth !== false}`);
  L.push(`fps ${fps.toFixed(0)}  ${gameLine()}`);
  L.push(`hold: paused ${paused} soft ${soft} cinema ${!!cinema.on} card ${!!(tut && tut.held)} tac ${tac} speed ${speed}  step faults ${simFails}`);
  if (m) L.push(`enemies ${m.enemies.length} groups ${m.groups.length} allies ${m.alive.length} seaf ${m.seafAlive.length} squads ${m.seaf.squads.length} posts ${(m.posts || []).length} shells ${m.shells.length} over ${m.over}`);
  L.push('');
  if (!errLog.length) L.push('no errors logged');
  for (const e of errLog.slice().reverse()) { L.push(`[${e.at}] v${e.v} ${e.where} x${e.n || 1}: ${e.msg}`); L.push(`  ${e.game}`); if (e.stack) L.push(e.stack.split('\n').map((s) => '  ' + s.trim().replace(/\(?file:\/\/[^)\s]*\/|\(?https?:\/\/[^)\s]*\//g, '(')).join('\n')); }
  return L.join('\n');
}
function debugPaint(now) {
  const on = DEBUG || settings.debug || debugBroke, d = $('debug');
  d.classList.toggle('hidden', !on);
  if (!on || now - (debugPaint.at || 0) < 0.25) return;
  debugPaint.at = now;
  const m = mission, last = errLog[errLog.length - 1];
  $('debug-warn').classList.toggle('hidden', !debugBroke);
  if (debugBroke) $('debug-warn').textContent = t('dbg.broke');
  $('debug-t').textContent = `v${C.share.version}  fps ${fps.toFixed(0)}  ${gameLine()}` +
    `\nhold: ${paused ? (soft ? 'soft pause' : 'pause') : cinema.on ? 'cinematic' : tut && tut.held ? 'tutorial card' : 'none'}  speed ${speed}  faults ${simFails}` +
    (m ? `\nenemies ${m.enemies.length}  allies ${m.alive.length}  seaf ${m.seafAlive.length}  posts ${(m.posts || []).length}  P ${m.pressure.toFixed(2)}  fx ${renderer.fx.length}  cr ${m.wallet.bal}` : '') +
    (last ? `\nlast error (${errLog.length} kept): ${last.where} x${last.n || 1}: ${last.msg}` : '');
}
$('debug-copy').onclick = async () => {
  const txt = debugReport(), b = $('debug-copy');
  let ok = false;
  try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* no clipboard here: show the text to select */ }
  if (!ok) { $('debug-t').textContent = txt; debugPaint.at = Infinity; $('debug').classList.add('sel'); }
  b.textContent = t(ok ? 'dbg.copied' : 'dbg.copyFail');
  setTimeout(() => { b.textContent = t('dbg.copy'); if (!ok) return; debugPaint.at = 0; }, 2200);
};

let holdKind = null, holdAt = 0;
function unstick(now) {
  const kind = paused ? 'pause' : cinema.on ? 'cine' : (tut && tut.held) ? 'tut' : null;
  if (kind !== holdKind) { holdKind = kind; holdAt = now; return; }
  if (!kind || kind === 'pause') return;
  const held = now - holdAt;
  if (kind === 'tut') {
    const el = tut && tut.el, shown = el && !el.classList.contains('hidden') && el.offsetParent !== null;
    if ((!shown && held > 1) || held > 45) tut.release();
  } else if (held > 240) cinema.stop();
}

function frame(ts) {
  requestAnimationFrame(frame);
  const cap = paused && !soft && state === 'play' ? 12 : fpsCap();     // (the pause menu over a still game: no need to redraw it often; 0.53.4: not the soft pause, where the map is panned and planned on)
  if (cap && ts - frameAt < 1000 / cap - 4) return;
  frameAt = ts; frame.n = (frame.n || 0) + 1;
  const now = ts / 1000;
  const dt = Math.min(0.25, Math.max(0, now - lastT)); lastT = now;
  { const sc = musicScene(); music.update(dt, sc, musicHeat(dt), { run: state === 'play' ? mission : null, crowd: crowdV, mood: state === 'final' || state === 'glass' ? 'lose' : state === 'play' && mission && mission.over ? (mission.outcome === 'victory' || mission.outcome === 'complete' ? 'win' : 'lose') : endMood, faction: mission && mission.faction ? (gunFight() || hype() ? 'gun' : mission.faction.id) : null }); }
  if (!renderer.W) return;

  // Frame-time watchdog for the auto quality setting.
  ema = ema * 0.95 + dt * 1000 * 0.05;
  if (settings.quality === 'auto' && state === 'play' && !paused && !renderer.perf.low) {
    slowFor = ema > (cap ? Math.max(30, 1800 / cap) : 30) ? slowFor + dt : 0;     // (0.42: slow for the cap, not for 60)
    if (slowFor > 4) { renderer.perf.low = true; renderer.resize(); }
    // (0.61.4) before that: under 50 frames a second for two seconds on a computer, and the extras go, one step at a time (the
    // units' true sides and the heat shimmer, then the whole 3D look), so the game holds 60 where it can
    if ((!cap || cap >= 60) && (renderer.perf.tier || 0) < 2) {
      lagFor = ema > 20 ? lagFor + dt : 0;
      if (lagFor > 2) { renderer.perf.tier = (renderer.perf.tier || 0) + 1; lagFor = 0; }
    }
  }
  fpsT += dt; fpsN++; if (fpsT >= 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }

  if ((state === 'play' || lsEnding) && mission) {
    input.update(dt);
    // (the story first: the game waits under the cinematic, and under a tutorial card until GOT IT)
    if (planQ.length && live()) runPlan();     // (0.22) the plan made in the pause goes out as the game runs again
    // (0.53: the tutorial's ranks no longer come with kills: its armory is the standard one)
    hud.doorsPlace((p) => { const R = p.what === 'bastion' ? p.r + 2 : p.what === 'site' ? p.r * 0.6 : 5; return renderer.worldToScreen(p.x, p.y - R, canvas); });
    if (hud.askAnchor) { const an = hud.askAnchor; if (an.dead) hud.askEnd(); else { const p = renderer.worldToScreen(an.x, an.y, canvas); if (p) hud.askPlace(p.x, p.y); } }
    if (plan() && !bot) { const sa = input.screenAim(), w = renderer.screenToWorld(sa.x, sa.y, canvas); if (w) mission.setAim(w.x, w.y); refreshAim(mission); squadCentres(mission); }     // (the reticle follows in the pause too; 0.47: and shows the weapon picked in it)
    unstick(now);     // (0.62.2) nothing may hold the game with nothing on screen to let go of
    if (!paused && !cinema.on && !(tut && tut.held) && state === 'play') {
      // (0.62.2) a step that throws used to take the whole frame down with it: the picture stopped, and since the pause skips
      // the step the game looked alive again the moment it was paused and froze again on resume. Now the step is caught and
      // the frame carries on drawing, so the player keeps the map, the pause and the menu whatever happens in here.
      try { simulate(dt, now); ambient(mission, dt); twTick(mission, dt); if (castRadio && !mission.over) castRadio.tick(mission); } catch (err) { simBroke(err); }
    }
    else if (tut && tut.held && mission.events.length) { for (const ev of mission.events) onEvent(ev, now); mission.events.length = 0; }   // (an order given with a card up counts)
    // The camera follows the squad from the drop until the player moves it or takes troops in hand, then stays put until locked on again. It moves to a callout only when the player asks to
    // look (J, a callout button, a double tap on a team). The map holds still under a play being drawn.
    let cp = camPan && mission.t < camPan.untilT ? camPan : null;
    if (cp && cp.track) { const z = cp.track(); if (z) { cp.x = z.x; cp.y = z.y; } else { camPan = cp = null; } }
    if (!cp) camPan = null;
    const followNow = cam.follow && mission.hdAlive.length;     // (the Helldivers only: before the drop, or with all four down, it holds still rather than going off to SEAF)
    if (((followNow && !placing) || cp) && !stroke) {     // (it waits while something is being placed)
      let fx = followNow && !placing ? mission.cx : cam.x, fy = followNow && !placing ? mission.cy : cam.y;
      if (cp) { fx += (cp.x - fx) * cp.w; fy += (cp.y - fy) * cp.w; }
      const k = 1 - Math.exp(-3 * dt);
      cam.x += (fx - cam.x) * k; cam.y += (fy - cam.y) * k;
    }
    if (nukeCue && mission) {
      const c = nukeCue, mt = mission.t;
      if (!c.on && mt >= c.at - CUE.lead) { c.on = true; c.x0 = cam.x; c.y0 = cam.y; c.view0 = cam.view; c.follow = cam.follow; cam.follow = false; camPan = { x: c.x, y: c.y, w: 1, untilT: c.at + CUE.hold }; }
      if (c.on) {
        const need = Math.min(C.world.zoomMax * 1.4, c.r * 2.6), kz = 1 - Math.exp(-3 * dt);
        if (mt < c.at + CUE.hold) { if (cam.view < need) cam.view += (need - cam.view) * kz; }
        else if (mt < c.at + CUE.hold + CUE.back) { cam.view += (c.view0 - cam.view) * kz; if (c.follow) cam.follow = true; else camPan = { x: c.x0, y: c.y0, w: 1, untilT: c.at + CUE.hold + CUE.back }; }
        else { cam.view = c.view0; cam.follow = c.follow; nukeCue = null; }
      }
    }
    if (glassCam && mission.ls) {     // (0.19) the glassing: the camera pulls back over the whole plain, onto the base
      const o = mission.objectives[0], u = Math.min(1, (now - glassCam.t0) / 8), k = u * u * (3 - 2 * u), to = (mission.ao.size || 900) * 1.3;
      cam.follow = false; camPan = null;
      cam.view = glassCam.view0 + (to - glassCam.view0) * k; cam.x = glassCam.x0 + (o.x - glassCam.x0) * k; cam.y = glassCam.y0 + (o.y - glassCam.y0) * k;
    }
    // (0.19.1) with the sheet open, the camera's point moves up to the middle of the room above it
    if (now - focusT > 0.2) { focusT = now; focusTo = hud.focusY(); renderer.insetB = hud.insetB; }
    renderer.focusY = (renderer.focusY || 0.5) + (focusTo - (renderer.focusY || 0.5)) * (1 - Math.exp(-9 * dt));
    if (Math.abs(renderer.focusY - focusTo) < 0.002) renderer.focusY = focusTo;
    input.focusY = renderer.focusY;
    renderer.updateView(cam, now);
    const p = mission.player;
    if (sel && (sel.dead || (sel.kind !== 'post' && sel.kind && !mission.assets.includes(sel)))) deselect();
    const ga = placing ? ghostAt || (input.touch ? null : aimWorld()) : null;     // (0.22: the ghost of what is being placed)
    const tw = !paused && state === 'play' && !mission.over && !cinema.on && !(tut && tut.held);
    if (tw) { try { tween(mission, acc / STEP); } catch (err) { simBroke(err); } }
    let cmdP = null; try { cmdP = cmdPreview(); } catch (err) { cmdP = null; }     // (0.63) the troops' order CALL would give (touch)
    if (!cmdP && cmdCur && !touchCmd()) cmdCur = null;
    hud.setCall(cmdP, armed ? mission.player.weapon : -1);
    try { renderer.draw(mission, cam, { now, aim: drawing || box ? null : { x: p.aimX, y: p.aimY }, armed, placing, ghost: ga, plan: planQ, draw: stroke, snap: (x, y) => snap(x, y), sel, box, pface: placeFace, pshape: placeShape, cmd: cmdP && cmdP.x !== undefined ? cmdP : null }); } catch (err) { drawBroke(err); } finally { if (tw) untween(mission); }
    if (sel) placeSel(); else if (insp) placeInsp();
    sizeMini();
    // (0.42) the minimap at 10 a second, and not at all while it is folded away
    if (!document.body.classList.contains('mini-off') && now - (frame.miniAt || 0) > 0.1) { frame.miniAt = now; renderer.drawMinimap($('minimap'), mission, cam); }
    hover(now);
    if (UI.isOn('s-map')) renderer.drawBigMap($('bigmap'), mission, cam);
    hud.update(mission, cam, session);
    if (tac && hud.tcTab === 'armory' && mission.wallet.bal !== armBal) drawArmory(armNote);     // (live: what can be afforded)
    if (tut) tut.update(now);
    if (mission.over && !endHandled) {
      if (!overAt) overAt = now;
      if (now - overAt > (mission.ls ? 1.2 : 3.2)) { if (mission.ls) finishLastStand(); else finishMission(); }
    }
  } else {
    renderer.drawAttract(now);
  }

  debugPaint(now);     // (0.62.3) the debug readout: ?debug, F3, Settings, or by itself once something has gone wrong
}

// The minimap's canvas matches the size it is shown at (Settings > Minimap size), so it stays sharp.
function sizeMini() {
  const cv = $('minimap'), w = cv.clientWidth;
  if (!w) return;
  const n = Math.max(120, Math.min(720, Math.round(w * Math.min(2, window.devicePixelRatio || 1))));
  if (Math.abs(cv.width - n) > 2) { cv.width = n; cv.height = n; }
}
// With nothing armed, the cursor shows a hand over anything it can select.
let hoverT = 0;
function hover(now) {
  if (input.touch || now - hoverT < 0.12) return;
  hoverT = now;
  const on = !armed && !placing && !drawing && live() && !!pickAt(input.mx, input.my);
  document.body.classList.toggle('canpick', on);
}

// (0.61.4) The mission runs 30 steps a second; the picture is drawn as often as the screen allows. So that movement is smooth at
// 60 or 144 frames a second (it used to move 30 times a second whatever the frame rate), everything that walks or flies is drawn
// part-way between where it stood a step ago and where it stands now. keepPrev notes where everyone stands before each step;
// tween moves them to the in-between place for the drawing, and untween puts them back. A jump (a drop, a warp) is not tweened.
const TWEEN = (m) => [m.alive, m.enemies, m.pelicans, m.civs, m.drops];
function keepPrev(m) { for (const L of TWEEN(m)) if (L) for (const o of L) { o._px = o.x; o._py = o.y; } }
let tweened = false;
function tween(m, k) {
  if (!(k >= 0 && k < 0.98) || settings.smooth === false) return;
  tweened = true;
  for (const L of TWEEN(m)) if (L) for (const o of L) {
    if (o._px === undefined) { o._tx = undefined; continue; }
    const dx = o.x - o._px, dy = o.y - o._py;
    if (dx * dx + dy * dy > 36 || (dx === 0 && dy === 0)) { o._tx = undefined; continue; }
    o._tx = o.x; o._ty = o.y; o.x = o._px + dx * k; o.y = o._py + dy * k;
  }
}
function untween(m) {
  if (!tweened) return; tweened = false;
  for (const L of TWEEN(m)) if (L) for (const o of L) if (o._tx !== undefined) { o.x = o._tx; o.y = o._ty; o._tx = undefined; }
}
function simulate(dt, now) {
  const m = mission;
  if (!m.guard) { m.guard = true; m.onFault = (part, err) => simBroke(err, part); }     // (0.62.3) a broken part of a step is reported, and the rest goes on
  if (!m.over) {
    // Place the reticle in the world (touch uses the fixed center reticle).
    renderer.updateView(cam, now);
    const sa = input.screenAim(), w = renderer.screenToWorld(sa.x, sa.y, canvas);
    if (w && !bot) m.setAim(w.x, w.y);
    if (!bot && firePending) { m.fire(); firePending = false; }
  }
  // half speed if picked; slow motion while the supply pod or the Hellbomb is loaded (the tactical screen runs in real time)
  const slow = hbFilling(m) ? C.objective.hellbomb.slowmo : supplyFilling(m) ? C.supply.slowmo : 1;
  acc += dt * FAST * speed * slow;
  let n = 0;
  const cap = 6 * FAST + 2;
  while (acc >= STEP && n < cap) {
    if (bot) botStep(m, bot);
    keepPrev(m);
    try { m.step(STEP); } finally { acc -= STEP; n++; }     // (0.62.3: the clock moves on even when a step throws)
  }
  if (acc > STEP * cap) acc = 0;
  if (m.events.length) {
    for (const ev of m.events) onEvent(ev, now);
    m.events.length = 0;
  }
}

// ---------------- boot ----------------
UI.fillVersion();
applySettings();
renderer.resize();
// saves from before this release's content are cleared, once; the title says so
const wipedOld = S.resetOldSaves();
toTitle();
if (wipedOld) { $('tt-wiped').textContent = t('title.wiped'); $('tt-wiped').classList.remove('hidden'); }
requestAnimationFrame((t) => { lastT = t / 1000; frame(t); });

// Test hooks (used by the Playwright checks; harmless in production).
window.__game = { get insp() { return insp; }, placesNow: () => placesNow(), hud, audio, music, twitch, chatPlay, get tut() { return tut; }, get frames() { return frame.n || 0; },
  get state() { return state; }, get mission() { return mission; }, get session() { return session; }, get info() { return info; },
  get paused() { return paused; }, get soft() { return soft; }, get speed() { return speed; }, softPause, togglePause, retryMission, toggleSpeed,
  cam, input, renderer, settings, order, get placing() { return placing; }, get drawing() { return drawing; }, squadAct, selectSquad, focusTeam, strokeBegin, strokeMove, strokeEnd, goShop, openArmory, closeArmory,
  setSetting: (k, v) => { settings[k] = v; onSettingChange(k); },
  makePost: (w, x, y, o) => (mission ? makePost(mission, w, x, y, o) : null), spawnGroup: (x, y, o) => (mission ? spawnGroup(mission, x, y, 'hunt', o) : null), addJammer: (x, y) => (mission ? addJammer(mission, x, y) : null), select: (o) => select(o), get sel() { return sel; }, buildMenu, setTac, get tac() { return tac; },
  radioLog, tickRadio: () => { if (castRadio && mission && !mission.over) castRadio.tick(mission); }, get castRadio() { return castRadio; },
  wirePlan: (x, y, f) => (mission ? wirePlan(mission, x, y, f) : null), placeTurn: (d) => placeTurn(d), placeShapeToggle: () => placeShapeToggle(), get placeFace() { return placeFace; }, get placeShape() { return placeShape; },
  arm, disarm, get armed() { return armed; }, get cinema() { return cinema; }, clickAt, commandAt, get plan() { return planQ.length; }, get planItems() { return planQ; }, runOrder: (k, x, y) => runOrder(k, x, y), planFire: () => planFire(), get ghost() { return ghostAt; }, get placing2() { return placing; }, setPlacing, deselect, setHideUi, get hideUi() { return hideUi; }, get held() { return session && session.held; }, goHome,
};
