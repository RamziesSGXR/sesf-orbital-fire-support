// DOM side: screens, HUD, briefing, armory, names editor, debrief, final screen and settings.
import { CONFIG as C } from './config.js';
import { FACTIONS, BIOMES } from './data/data.js';
import { fmtTime, fmtNum, sessionTotals, MAX_NAME, carriesOn, levelReached } from './session.js';
import { STRATS, CAT_COLOR } from './data/strat.js';
import { LETTERS, TEAM_COLOR } from './data/names.js';
import { STORY } from './data/story.js';
import { perkN, perkPct, perksTotal } from './data/perks.js';
import { siteGain } from './sim/sites.js';
import { GROUPS as KEY_GROUPS, label as keyLabelOf, keyOf as keyOfAction, defaultOf as defaultKeyOf } from './keys.js';
import { penOf, GUN_PEN, shopItems, orbStats, uavStats, seafStats, gunStats, zoneExtra, buildStats, buildLevel, uavBuff, hangarStats, shownAt, TIER_MAX, itemTier, FLAT_BUILDS, fleetSize, coinOk, MIXES, mixOpen, mixNeeds } from './data/kit.js';
import { giantOf } from './sim/boss.js';
import { stratReady, stratOnline } from './sim/strat.js';
import { slotStats } from './sim/player.js';
import { compass } from './sim/enemies.js';
import { builtCount, fleet, seafHeld, lzStatus } from './sim/seaf.js';
const noLvl = (what) => FLAT_BUILDS.has(what) || what === 'lz' || what === 'site';     // (0.52: nor the work site)      // (0.39) no levels: wire, foxholes, pickup points
import { POSTS, INSIDE, crateSec, freeBuild } from './sim/posts.js';
import { objectiveStatus, OBJ_NAME } from './sim/objectives.js';
import { SQUAD_COLOR } from './sim/seaf.js';
import { todAt, todName, todClock } from './render/sky.js';
import { situation, tipsFor } from './data/tips.js';
import { t, tl, getLang, LANGS } from './i18n.js';
import { postIcon } from './render/posts.js';
import { icon, plateIcon } from './icons.js';
import { SHOP_TABS } from './data/tabs.js';
import { squadColor } from './render/squads.js';
import { LEVELS, PICK, advanceAt, levelFactors, reward, levelName } from './difficulty.js';
import { CAST, CAST_ORDER } from './data/story.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['s-title', 's-campaign', 's-glass', 's-shop', 's-brief', 's-debrief', 's-final', 's-next'];
const OVERLAYS = ['s-pause', 's-lock', 's-controls', 's-manual', 's-names', 's-settings', 's-notice', 's-info', 's-armory', 's-credits', 's-map', 's-radio', 's-feedback'];
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// (0.27.3) a label too long for its box in some language: its font steps down until the words fit (never under `min` pixels)
function fitEl(e, min = 8) {
  if (!e) return;
  e.style.fontSize = ''; e.style.letterSpacing = '';
  const w = e.clientWidth; if (!w || e.scrollWidth <= w + 1) return;
  e.style.letterSpacing = '0'; if (e.scrollWidth <= w + 1) return;     // (the spacing goes first)
  const cs = getComputedStyle(e), pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0), fs = parseFloat(cs.fontSize) || 10;
  e.style.fontSize = `${Math.max(min, Math.floor(fs * (w - pad) / Math.max(1, e.scrollWidth - pad) * 10) / 10)}px`;
}
const FIT = '#tactical .tct span, #tactical .tco .n, #tactical .tco .s, #fire-btn, #weapons .wbtn .n';
const ROLE_GLYPH = { leader: '★', rifle: '•', spec: '/', medic: '+' };     // (0.26) the four roles
const SQUAD_COL = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(squadColor);
// The doors on a selected post (Age of Empires style): go in (garrison it) and come out (release the garrison).
const DOOR = '<path d="M4 21V4.5L12 3v18M12 3h6v18h-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9.6" cy="12.5" r="1" fill="currentColor"/>';
const DOOR_IN = `<svg viewBox="0 0 24 24" aria-hidden="true">${DOOR}<path d="M23 12h-8.5m3-3-3 3 3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DOOR_OUT = `<svg viewBox="0 0 24 24" aria-hidden="true">${DOOR}<path d="M14.5 12H23m-3-3 3 3-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// The short name of an orbital or utility for the weapon bar and the armory ("120mm HE").
export const shortName = (id) => t(`strat.${id}.s`);

export function showScreen(id) {
  for (const s of SCREENS) $(s).classList.toggle('on', s === id);
  $('hud').classList.toggle('hidden', id !== null);
}
export function overlay(id, on) { $(id).classList.toggle('on', on); if (on && COLS[id]) requestAnimationFrame(() => fitCols($(COLS[id]))); }
// (0.27.1) On a computer screen the long panels (the field manual, the mission's info, the credits) are set in as many columns
// as they need to fit without scrolling (up to three, none narrower than about 380 px). If even three are too tall, they stay
// one column, at a readable width, and scroll as before.
const COLS = { 's-manual': 'manual-body', 's-info': 'info-body' };     // (0.34: the credits set their own three columns)
export function fitCols(box) {
  if (!box) return;
  box.style.columnCount = ''; box.style.maxWidth = ''; box.style.margin = ''; box.style.gridTemplateColumns = ''; box.classList.remove('cols', 'secgrid');
  if (document.body.classList.contains('touch') || window.innerWidth < 1000 || !box.offsetParent) return;
  const maxH = parseFloat(getComputedStyle(box).maxHeight) || window.innerHeight * 0.6, W = box.clientWidth;
  box.style.maxHeight = 'none';
  let fit = 0;
  for (let n = 1; n <= 3 && W / n >= 380; n++) {
    box.style.columnCount = String(n); box.classList.toggle('cols', n > 1);
    if (box.scrollHeight <= maxH + 2) { fit = n; break; }
  }
  box.style.maxHeight = '';
  // too long for that: its sections side by side, as many across as fit, and it scrolls (a section is read whole)
  if (!fit) {
    box.style.columnCount = ''; box.classList.remove('cols');
    const n = Math.max(1, Math.min(3, Math.floor(W / 380)));
    if (n > 1 && box.querySelector(':scope > section')) { box.classList.add('secgrid'); box.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`; }
    else { box.style.maxWidth = '920px'; box.style.margin = '0 auto'; }
  }
}
window.addEventListener('resize', () => { for (const [id, b] of Object.entries(COLS)) if ($(id) && $(id).classList.contains('on')) fitCols($(b)); });
export function isOn(id) { return $(id).classList.contains('on'); }
export function anyOverlay() { return OVERLAYS.some((o) => $(o).classList.contains('on')); }
export function hideOverlays() { for (const o of OVERLAYS) overlay(o, false); }

// (0.24) The campaign screen: the test story, and its chapters (only those that can be played have a button).
// (0.37) the chapters in order: cleared ones can be replayed, the next one is open, the rest wait for the one before. st: { prog
// (session.js getCampaign), run (the campaign run under way, or null), onResume }
// (0.41) SAVE GAME / LOAD GAME: the three slots. mode 'save' | 'load'; slots: what main.js slotInfo says of each (null: empty);
// h.arm: the button waiting for a second tap ('save2', 'load1', 'del3'); h.replaces(n): 'camp' | 'quick' when loading slot n would
// replace a run under way; h.mid: saving during a mission (the run as it was at the drop).
export function fillSaves(mode, slots, h) {
  const auto = mode === 'auto', save = mode === 'save' || auto;      // (0.46) 'auto': every slot is in use as a new operation drops
  $('sv-h').textContent = t(auto ? 'sv.autoH' : save ? 'sv.saveH' : 'sv.loadH');
  $('sv-intro').textContent = auto ? t('sv.autoNote') : save ? t(h.mid ? 'sv.saveMid' : 'sv.saveNote') : t(slots.some(Boolean) ? 'sv.loadNote' : 'sv.none');
  $('sv-skip').onclick = () => h.onSkip && h.onSkip();
  $('sv-note').textContent = h.note || '';
  const ol = $('sv-list'); ol.innerHTML = '';
  const when = (at) => { try { return new Date(at).toLocaleString(getLang(), { dateStyle: 'medium', timeStyle: 'short' }); } catch { return new Date(at).toLocaleString(); } };
  slots.forEach((s, i) => {
    const n = i + 1, li = el('li', 'sv-slot' + (s ? '' : ' empty') + (s && s.cur ? ' cur' : ''));
    const b = el('div', 'sv-b');
    b.appendChild(el('div', 'sv-k', esc(t('sv.slot', { n })) + (s && s.cur ? ` <i>${esc(t('sv.cur'))}</i>` : '')));
    if (s) {
      b.appendChild(el('div', 'sv-t', esc(s.camp ? (s.ch ? t('sv.camp', { n: s.ch, t: s.chT }) : t('sv.campEnd', { n: s.next })) : t('sv.quick', { op: s.op.toUpperCase() }))));
      b.appendChild(el('div', 'sv-l', esc(t('sv.line', { cs: s.cs, done: s.done, level: s.level, rank: t('rank.' + s.rank), cr: Math.round(s.cr).toLocaleString('en-US') }))));
      b.appendChild(el('div', 'sv-at', esc(t('sv.at', { at: when(s.at) }))));
      const rp = !save && h.replaces(n);
      if (rp && h.arm === `load${n}`) b.appendChild(el('div', 'sv-warn', esc(t(rp === 'camp' ? 'sv.replaceCamp' : 'sv.replaceQuick'))));
    } else b.appendChild(el('div', 'sv-t sv-e', esc(t('sv.empty'))));
    li.appendChild(b);
    const acts = el('div', 'sv-acts');
    const btn = (cls, key, f, dis = false) => { const x = el('button', 'btn ' + cls, esc(t(key))); x.type = 'button'; x.disabled = dis; x.onclick = () => f(n); acts.appendChild(x); return x; };
    if (save) btn(h.arm === `save${n}` ? 'danger' : 'primary', h.arm === `save${n}` ? 'sv.overwrite' : 'sv.saveHere', h.onSave);
    else if (s) btn(h.arm === `load${n}` ? 'danger' : 'primary', h.arm === `load${n}` ? 'sv.loadArm' : 'sv.load', h.onLoad);
    if (s && !save && h.onCode) btn('sv-cd', 'sv.slotCode', h.onCode);     // (0.53.12) the slot's save code, into the box below
    if (s && !save) btn(h.arm === `del${n}` ? 'danger sv-del' : 'sv-del', h.arm === `del${n}` ? 'sv.deleteArm' : 'sv.delete', h.onDelete);
    li.appendChild(acts);
    ol.appendChild(li);
  });
}

export function fillCampaign(story, onPlay, st = {}) {
  const prog = st.prog || { done: [], ck: {} }, run = st.run && st.run.story ? st.run : null;
  $('cp-title').textContent = t(`cp.${story.id}.t`);
  const box = $('cp-story'); box.innerHTML = '';
  for (const k of [1, 2, 3]) box.appendChild(el('p', '', esc(t(`cp.${story.id}.p${k}`))));
  // (0.27) who is on the radio
  box.appendChild(el('h3', 'cp-cast-h', esc(t('cp.cast'))));
  const ul = el('ul', 'cp-cast');
  for (const k of CAST_ORDER) { const c = CAST[k], li = el('li', '', `<b>${esc(c.name)}</b><small>${esc(t(c.unit))}</small>`); li.style.setProperty('--cc', c.col); ul.appendChild(li); }
  box.appendChild(ul);
  const N = story.chapters.length, next = story.chapters.find((c) => !prog.done.includes(c.n));
  const runCh = run ? story.chapters.find((c) => c.n === run.story.ch + (run.missions ? run.missions.length : 0)) : null;
  $('cp-prog').textContent = t(prog.done.length >= N ? 'cp.progAll' : 'cp.prog', { n: prog.done.length, of: N });
  const ol = $('cp-chs'); ol.innerHTML = '';
  let arc = null;
  for (const c of story.chapters) {
    // (0.53) the arcs: a heading each time the world changes
    if (c.arc && c.arc !== arc) { arc = c.arc; ol.appendChild(el('li', 'cp-arc', esc(t(`cp.${story.id}.arc.${arc}`)))); }
    const done = prog.done.includes(c.n), open = done || c === next || (c.n > 1 && prog.done.includes(c.n - 1)) || c.n === 1;
    const li = el('li', 'cp-ch' + (done ? ' done' : '') + (open ? '' : ' locked') + (c === runCh ? ' run' : ''));
    li.appendChild(el('h3', '', `${esc(t(`cp.${story.id}.c${c.n}`))}${done ? ` <i class="cp-ok">${esc(t('cp.cleared'))}</i>` : ''}`));
    li.appendChild(el('p', '', esc(t(`cp.${story.id}.c${c.n}b`))));
    if (c.teach) li.appendChild(el('p', 'cp-teach', esc(t(`cp.${story.id}.c${c.n}t`))));
    const row = el('div', 'cp-btns');
    if (c === runCh && st.onResume) { const b = el('button', 'btn primary', esc(t('cp.continue', { n: run.missions.length + 1 }))); b.type = 'button'; b.onclick = () => st.onResume(); row.appendChild(b); }
    if (open && c.play) { const b = el('button', 'btn' + (c === runCh ? '' : ' primary'), esc(t(done ? 'cp.replay' : 'cp.play', { n: c.n }))); b.type = 'button'; b.onclick = () => onPlay(c); row.appendChild(b); }
    else if (!open) row.appendChild(el('span', 'cp-lock', esc(t('cp.locked', { n: c.n - 1 }))));
    li.appendChild(row);
    ol.appendChild(li);
  }
  // (0.41) every chapter flown: the run goes on as an endless one, with everything in its armory
  if (st.end && st.onResume) {
    const e = st.end, li = el('li', 'cp-ch cp-end run');
    li.appendChild(el('h3', '', esc(t('cp.endH'))));
    li.appendChild(el('p', '', esc(t('cp.endB'))));
    li.appendChild(el('p', 'cp-teach', esc(t('cp.endRun', { n: e.n, level: e.level, rank: t('rank.' + e.rank), cr: fmtNum(e.cr) }))));
    const row = el('div', 'cp-btns'), b = el('button', 'btn primary', esc(t('cp.continue', { n: e.n })));
    b.type = 'button'; b.onclick = () => st.onResume(); row.appendChild(b); li.appendChild(row); ol.prepend(li);     // (first: it is what comes next)
  }
}

// (0.24) The milestone splash: ms = { k, of, done, bonus, names, next } shows it; null takes it down.
let msKeys = null;
export function milestone(ms, h = {}) {
  const box = $('ms-splash');
  if (!ms) { box.hidden = true; box.classList.remove('go'); if (msKeys) { document.removeEventListener('keydown', msKeys, true); msKeys = null; } return; }
  $('ms-k').textContent = t('ms.k', { k: ms.k, name: t('rank.' + ms.k) });
  $('ms-done').textContent = ms.kills ? t('ms.kills', { n: ms.done }) : ms.done === 1 ? t('ms.done1') : t('ms.done', { n: ms.done });
  $('ms-bonus').textContent = t('ms.bonus', { cr: fmtNum(ms.bonus) }) + (ms.level ? ` · ${t('ms.level', { n: ms.level })}` : '');     // (0.31: a rank makes the next missions harder)
  $('ms-nh').textContent = t(ms.k >= ms.of ? 'ms.all' : 'ms.new');
  const ul = $('ms-list'); ul.innerHTML = '';
  for (const n of ms.names) ul.appendChild(el('li', '', `${esc(n.n)}<small>${esc(n.k)}</small>`));
  $('ms-next').textContent = ms.next ? t(ms.kills ? 'ms.nextKills' : 'ms.next', { n: ms.next, k: ms.k + 1, name: t('rank.' + (ms.k + 1)) }) : '';
  $('ms-show').textContent = t('ms.show'); $('ms-later').textContent = t('ms.later');
  $('ms-show').onclick = h.onShow; $('ms-later').onclick = h.onLater;
  box.hidden = false; void box.offsetWidth; box.classList.add('go');
  $('ms-show').focus({ preventScroll: true });
  msKeys = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); h.onLater(); } };
  document.addEventListener('keydown', msKeys, true);
}

// ---------------- HUD ----------------
export class Hud {
  constructor() {
    this.last = {};
    this.wb = []; this.sc = []; this.rr = [];
    // (0.28) the command radio: the button by the minimap opens (or shuts) its log; ⤢ opens it full size
    this.radioOn = false; this.radioOpen = false;
    $('btn-radio').addEventListener('click', (e) => { e.stopPropagation(); this.radioToggle(); });
    $('radio-x').addEventListener('click', (e) => { e.stopPropagation(); this.radioToggle(false); });
    $('radio-full').addEventListener('click', (e) => { e.stopPropagation(); this.radioToggle(false); this.onRadioFull && this.onRadioFull(); });
    for (const id of ['btn-radio', 'radiolog']) for (const ev of ['pointerdown', 'wheel']) $(id).addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    const bar = $('weapons');
    bar.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const b = el('button', 'wbtn', `<span class="wi"></span><span class="k">${esc(keyLabelOf('w' + (i + 1)))}</span><span class="n">--</span><span class="sub">--</span><span class="bar"><i></i></span>`);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onWeapon && this.onWeapon(i); });
      bar.appendChild(b); this.wb.push({ el: b, ic: b.querySelector('.wi'), icId: '', n: b.querySelector('.n'), sub: b.querySelector('.sub'), bar: b.querySelector('.bar i'), key: '' });
    }
    this.sqb = []; this.sqa = {}; this.drawing = false;
    // a double tap (or double click) on a team, Helldiver or SEAF, moves the camera to it
    this._taps = {};
    this.dbl = (key) => { const now = performance.now(), last = this._taps[key] || 0; this._taps[key] = now; if (now - last < 400) { this._taps[key] = 0; return true; } return false; };
    // (0.18) nine squads; only those with troops show. A double tap on one moves what was selected before into it (or, when that
    // was the squad itself, looks at it).
    const sqbs = document.querySelector('#squads .sqbs');
    for (let i = 0; i < C.seaf.squads; i++) {
      const e = el('button', 'sqb', `<span class="n">S${i + 1}</span><span class="s">--</span>`);
      e.dataset.sq = String(i); e.style.setProperty('--sc', SQUAD_COLOR[i] || '#9dd8ff'); e.type = 'button';
      sqbs.appendChild(e);
    }
    document.querySelectorAll('#squads .sqb').forEach((e) => {
      const i = Number(e.dataset.sq);
      let held = 0, hT = 0;
      e.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if (this.merge) { if (i >= 0) this.mergeToggle(i); return; }                        // (0.22) MERGE: a tap picks the squads to merge
        if (ev.shiftKey && i >= 0) { this.onSquadAdd && this.onSquadAdd(i); return; }     // (0.22) Shift+click: this squad as well
        if (ev.pointerType !== 'mouse' && i >= 0) {     // (0.22) a finger held on it: this squad as well (a short tap acts when the finger lifts)
          held = 0; clearTimeout(hT); e._down = true;
          hT = setTimeout(() => { held = 1; e._down = false; try { navigator.vibrate && navigator.vibrate(12); } catch { /* */ } this.onSquadAdd && this.onSquadAdd(i); }, 450);
          return;
        }
        tapSq();
      });
      const tapSq = () => { const d = this.dbl('s' + i); if (d && i >= 0 && this.onSquadDbl && this.onSquadDbl(i)) return; this.onSquad && this.onSquad(i); if (d) this.onFocus && this.onFocus('seaf', i); };
      e.addEventListener('pointerup', () => { clearTimeout(hT); if (e._down && !held) { e._down = false; tapSq(); } });
      const stop = () => { clearTimeout(hT); e._down = false; };
      e.addEventListener('pointerleave', stop); e.addEventListener('pointercancel', stop);
      this.sqb.push({ i, el: e, s: e.querySelector('.s'), key: '' });
    });
    document.querySelectorAll('#squads .sqa').forEach((e) => {
      const kind = e.dataset.a;
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (kind === 'merge') { ev.stopPropagation(); if (this.merge) this.mergeEnd(); else this.mergeStart(); return; } this.onSquadAct && this.onSquadAct(kind); });
      this.sqa[kind] = { el: e, key: '' };
    });
    this.ord = {}; this.placing = null;
    document.querySelectorAll('#orders .ord').forEach((e) => {
      const kind = e.dataset.o;
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); this.onOrder && this.onOrder(kind); });
      this.ord[kind] = { el: e, sub: e.querySelector('.s'), key: '' };
    });
    // The tactical build screen (main.js opens it): what is selected, a picture of everything SEAF can build (0.36.1: picked with a click; the number keys stay on the weapons), and
    // the formations for the selected squad (clicked: Z X C V and B are orders and BUILD since 0.20). It runs in real time.
    this.bld = {};
    const tb = document.querySelector('#tactical .tac-build');
    POSTS.forEach((what) => {
      const e = el('button', 'bld', `<canvas class="ic" width="112" height="112"></canvas><span class="c"></span><span class="n"></span><span class="s"></span>`);
      e.type = 'button'; e.dataset.b = what;
      postIcon(e.querySelector('canvas'), what);
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onBuild && this.onBuild(what); if (this.m) this.tip(e, () => buildShort(this.m, what), () => buildInfo(this.m, what)); });
      e.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse' && this.m) this.tip(e, () => buildShort(this.m, what), () => buildInfo(this.m, what), 0); });
      e.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') this.tipLeave(); });
      tb.appendChild(e); this.bld[what] = { el: e, n: e.querySelector('.n'), s: e.querySelector('.s'), c: e.querySelector('.c'), key: '' };
    });
    // (0.63) the formation buttons are gone: squads move loose
    $('mp-go').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); const L = this.merge ? [...this.merge] : []; this.mergeEnd(); if (this.onMerge) this.onMerge(L); });
    $('mp-x').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.mergeEnd(); });
    document.addEventListener('pointerdown', (ev) => { if (this.merge && !ev.target.closest('#squads, #merge-pop')) this.mergeEnd(); }, true);
    // (0.22) PLACE and CANCEL for a ghost on a touch screen; UNDO for the plan made in the pause
    $('po-go').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onPlaceOk && this.onPlaceOk(); });
    $('po-x').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onPlaceCancel && this.onPlaceCancel(); });
    $('po-turn').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onPlaceTurn && this.onPlaceTurn(); });
    $('po-shape').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onPlaceShape && this.onPlaceShape(); });
    $('sp-undo').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onPlanUndo && this.onPlanUndo(); });
    // (0.21) phones have no INFO button: a tap on the clock or the objective opens the mission info
    for (const q of ['#mbox', '#objective']) document.querySelector(q).addEventListener('click', () => { if (document.body.classList.contains('lay-phone')) this.onInfo && this.onInfo(); });
    $('dropcd-go').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onDeployNow && this.onDeployNow(); });
    // (0.19.1) one bottom sheet, five tabs: the troops (with the squad bar), the Helldivers (their rows and the supply), building,
    // the ship's weapons, and the armory (live: the war goes on while you shop)
    this.tcTab = 'units';
    document.querySelector('#tactical .tc-sqs').appendChild($('squads'));
    document.querySelectorAll('#tactical .tct').forEach((b) => b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (b.dataset.tab === 'armory' && this.onArmory) { this._armDown = performance.now(); return; }     // (0.61) the armory is a window now, opened by the click (below)
      this.setTcTab(b.dataset.tab === this.tcTab && b.dataset.tab !== 'units' ? 'units' : b.dataset.tab);     // (0.21: pressed again, back to the troops)
    }));
    // (0.61) ARMORY opens the armory window; on the click, not the press, so the click cannot land on the window that opens
    document.querySelector('#tactical .tct[data-tab="armory"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      // (only a press that began on this button: BUILD pulls the panel up, and its click can land here)
      if (ev.detail !== 0 && !(performance.now() - (this._armDown || -9999) < 1500)) return;
      this._armDown = 0; if (this.onArmory) this.onArmory();
    });
    const ordBox = document.querySelector('#tactical .tac-ord');
    for (const o of ['seaf', 'pickup', 'auto', 'move', 'protect', 'attack', 'escort', 'pause']) {     // (0.20: DISBAND is on the squad bar, once; 0.39: PICKUP; 0.63: PAUSE, on a touch screen, where MOVE, PROTECT and ATTACK were)
      const e = el('button', 'tco ' + o, `<span class="k">${esc(orderKey(o))}</span><span class="n"></span><span class="s"></span>`);     // (0.50.1: the player's own keys)
      e.type = 'button'; e.dataset.o = o;
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (o === 'disband') this.onSquadAct && this.onSquadAct('disband'); else this.onOrder && this.onOrder(o); });
      ordBox.appendChild(e);
    }
    const sqBox = document.querySelector('#tactical .tac-sq');
    for (let i = 0; i < C.seaf.squads; i++) {
      const e = el('button', 'tcq', `S${i + 1}`); e.type = 'button'; e.style.setProperty('--sc', SQUAD_COLOR[i] || '#9dd8ff');
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onToSquad && this.onToSquad(i); });
      sqBox.appendChild(e);
    }
    document.getElementById('tc-sel').addEventListener('pointerdown', (ev) => {
      const tile = ev.target.closest('[data-pick]'), door = ev.target.closest('[data-sa]');
      if (tile) { ev.preventDefault(); ev.stopPropagation(); this.onPickOne && this.onPickOne(Number(tile.dataset.pick)); }
      else if (door) { ev.preventDefault(); ev.stopPropagation(); this.onSelAct && this.onSelAct(door.dataset.sa); }
    });
    document.querySelector('#tactical .tc-x').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onTac && this.onTac(false); });
    $('btn-tac').addEventListener('click', () => this.onTac && this.onTac());
    $('dk-tac').addEventListener('pointerdown', (e) => { e.preventDefault(); this.onTac && this.onTac(); });
    // its two drop menus: the Helldivers, and the SEAF squads with their orders
    for (const [id, cls] of [['td-hd', 'tac-hd'], ['td-sf', 'tac-sf']]) {
      $(id).addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); const b = document.body, on = !b.classList.contains(cls); b.classList.remove('tac-hd', 'tac-sf'); b.classList.toggle(cls, on); });
    }
    // What is selected on the map: a small panel just above it, with a door to send SEAF in (or to bring them out).
    $('selpop').addEventListener('pointerdown', (ev) => { ev.stopPropagation(); const b = ev.target.closest('[data-sa]'); if (!b) return; ev.preventDefault(); this.onSelAct && this.onSelAct(b.dataset.sa); });
    // SHOW UI: the HUD was hidden (F2)
    $('showui').addEventListener('click', () => this.onHideUi && this.onHideUi(false));
    // Compact (touch) HUD: the dock under the weapon bar, the squad and orders tray it opens, and the idle fade.
    this.dkSq = $('dk-sq'); this.dkDrop = $('dk-drop');
    this.dkSq.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.drawing) this.onSquadAct && this.onSquadAct('draw'); else this.onTac && this.onTac(true, 'units'); });
    $('dk-hd').addEventListener('pointerdown', (e) => { e.preventDefault(); this.onTac && this.onTac(true, 'hd'); });
    this.dkDrop.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onOrder && this.onOrder('seaf'); });
    this.dkPick = $('dk-pick');
    this.dkPick.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onOrder && this.onOrder('pickup'); });
    $('tray').addEventListener('pointerdown', () => this.trayBump());
    document.querySelector('.tray-x').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.trayToggle(false); });
    document.querySelectorAll('.fadeable').forEach((n) => n.addEventListener('pointerdown', () => this.hot(n, 3000)));
    // MENU: the pause menu, with the settings, the controls and the field manual.
    $('btn-menu').addEventListener('click', () => this.onMenu && this.onMenu());
    // Idle fade (touch): the HUD steps back a few seconds after the last touch on it, so the map stays readable.
    $('hud').addEventListener('pointerdown', () => this.wake(), true);
    // (0.19.2) a computer: the mouse moving over any of it wakes it too
    $('hud').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && performance.now() - (this._wm || 0) > 400) { this._wm = performance.now(); this.wake(); } }, true);
    this.wake(5000);
    // Tips: one line over whatever was just picked on a bar, ⓘ for the full card. They go by themselves after a moment, or at a tap
    // anywhere else, or when something else is picked. Hovering a button on a computer shows its tip too.
    this.tt = { el: $('hottip'), line: document.querySelector('#hottip .tt-l'), more: document.querySelector('#hottip .tt-more'), anchor: null, short: null, full: null, open: false, timer: 0 };
    this.wb.forEach((w, i) => {
      w.el.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse' && this.m) this.weaponTip(i, 0); });
      w.el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') this.tipLeave(); });
    });
    this.tt.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); const b = e.target.closest('.tt-i'); if (b) { e.preventDefault(); this.tipMore(); } });
    this.tt.el.addEventListener('pointerenter', () => clearTimeout(this.tt.timer));
    this.tt.el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && !this.tt.open) this.tipLeave(); });
    document.addEventListener('pointerdown', (e) => { if (!this.tt.el.contains(e.target)) this.tipHide(); }, true);
    // Callouts (free-fire zone, supply requests) and the supply loading game.
    document.querySelectorAll('#callouts .co-b').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onCallout && this.onCallout(b.dataset.co); }));
    this.sg = { el: $('supgame'), slots: [], key: '' };
    document.querySelectorAll('#supgame .sg-slot').forEach((b) => {
      const i = Number(b.dataset.i), cells = b.querySelector('.sg-cells');
      cells.innerHTML = '<i></i>'.repeat(C.supply.cells);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onSupTap && this.onSupTap(i); });
      this.sg.slots.push({ el: b, cells: [...cells.children], key: '' });
    });
    $('sg-launch').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onSupLaunch && this.onSupLaunch(); });
    // (0.18) the Hellbomb's parts
    this.hbg = { el: $('hbgame'), slots: [], key: '', wrongAt: -9 };
    document.querySelectorAll('#hbgame .hb-slot').forEach((b) => {
      const i = Number(b.dataset.i), cells = b.querySelector('.sg-cells');
      cells.innerHTML = '<i></i>'.repeat(C.objective.hellbomb.cells);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onHbTap && this.onHbTap(i); });
      this.hbg.slots.push({ el: b, cells: [...cells.children] });
    });
  }
  _hbgame(m) {
    const H = m.hellbomb, on = !!(H && H.state === 'fill'), g = this.hbg;
    g.el.classList.toggle('hidden', !on);
    document.body.classList.toggle('slowmo', on || !!(m.supply && m.supply.state === 'fill'));
    if (!on) { g.key = ''; return; }
    const f = H.fill, K = C.objective.hellbomb, real = f.t / K.slowmo;
    $('hb-time').style.width = `${Math.max(0, 1 - real / K.fillSec) * 100}%`;
    const key = `${f.i}|${f.n}|${f.wrong}`;
    if (g.key === key) return;
    const wrong = g.key && Number(g.key.split('|')[2]) < f.wrong;
    g.key = key;
    f.order.forEach((part, k) => {
      const sl = g.slots[part], done = k < f.i, lit = k === f.i;
      sl.el.classList.toggle('done', done); sl.el.classList.toggle('lit', lit);
      sl.cells.forEach((c, j) => c.classList.toggle('on', done || (lit && j < f.n)));
      if (wrong && !lit) { sl.el.classList.remove('wrong'); void sl.el.offsetWidth; }
    });
    if (wrong) for (const sl of g.slots) if (!sl.el.classList.contains('lit') && !sl.el.classList.contains('done')) { sl.el.classList.add('wrong'); setTimeout(() => sl.el.classList.remove('wrong'), 260); }
  }

  // ---- callouts under the objective: a free-fire zone to saturate, and supply requests
  _callouts(m) {
    const tt = m.t;
    // a super heavy on the field: where it is, how hurt, and that the pelican won't come until it's dead
    const B = m.boss && !m.boss.dead ? m.boss : null, cb = $('co-boss');
    cb.classList.toggle('hidden', !B);
    if (B) {
      const blocked = m.phase === 'extract';
      const dir = compass(B.x - m.cx, B.y - m.cy).toUpperCase(), dist = Math.round(Math.hypot(B.x - m.cx, B.y - m.cy) / 10) * 10;
      this._set('coboss', cb.querySelector('.co-t'), t('hud.co.boss', { name: B.name, dir, dist, state: t(blocked ? 'hud.co.bossBlocked' : 'hud.co.bossMust') }));
      cb.classList.toggle('block', blocked);
      cb.querySelector('.co-hp u').style.width = `${Math.max(0, B.hp / B.maxHp) * 100}%`;
      cb.querySelector('.co-hp s').style.width = B.maxShield ? `${Math.max(0, B.shield / B.maxShield) * 100}%` : '0';
    }
    // the squad asking for more time for a full clear
    const q = m.plan && m.plan.ask, ct = $('co-time');
    ct.classList.toggle('hidden', !q);
    if (q) {
      this._set('cotime', ct.querySelector('.co-t'), t('hud.co.timeAsk', { who: q.tag, n: q.min, cr: q.cost }));
      ct.querySelector('.co-bar').style.width = `${Math.max(0, (q.until - tt) / C.plan.ask.askSec) * 100}%`;
      ct.classList.toggle('poor', m.wallet.bal < q.cost);
    }
    const S = m.supply, su = $('co-sup');
    let txt = '', st = '', bar = null;
    if (S) {
      if (S.state === 'ask') { txt = t('hud.co.supAsk', { who: S.ask.tag }); st = 'ask'; bar = Math.max(0, S.ask.until - tt) / C.supply.askSec; }
      else if (S.state === 'inbound') { txt = t('hud.co.supIn', { n: Math.ceil(Math.max(0, S.drop.landAt - tt)) }); st = 'inbound'; }
      else if (S.last && tt - S.last.at < 6) { txt = t(S.last.fast ? 'hud.co.supBoost' : 'hud.co.supDown'); st = 'down'; }
      else if (tt < S.boostUntil) { txt = t('hud.co.boostOn', { n: Math.ceil(S.boostUntil - tt) }); st = 'boost'; }
    }
    su.classList.toggle('hidden', !st || st === 'fill');
    if (st) {
      this._set('cosup', su.querySelector('.co-t'), txt);
      if (this.last.supSt !== st) {
        this.last.supSt = st; su.classList.toggle('ask', st === 'ask');
        su.querySelector('[data-co="accept"]').classList.toggle('hidden', st !== 'ask');
        su.querySelector('[data-co="decline"]').classList.toggle('hidden', st !== 'ask');
        su.querySelector('[data-co="look-sup"]').classList.toggle('hidden', st !== 'inbound' && st !== 'down');
      }
      const b = su.querySelector('.co-bar'); b.style.width = bar === null ? '0' : `${bar * 100}%`;
    } else this.last.supSt = '';
  }
  // ---- the supply loading game: compartments fill as they are tapped; two bars show the time left and the fast-load window
  _supgame(m) {
    const S = m.supply, on = !!(S && S.state === 'fill'), g = this.sg;
    g.el.classList.toggle('hidden', !on);
    document.body.classList.toggle('slowmo', on);
    if (!on) return;
    const f = S.fill, P = C.supply, real = f.t / P.slowmo;
    $('sg-for').textContent = t('sg.for', { who: S.ask ? S.ask.tag : t('sg.squad') });
    $('sg-time').style.width = `${Math.max(0, 1 - real / P.fillSec) * 100}%`;
    const fastLeft = Math.max(0, 1 - real / P.fastSec);
    $('sg-fast').style.width = `${fastLeft * 100}%`;
    $('sg-fast').parentElement.classList.toggle('gone', fastLeft <= 0);
    this._set('sgfast', $('sg-fast-t'), fastLeft > 0 ? t('sg.fast', { n: (P.fastSec - real).toFixed(1) }) : t('sg.missed'));
    f.slots.forEach((q, i) => {
      const sl = g.slots[i], key = `${q.n}`;
      if (sl.key === key) return;
      sl.key = key;
      sl.cells.forEach((c, k) => c.classList.toggle('on', k < q.n));
      sl.el.classList.toggle('full', q.n >= q.max);
    });
  }

  // ---- info cards
  // They sit in a fixed spot that covers no controls (Settings > Info cards): down the right side on a computer (left with the
  // left-handed layout), or across the top under the callouts. Off hides them.
  placeCard(now = false) { this.layout(now); }
  // (0.20) Every block has its place (css); this trims the two that grow: the short log above the minimap ends under the requests
  // on the right, and the toasts sit above the drop countdown while it shows.
  layout(force = false) {
    const now = performance.now();
    if (!force && now - (this._lyT || 0) < 250) return;
    this._lyT = now;
    const b = document.body, G = 8, px = (n) => `${Math.round(n)}px`;
    if (!this._ly) this._ly = {};
    const set = (k, v) => { if (this._ly[k] !== v) { this._ly[k] = v; $('hud').style.setProperty(k, v); } };
    const z = parseFloat(getComputedStyle(b).getPropertyValue('--ui')) || 1;
    const R = (q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? r : null; };
    const W = window.innerWidth, H = window.innerHeight, phone = b.classList.contains('lay-phone');
    // (0.21) phones: how wide the weapons are (they sit by CALL), so the command panel takes the rest
    const wp = R('#weapons'); set('--wpw', px(wp ? wp.width / z : 0));
    // the short log: as much room as there is between whatever sits above it and the blocks under it
    const nt = $('notices').getBoundingClientRect(), tr = R('#hud .hud-tr') || { bottom: 0, left: W };
    set('--nh', phone ? '40px' : px(Math.max(0, (nt.bottom - tr.bottom - G) / z)));
    const sp = $('softpause').classList.contains('hidden') ? null : document.querySelector('#softpause .sp-bar');
    set('--sph', px(sp ? (sp.getBoundingClientRect().height + G) / z : 0));
    const dc = $('dropcd'); set('--dch', px(dc.classList.contains('hidden') ? 0 : (dc.getBoundingClientRect().height + G) / z));
    // the toasts: just above whatever is at the bottom under the middle of the map
    const cw = wp || { top: H, left: 0, right: W, height: 0 };
    let top = cw.height ? cw.top : H;
    for (const q of ['#hdpanel', '#selpanel', '#hud .hud-br', '#fire-btn', '#tactical']) { const r = R(q); if (r && r.left < W / 2 + 40 && r.right > W / 2 - 40 && r.top > H / 2) top = Math.min(top, r.top); }
    set('--dcb', px((H - top + G) / z));
    // the top centre (the drop countdown and the big alerts): the highest band, centred on the screen, that is wide enough between
    // the blocks at the top left and the top right (on a phone that is often just under the top row)
    const tops = ['#topbar', '#btn-menu', '#btn-pause', '#btn-speed', '#hdpanel', '#hud .hud-tr', '#minimap', '#btn-follow', '#btn-mini', '#btn-radio', '#hud .hud-br', '#hud .mm-btns']
      .map(R).filter((r) => r && r.top < H * 0.35);
    const need = (phone ? 170 : 260) * z, T0 = (R('#topbar') || { top: G }).top;
    let at = null;
    for (const y of [T0, ...tops.map((r) => r.bottom + G)].sort((p, q) => p - q)) {
      let l = 0, r = W;
      for (const k of tops) { if (k.bottom <= y || k.top >= y + 64 * z) continue; if (k.left + k.width / 2 < W / 2) l = Math.max(l, k.right); else r = Math.min(r, k.left); }
      const l2 = Math.max(l, W - r);     // (centred on the screen)
      if (W - 2 * l2 >= need) { at = { y, l: l2 }; break; }
    }
    if (!at) at = { y: Math.max(...tops.map((r) => r.bottom), T0) + G, l: 0 };
    set('--mT', px(at.y / z)); set('--mL', px((at.l + G) / z)); set('--mR', px((at.l + G) / z));
    // (0.21) phones held upright: the weapons in two rows, half of them in each
    const nw = [...document.querySelectorAll('#weapons .wbtn')].filter((e) => e.getClientRects().length).length;
    set('--wpc', String(Math.max(1, Math.ceil(nw / 2))));
    // (0.28) the command radio: a computer or a tablet has its button on the minimap's corner and its log above the minimap; a phone
    // has the button by the camera button and the log in the minimap's place (the minimap steps aside while it is open)
    if (this.radioOn) {
      const rb = $('btn-radio'), rl = $('radiolog'), mm = R('#minimap') || R('#btn-mini') || this._mmR, fb = R('#btn-follow');     // (0.42: folded, the MAP button is its place)
      if (mm) this._mmR = mm;
      const port = H > W, S = (e, o) => { for (const k of ['left', 'top', 'right', 'bottom', 'width', 'height', 'maxHeight']) e.style[k] = o[k] === undefined ? '' : px(o[k] / z); };
      if (phone && fb) S(rb, port ? { left: fb.left, top: fb.bottom + G, width: fb.width, height: 32 * z } : { left: fb.left, top: fb.top - G - 34 * z, width: fb.width, height: 34 * z });
      else if (mm) S(rb, { left: mm.left - 4 * z, top: mm.top - 4 * z, width: 30 * z, height: 30 * z });
      if (this.radioOpen && mm) {
        // (0.42.1) the open log never covers its own button (or the camera button and MAP by it): upright it starts under them,
        // on its side it sits to their left
        const rr = rb.getBoundingClientRect(), bl = Math.min(rr.left, fb ? fb.left : rr.left);
        if (phone && port) { const tr2 = R('#hud .hud-tr'); const top = Math.max(mm.top, tr2 ? tr2.bottom + G : mm.top, rr.bottom + G); S(rl, { right: G, top, width: Math.min(W - 2 * G, 420 * z), height: Math.min(H * 0.34, 300 * z) }); }
        else if (phone) { const tr2 = R('#hud .hud-tr'), top = tr2 && tr2.left < W && tr2.bottom < mm.bottom - 120 * z ? tr2.bottom + G : 40 * z; S(rl, { right: Math.max(W - mm.right, W - bl + G), bottom: H - mm.bottom, width: Math.min(W * 0.46, 340 * z), height: Math.min(mm.bottom - top, 250 * z) }); }
        else S(rl, { right: W - mm.right, bottom: H - mm.top + G, width: Math.min(W * 0.36, 380 * z), maxHeight: Math.max(140 * z, Math.min(360 * z, mm.top - 130 * z)) });
      }
    }
    // (0.27.3) the labels that run long in French or Spanish, fitted again when the screen, the layout or the language changes
    const fk = `${W}|${H}|${b.className}|${getLang()}|${nw}`;
    if (force || fk !== this._fitK) { this._fitK = fk; document.querySelectorAll(FIT).forEach((e) => fitEl(e)); }
  }
  // ---- tips
  // A tip over anchor: short() is the one line (live: it is redrawn while the tip shows), full() the card ⓘ opens (null: no ⓘ).
  // ms: how long it stays (0: until the pointer leaves, for a hover). Settings > Info tips: Off turns them off.
  tip(anchor, short, full, ms = 2200) {
    const T = this.tt;
    if (!anchor || document.body.classList.contains('cards-off')) return;
    T.anchor = anchor; T.short = short; T.full = full; T.open = false; T.key = '';
    T.more.classList.add('hidden'); T.more.innerHTML = '';
    T.el.querySelector('.tt-i').classList.toggle('hidden', !full);
    T.el.classList.remove('hidden', 'open');
    this.tipTick(true);
    clearTimeout(T.timer);
    if (ms) T.timer = setTimeout(() => this.tipHide(), ms);
  }
  weaponTip(i, ms = 2200) { const b = this.wb[i]; if (b && this.m) this.tip(b.el, () => weaponShort(this.m, i, b.subText), () => weaponInfo(this.m, i), ms); }
  // ⓘ: the full card under the line; it stays until a tap elsewhere (or ⓘ again)
  tipMore() {
    const T = this.tt;
    if (!T.full) return;
    T.open = !T.open;
    T.more.innerHTML = T.open ? T.full() : '';
    T.more.classList.toggle('hidden', !T.open); T.el.classList.toggle('open', T.open);
    clearTimeout(T.timer);
    if (!T.open) T.timer = setTimeout(() => this.tipHide(), 1600);
    this._tipPlace();
  }
  tipLeave() { const T = this.tt; if (T.open) return; clearTimeout(T.timer); T.timer = setTimeout(() => this.tipHide(), 350); }
  tipHide() { const T = this.tt; clearTimeout(T.timer); T.el.classList.add('hidden'); T.anchor = null; T.open = false; }
  // redraw the line (the ship gun's rounds, a recharge counting down) and keep the tip over its button
  tipTick(force = false) {
    const T = this.tt;
    if (!T.anchor || T.el.classList.contains('hidden')) return;
    if (!T.anchor.offsetParent) { this.tipHide(); return; }
    const h = T.short();
    if (force || h !== T.key) { T.key = h; T.line.innerHTML = h; this._tipPlace(); }
  }
  _tipPlace() {
    const T = this.tt, r = T.anchor.getBoundingClientRect(), e = T.el, pad = 6;
    // (phones: never over the CALL button; the tip narrows and wraps to the left of it)
    const fb = $('fire-btn'), fr = fb && fb.offsetParent ? fb.getBoundingClientRect() : null;
    let maxR = innerWidth - pad;
    if (fr && fr.width && fr.top < r.top && fr.bottom > r.top - 140) maxR = Math.min(maxR, fr.left - 6);
    e.style.left = '0px'; e.style.top = '0px'; e.style.maxWidth = `${Math.max(160, maxR - pad)}px`;
    const w = e.offsetWidth, h = e.offsetHeight;
    const x = Math.max(pad, Math.min(maxR - w, r.left + r.width / 2 - w / 2));
    let y = r.top - h - 8;
    if (y < pad) y = Math.min(innerHeight - h - pad, r.bottom + 8);     // no room above: under it
    e.style.left = `${Math.round(x)}px`; e.style.top = `${Math.round(y)}px`;
    e.style.setProperty('--ax', `${Math.round(Math.max(12, Math.min(w - 12, r.left + r.width / 2 - x)))}px`);
    e.classList.toggle('below', y > r.top);
  }

  // Bring the HUD to full strength; it fades again after ms of no HUD touches.
  wake(ms = 3200) {
    const h = $('hud'); h.classList.remove('idle');
    clearTimeout(this._wt); this._wt = setTimeout(() => h.classList.add('idle'), ms);
  }

  // (0.20) Where the camera's point goes: the middle of the map between the resource bar and the weapons. insetB: how much of
  // the bottom the panels take, for the arrows at the edge.
  focusY() {
    // (0.21) the middle of the open map: under what crosses the middle of the screen at the top, above what crosses it at the bottom
    const W = window.innerWidth, H = window.innerHeight || 1, cx = W / 2;
    let top = 0, bot = H;
    for (const q of ['#topbar', '#hdpanel', '#hud .hud-tr', '#topmid', '#weapons', '#tactical', '#selpanel', '#hud .hud-br', '#fire-btn']) {
      const e = document.querySelector(q); if (!e) continue;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.left > cx || r.right < cx) continue;
      if (r.top + r.height / 2 < H / 2) top = Math.max(top, r.bottom); else bot = Math.min(bot, r.top);
    }
    const t = $('topbar').getBoundingClientRect(); if (t.height) top = Math.max(top, t.bottom);
    this.insetB = Math.max(0, H - bot);
    return Math.max(0.2, Math.min(0.5, (top + bot) / 2 / H));
  }
  // A faded panel comes up to full strength for a moment when it is touched or has news.
  hot(node, ms = 2600) {
    if (!node) return;
    node.classList.add('hot'); clearTimeout(node._ht); node._ht = setTimeout(() => node.classList.remove('hot'), ms);
  }
  // The squad and orders tray (touch): opens from the dock, closes itself after a few idle seconds.
  // (it stays open until closed: its ✕, the squads button again, or a tap on the map)
  trayToggle(force) {
    const h = $('hud'), on = force === undefined ? !h.classList.contains('tray-open') : force;
    h.classList.toggle('tray-open', on);
    if (on) this.wake();
  }
  trayBump() { /* the tray no longer closes itself */ }

  _set(key, node, val, prop = 'textContent') {
    if (this.last[key] === val) return;
    this.last[key] = val; node[prop] = val;
    return true;
  }

  // One feed, at the top left: radio lines join the notices (acknowledgements of your own button presses are dropped, and a line
  // the feed already shows is not shown twice).
  // (0.42.1) a phone puts the whole feed in the radio tab (the button by the minimap lights; red when it is bad news) and keeps the
  // map clear: feed(text, tone) is main.js's way into the radio log
  toTab(text, tone) {
    if (!this.feed || !document.body.classList.contains('lay-phone') || !this.radioOn) return false;
    this.feed(text, tone);
    if (tone === 'bad' && !this.radioOpen) $('btn-radio').classList.add('alert');
    return true;
  }
  radio(text, key = '') {
    if (/^(seaf|deny|uav|gundry|landed|nomark|assault)/.test(key)) return;
    if (this.toTab(text, 'radio')) return;
    const box = $('notices'), last = box.lastElementChild;
    if (last && last.textContent === text && !last.classList.contains('old')) return;
    this.notice(text, 'radio');
  }
  clearRadio() { /* (radio lines are notices now) */ }
  // (0.27) the campaign's cast on the radio: their tag in their colour, then the line; up longer than other news (it is read)
  cast(c, text) {
    if (document.body.classList.contains('lay-phone') && this.radioOn) return;     // (0.42.1: a phone has it in the radio tab already)
    const touch = document.body.classList.contains('touch');
    const box = $('notices'), d = el('div', 'nt cast'); d.style.setProperty('--cc', c.col);
    const b = document.createElement('b'); b.textContent = c.tag; d.append(b, document.createTextNode(text)); box.appendChild(d);
    while (box.children.length > (touch ? 3 : 6)) box.removeChild(box.firstChild);
    const life = touch ? 7000 : 9500;
    setTimeout(() => d.classList.add('old'), life);
    setTimeout(() => d.remove(), life + 1200);
  }

  // The notice feed: Helldiver deployments and deaths, breaches, points of interest, purchases.
  notice(text, tone = 'info') {
    const touch = document.body.classList.contains('touch');
    if (touch && tone === 'dim') return;   // phones: only news worth a glance
    if (this.toTab(text, tone)) return;
    const box = $('notices'), d = el('div', 'nt ' + tone); d.textContent = text; box.appendChild(d);
    while (box.children.length > (touch ? 3 : 6)) box.removeChild(box.firstChild);
    const life = touch ? (tone === 'bad' || tone === 'warn' ? 5600 : 3800) : (tone === 'bad' ? 8000 : tone === 'dim' ? 3800 : 5600);
    setTimeout(() => d.classList.add('old'), life);
    setTimeout(() => d.remove(), life + 1200);
  }
  clearNotices() { $('notices').innerHTML = ''; }

  // The big message: only for turns in the mission (objective done, extraction, a super heavy, a nuke). It sits high, under the
  // callouts, clear of the fighting in the middle of the screen.
  message(text, ms = 2200) {
    const e = $('center-msg');
    e.textContent = text; e.classList.add('show');
    this.placeCard(true);
    clearTimeout(this._mt); this._mt = setTimeout(() => e.classList.remove('show'), ms);
  }
  // A small line just above the weapon bar: why a call was refused.
  toast(text, ms = 1500) {
    const e = $('toast');
    e.textContent = text; e.classList.add('show');
    clearTimeout(this._tst); this._tst = setTimeout(() => e.classList.remove('show'), ms);
  }

  // ---- (0.28) the command radio (tutorial and campaign): a button by the minimap; its log above the minimap, or (on a phone) in its
  // place until it is shut again. Chatter only shows here: the button lights when there is something new.
  radioShow(on) {
    this.radioOn = !!on; $('btn-radio').classList.toggle('hidden', !on); document.body.classList.toggle('radio-on', !!on);
    if (!on) { this.radioOpen = false; $('radiolog').classList.add('hidden'); $('btn-radio').classList.remove('on', 'new'); document.body.classList.remove('radio-open'); }
    else this.layout(true);
  }
  radioToggle(force) {
    const open = force === undefined ? !this.radioOpen : !!force && this.radioOn;
    if (open === this.radioOpen && force !== undefined) return;
    this.radioOpen = open;
    $('radiolog').classList.toggle('hidden', !open); $('btn-radio').classList.toggle('on', open);
    document.body.classList.toggle('radio-open', open);
    if (open) { this.radioRender(this._rlog); this.radioRead(this._rlog); }
    this.layout(true);
    if (open) requestAnimationFrame(() => { const b = $('rl-body'); b.scrollTop = b.scrollHeight; });     // (the newest at the bottom, once it has its size)
  }
  radioRead(log) { if (log) log.unread = 0; $('btn-radio').classList.remove('new', 'alert'); }
  radioAdd(log, it) {
    this._rlog = log;
    if (!it) { $('rl-body').innerHTML = ''; $('btn-radio').classList.remove('new'); return; }
    if (this.radioOpen) { this.radioRender(log); this.radioRead(log); } else if (this.radioOn) $('btn-radio').classList.add('new');
  }
  radioRender(log) {
    const box = $('rl-body'); if (!box) return;
    fillRadioBox(box, log);
    box.scrollTop = box.scrollHeight;
  }
  reset() {
    this.doorsClear(); this.radioShow(false);
    this.last = {}; this.clearRadio(); this.clearNotices(); $('center-msg').classList.remove('show'); $('toast').classList.remove('show'); this.setPlacing(null);
    if (this.tt) this.tipHide();
    if (this.sg) { this.sg.el.classList.add('hidden'); for (const q of this.sg.slots) q.key = ''; }
    document.body.classList.remove('slowmo'); $('co-sup').classList.add('hidden'); $('co-boss').classList.add('hidden');
    for (const o of Object.values(this.ord)) o.key = '';
    this.setDrawing(false); for (const b of this.sqb) b.key = ''; for (const a of Object.values(this.sqa)) a.key = '';
    this.trayToggle(false); this.dkKey = ''; this.selKey = ''; $('selpop').classList.add('hidden'); this.setBoxArm(false); this.setArmed(false);
    for (const b of Object.values(this.bld)) b.key = '';
    this.wake(5000);
  }
  // The soft pause: a frame and a strip saying the game is stopped, and the pause button turns into a play button.
  setSoft(on) {
    document.body.classList.toggle('softpaused', !!on);
    $('softpause').classList.toggle('hidden', !on);
    const b = $('btn-pause');
    b.textContent = on ? '▶' : 'II';
    b.setAttribute('aria-label', t(on ? 'soft.resume' : 'hud.pause'));
    b.classList.toggle('on', !!on);
    if (on) this.placeSoft();
  }
  // The strip goes just under whatever is across the top (nothing moves while the game is stopped, so once is enough).
  placeSoft() { const bar = document.querySelector('#softpause .sp-bar'); if (bar) bar.style.top = ''; this.layout(true); }
  // (0.22) How many orders, builds and calls wait for RESUME (planned in the pause), with UNDO for the last.
  setPlanCount(n) {
    const q = $('sp-q'); q.classList.toggle('hidden', !n); $('sp-undo').classList.toggle('hidden', !n);
    if (n) q.textContent = t('plan.count', { n });
  }
  // (0.22) A question with buttons: [{ label, fn, primary }]. It goes by itself after ms (nothing done: the safe answer).
  // (0.26) anchor: a point in the world (a building) to show the question next to, rather than at the top of the screen; main.js
  // moves it with the camera every frame (askPlace)
  ask(text, buttons, ms = 7000, anchor = null) {
    const a = $('ask'); clearTimeout(this._askT);
    this.askAnchor = anchor; a.classList.toggle('anchored', !!anchor);
    a.querySelector('.ask-t').textContent = text;
    const bx = a.querySelector('.ask-b'); bx.innerHTML = '';
    for (const b of buttons) {
      const e = el('button', 'btn' + (b.primary ? ' primary' : ''), esc(b.label)); e.type = 'button';
      e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.askEnd(); if (b.fn) b.fn(); });
      bx.appendChild(e);
    }
    a.classList.remove('hidden'); this.layout(true);
    this._askT = setTimeout(() => this.askEnd(), ms);
  }
  // (0.27.3) GO INSIDE over a building a squad has just been sent to: a small button and nothing else (no question to answer); it
  // goes by itself after a few seconds, or once the building is full. Several can be up at once, one per building.
  doorPin(post, onGo, ms = 6500) {
    let box = $('doors');
    if (!box) { box = el('div', ''); box.id = 'doors'; $('hud').appendChild(box); }
    this.doors = (this.doors || []).filter((d) => { if (d.post === post) { d.el.remove(); return false; } return true; });
    const b = el('button', 'btn door', `<i class="door-ic" aria-hidden="true"></i>${esc(t('ask.goIn'))}`); b.type = 'button';
    const d = { post, el: b, until: performance.now() + ms };
    b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.doorEnd(d); onGo(); });
    box.appendChild(b); this.doors.push(d);
    while (this.doors.length > 4) this.doorEnd(this.doors[0]);
  }
  doorEnd(d) { d.el.remove(); this.doors = (this.doors || []).filter((x) => x !== d); }
  doorsClear() { for (const d of (this.doors || []).slice()) this.doorEnd(d); }
  // every frame: each button over its building (toScreen(post) → page pixels, or null when it is off the view)
  doorsPlace(toScreen) {
    if (!this.doors || !this.doors.length) return;
    const now = performance.now(), z = parseFloat(getComputedStyle(document.body).getPropertyValue('--ui')) || 1;
    for (const d of this.doors.slice()) {
      const p = d.post;
      if (now > d.until || p.dead || p.garrison >= p.cap) { this.doorEnd(d); continue; }
      const q = toScreen(p);
      d.el.style.visibility = q ? '' : 'hidden';
      if (q) { d.el.style.left = `${q.x / z}px`; d.el.style.top = `${q.y / z}px`; }
    }
  }
  askEnd() { clearTimeout(this._askT); const a = $('ask'); a.classList.add('hidden'); a.classList.remove('anchored'); a.style.left = a.style.top = ''; this.askAnchor = null; }
  // (sx, sy): the anchor on screen, in page pixels; kept on screen, above the building (below it if there is no room above)
  askPlace(sx, sy) {
    const a = $('ask'); if (a.classList.contains('hidden')) return;
    const z = parseFloat(getComputedStyle(document.body).getPropertyValue('--ui')) || 1, w = a.offsetWidth * z, h = a.offsetHeight * z, pad = 8;
    const below = sy - h - 26 < pad;
    const x = Math.max(pad + w / 2, Math.min(innerWidth - pad - w / 2, sx)), y = below ? Math.min(innerHeight - h - pad, sy + 26) : sy - h - 26;
    a.classList.toggle('below', below);
    a.style.left = `${(x - w / 2) / z}px`; a.style.top = `${y / z}px`;
  }
  // (0.22) Touch: the ghost of what is being placed, with PLACE and CANCEL (a tap on the map moves the ghost).
  placeOk(text) {
    this._poText = text;
    const e = $('place-ok'); e.classList.toggle('hidden', !text && !this._poTools);
    e.querySelector('.po-t').textContent = text || (this._poTools && !document.body.classList.contains('touch') ? t(this._poTools.shape ? 'place.keysShape' : 'place.keys') : '');
  }
  // (0.39) the turn button, and ring / line for the bastions, while a build that can be turned is placed (on a computer, the bar
  // shows them with the keys; the click on the map still puts it down)
  placeTools(o) {
    this._poTools = o;
    $('po-turn').classList.toggle('hidden', !o);
    const sh = $('po-shape');
    sh.classList.toggle('hidden', !(o && o.shape));
    if (o && o.shape) { sh.querySelector('i').textContent = o.shape === 'corner' ? '⌞' : o.shape === 'line' ? '▭' : '◯'; sh.querySelector('span').textContent = t('place.' + o.shape); }
    document.body.classList.toggle('place-tools', !!o);
    this.placeOk(this._poText);
  }
  // (0.22) MERGE: tap the squads to merge (they light up and are listed over the button), then MERGE; a tap anywhere else lets it go.
  mergeStart() {
    const sf = this.m && this.m.seaf; if (!sf) return;
    this.merge = new Set(sf.sel >= 0 ? [sf.sel] : sf.multi || []);
    document.body.classList.add('merging'); this.mergeShow();
  }
  mergeToggle(i) { if (!this.merge) return; if (this.merge.has(i)) this.merge.delete(i); else this.merge.add(i); this.mergeShow(); }
  mergeEnd() { this.merge = null; document.body.classList.remove('merging'); $('merge-pop').classList.add('hidden'); for (const b of this.sqb) b.key = ''; if (this.sqa.merge) this.sqa.merge.key = ''; }
  mergeShow() {
    const pop = $('merge-pop'), L = [...this.merge].sort((a, b) => a - b), go = $('mp-go');
    pop.querySelector('.mp-t').textContent = L.length ? t('merge.list', { list: L.map((i) => 'S' + (i + 1)).join(' + ') }) : t('merge.pick');
    go.disabled = L.length < 2; go.textContent = L.length >= 2 ? t('merge.goTo', { to: 'S' + (L[0] + 1) }) : t('merge.go');
    pop.classList.remove('hidden');
    for (const b of this.sqb) b.key = '';
    // over the MERGE button (in the HUD's own units: it is zoomed with Settings > UI size)
    const btn = this.sqa.merge && this.sqa.merge.el, z = parseFloat(getComputedStyle(document.body).getPropertyValue('--ui')) || 1;
    if (btn) {
      const r = btn.getBoundingClientRect(), W = window.innerWidth, pw = pop.offsetWidth * z;
      pop.style.left = `${Math.max(8, Math.min(W - pw - 8, r.left + r.width / 2 - pw / 2)) / z}px`;
      pop.style.bottom = `${(window.innerHeight - r.top + 8) / z}px`;
    }
  }
  // Placement mode (desktop): the next click on the map drops or sends.
  setPlacing(kind) {
    this.placing = kind;
    const e = $('place-hint'), name = kind ? (kind.startsWith('build:') ? t('build.' + kind.slice(6)) : t('hud.p.' + kind)) : '';
    if (!this.drawing) e.classList.toggle('hidden', !kind);
    if (kind) e.textContent = t(document.body.classList.contains('touch') ? 'hud.p.tap' : 'hud.p.click', { name });
    for (const o of Object.values(this.ord)) o.key = '';
    for (const a of Object.values(this.sqa)) a.key = '';
    for (const b of Object.values(this.bld || {})) b.key = '';
  }
  // Draw mode: drag on the map to draw a route, a line or a ring for the selected squad(s).
  setDrawing(on, label = '') {
    this.drawing = !!on;
    const e = $('place-hint');
    if (on) {
      e.classList.remove('hidden');
      e.textContent = t(document.body.classList.contains('touch') ? 'hud.p.drawTouch' : 'hud.p.drawDesk', { who: label });
      this.trayToggle(false);
    }
    else e.classList.toggle('hidden', !this.placing);
    document.body.classList.toggle('drawing', !!on);
    for (const a of Object.values(this.sqa)) a.key = '';
  }
  setOp(op) { $('opname').textContent = op; }
  // The language changed: forget every cached piece of text so the next update writes it all again.
  relang() {
    this.last = {}; this.dkKey = '';
    for (const w of this.wb) w.key = '';
    for (const c of this.sc) c.key = '';
    for (const r of this.rr) r.key = '';
    for (const o of Object.values(this.ord)) o.key = '';
    for (const b of this.sqb) b.key = '';
    for (const a of Object.values(this.sqa)) a.key = '';
    if (this.placing) this.setPlacing(this.placing);
  }

  // Build the per-mission parts: one row per Helldiver group (designation, name and ship in full, health, kit, what it is doing,
  // and its four stratagems with their cooldowns and which are in use), and the weapon bar.
  setMission(m) {
    this.m = m;
    const rows = $('hdrows'); rows.innerHTML = ''; this.rr = []; this.sc = []; this._hdOpen = -1; $('hdpanel').classList.remove('pop');
    m.teams.forEach((tm, i) => {
      const r = el('div', 'hr', `<b class="l">${tm.letter}</b><span class="rn"></span><div class="hm"><div class="h1"><span class="t">--</span><span class="ship">${esc(tm.ship)}</span></div><i class="hp"><u></u></i><div class="h3"><span class="st"></span><span class="sts"></span><div class="cells"></div></div></div>`);
      r.style.setProperty('--tc', tm.color); r.dataset.hd = i;
      r.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.sc')) return; this.onHd && this.onHd(i); if (document.body.classList.contains('lay-phone')) { if (this.dbl('h' + i)) { this.hdOpen(i); this.onFocus && this.onFocus('hd', i); } else this.hdOpen(i); return; } if (this.dbl('h' + i)) this.onFocus && this.onFocus('hd', i); });     // (0.21: on a phone a tap opens the chip, a double tap goes there)
      const cells = r.querySelector('.cells');
      for (const id of tm.ids) {
        const sg = m.strat.groups[id], d = sg.def, c = el('div', 'sc', `<span class="g">${icon(id)}</span><i class="f"></i>`);
        c.style.setProperty('--c', CAT_COLOR[d.cat]);
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', d.name);
        c.title = `${d.name}${d.shared ? ` (${t('card.squadItem')})` : ''}: ${d.blurb}`;
        c.addEventListener('pointerenter', (ev) => ev.pointerType === 'mouse' && this.tip(c, () => stratShort(m, id), () => stratInfo(m, id), 0));
        c.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') this.tipLeave(); });
        c.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); this.tip(c, () => stratShort(m, id), () => stratInfo(m, id)); });
        cells.appendChild(c); this.sc.push({ el: c, f: c.querySelector('.f'), id, row: i, key: '' });
      }
      rows.appendChild(r);
      this.rr.push({ el: r, t: r.querySelector('.t'), ship: r.querySelector('.ship'), hp: r.querySelector('.hp u'), st: r.querySelector('.st'), sts: r.querySelector('.sts'), rn: r.querySelector('.rn'), key: '', rk: '' });
    });
    // (0.19.1) the dock's chips: a letter and a health bar each, so the Helldivers can be watched with the sheet shut
    const hc = document.querySelector('#dk-hd .hdc'); hc.innerHTML = ''; this.hc = [];
    m.teams.forEach((tm) => {
      const c = el('span', 'hc', `<b>${tm.letter}</b><i><u></u></i>`); c.style.setProperty('--tc', tm.color);
      hc.appendChild(c); this.hc.push({ el: c, u: c.querySelector('u'), key: '' });
    });
    this.hb = [];
    $('mb-num').textContent = m.ls ? t('ls.tag') : t('hud.missionN', { n: m.missionN || 1 });
    $('mb-diff').textContent = t('hud.diffN', { n: m.difficulty ?? LEVELS, name: t(...levelName(m.difficulty ?? LEVELS)).toUpperCase() });
    this.last.wslots = null;
    for (const w of this.wb) w.key = '';
  }

  update(m, cam, session) {
    // (0.19: on Mars the clock counts how long the base has held, once the evacuation is open)
    // (0.39) once the Helldivers are away, the clock counts down to the destroyer leaving orbit
    const orbit = !m.ls && m.extraction && m.extraction.state === 'away' && m.extraction.leaveAt ? Math.max(0, m.extraction.leaveAt - m.t) : null;
    const left = m.ls ? (m.ls.stage === 'lessons' ? null : m.ls.holdT) : orbit !== null ? orbit : Math.max(0, m.limitSec - m.t);
    this._set('timer', $('timer'), left === null ? '--:--' : fmtTime(left));
    $('timer').classList.toggle('low', m.ls ? m.ls.broke : left < 120);

    let obj, prog = null, urgent = false;
    if (m.phase === 'objective' || m.phase === 'clear') {
      const st = objectiveStatus(m);
      obj = st ? st.text : t('hud.over'); prog = st ? st.p : null; urgent = !!(st && st.urgent);
    } else if (m.phase === 'extract') {
      const ex = m.extraction;
      if (ex.state === 'beacon') { obj = t('obj.ex.beacon'); prog = 0; }
      else if (ex.state === 'called') { obj = t('obj.ex.called', { n: Math.max(0, Math.ceil(ex.landAt - m.t)) }); prog = 1 - Math.max(0, ex.landAt - m.t) / Math.max(1, ex.wait || 60); }
      else if (ex.state === 'landing') { obj = t('obj.ex.landing'); prog = 1; }
      else if (ex.state === 'boarding') { obj = t('obj.ex.boarding', { on: ex.boardedH || 0, n: Math.max(0, Math.ceil(ex.leaveBy - m.t)) }); prog = 1; urgent = true; }
      else if (ex.state === 'away') { const n = m.seafAlive.length; obj = t(n ? 'obj.ex.orbitN' : 'obj.ex.orbit', { s: Math.max(0, Math.ceil((ex.leaveAt || m.t) - m.t)), n }); urgent = n > 0; }
      else if (m.boss && !m.boss.dead) { obj = t('obj.ex.boss', { name: m.boss.name }); urgent = true; prog = 1 - m.boss.hp / m.boss.maxHp; }
      else obj = t('obj.ex.go');
    } else obj = t('hud.over');
    if (this._set('obj', $('obj-main'), obj)) {
      const stage = obj.replace(/[0-9.,]+/g, '#');
      if (stage !== this.last.stage) { this.last.stage = stage; this.hot($('objective'), 4500); }
    }
    this._set('objsub', $('obj-sub'), squadStatus(m));
    const ob = $('obj-bar');
    ob.classList.toggle('hidden', prog === null);
    ob.classList.toggle('urgent', urgent);
    if (prog !== null) ob.firstElementChild.style.width = `${Math.max(0, Math.min(1, prog)) * 100}%`;

    const live = Math.round((m.cr && m.cr.total) || 0);     // (0.51) the score is the credits earned
    this._set('sm', $('sc-mission'), fmtNum(live));
    this._set('ss', $('sc-session'), fmtNum(session.score + live));
    // (0.18) the drop countdown
    const din = m.countdown ? m.dropIn : 0, dc = $('dropcd');
    if (din > 0) { dc.classList.remove('hidden'); { const n = Math.ceil(din); this._set('dropcd', $('dropcd-n'), `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`); } }
    else if (!dc.classList.contains('hidden')) dc.classList.add('hidden');
    this._set('cr', $('sc-credits'), fmtNum(m.wallet.bal));
    // the big credits at the top left, with a flash of what just came in or went out
    // (0.19.5) on Mars the level climbs as the waves do: the clock box shows where it has got to
    if (m.ls && this.last.lsLv !== m.ls.level) {
      this.last.lsLv = m.ls.level;
      $('mb-diff').textContent = t('hud.diffN', { n: m.ls.level, name: t(...levelName(m.ls.level)).toUpperCase() });
      if (m.ls.stage !== 'lessons') this.hot($('mbox'), 2500);
    }
    $('hud').classList.toggle('ls', !!m.ls);
    // (0.19.5) the Helldivers' lives beside the credits: the mission is lost when they are gone (red with a quarter or less left)
    const lv = Math.max(0, m.hd.lives), lmax = m.hd.max || lv || 1;
    if (this.last.lives !== lv) {
      const d = this.last.lives === undefined ? 0 : lv - this.last.lives;
      this.last.lives = lv; $('lives-v').textContent = String(lv);
      $('lives').classList.toggle('low', lv <= Math.max(2, Math.ceil(lmax * 0.25)));
      $('lives').classList.toggle('out', lv <= 0);
      if (d) { const e = $('lives-d'); e.textContent = (d > 0 ? '+' : '−') + Math.abs(d); e.className = d > 0 ? 'up' : 'down'; void e.offsetWidth; e.classList.add('go'); this.hot($('lives'), 3000); }
    }
    if (this.last.bigcr !== m.wallet.bal) {
      const d = this.last.bigcr === undefined ? 0 : m.wallet.bal - this.last.bigcr;
      this.last.bigcr = m.wallet.bal; $('bigcr-v').textContent = fmtNum(m.wallet.bal);
      if (d) { const e = $('bigcr-d'); e.textContent = (d > 0 ? '+' : '−') + fmtNum(Math.abs(d)); e.className = d > 0 ? 'up' : 'down'; void e.offsetWidth; e.classList.add('go'); }
    }
    const cb = m.combo.mult > 1.05 && m.t - m.combo.last < C.score.comboResetSec ? t('hud.combo', { n: m.combo.mult.toFixed(1) }) : '';
    this._set('combo', $('combo'), cb);

    this._roster(m); this._supply(m); this._strats(m); this._orders(m); this._squads(m); this._weapons(m); this._callouts(m); this._supgame(m); this._hbgame(m);
    this.placeCard();
    this.tipTick();
    // a squad picked: its tip over its button (when the button is on screen)
    if (this.last.selS !== m.seaf.sel) {
      if (this.last.selS !== undefined && !document.body.classList.contains('lay-phone')) {     // (0.19.1: over the dock's squads chip while the sheet is shut; 0.21: a phone shows it on the line over the panel instead)
        const b = this.sqb.find((q) => q.i === m.seaf.sel), at = b && b.el.offsetParent ? b.el : this.dkSq.offsetParent ? this.dkSq : null;
        if (at) this.tip(at, () => squadShort(m, m.seaf.sel), () => squadInfo(m, m.seaf.sel));
      }
      this.last.selS = m.seaf.sel;
    }

    const f = FACTIONS[m.faction.id];
    const h = todAt(m);
    this._set('flavor', $('flavor'), t('hud.flavor', { fac: f.name, biome: m.biome.name.toUpperCase(), tod: todName(h), clock: todClock(h), view: Math.round(cam.view), cam: t(cam.follow ? 'hud.camLockedLong' : 'hud.camFreeLong') }));
    const touch = document.body.classList.contains('touch');
    this._set('follow', $('btn-follow').firstElementChild, touch ? '⌖' : t(cam.follow ? 'hud.camLock' : 'hud.camFreeBtn'));   // (phones: a crosshair; the dock is crowded)
    if (touch) $('btn-follow').setAttribute('aria-label', t('hud.recenter'));
    $('btn-follow').classList.toggle('free', !cam.follow);   // phones: the button only shows once the camera has been moved off the squad
  }

  // One row per group: letter, who is on the ground, health, and what is coming when nobody is.
  _roster(m) {
    m.teams.forEach((tm, i) => {
      const r = this.rr[i]; if (!r) return;
      const a = tm.hd && !tm.hd.dead ? tm.hd : null;
      let name, st = '', sts = '', f = 0, cls = '';
      if (a) {
        name = m.tag(a);
        const mech = a.mech && a.mech.hp > 0 ? a.mech : null;
        f = mech ? mech.hp / mech.maxHp : a.hp / a.maxHp;
        const kit = t('hud.r.kit', { s: a.stims, g: a.gren, u: a.ult ?? 0 });   // stims, grenades and the Ultimatum left
        st = mech ? t('hud.r.exo') : a.mounted ? t('hud.r.frv') : a.retreat ? `${t('hud.r.falling')} · ${kit}` : a.sw ? `${t('hud.r.gun')} · ${kit}` : `${Math.max(1, Math.round(f * 100))}% · ${kit}`;
        if (f < 0.35) cls = 'hurt';
      } else {
        name = m.slotTag(tm);
        const pod = m.pods.find((p) => p.type === 'H' && p.team === i);
        // (0.27.3) a phone held upright shows the chip short: an arrow and the time (minutes past a minute), the words in the open row
        const mmss = (n) => (n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : `${n}S`);
        if (pod) { const n = Math.ceil(Math.max(0, pod.landAt - m.t)); st = t('hud.r.drop', { n }); sts = `▼ ${mmss(n)}`; cls = 'drop'; }
        else if (m.hd.lives <= 0) { st = sts = t('hud.r.lost'); cls = 'lost'; }
        else { const n = Math.ceil(Math.max(0, tm.respawnAt - m.t)); st = t('hud.r.call', { n }); sts = `◷ ${mmss(n)}`; cls = 'wait'; }
      }
      const ship = tm.ship, hc = this.hc && this.hc[i];
      if (hc) { const k = `${Math.round(f * 30)}|${cls}`; if (hc.key !== k) { hc.key = k; hc.u.style.width = `${Math.max(0, Math.min(1, f)) * 100}%`; hc.el.className = 'hc ' + cls; } }
      const key = `${name}|${st}|${Math.round(f * 24)}|${cls}|${ship}`;
      if (r.key === key) return;
      r.key = key; r.t.textContent = name; r.st.textContent = st; r.sts.textContent = sts;
      // (0.53.4) what the line means, on hover (players asked what S, G, U and GUN were)
      r.st.title = a ? (a.sw ? t('hud.r.gunTip', { w: (STRATS[a.sw.id] && STRATS[a.sw.id].name) || '', s: a.stims, g: a.gren, u: a.ult ?? 0 }) : t('hud.r.tip', { h: Math.max(1, Math.round(f * 100)), s: a.stims, g: a.gren, u: a.ult ?? 0 })) : ''; r.hp.style.width = `${Math.max(0, Math.min(1, f)) * 100}%`; r.ship.textContent = ship;
      r.el.className = 'hr' + (cls ? ' ' + cls : '') + (this._hdOpen === i ? ' open' : '');
    });
  }
  // (0.21) phones: the Helldivers are four chips (letter, health, stratagems ready); a tap on one shows its full row for a few
  // seconds (a tap again, or another chip, closes it)
  hdOpen(i) {
    clearTimeout(this._hdT);
    this._hdOpen = this._hdOpen === i ? -1 : i;
    (this.rr || []).forEach((r, k) => r.el.classList.toggle('open', k === this._hdOpen));
    $('hdpanel').classList.toggle('pop', this._hdOpen >= 0);
    if (this._hdOpen >= 0) this._hdT = setTimeout(() => this.hdOpen(this._hdOpen), 5000);
  }

  // (0.48) the alert level as a threat rank (0.49: chevrons and a named rank, like a DEFCON board, not stars): five chevrons, lit
  // solid for the baseline and pulsing for a base fight's spike, and the rank's name
  _alert(m) {
    const al = m.alert, s = al ? al.stars : 0, base = al ? Math.min(s, Math.floor(al.base + 1e-6)) : 0, key = `${s}|${base}|${getLang()}`;
    if (this.last.alert === key) return;
    this.last.alert = key;
    let h = '';
    for (let i = 0; i < 5; i++) h += `<span class="st${i < base ? ' on' : i < s ? ' on hot' : ''}"></span>`;
    $('alertc-v').innerHTML = h + `<em class="al-n${s > base ? ' hot' : ''}">${s}</em>`;     // (the count: a phone held upright shows only that)
    $('alertc-n').textContent = t('alert.r' + s);
    $('alertc').classList.toggle('lit', s > 0); $('alertc').classList.toggle('hi', s >= 3);
  }
  _supply(m) {
    this._alert(m);
    const sf = m.countAlly('S'), pods = m.pendingPods('S'), st = seafStats(m.kit), lives = m.hd.lives, up = m.seaf.reserve.length;
    const key = `${lives}|${m.hd.max}|${sf}|${pods}|${st.max}|${up}|${getLang()}`;
    if (this.last.supply === key) return;
    this.last.supply = key;
    // (0.20) SEAF on the ground, out of the most there can be, on the resource bar (0.39: and ▲ those aboard the destroyer)
    $('seafc-v').innerHTML = `${sf}<small>/${st.max}</small>${pods ? ` <i>+${pods}</i>` : ''}${up ? ` <i class="up">▲${up}</i>` : ''}`;
    $('supply').innerHTML = `<span>${t('hud.lives')} <b class="lives${lives <= 4 ? ' low' : ''}">${lives}</b></span><span>SEAF <b>${sf}</b>/${st.max}${pods ? ` <i>+${pods}</i>` : ''}</span>`;
  }

  // Cooldown fill and state for each stratagem, grouped by Helldiver.
  _strats(m) {
    const tt = m.t;
    for (const c of this.sc) {
      const g = m.strat.groups[c.id], d = g.def, rdy = stratReady(m, c.id);
      let st = rdy >= 1 ? 'rdy' : 'cd';
      if (g.assets.length || (d.k === 'jump' && tt < m.buff.jumpUntil) || (d.k === 'weapon' && m.hdAlive.some((a) => a.sw && a.sw.id === c.id)) || (d.k === 'pack' && m.hdAlive.some((a) => a.pack && a.pack.id === c.id)) || (d.k === 'mech' && m.hdAlive.some((a) => a.mech && a.mech.id === c.id))) st += ' act';
      else if (m.markers.some((mk) => mk.id === d.name) || m.queue.some((q) => q.sid === c.id)) st += ' inc';
      if (!stratOnline(m, c.id)) st += ' off';
      const key = `${st}|${Math.round(rdy * 24)}`;
      if (c.key === key) continue;
      c.key = key; c.el.className = 'sc ' + st; c.f.style.height = `${(1 - rdy) * 100}%`;
    }
    // (0.21) how many of each Helldiver's stratagems are ready (the phone's chips)
    (this.rr || []).forEach((r, i) => {
      const n = this.sc.filter((c) => c.row === i && /^sc rdy/.test(c.el.className) && !/\boff\b/.test(c.el.className)).length, k = String(n);
      if (r.rk !== k) { r.rk = k; r.rn.textContent = `${n}⚡`; r.rn.classList.toggle('z', !n); }
    });
  }

  // State of the SEAF order buttons. Orders go to the selected squad, or to every squad when ALL is selected.
  _orders(m) {
    const tt = m.t, placing = this.placing, sf = m.seaf;
    const tq = (sf.sel >= 0 ? [sf.squads[sf.sel]] : sf.squads).filter((q) => q.n > 0), none = !tq.length;
    const kinds = new Set(tq.map((q) => q.order.kind)), one = tq.length ? tq[0].order : null;
    const set = (kind, sub, cls) => {
      const o = this.ord[kind], key = `${sub}|${cls}`;
      if (o.key === key) return;
      o.key = key; o.sub.textContent = sub; o.el.className = 'ord ' + cls;
      if (kind === 'seaf') { this.dkDrop.className = 'dkb drop ' + cls; this.dkDrop.lastElementChild.textContent = sub; }
      if (kind === 'pickup' && this.dkPick) { this.dkPick.className = 'dkb drop ' + cls; this.dkPick.lastElementChild.textContent = sub; }
    };
    const act = (kind, sub, cls) => set(kind, placing === kind ? t('hud.o.place') : sub, placing === kind ? 'active' : cls);
    // (0.39) the hangar's pelicans are shared by drops and pickups: ready ones (of how many), or when the next is back
    const st = seafStats(m.kit), room = Math.max(0, st.max - seafHeld(m)) + sf.reserve.length;
    const F = fleet(m), rdy = F.filter((v) => v <= tt).length, next = Math.min(...F), pels = F.length > 1 ? ` · ${t('hud.o.pels', { a: rdy, b: F.length })}` : '';

    const dropTo = sf.sel >= 0 ? `S${sf.sel + 1}` : '';
    if (!m.alive.length && !m.earlyDrop()) act('seaf', t('hud.o.noAllies'), 'off');     // (0.53.6: early, the landing zone takes one)
    else if (room <= 0) act('seaf', t('hud.o.full'), 'off');
    else if (!rdy) act('seaf', t('hud.o.sec', { n: Math.ceil(next - tt) }), 'cd');
    else act('seaf', `+${Math.min(st.drop, room)}${dropTo ? ' ' + dropTo : ''}${pels}`, 'ready');
    if (!m.seafAlive.length) act('pickup', t('hud.o.noSeaf'), 'off');
    else if (!rdy) act('pickup', t('hud.o.sec', { n: Math.ceil(next - tt) }), 'cd');
    else act('pickup', t('hud.o.pickN', { n: st.drop }) + pels, 'ready');

    const RDY = t('hud.o.ready');
    const cur = (kind, ready) => (none ? [t('hud.o.noSeaf'), 'off'] : kinds.size === 1 && one.kind === kind ? [t('hud.o.active'), 'active'] : [ready, 'ready']);   // orders never run out
    let r = cur('auto', t('hud.o.set')); set('auto', r[0], r[1]);
    r = cur('move', RDY); act('move', r[0], r[1]);
    r = cur('protect', RDY); act('protect', r[0], r[1]);
    r = cur('attack', RDY); act('attack', r[0], r[1]);
    if (none) set('escort', t('hud.o.noSeaf'), 'off');
    else if (!m.hdAlive.length) set('escort', t('hud.o.noHd'), 'off');
    else { r = cur('escort', RDY); set('escort', r[0], r[1]); }
    this.fillTactical(m);     // (0.20: the command panel and the selection are always up)
  }
  // The tactical build screen: what is selected, each build's picture, name, level and cost (or LOCKED), and the selected squad's
  // formation.
  setTcTab(tab) {
    if (!TC_TABS[tab]) return;
    const was = this.tcTab;
    this.tcTab = tab;
    const tc = $('tactical'); tc.dataset.tab = tab;
    document.querySelectorAll('#tactical .tct').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const hb = document.querySelector('#tactical .tc-h b'); if (hb) hb.textContent = t(TC_TABS[tab]);
    if (this.m) this.fillTactical(this.m);
    if (tab === 'armory' && this.onArmoryTab) this.onArmoryTab();
    if (tab !== was && this.onTabChange) this.onTabChange(tab);
  }
  fillTactical(m, sel = this.selObj) {
    if (!m) return;
    if ($('tactical').dataset.tab !== this.tcTab) this.setTcTab(this.tcTab);
    this._tacSel(m, sel);
    this._tacList(m);
    this._tacUnits(m);
    this._tacShip(m);
    for (const [what, b] of Object.entries(this.bld)) {
      const lvl = buildLevel(m.kit, what), B = { ...buildStats(what, lvl) }, n = builtCount(m, what);
      B.cost = lvl ? m.buildPrice(what, lvl) : B.cost;     // (0.51: the Engineering Corps commendation; 0.52: a worked salvage yard; 0.62.13: 10% more for each one)
      const cls = !lvl ? 'off' : m.wallet.bal < B.cost ? 'poor' : 'ready';
      const name = t('build.' + what) + (!FLAT_BUILDS.has(what) && lvl ? ` L${lvl}` : '');
      const sub = !lvl ? t('hud.b.locked') : B.cost ? t('hud.b.costN', { cr: B.cost }) : t('hud.b.freeShort');
      const on = this.placing === 'build:' + what, key = `${name}|${sub}|${cls}|${n}|${on}`;
      if (b.key !== key) { b.key = key; b.n.textContent = name; b.s.textContent = sub; b.c.textContent = n ? `×${n}` : ''; b.el.className = 'bld ' + cls + (on ? ' on' : ''); }
    }
    // how tall the console is, so the drop menus sit just above it
    const h = $('tactical').offsetHeight;
    if (h && h !== this.last.tch) { this.last.tch = h; document.body.style.setProperty('--tch', `${h}px`); }
  }
  // (0.18) the troops mode: the orders (as the HUD's, with what each squad is doing), and the squads the selection can join
  _tacUnits(m) {
    // the orders wait for the first troops of the mission; until then SEAF DROP is the only one there is
    if (m.seafAlive.length) this.hadSeaf = m;
    $('tactical').classList.toggle('no-troops', this.hadSeaf !== m);
    const sf = m.seaf, any = m.seafAlive.length > 0, selN = sf.sel === -2 ? (sf.pick || []).length : sf.sel >= 0 ? sf.squads[sf.sel].n : 0;
    document.querySelectorAll('#tactical .tco').forEach((b) => {
      const o = b.dataset.o, src = this.ord[o], ps = document.body.classList.contains('softpaused');
      const n = o === 'pause' ? (ps ? '▶ ' + t('cmd.go') : 'II ' + t('cmd.pause')) : o === 'disband' ? t('hud.disband') : src ? src.el.querySelector('.n').textContent : o;
      const s = o === 'pause' ? (ps ? t('cmd.paused') : '') : o === 'disband' ? '' : src ? src.sub.textContent : '';
      const off = o === 'pause' ? false : o === 'disband' ? !selN : o === 'pickup' ? !any : o !== 'seaf' && !any;
      const key = `${n}|${s}|${off}|${src ? src.el.className : ''}`;
      if (b._k === key) return; b._k = key;
      b.querySelector('.n').textContent = n; b.querySelector('.s').textContent = s; fitEl(b.querySelector('.n')); fitEl(b.querySelector('.s'));
      b.className = 'tco ' + o + (off ? ' off' : '') + (src && /\bcd\b/.test(src.el.className) ? ' cd' : '') + (o === 'pause' && ps ? ' on' : '');
    });
    document.querySelectorAll('#tactical .tcq').forEach((b, i) => {
      const n = sf.squads[i] ? sf.squads[i].n : 0, key = `${n}|${sf.sel === i}|${selN > 0}`;
      if (b._k === key) return; b._k = key;
      b.textContent = n ? `S${i + 1} · ${n}` : `S${i + 1}`;
      b.className = 'tcq' + (sf.sel === i ? ' sel' : '') + (n ? ' has' : '') + (selN ? '' : ' off');
    });
  }
  // (0.18) the ship mode: the destroyer's weapons; picking one closes the console with it armed
  _tacShip(m) {
    const box = document.querySelector('#tactical .tac-ship'), p = m.player;
    const key = p.slots.map((s) => s.type + (s.id || '')).join(',') + getLang();
    if (box._k !== key) {
      box._k = key; box.innerHTML = '';
      p.slots.forEach((s, i) => {
        if (s.type === 'empty' || (s.type === 'nuke' && !m.objectives.some((o) => o.type === 'nuke'))) return;
        const e = el('button', 'tcw', `<span class="k">${i < 9 ? esc(keyLabelOf('w' + (i + 1))) : 0}</span><span class="n"></span><span class="s"></span>`);
        e.type = 'button'; e.dataset.i = String(i);
        e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onWeapon && this.onWeapon(i); });
        box.appendChild(e);
      });
    }
    box.querySelectorAll('.tcw').forEach((e) => {
      const w = this.wb[Number(e.dataset.i)]; if (!w) return;
      const n = w.n.textContent, s = w.sub.textContent, k2 = n + '|' + s;
      if (e._k === k2) return; e._k = k2;
      e.querySelector('.n').textContent = n; e.querySelector('.s').textContent = s;
    });
  }
  // Touch: SELECT is armed (the next drag on the map draws a selection box).
  setBoxArm(on) { this.boxArm = !!on; document.body.classList.toggle('boxing', !!on); if (this.sqa && this.sqa.box) this.sqa.box.key = ''; }
  // The row over the builds: a button for every crate on the ground (and foxhole being dug) with its progress, and one for each
  // group of finished posts close together. A tap says what it is; a double tap takes the camera there.
  _tacList(m) {
    const items = [];
    for (const c of m.crates || []) {
      if (c.used) continue;
      const f = Math.min(1, (c.prog || 0) / crateSec(m, c));
      items.push({ key: 'c' + c.id, x: c.x, y: c.y, f, crate: c, name: t('build.' + c.what),
        sub: !c.landed ? t('tac.l.inbound') : f > 0 ? `${Math.floor(f * 100)}%` : t('tac.l.waiting'), hands: c.hands || 0 });
    }
    // finished posts: lumped together when they stand within 45 m of each other
    const posts = (m.posts || []).filter((p) => !p.dead && p.built !== false && !p.captured), groups = [];
    for (const p of posts) {
      let g = groups.find((q) => q.list.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 45));
      if (!g) groups.push(g = { list: [] });
      g.list.push(p);
    }
    for (const g of groups) {
      const n = g.list.length, x = g.list.reduce((a, p) => a + p.x, 0) / n, y = g.list.reduce((a, p) => a + p.y, 0) / n;
      const kinds = {}; for (const p of g.list) kinds[p.what] = (kinds[p.what] || 0) + 1;
      const name = Object.entries(kinds).map(([w, k]) => `${t('build.' + w)}${k > 1 ? ` ×${k}` : ''}`).join(', ');
      const hp = Math.min(...g.list.map((p) => (p.maxHp ? p.hp / p.maxHp : 1)));
      items.push({ key: 'g' + g.list.map((p) => p.id).join('.'), x, y, f: 1, built: true, list: g.list, name, sub: hp < 0.995 ? `${Math.round(hp * 100)}%` : '' });
    }
    const box = $('tc-list'), key = items.map((i) => `${i.key}:${i.crate && !i.crate.landed ? 'in' : ''}`).join('|') + getLang();
    // (0.18: the screen runs in real time) the same chips: their progress changes in place, so a tap on one is never lost to a redraw
    if (this.last.tcl === key) {
      [...box.children].forEach((b, k) => { const it = items[k]; if (!it) return; const f = b.querySelector('.tl-f'), sEl = b.querySelector('.tl-s');
        f.style.width = `${Math.round(it.f * 100)}%`; if (sEl) { if (sEl.textContent !== it.sub) sEl.textContent = it.sub; } else if (it.sub) b.insertAdjacentHTML('beforeend', `<span class="tl-s">${esc(it.sub)}</span>`); });
      return;
    }
    this.last.tcl = key;
    box.innerHTML = '';
    box.classList.toggle('empty', !items.length);
    for (const it of items) {
      const b = el('button', 'tl' + (it.built ? ' built' : '') + (it.crate && !it.crate.landed ? ' inbound' : ''), `<i class="tl-f" style="width:${Math.round(it.f * 100)}%"></i><span class="tl-n">${esc(it.name)}</span>${it.sub ? `<span class="tl-s">${esc(it.sub)}</span>` : ''}`);
      b.type = 'button';
      const short = () => (it.built
        ? tl1(it.name, '', it.list.map((p) => `${t('build.' + p.what)} ${p.maxHp ? Math.round((100 * p.hp) / p.maxHp) + '%' : ''}${p.cap ? ` · ${t('sel.crew')} ${p.crew}/${p.cap}` : ''}`), '')
        : tl1(it.name, '', [it.crate.landed ? (it.f > 0 ? `${Math.floor(it.f * 100)}%` : t('tac.l.waiting')) : t('tac.l.inbound'), it.crate.landed ? t('tac.l.hands', { n: it.crate.hands || 0 }) : ''], ''));
      b.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        this.tip(b, short, null, 2600);
        if (this.dbl('tl' + it.key)) this.onFocusAt && this.onFocusAt(it.x, it.y);
      });
      box.appendChild(b);
    }
  }
  // The tactical build screen's header: it runs in real time (0.18), and how to use it here.
  setTacState(touch) {
    $('tc-state').textContent = t('tac.live');
    $('tc-help').textContent = t(touch ? 'tac.helpTouch' : 'tac.helpDesk');
  }
  // A weapon is armed (picked on the bar or with its key): the reticle shows and a click calls it. Otherwise the cursor selects.
  setArmed(on) { this.armed = !!on; document.body.classList.toggle('armed', !!on); for (const w of this.wb) w.key = ''; }
  // The tactical screen's left panel: the selected post (or site, or sentry), or the selected squad and what it is made of.
  _tacSel(m, sel) {
    const key = `${sel ? sel.id || sel.x : ''}|${m.seaf.sel}|${(m.seaf.pick || []).join(',')}|${(m.seaf.multi || []).join(',')}`;
    if (this._selKey !== undefined && this._selKey !== key) { const p = $('selpanel'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
    this._selKey = key;
    const sf = m.seaf, q = sf.sel >= 0 ? sf.squads[sf.sel] : null;
    // (0.18) like Age of Empires II: a tile for each trooper selected (his role, his health); tap one to pick him alone
    const tiles = (list, max = 24) => `<div class="ts-tiles">${list.slice(0, max).map((a) => {
      const hp = Math.max(0, Math.min(1, a.hp / a.maxHp));
      return `<button type="button" class="tt r-${a.role || 'rifle'}${a.down ? ' down' : ''}" data-pick="${a.id}" title="${esc(m.tag(a))}" style="--sc:${a.sq >= 0 ? (SQUAD_COL[a.sq] || '#9dd8ff') : '#c8d2cc'}"><b>${ROLE_GLYPH[a.role || 'rifle'] || '•'}</b><u style="width:${Math.round(hp * 100)}%"></u></button>`;
    }).join('')}${list.length > max ? `<span class="tt-more">+${list.length - max}</span>` : ''}</div>`;
    let h;
    if (sel && sel.place) {
      // (0.63) a place on the map: what it is, how it stands, and SEND (the squad picked, or the nearest one)
      const r = sel.ref, hp = r.maxHp ? Math.max(0, Math.round((100 * r.hp) / r.maxHp)) : null, left = r.spawners ? r.spawners.filter((z) => !z.dead).length : null;
      const who = sf.sel >= 0 ? `S${sf.sel + 1}` : sf.multi && sf.multi.length ? sf.multi.map((i) => `S${i + 1}`).join('+') : sf.sel === -2 && sf.pick ? t('cmd.men', { n: sf.pick.length }) : '';
      const send = who ? t(sel.foe ? 'place.attack' : 'place.send', { who }) : t(sel.foe ? 'place.attackNear' : 'place.sendNear');
      const name = this.placeName ? this.placeName(sel) : sel.pk;
      h = `<div class="ts-h"${sel.foe ? ' style="color:#ff8a6a"' : ''}>${esc(String(name).toUpperCase())}</div>`
        + (hp !== null ? `<i class="ts-hp"><u style="width:${hp}%"></u></i>` : '')
        + (left !== null ? `<div class="ts-r">${esc(t('place.left', { n: left }))}</div>` : '')
        + (m.seafAlive.length ? `<div class="ts-doors"><button type="button" class="btn tsd${sel.foe ? ' foe' : ''}" data-sa="send">${esc(send)}</button></div>` : '')
        + `<div class="ts-b">${esc(t('place.d.' + sel.pk))}</div>`;
    } else if (sel && !sel.dead && sel.what === 'lz') {
      // (0.39) a pickup point: what it is doing, SEND (the troops picked go to it) and CALL OFF
      const who = sf.sel >= 0 ? `S${sf.sel + 1}` : sf.sel === -2 ? t('tac.picked') : t('hud.all');
      h = `<div class="ts-h">${esc(t('build.lz').toUpperCase())}</div><div class="ts-r">${esc(lzStatus(m, sel))}</div>`
        + `<div class="ts-doors"><button type="button" class="btn tsd" data-sa="man">${esc(t('sel.lzSend', { who }))}</button><button type="button" class="btn tsd demo" data-sa="demo">${esc(t('sel.lzOff'))}</button></div>`
        + `<div class="ts-b">${esc(t('sel.lz'))}</div>`;
    } else if (sel && !sel.dead) {
      const post = sel.kind === 'post' ? sel : null, hp = sel.maxHp ? Math.round((100 * sel.hp) / sel.maxHp) : sel.wireMax ? Math.round((100 * Math.max(0, sel.wireHp)) / sel.wireMax) : null;
      const name = post ? (post.what === 'site' ? post.name : t('build.' + post.what)) : sel.kind === 'turret' ? sel.name || t('lab.sentry') : t('sel.site');
      const crew = post ? m.seafAlive.filter((a) => a.post === post) : [];
      const who = sf.sel >= 0 ? `S${sf.sel + 1}` : sf.sel === -2 ? t('tac.picked') : t('hud.all');
      h = `<div class="ts-h">${esc(name.toUpperCase())}${post && !noLvl(post.what) ? ` <i>${esc(t('card.level', { n: post.lvl }))}</i>` : ''}</div>`
        + (hp !== null ? `<i class="ts-hp"><u style="width:${hp}%"></u></i>` : '')
        + (post && post.cap ? `<div class="ts-r">${esc(t('sel.crew'))} <b>${post.crew}/${post.cap}</b>${post.what === 'site' ? (post.workers && !post.fallen ? ` · <b>${esc(t(siteGain(m, post).key, { p: siteGain(m, post).now }))}</b>` : '') : post.crew ? '' : ` · <em class="ts-solo">${esc(t('sel.solo'))}</em>`}</div>` : '')
        + (post && post.what === 'arty' && post.loaded !== undefined ? `<div class="ts-r">${esc(t('sel.round'))} <b>${esc(post.loaded > 0 ? t('sel.loaded') : t('sel.loading', { n: Math.max(1, Math.ceil(post.nextIn || 0)) }))}</b></div>` : '')     // (0.62.13) its own round
        + (crew.length ? tiles(crew) : '')
        + (post ? `<div class="ts-doors">${post.cap && post.garrison < post.cap ? `<button type="button" class="btn tsd" data-sa="in">${esc(t('sel.inBtn', { who }))}</button>` : ''}${post.garrison ? `<button type="button" class="btn tsd" data-sa="out">${esc(t('sel.outBtn'))}</button>` : ''}`
          // (0.36) blow it up: one press sets the charges (a short fuse), a press again before it blows takes them off
          + (!post.captured && post.what !== 'site' ? (freeBuild(post) ? `<button type="button" class="btn tsd demo" data-sa="demo" title="${esc(t('sel.removeT'))}">${esc(t('sel.remove'))}</button>`     // (0.62.13) a free build: taken down, no blast
            : `<button type="button" class="btn tsd demo${post.demo ? ' on' : ''}" data-sa="demo" title="${esc(t('sel.demoT'))}">${esc(post.demo ? t('sel.demoOff', { n: Math.max(1, Math.ceil(post.demo.at - m.t)) }) : t('sel.demo'))}</button>`) : '') + `</div>` : '')
        // (0.53.4) the work site: what it gives and pays (it was described as a defence position: the same key)
        + `<div class="ts-b">${esc(post && post.what === 'site' ? workB(m, post) : post ? t('sel.' + post.what) : sel.kind === 'turret' ? t('sel.sentry') : t('sel.siteB'))}</div>`;
    } else if (sf.sel === -2 && sf.pick) {
      const list = m.seafAlive.filter((a) => sf.pick.includes(a.id));
      h = `<div class="ts-h">${esc(t('tac.picked'))} <i>${esc(t('tac.troopers', { n: list.length }))}</i></div>${tiles(list)}<div class="ts-b">${esc(t('tac.pickHint'))}</div>`;
    } else if (sf.multi && sf.multi.length) {     // (0.22) several squads: each gets the orders, as itself
      const list = m.seafAlive.filter((a) => sf.multi.includes(a.sq));
      h = `<div class="ts-h">${sf.multi.map((i) => `<span style="color:${SQUAD_COL[i] || '#fff'}">S${i + 1}</span>`).join(' + ')} <i>${esc(t('tac.troopers', { n: list.length }))}</i></div>${tiles(list)}<div class="ts-r">${esc(t('tac.multi'))}</div>`;
    } else if (q && q.n) {
      const list = m.seafAlive.filter((a) => a.sq === q.i);
      h = `<div class="ts-h" style="color:${SQUAD_COL[q.i] || '#fff'}">S${q.i + 1} <i>${esc(t('tac.troopers', { n: q.n }))}</i></div>${tiles(list)}`
        + `<div class="ts-r">${esc(t('card.ord.' + (q.order.kind === 'post' ? 'post' : q.order.kind === 'build' ? 'build' : q.order.kind)) || q.order.kind)}</div>`;
    } else {
      const n = m.countAlly('S'), loose = m.seafAlive.filter((a) => a.sq === -3).length;
      h = `<div class="ts-h">${esc(t('hud.all'))} <i>${esc(t('tac.troopers', { n }))}</i></div>${loose ? `<div class="ts-r">${esc(t('tac.loose', { n: loose }))}</div>` : ''}<div class="ts-b">${esc(t(n ? (document.body.classList.contains('touch') ? 'tac.selHintTouch' : 'tac.selHint') : 'tac.noSeaf'))}</div>`;
    }
    $('selpanel').classList.toggle('empty', !(sel && !sel.dead) && !(sf.sel === -2 && sf.pick) && !(q && q.n) && !(sf.multi && sf.multi.length));     // (0.21: nothing picked; phones fold the line away)
    this._set('tacsel', $('tc-sel'), h, 'innerHTML');
  }
  // The selected post, site or sentry: name, level, health and crew in a small panel just above it on the map, with a door to send
  // the selected SEAF squad in (they garrison it) and a door out when someone is garrisoned there. pos: where it is on screen.
  selPop(m, s, pos, force = false) {
    const c = $('selpop');
    this.selObj = s && !s.dead && !(s.g !== undefined && (s.kind === 'L' || s.kind === 'M' || s.kind === 'H')) ? s : null;     // (0.63: an enemy is looked at, never the panel's selection; a place has its own card there)
    if (!s || !m || !pos) { if (!c.classList.contains('hidden')) c.classList.add('hidden'); this.selKey = ''; return; }
    if (s.g !== undefined && (s.kind === 'L' || s.kind === 'M' || s.kind === 'H')) { this._enemyPop(m, s, pos, force); return; }     // (0.58) an enemy picked: what it is
    if (s.place) { this._placePop(m, s, pos, force, this.placeName ? this.placeName(s) : s.pk); return; }     // (0.63) a place
    const post = s.kind === 'post' ? s : null, sentry = s.kind === 'turret' ? s : null, site = !post && !sentry ? s : null;
    const hp = s.maxHp ? Math.round((100 * s.hp) / s.maxHp) : s.wireMax ? Math.round((100 * Math.max(0, s.wireHp)) / s.wireMax) : null;
    const lzs = post && post.what === 'lz' ? lzStatus(m, post) : '';
    const key = [s.id || s.kind, post && post.crew, post && post.garrison, post && post.workers, post && post.fallen, hp, post && post.repairing, sentry && Math.round(sentry.ammo), m.seaf.sel, getLang(), lzs].join('|');
    if (force || key !== this.selKey) {
      this.selKey = key;
      const who = m.seaf.sel >= 0 ? `S${m.seaf.sel + 1}` : t('hud.all');
      let name, sub = '', btns = '';
      if (post) {
        name = `${esc((post.what === 'site' ? post.name : t('build.' + post.what)).toUpperCase())}${!noLvl(post.what) ? ` <i>${esc(t('card.lvShort', { n: post.lvl }))}</i>` : ''}`;
        if (post.cap) sub = `${esc(t('sel.crew'))} ${post.crew}/${post.cap}${post.garrison ? ` · ${esc(t('sel.garrison'))} ${post.garrison}` : ''}`;
        if (post.what === 'site' && !post.fallen) {     // (0.53.4) what it gives: now (and a full crew's), and what it pays
          const g = siteGain(m, post);
          sub = post.workers ? esc(`${t('lab.siteWork', { n: post.workers, c: post.cap, gain: t(g.key, { p: g.now }) })}${post.workers < post.cap ? ` (${t('site.full', { p: g.full, c: post.cap })})` : ''} · ${t('site.pay', { n: g.pay, s: g.every })}`)
            : esc(t('lab.siteIdle', { gain: t(g.key, { p: g.full }) }));
        }
        // (0.63) the doors say what they do (players did not read the door pictures): GO IN, COME OUT, SEND
        if (post.cap && post.garrison < post.cap && INSIDE.has(post.what) && !post.fallen) btns += `<button class="dr in w" type="button" data-sa="in" title="${esc(t('sel.inT', { who }))}" aria-label="${esc(t('sel.inT', { who }))}">${DOOR_IN}<span>${esc(t('pop.in', { who }))}</span></button>`;
        else if (post.cap && !INSIDE.has(post.what) && !post.fallen && post.what !== 'lz') btns += `<button class="dr in w" type="button" data-sa="man" title="${esc(t('sel.manT', { who }))}" aria-label="${esc(t('sel.manT', { who }))}">${DOOR_IN}<span>${esc(t('pop.man', { who }))}</span></button>`;
        if (post.garrison) btns += `<button class="dr out w" type="button" data-sa="out" title="${esc(t('sel.outT'))}" aria-label="${esc(t('sel.outT'))}">${DOOR_OUT}<span>${esc(t('pop.out'))}</span></button>`;
        if (lzs) { sub = esc(lzs); btns += `<button class="dr in w" type="button" data-sa="man" title="${esc(t('sel.lzSend', { who }))}" aria-label="${esc(t('sel.lzSend', { who }))}">${DOOR_IN}<span>${esc(t('pop.send', { who }))}</span></button>`; }
      } else if (sentry) {
        name = esc((sentry.name || t('lab.sentry')).toUpperCase());
        sub = `${esc(t('card.ammo'))} ${Math.max(0, Math.round(sentry.ammo))}/${sentry.maxAmmo}`;
      } else {
        name = esc(t('sel.site').toUpperCase());
        sub = esc(t('sel.walls')) + ' ' + site.pieces.length;
        btns += `<button class="dr in w" type="button" data-sa="man" title="${esc(t('sel.manT', { who }))}" aria-label="${esc(t('sel.manT', { who }))}">${DOOR_IN}<span>${esc(t('pop.man', { who }))}</span></button>`;
      }
      c.innerHTML = `<div class="sp-t"><b>${name}</b>${btns ? `<span class="sp-d">${btns}</span>` : ''}</div>`
        + (hp !== null ? `<i class="sp-hp${hp < 35 ? ' low' : ''}"><u style="width:${hp}%"></u></i>` : '')
        + (sub ? `<div class="sp-s">${sub}${post && post.repairing ? ` · ${esc(t('sel.repairing'))}` : ''}</div>` : '');
      c.classList.remove('hidden');
    }
    c.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px) translate(-50%, -100%)`;
  }
  // (0.63) CALL says what it will do. On the troops tab of a touch screen it is the order at the spot marked (MOVE S1, ATTACK S1,
  // GO IN S1, MAN S1, BUILD S1), or what is missing (PICK A SQUAD, TAP THE MAP); with a weapon armed, CALL and the weapon's name.
  setCall(cmd, wi) {
    const fb = $('fire-btn'); if (!fb) return;
    let l1 = t('hud.call'), l2 = '', mode = '';
    if (cmd) { l1 = t('cmd.v.' + cmd.verb); l2 = cmd.who || ''; mode = cmd.verb === 'pick' || cmd.verb === 'tap' ? 'wait' : cmd.foe ? 'foe' : 'go'; }
    else if (wi >= 0 && this.wb[wi]) l2 = this.wb[wi].n.textContent;
    const key = `${l1}|${l2}|${mode}`;
    if (this._callK === key) return;
    this._callK = key;
    fb.innerHTML = `<b>${esc(l1)}</b>${l2 ? `<small>${esc(l2)}</small>` : ''}`;
    fb.classList.toggle('cmd', !!mode); fb.classList.toggle('wait', mode === 'wait'); fb.classList.toggle('foe', mode === 'foe');
    fitEl(fb.querySelector('b')); const sm = fb.querySelector('small'); if (sm) fitEl(sm);
  }
  // (0.63) A place on the map (an enemy base, a side objective, the objective) tapped: what it is, how it stands, and SEND.
  _placePop(m, o, pos, force, name) {
    const c = $('selpop'), r = o.ref, sf = m.seaf;
    const hp = r.maxHp ? Math.max(0, Math.round((100 * r.hp) / r.maxHp)) : null, left = r.spawners ? r.spawners.filter((q) => !q.dead).length : null;
    const who = sf.sel >= 0 ? `S${sf.sel + 1}` : sf.multi && sf.multi.length ? sf.multi.map((i) => `S${i + 1}`).join('+') : sf.sel === -2 && sf.pick ? t('cmd.men', { n: sf.pick.length }) : '';
    const key = ['p', o.pk, r.id || '', hp, left, who, getLang()].join('|');
    if (force || key !== this.selKey) {
      this.selKey = key;
      const sub = [t('place.d.' + (o.pk === 'base' ? 'base' : o.pk)), left !== null ? t('place.left', { n: left }) : ''].filter(Boolean).join(' · ');
      const send = who ? t(o.foe ? 'place.attack' : 'place.send', { who }) : t(o.foe ? 'place.attackNear' : 'place.sendNear');
      c.innerHTML = `<div class="sp-t"><b>${esc(String(name).toUpperCase())}</b></div>`
        + (hp !== null ? `<i class="sp-hp${hp < 35 ? ' low' : ''}"><u style="width:${hp}%"></u></i>` : '')
        + `<div class="sp-s">${esc(sub)}</div>`
        + (m.seafAlive.length ? `<button class="sp-go${o.foe ? ' foe' : ''}" type="button" data-sa="send">${esc(send)}</button>` : '');
      c.classList.remove('hidden');
    }
    c.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px) translate(-50%, -100%)`;
  }
  // (0.58) An enemy picked on the map: its name, its armour (and so what gets through it), its health and shield.
  _enemyPop(m, e, pos, force) {
    const c = $('selpop'), hp = Math.max(0, Math.round((100 * e.hp) / e.maxHp)), sh = e.maxShield ? Math.round((100 * Math.max(0, e.shield)) / e.maxShield) : null;
    const key = ['e', e.id, hp, sh, getLang()].join('|');
    if (force || key !== this.selKey) {
      this.selKey = key;
      const name = e.boss ? t('boss.' + e.bk) : e.n || e.v ? t(`kind.${m.faction.id}.${e.n || e.v}`) : e.sub ? t(`kind.${m.faction.id}.${e.sub}`) : t(`kind.${m.faction.id}.${e.kind}`);
      const arm = e.boss ? 'super' : e.kind === 'H' ? 'heavy' : e.kind === 'M' ? 'medium' : 'light';
      const sub = `${esc(t('sel.armor'))} ${esc(t('pen.' + arm))}${sh !== null ? ` · ${esc(t('sel.shield'))} ${sh}%` : ''}<br>${esc(t('sel.armorHint.' + arm))}`;
      c.innerHTML = `<div class="sp-t"><b>${esc(name.toUpperCase())}</b></div><i class="sp-hp${hp < 35 ? ' low' : ''}"><u style="width:${hp}%"></u></i><div class="sp-s">${sub}</div>`;
      c.classList.remove('hidden');
    }
    c.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px) translate(-50%, -100%)`;
  }
  // The Helldiver bar: each group's Helldiver, its health and what it is doing, or when the next one lands.
  _hdbar(m) {
    m.teams.forEach((tm, i) => {
      const b = this.hb && this.hb[i]; if (!b) return;
      const a = tm.hd && !tm.hd.dead ? tm.hd : null;
      let name = tm.letter, sub, cls = '';
      if (a) {
        name = m.tag(a);
        const mech = a.mech && a.mech.hp > 0 ? a.mech : null, f = mech ? mech.hp / mech.maxHp : a.hp / a.maxHp;
        sub = mech ? t('hud.r.exo') : a.mounted ? t('hud.r.frv') : `${Math.max(1, Math.round(f * 100))}%`;
        if (f < 0.35) cls = ' hurt';
      } else {
        const pod = m.pods.find((p) => p.type === 'H' && p.team === i);
        if (pod) { sub = t('hud.r.drop', { n: Math.ceil(Math.max(0, pod.landAt - m.t)) }); cls = ' wait'; }
        else if (m.hd.lives <= 0) { sub = t('hud.r.lost'); cls = ' empty'; }
        else { sub = t('hud.r.call', { n: Math.ceil(Math.max(0, tm.respawnAt - m.t)) }); cls = ' wait'; }
      }
      const key = `${name}|${sub}|${cls}`;
      if (b.key === key) return;
      b.key = key; b.n.textContent = name; b.s.textContent = sub; b.el.className = 'sqb hdb' + cls;
    });
  }

  // The squad bar: pick a squad, draw a play, split, merge, assign.
  _squads(m) {
    const sf = m.seaf, total = m.countAlly('S');
    for (const b of this.sqb) {
      const q = b.i < 0 ? null : sf.squads[b.i], n = q ? q.n : total, multi = !!(sf.multi && sf.multi.length);
      const mg = !!(this.merge && b.i >= 0 && this.merge.has(b.i));
      const sel = this.merge ? mg : b.i < 0 ? sf.sel === -1 && !multi : sf.sel === b.i || (multi && sf.multi.includes(b.i));     // (0.22: several squads lit at once)
      let sub = n ? String(n) : '--';
      if (q && n) {
        const k = q.order.kind;
        sub = k === 'auto' ? String(n) : `${n} ${t('hud.q.' + k)}`;
      }
      const pend = q ? m.pelicans.some((p) => p.squad === q.i && p.roles.length > p.dropped) : false;
      const show = !q || n > 0 || sel || pend;            // (0.18) empty squads are not shown
      const key = `${sub}|${sel}|${n > 0}|${show}|${multi}|${!!this.merge}`;
      if (b.key === key) continue;
      b.key = key; b.s.textContent = sub; b.el.className = 'sqb' + (sel ? ' sel' : '') + (sel && (multi || this.merge) && b.i >= 0 ? ' plus' : '') + (n ? '' : ' empty') + (show ? '' : ' gone');
    }
    const selN = sf.sel >= 0 ? sf.squads[sf.sel].n : 0;
    this._dock(sf, total);
    const set = (kind, cls) => { const a = this.sqa[kind], key = cls; if (!a || a.key === key) return; a.key = key; a.el.className = 'sqa ' + cls; };
    set('draw', !total ? 'off' : this.drawing ? 'active' : 'ready');
    set('disband', sf.sel === -2 || (sf.sel >= 0 && selN > 0) || (sf.multi && sf.multi.length) ? 'ready' : 'off');
    set('merge', this.merge ? 'active' : sf.squads.filter((q) => q.n > 0).length >= 2 ? 'ready' : 'off');
  }

  // The dock chip shows which squad is selected and what it is doing, so the tray can stay closed.
  _dock(sf, total) {
    const tq = (sf.sel >= 0 ? [sf.squads[sf.sel]] : sf.squads).filter((q) => q.n > 0);
    const kinds = new Set(tq.map((q) => q.order.kind));
    const who = sf.sel >= 0 ? `S${sf.sel + 1}` : t('hud.all');
    const what = !total ? t('hud.o.noSeaf') : !tq.length ? t('hud.d.empty') : kinds.size === 1 ? t('hud.d.' + tq[0].order.kind) : t('hud.d.mixed');
    const open = this.tcTab === 'units';
    const n1 = t(this.drawing ? 'hud.d.drawing' : 'hud.squads'), n2 = this.drawing ? t('hud.d.finish') : `${who} ${total ? tq.reduce((a, q) => a + q.n, 0) : ''} ${what}`.replace(/\s+/g, ' ');
    const key = `${n1}|${n2}|${this.drawing}|${open}`;
    if (this.dkKey === key) return;
    this.dkKey = key;
    this.dkSq.firstElementChild.textContent = n1; this.dkSq.lastElementChild.textContent = n2;
    this.dkSq.className = 'dkb' + (this.drawing ? ' active' : open ? ' open' : '');
  }

  // UAV, the orbital slots and the nuke.
  _weapons(m) {
    const p = m.player, tt = m.t, nuke = m.objectives.some((o) => o.type === 'nuke'), touch = document.body.classList.contains('touch');
    p.slots.forEach((s, i) => {
      const w = this.wb[i];
      const hidden = s.type === 'empty' || (s.type === 'nuke' && !nuke);
      let name = '--', sub = '', frac = 1, cls = '';
      if (!hidden) {
        const sel = i === p.weapon && this.armed;
        if (s.type === 'uav') {
          name = t('hud.w.uavBar'); const u = m.uavs[m.uavs.length - 1], cd = slotStats(m, i).cd;
          if (u && tt < u.until) { sub = t('hud.w.scan', { n: Math.ceil(u.until - tt) }); frac = (u.until - tt) / (u.until - u.born); cls = 'act'; }
          else if (tt < s.readyAt) { sub = t('hud.o.sec', { n: Math.ceil(s.readyAt - tt) }); frac = 1 - (s.readyAt - tt) / cd; cls = 'cd'; }
          else if (sel && !p.aim.inZone) { sub = t('hud.w.noCover'); cls = 'nomark'; }
          else { sub = t('hud.w.ready'); cls = 'ready'; }
        } else if (s.type === 'orb') {
          const st = orbStats(s.id, s.level);
          name = shortName(s.id);     // (0.64: its level is on its card and in the armory; the picture has the room)
          // (0.23) an Eagle: its runs left, or rearming. (0.53.2) Each Eagle its own runs (s.eu); one out of them says how to rearm early.
          const eg = st.cat === 'EAGLE' ? p.eagle : null, H = eg ? hangarStats(m.kit) : null;
          if (s.uses <= 0) { sub = t('hud.w.spent'); frac = 0; cls = 'cd'; }
          else if (eg && tt < eg.rearmAt) { sub = t('hud.w.rearm', { n: Math.max(0, Math.ceil(eg.rearmAt - tt)) }); frac = Math.max(0, 1 - (eg.rearmAt - tt) / H.rearm); cls = 'cd'; }
          else if (eg && !(s.eu > 0)) { sub = touch ? t('hud.w.emptyTap') : t('hud.w.empty', { k: keyLabelOf('eagleRearm') }); frac = 0; cls = 'cd'; }
          else if (tt < s.readyAt) { sub = t('hud.o.sec', { n: Math.ceil(s.readyAt - tt) }); frac = Math.max(0, 1 - (s.readyAt - tt) / (eg ? H.callCd : st.cd)); cls = 'cd'; }
          else if (eg && !(sel && !p.aim.inZone)) { sub = t('hud.w.eagle', { n: s.eu, of: eg.max }); cls = 'ready'; }
          else if (sel && !p.aim.inZone) { sub = t('hud.w.noCover'); cls = 'nomark'; }
          else { sub = s.uses !== Infinity ? t('hud.w.readyX', { n: s.uses }) : t('hud.w.ready'); cls = 'ready'; }
        } else if (s.type === 'gun') {
          const g = p.gun, gs = gunStats(m.kit);
          name = t('hud.w.gunBar'); frac = g.ammo / g.max;
          if (g.dry) { sub = t('hud.w.reloading'); cls = 'cd'; }
          else if (g.firing) { sub = `${Math.floor(g.ammo)}`; cls = 'act'; }
          else if (sel && !p.aim.inZone) { sub = t('hud.w.noVisual'); cls = 'nomark'; }
          else { sub = `${Math.floor(g.ammo)}/${Math.round(gs.ammo)}`; cls = 'ready'; }
        } else if (s.type === 'arty') {
          // (0.62.13) rounds loaded across the cannons, n/max, as the gun's ammo; none loaded: when the next is in
          name = t('hud.w.artyBar'); frac = s.fill || 0;
          if (!(s.ammo > 0)) { sub = t('hud.o.sec', { n: Math.max(1, Math.ceil(s.readyAt - tt)) }); cls = 'cd'; }
          else if (sel && !p.aim.inZone) { sub = t(p.aim.artyWhy === 'range' ? 'hud.w.outRange' : 'hud.w.noVisual'); cls = 'nomark'; }
          else { sub = `${s.ammo}/${s.max}`; cls = 'ready'; }
        } else {
          name = t('hud.w.nuke');
          if (s.uses <= 0) { sub = t('hud.w.launched'); frac = 0; cls = 'cd'; }
          else if (m.nukeReady()) { sub = t('hud.w.armed'); cls = 'ready'; }
          else { sub = t('hud.w.locked'); frac = 0; cls = 'nomark'; }
        }
      }
      const on = i === p.weapon && this.armed;
      const key = `${hidden}|${name}|${sub}|${cls}|${on}`;   // the gun's ammo changes the text a lot, which is fine
      if (w.key !== key) {
        w.key = key; w.el.style.display = hidden ? 'none' : '';
        const ic = s.type === 'orb' ? s.id : s.type; if (!hidden && w.icId !== ic) { w.icId = ic; w.ic.innerHTML = icon(ic); }     // (0.64)
        w.n.textContent = name; w.sub.textContent = sub; w.subText = sub; w.cls = cls;
        const cat = s.type === 'orb' && STRATS[s.id] ? STRATS[s.id].cat : '';     // (0.23) the stratagem's kind, coloured as in Helldivers 2
        w.el.className = 'wbtn' + (s.type === 'nuke' ? ' big-w obj-w' : s.type === 'arty' ? ' big-w arty-w' : s.type === 'uav' ? ' uav-w' : s.type === 'gun' ? ' gun-w' : ' orb-w') + (cat ? ' cat-' + cat.toLowerCase() : '') + (on ? ' sel' : '') + (cls ? ' ' + cls : '');
      }
      w.bar.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
    });
  }
}

// One line on what the Helldivers are doing right now.
export function squadStatus(m) {
  if (m.over) return '';
  if (!m.hdAlive.length) return t(m.pendingPods('H') ? 'sq.dropping' : 'sq.none');
  const sq = m.squad;
  if (sq.mounted) return t('sq.frv');
  if (m.vip && m.vip.carrier) return t('sq.vip');
  if (m.phase === 'extract') { const s = m.extraction.state; return t(s === 'boarding' ? 'sq.board' : s === 'called' || s === 'landing' || s === 'beacon' ? 'sq.holdEx' : 'sq.toEx'); }
  const ao = m.objectives.find((o) => !o.done);
  if (m.phase === 'objective' && ao && !sq.engaged && sq.state !== 'setup') {
    if (ao.type === 'nuke' && (ao.state === 'hold' || ao.state === 'armed')) return t('sq.holdNuke');
    if (ao.type === 'vip' && ao.state === 'pick') return t('sq.pickVip');
    if (ao.type === 'vip' && ao.state === 'deliver') return t('sq.holdPad');
    if (ao.type === 'evac' && ao.state === 'run') return t('sq.holdEvac');
    if (ao.type === 'oil' && (ao.state === 'pump' || ao.state === 'load')) return t('sq.holdOil');
    const hb = m.hellbomb;
    if (ao.type === 'fortress' && hb && hb.o === ao && hb.state === 'landed') return t('sq.armHb');
    if (ao.type === 'fortress' && hb && hb.o === ao && hb.state === 'armed') return t('sq.runHb');
  }
  const k = m.plan && m.plan.task;
  { const hb = m.hellbomb; if (k && k.ref && hb && hb.o === k.ref && hb.state === 'landed') return t('sq.armHb'); if (k && k.ref && hb && hb.o === k.ref && hb.state === 'armed') return t('sq.runHb'); }     // (0.37: a Hellbomb for a side task)
  if (k && k.kind !== 'main' && k.kind !== 'base' && !sq.engaged) {
    const near = Math.hypot(sq.ax - k.x, sq.ay - k.y) < 40, s = k.ref;
    if (k.kind === 'jammer') return t(near ? 'sq.jamOn' : 'sq.jamGo', { name: s.name });
    if (k.kind === 'radio') return t(near && s.state === 'active' ? 'sq.radioOn' : 'sq.radioGo');
    if (k.kind === 'propaganda') return t(near ? 'sq.propOn' : 'sq.propGo');
    if (k.kind === 'spore') return t(near ? 'sq.sporeOn' : 'sq.sporeGo');     // (0.40)
    if (k.kind === 'arty') return t(near && s.state === 'active' ? 'sq.artyOn' : 'sq.artyGo');
  }
  if (sq.staging && sq.stage === 'mark') return t('sq.staged', { n: Math.max(0, Math.ceil(sq.stageT || 0)) });
  if (sq.staging) return t('sq.staging');
  if (sq.state === 'setup') return t('sq.setup');
  if (sq.engaged) return t('sq.engaged');
  if (sq.state === 'hold') return t(sq.pushed ? 'sq.push' : 'sq.base');
  if (sq.state === 'attack') return t('sq.closing');
  return t('sq.advancing');
}

// ---------------- loading and briefing ----------------
export function setBriefHeader(n, score) { $('b-num').textContent = n; $('b-score').textContent = fmtNum(score); }

// Every mission loads for at least C.ui.minLoadSec, then waits for a click on CONTINUE.
export function runBriefing({ info, mission, touch, onContinue, onEnd, onCancel, onMenu, canEnd, onReveal, pre, again }) {
  $('controls-desktop').classList.toggle('hidden', touch);
  $('controls-touch').classList.toggle('hidden', !touch);
  const lines = ['r-op', 'r-enemy', 'r-biome', 'r-obj', 'r-diff', 'r-fail'].map($);
  $('b-again').classList.toggle('hidden', !again);
  lines.forEach((l) => l.classList.remove('show'));
  $('r-n').textContent = mission;
  $('btn-end').classList.toggle('hidden', !canEnd);
  const cont = $('b-continue'), status = $('b-status'), prog = $('b-prog');
  cont.disabled = true; cont.textContent = t('brief.loading'); status.textContent = t('brief.loadingMission');

  const f = FACTIONS[info.faction], b = BIOMES[info.biome];
  $('r-op').textContent = info.op.toUpperCase();
  $('r-enemy').innerHTML = `<span class="r-k">${t('brief.enemy')}</span> <b style="color:${f.color}">${f.name}</b> <span style="color:var(--g-dim)">(${f.full})</span>${pre.strain ? ` <b class="r-strain">· ${esc(t('strain.' + pre.strain))}</b>` : ''}`;     // (0.64)
  $('r-biome').innerHTML = `<span class="r-k">${t('brief.biome')}</span> <b>${b.name.toUpperCase()}</b> <span class="r-long" style="color:var(--g-dim)">· ${t('brief.area')} ${t('brief.areaVal', { n: pre.ao })}</span>`;
  $('r-obj').innerHTML = `<span class="r-k">${t('brief.objective')}</span> <b style="color:var(--yellow)">${pre.objectives.map((o) => OBJ_NAME[o]).join(' + ')}</b>`
    + (pre.defenders ? `<br><b class="r-def">${esc(t('brief.defenders', { n: pre.defenders.n, place: t('place.' + (pre.defenders.type === 'nuke' ? 'launch' : pre.defenders.type === 'vip' ? 'pickup' : pre.defenders.type)) }))}</b>` : '');   // (0.18) SEAF already holding the site
  const dl = pre.difficulty || LEVELS, st = pre.start || dl;      // (0.19) the level climbs each mission from where the session started
  $('r-diff').innerHTML = `<span class="r-k">${t('brief.diff')}</span> <b>${dl} · ${esc(t(...levelName(dl)).toUpperCase())}</b> <span class="r-long" style="color:var(--g-dim)">· ${esc(t('brief.pay', { x: reward(dl).toFixed(2) }))}</span><span class="r-short" style="color:var(--g-dim)">· ${esc(t('nx.pay', { x: reward(dl).toFixed(2) }))}</span>${pre.opBonus > 1 ? ` <span class="r-opb">· ${esc(t('brief.opBonus', { n: pre.opDone, x: pre.opBonus.toFixed(1) }))}</span>` : ''} <span class="lockchip">${esc(pre.climb ? t(dl > st ? 'brief.climbed' : 'brief.climbs', { n: st }) : dl > st ? t('brief.bumped', { n: dl - st }) : t('brief.stays'))}</span>`;
  $('r-fail').innerHTML = `<span class="r-k">${esc(t('brief.fail'))}</span> <b class="r-long">${esc(t('brief.failIf', { n: pre.lives || C.helldivers.lives }))}</b><b class="r-short">${esc(t('brief.failShort', { n: pre.lives || C.helldivers.lives }))}</b>`;

  // The squad's twelve stratagems appear group by group while the mission loads.
  const box = $('b-strats'), chips = [];
  box.innerHTML = '';
  for (const tm of pre.teams) {
    const grp = el('div', 'bgrp', `<div class="bgh"><b>${tm.letter}</b> ${esc(tm.ship)}</div><div class="chips"></div>`);
    grp.style.setProperty('--tc', tm.color);
    const holder = grp.querySelector('.chips');
    for (const id of tm.ids) {
      const d = STRATS[id], c = el('div', 'chip', `<span class="g">${icon(id)}</span><span class="nm">${d.name}</span>`);
      c.style.setProperty('--c', CAT_COLOR[d.cat]); c.title = d.blurb;
      holder.appendChild(c); chips.push(c);
    }
    box.appendChild(grp);
  }
  $('b-strat-note').textContent = t('brief.stratNote');
  let chipShown = 0;

  // What is going on, and a tip that changes every few seconds (or on a click) until the drop.
  $('b-story').innerHTML = situation(info, pre.objectives).concat(pre.strain ? [t('strain.' + pre.strain) + ': ' + t('strain.how.' + pre.strain)] : []).map((p) => `<p>${esc(p)}</p>`).join('');
  const tips = tipsFor(info, pre.objectives, mission), tipEl = $('b-tip');
  let tipI = 0, tipT = 0;
  const showTip = () => { tipEl.textContent = tips[tipI % tips.length]; tipI++; clearTimeout(tipT); tipT = setTimeout(showTip, C.ui.tipSec * 1000); };
  showTip();
  $('b-tipbox').onclick = showTip;

  const dur = C.ui.minLoadSec * 1000, t0 = performance.now();
  let raf = 0, terrainReady = false, cancelled = false, finished = false, shown = 0;
  const finish = () => {
    finished = true; prog.style.width = '100%'; document.body.dataset.loadMs = String(Math.round(performance.now() - t0));
    while (chipShown < chips.length) chips[chipShown++].classList.add('show');
    lines.forEach((l) => l.classList.add('show'));
    cont.disabled = false; cont.textContent = t('brief.continue'); status.textContent = t('brief.ready');
    cont.focus({ preventScroll: true });
  };
  const tick = () => {
    if (cancelled) return;
    const p = Math.min(1, (performance.now() - t0) / dur);
    prog.style.width = `${p * 100}%`;
    while (shown < lines.length && p >= 0.08 + shown * 0.13) { lines[shown].classList.add('show'); onReveal && onReveal(shown); shown++; }
    while (chipShown < chips.length && p >= 0.38 + chipShown * (0.55 / chips.length)) { chips[chipShown].classList.add('show'); if (chipShown % 3 === 0) onReveal && onReveal(chipShown); chipShown++; }
    if (p >= 1 && !terrainReady) status.textContent = t('brief.terrain');
    if (p >= 1 && terrainReady) { finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  cont.onclick = () => { if (!finished) return; cancelled = true; clearTimeout(tipT); onContinue(); };
  $('btn-end').onclick = () => onEnd(() => { cancelled = true; clearTimeout(tipT); cancelAnimationFrame(raf); });     // (0.44: onEnd asks for a second tap first)
  $('b-cancel').onclick = () => { cancelled = true; clearTimeout(tipT); cancelAnimationFrame(raf); onCancel && onCancel(); };
  $('b-menu').onclick = () => onMenu && onMenu();
  return {
    terrainReady() { terrainReady = true; },
    cancel() { cancelled = true; clearTimeout(tipT); cancelAnimationFrame(raf); },
  };
}

// ---------------- the armory ----------------
// css class per armory section (the styles predate the section ids)
const SEC_SLUG = { classified: 'classified', loadout: 'loadout', orbitals: 'orbitals', utilities: 'utilities', hangar: 'hangar', eagles: 'eagles', defense: 'minefields', gun: 'ship-gun', uav: 'uav-scan', seaf: 'seaf-troops', specialists: 'seaf-specialists', build: 'buildables', support: 'squad-support' };
const pips = (lv, max) => { let s = ''; for (let i = 0; i < max; i++) s += `<i${i < lv ? ' class="on"' : ''}></i>`; return s; };

// (0.64) What the gunner sends the Helldivers (a sentry, a weapon, a backpack, a ride), as the numbers that matter: [icon, what it
// is, value]. Null for anything else. The first is the one that grows with its level.
const gearNums = (o) => {
  const n0 = (v) => fmtNum(Math.round(v)), n1 = (v) => (v < 10 ? String(Math.round(v * 10) / 10) : n0(v)), sec = (v) => t('st.k.s', { n: Math.round(v) }), m = (v) => t('st.k.m', { n: Math.round(v) });
  const S = C.strat;
  switch (o.k) {
    case 'turret': return [['st.dmg', 'dmg', n1(o.t.dmg)], ...(o.t.ammo > 1 ? [['st.count', 'rounds', n0(o.t.ammo)]] : []), ['st.area', 'range', m(o.t.range)], ['st.hp', 'hp', n0(o.t.hp)]];
    case 'shield': return [['st.hp', 'hp', n0(o.shield)], ['st.area', 'area', m(o.r)], ['st.time', 'lasts', sec(o.life)]];
    case 'weapon': return [['st.dmg', 'dmg', n1(o.sw.dmg)], ...(o.sw.cell || o.sw.ammo === 1 ? [] : [['st.count', 'rounds', n0(o.sw.ammo)]]), ['st.area', 'range', m(o.sw.range)]];
    case 'dog': return [['st.dmg', 'dps', n0(o.dg.dmg / ((o.dg && o.dg.every) || S.dog.every))], ['st.area', 'range', m(o.dg.range || S.dog.range)], ['st.time', 'lasts', sec(o.dg.life)]];
    case 'pack': return o.p.hp ? [['st.hp', 'hp', n0(o.p.hp)], ...(o.p.back ? [['st.cd', 'cd', sec(o.p.back)]] : [])]
      : o.pk === 'supply' ? [['st.runs', 'runs', n0(o.p.n)], ['st.area', 'range', m(o.p.r)]] : o.pk === 'bomb' ? [['st.dmg', 'dmg', n0(o.p.dmg)], ['st.area', 'blast', m(o.p.splash)]]
        : o.pk === 'warp' ? [['st.cd', 'cd', sec(o.p.cool)], ['st.area', 'range', m(o.p.dist)]] : [['st.cd', 'cd', sec(o.p.cool)], ['st.time', 'lasts', sec(o.p.sec)]];
    case 'frv': { const V = { ...S.frv, ...(o.v || {}) }; return [['st.hp', 'hp', n0(V.hp)], ['st.dmg', 'dmg', n0(V.cannon ? V.cannon.dmg : V.pods ? V.pods.dmg : V.gunDmg)]]; }
    case 'mech': { const X = { ...S.mech, ...(o.mx || {}) }; return [['st.hp', 'hp', n0(X.hp)], ['st.dmg', 'dmg', n0(Math.max(X.a.dmg, X.rktAmmo > 0 ? X.b.dmg : 0))], ['st.count', 'rounds', n0(X.gatAmmo + X.rktAmmo)]]; }
    case 'jump': return [['st.time', 'lasts', sec(S.jump.sec)]];
    default: return null;
  }
};
const isGear = (o) => o.k !== 'turret' && o.k !== 'shield';
const gearTip = (o, k, v) => (k === 'dmg' ? t('tip.dmg', { n: v }) : k === 'hp' ? t('tip.hp', { n: v }) : k === 'dps' ? t('tip.dps', { n: v }) : k === 'lasts' ? t('tip.lasts', { n: parseInt(v, 10) }) : `${t('st.l.' + k)} ${v}`);

// One line of numbers under an item's name.
function statLine(it, kit) {
  const id = it.id, f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1), rc = (cd) => t('st.recharge', { n: Math.round(cd) });
  if (it.orb) {
    const o = orbStats(it.orb, kit.owned[it.orb] || 1), gn = gearNums(o);
    if (gn) return `${gn.map(([, k, v]) => `${t('st.l.' + k)} ${v}`).join(' · ')} · ${rc(o.cd)}${isGear(o) ? ` · ${t('st.gear')}` : ''}`;     // (0.64)
    if (o.k === 'util') {
      const what = o.util === 'med' || o.util === 'cheer' ? t('st.med', { p: Math.round(o.heal * 100), r: f0(o.r) }) : o.util === 'smoke' ? t('st.smoke', { r: f0(o.zone.r), s: f0(o.zone.sec) })
        : t('st.shield', { r: f0(o.r), n: fmtNum(o.shield) });
      return `${what} · ${rc(o.cd)} · ${t('st.equips')}`;
    }
    if (o.k === 'beam') return `${t('st.beam', { dps: Math.round(o.beam.dps), s: f0(o.beam.dur) })} · ${rc(o.cd)}`;
    // (0.23) an Eagle calls on the Hangar's Eagle (its calls, then a rearm); a minefield: how many mines, how hard they hit
    const H = hangarStats(kit), eg = o.cat === 'EAGLE' ? ` · ${t('st.eagle', { n: H.uses, s: H.rearm })}` : '';
    if (o.k === 'mines') return `${t('st.mines', { n: o.n, dmg: Math.round(o.dmg), s: f0(o.life) })}${o.heavyOnly ? ` · ${t('st.minesAT')}` : o.gas ? ` · ${t('st.minesGas')}` : o.fire ? ` · ${t('st.minesFire')}` : ''} · ${rc(o.cd)}`;
    if (o.k === 'zone') return `${t('st.zone', { r: f0(o.zone.r), s: f0(o.zone.sec) })}${eg || ` · ${rc(o.cd)}`}`;
    return `${t('st.strike', { dmg: Math.round(o.dmg), n: o.n, r: f0(o.splash) })}${eg || ` · ${rc(o.cd)}`}`;
  }
  const s = seafStats(kit);
  if (id === 'pel') return t('st.pel', { n: fleetSize(kit), s: Math.round(s.cool) });      // (0.39) the hangar's pelicans
  if (id === 'uav') { const u = uavStats(kit.uav), lv = Math.min(C.radar.every.length, kit.uav); return t('st.uav', { r: u.r, s: u.sec, cd: u.cd, rad: C.radar.every[lv - 1] }); }
  if (id === 'seaf.cap') return t('st.seafCap', { n: s.max });
  if (id === 'seaf.drop') return t('st.seafDrop', { n: s.drop, s: s.cool });
  if (id === 'seaf.hp') return t('st.seafHp', { a: s.hpMul.toFixed(2), b: s.dmgMul.toFixed(2) });
  if (id === 'seaf.build') return t('st.seafBuild', { x: s.buildSpeed.toFixed(2) });
  if (id === 'seaf.gren') return t('st.seafGren', { n: s.grenades });
  // (0.50) Specialists and Field Medics open a troop mix: what that mix brings (a second one's chance), and the EAT / healing
  if (id === 'seaf.rocket') return kit.seaf.rocket > 0 ? t('st.seafRocket', { p: Math.round(seafStats({ ...kit, mix: 'armor' }).spec2 * 100), x: s.eatMul.toFixed(2) }) : t('st.seafRocket0');
  if (id === 'seaf.medic') return kit.seaf.medic > 0 ? t('st.seafMedic', { p: Math.round(seafStats({ ...kit, mix: 'medical' }).medic2 * 100), x: s.medicRate.toFixed(2) }) : t('st.seafMedic0');
  if (id === 'seaf.spot') return s.aura ? t('st.seafSpot', { r: s.auraR, f: Math.round((s.auraRof - 1) * 100), a: Math.round((s.auraAcc - 1) * 100) }) : t('st.seafSpot0');
  if (id.startsWith('gun.')) {
    const g = gunStats(kit);
    if (id === 'gun.dmg') return t('st.gunDmg', { d: f1(g.dmg), r: C.gun.rps });
    if (id === 'gun.ammo') return t('st.gunAmmo', { n: Math.round(g.ammo) });
    if (id === 'gun.regen') return t('st.gunRegen', { n: f1(g.regen) });
    if (id === 'gun.spread') return t('st.gunSpread', { a: f1(g.spread), b: f1(g.spread + g.bloom) });
    if (id === 'gun.pen') return t('st.gunPen', { lvl: t('pen.' + penOf(g.pen).lvl) });
  }
  if (id === 'sup.zone') return t('st.zoneR', { n: C.sight.strikeBonus + zoneExtra(kit) });
  if (id.startsWith('uavb.')) { const b = uavBuff(kit); return t(id === 'uavb.speed' ? 'st.uavSpeed' : 'st.uavDodge', { p: Math.round((id === 'uavb.speed' ? b.speed : b.dodge) * 100) }); }
  if (it.build) {
    const B = buildStats(it.build, Math.max(1, buildLevel(kit, it.build)));
    if (it.build === 'bastion') return t('st.bBastion', { n: B.n, p: Math.round((1 - B.mul) * 100), cr: B.cost });
    if (it.build === 'mg') return t('st.bMg', { hp: fmtNum(B.hp), d: B.dmg.toFixed(2), p: Math.round((1 - B.crewMul) * 100), cr: B.cost });
    if (it.build === 'lookout') { const r = Math.round(C.build.lookout.coneMul * C.sight.helldiver * (B.reach / C.build.lookout.reach)); return t('st.bLookout', { hp: fmtNum(B.hp), r, sp: Math.round(r * C.build.lookout.spotMul), cr: B.cost }); }     // (0.47) down its cone
    if (it.build === 'bridge') return t('st.bBridge', { m: B.span, w: B.w, s: B.sec, cr: B.cost });
    if (it.build === 'tower') return t('st.bTower', { hp: fmtNum(B.hp), s: B.sec, p: Math.round(B.reachUp * 100), cr: B.cost });
    if (it.build === 'sam') return t('st.bSam', { hp: fmtNum(B.hp), dmg: B.dmg, s: B.every, cr: B.cost });
    return t('st.bArty', { dmg: fmtNum(B.dmg), r: B.r, s: B.cd, m: B.range, cr: B.cost });
  }
  return '';
}

// A copy of the kit with one item at level L, so the armory can show what any level gives.
function kitAt(kit, it, L) {
  const k = JSON.parse(JSON.stringify(kit)), id = it.id;
  if (it.orb) k.owned[it.orb] = Math.max(1, L);
  else if (id === 'pel') k.pel = C.hangar.fleet.start + L;
  else if (id === 'uav') k.uav = L;
  else if (id.startsWith('uavb.')) { k.uavb = k.uavb || {}; k.uavb[id.slice(5)] = L; }
  else if (id.startsWith('seaf.')) k.seaf[id.slice(5)] = L;
  else if (id.startsWith('gun.')) k.gun[id.slice(4)] = L;
  else if (id.startsWith('sup.')) k.sup[id.slice(4)] = L;
  else if (it.build) { k.build = k.build || {}; k.build[it.build] = Math.max(1, L); }
  return k;
}
// The one number that changes most along an item's upgrade path, at level L (for the PATH line).
function keyAt(it, kit, L) {
  const k = kitAt(kit, it, L), id = it.id, pc = (v) => `${Math.round(v * 100)}%`;
  if (it.orb) {
    const o = orbStats(it.orb, Math.max(1, L));
    const gn = gearNums(o); if (gn) return gn[0][2];     // (0.64)
    if (o.k === 'util') return o.util === 'med' || o.util === 'cheer' ? pc(o.heal) : o.util === 'smoke' ? t('st.k.m', { n: Math.round(o.zone.r) }) : fmtNum(o.shield);
    if (o.k === 'beam') return t('st.k.ps', { n: Math.round(o.beam.dps) });
    if (o.k === 'zone') return t('st.k.m', { n: Math.round(o.zone.r) });
    if (o.k === 'mines') return `${o.n}×${Math.round(o.dmg)}`;
    return String(Math.round(o.dmg));
  }
  if (id === 'pel') return String(fleetSize(k));
  if (id === 'uav') return t('st.k.m', { n: uavStats(L).r });
  if (id.startsWith('uavb.')) { const b = uavBuff(k); return `+${pc(id === 'uavb.speed' ? b.speed : b.dodge)}`; }
  const s = seafStats(k), g = gunStats(k);
  if (id === 'seaf.cap') return String(s.max);
  if (id === 'seaf.drop') return String(s.drop);
  if (id === 'seaf.hp') return `x${s.hpMul.toFixed(2)}`;
  if (id === 'seaf.build') return `x${s.buildSpeed.toFixed(2)}`;
  if (id === 'seaf.gren') return String(s.grenades);
  if (id === 'seaf.rocket') return L > 0 ? pc(seafStats({ ...k, mix: 'armor' }).spec2) : '—';
  if (id === 'seaf.medic') return L > 0 ? pc(seafStats({ ...k, mix: 'medical' }).medic2) : '—';
  if (id === 'seaf.spot') return s.aura ? `+${pc(s.auraRof - 1)}` : '—';
  if (id === 'gun.dmg') return g.dmg.toFixed(1);
  if (id === 'gun.ammo') return String(Math.round(g.ammo));
  if (id === 'gun.regen') return t('st.k.ps', { n: g.regen.toFixed(1) });
  if (id === 'gun.spread') return t('st.k.m', { n: g.spread.toFixed(1) });
  if (id === 'gun.pen') return t('pen.' + penOf(g.pen).lvl);
  if (id === 'sup.zone') return t('st.k.m', { n: C.sight.strikeBonus + zoneExtra(k) });
  if (it.build) {
    const B = buildStats(it.build, Math.max(1, L));
    return it.build === 'bastion' ? pc(1 - B.mul) : it.build === 'mg' || it.build === 'lookout' || it.build === 'tower' ? t('st.k.hp', { n: B.hp }) : it.build === 'bridge' ? t('st.k.m', { n: B.span }) : it.build === 'sam' ? String(B.dmg) : t('st.k.s', { n: B.cd });
  }
  return '';
}
// (0.64) A stratagem's numbers as [icon, what it is, value], for the readouts on its open card.
function orbNums(id, L, kit) {
  const o = orbStats(id, Math.max(1, L)), n0 = (v) => fmtNum(Math.round(v)), sec = (v) => t('st.k.s', { n: Math.round(v) }), m = (v) => t('st.k.m', { n: Math.round(v) });
  const H = hangarStats(kit), cd = o.cat === 'EAGLE' ? [['st.runs', 'runs', String(H.uses)], ['st.cd', 'rearm', sec(H.rearm)]] : [['st.cd', 'cd', sec(o.cd)]];
  const gn = gearNums(o); if (gn) return [...gn, ...cd];     // (0.64)
  if (o.k === 'util') {
    return [...(o.util === 'med' || o.util === 'cheer' ? [['st.heal', 'heal', `${Math.round(o.heal * 100)}%`], ['st.area', 'area', m(o.r)]]
      : o.util === 'smoke' ? [['st.area', 'area', m(o.zone.r)], ['st.time', 'lasts', sec(o.zone.sec)]]
        : [['st.hp', 'hp', n0(o.shield)], ['st.area', 'area', m(o.r)]]), ...cd];
  }
  if (o.k === 'beam') return [['st.dmg', 'dps', n0(o.beam.dps)], ['st.time', 'lasts', sec(o.beam.dur)], ...cd];
  if (o.k === 'mines') return [['st.dmg', 'dmg', n0(o.dmg)], ['st.count', 'mines', String(o.n)], ['st.time', 'lasts', sec(o.life)], ...cd];
  if (o.k === 'zone') return [['st.area', 'area', m(o.zone.r)], ['st.time', 'lasts', sec(o.zone.sec)], ...cd];
  return [['st.dmg', 'dmg', n0(o.dmg)], ['st.count', 'rounds', String(o.n)], ['st.area', 'blast', m(o.splash)], ...cd];
}
function numTable(it, kit) {
  const L = Math.max(1, it.level), a = orbNums(it.orb, L, kit), up = it.owned && it.cost !== null, b = up ? orbNums(it.orb, L + 1, kit) : a;
  return `<dl class="it-nums">${a.map(([ic, k, v], i) => `<div><dt>${icon(ic)}${esc(t('st.l.' + k))}</dt><dd>${esc(v)}${up && b[i][2] !== v ? ` <em><i aria-hidden="true">›</i> ${esc(b[i][2])}</em>` : ''}</dd></div>`).join('')}</dl>`;
}
// What it does to each weight of armour, as three bars (the sentence that said it is still in the tips and the field manual).
function penBars(mult) {
  const p = penOf(mult); if (!p) return '';
  return `<div class="it-pen"><span class="pn-h">${icon('st.pen')}${esc(t('st.l.pen'))}</span>${[['light', p.l], ['medium', p.m], ['heavy', p.h]].map(([k, v]) => `<span class="pn"><b>${esc(t('pen.' + k))}</b><i aria-hidden="true"><u style="width:${Math.round(Math.min(1, v) * 100)}%"></u></i>${Math.round(v * 100)}%</span>`).join('')}</div>`;
}
// What an item does now, what the next level gives, and the whole path (level by level), as HTML.
let shopOpen = null;     // (0.62.9) the armory card open on a phone
function upgradeLines(it, kit) {
  if (it.id.startsWith('slot')) return `<div class="it-stat">${statLine(it, kit)}</div>`;
  const L = it.level, unlock = (it.orb && !it.owned) || (it.build && !L);
  const at = (lv) => statLine(it, kitAt(kit, it, lv));
  let h = '';
  if (it.orb) h += numTable(it, kit);
  else if (unlock) h += `<div class="it-stat"><b>${t('arm.l1')}</b> ${at(1)}</div>`;
  else {
    h += `<div class="it-stat"><b>${t('arm.now', { n: L })}</b> ${at(L)}</div>`;
    if (it.cost !== null) h += `<div class="it-next"><b>${t('arm.next', { n: L + 1 })}</b> ${at(L + 1)}</div>`;
  }
  // the path: every level and its key number (an endless track shows the levels round where it stands)
  const lo = it.orb || it.build || it.id === 'uav' ? 1 : 0;
  let from = lo, to = it.max;
  if (!isFinite(it.max)) { from = Math.max(lo, L - 1); to = L + 3; }
  if (to - from <= 8 && to > from) {
    const steps = [];
    for (let lv = from; lv <= to; lv++) {
      const cls = lv === L && !unlock ? 'cur' : lv < L ? 'past' : '';
      steps.push(`<span class="${cls}">${t('arm.lv', { n: lv })} ${esc(keyAt(it, kit, lv))}</span>`);
    }
    h += `<div class="it-path"><b>${t('arm.path')}</b> ${steps.join('')}${!isFinite(it.max) ? `<span>${t('arm.more')}</span>` : ''}</div>`;
  }
  return h;
}

// Draw the armory into root. opts: { kit, wallet, live, onBuy(id), onEquip(id), onUnequip(slot), note }
// The armory's tabs, and which sections each holds.
// (0.51) MISSION COMPLETE: opts.step 'perk' (pick a commendation from opts.perks) or 'offer' (the next mission from opts.offers).
// opts.kit (what is already picked), opts.level (the operation's next level), opts.story (a campaign: the mission is set), onPick(i)
export function renderNext(opts) {
  const box = $('nx-cards'); box.innerHTML = '';
  const perk = opts.step === 'perk';
  $('nx-eyebrow').textContent = t('nx.eyebrow', { n: opts.done });
  $('nx-title').textContent = t(perk ? 'nx.perkTitle' : 'nx.offerTitle');
  $('nx-sub').textContent = perk ? t('nx.perkSub', { n: perksTotal(opts.kit), max: C.perks.max }) : t(opts.story ? 'nx.offerSubStory' : 'nx.offerSub');
  $('nx-foot').textContent = perk ? '' : t('nx.offerFoot');
  if (perk) {
    opts.perks.forEach((k, i) => {
      const sg = k === 'ship' || k === 'seaf' ? '+' : '-';     // (more of it, or less)
      const n = perkN(opts.kit, k), b = el('button', 'nx-c nx-perk pk-' + k, `<span class="nx-tag">${esc(t('nx.tab.' + k))}</span><b class="nx-n">${esc(t('perk.' + k))}</b>`
        + `<span class="nx-b">${esc(t('perk.' + k + '.b'))}</span><span class="nx-v">${esc(n ? t('nx.stack', { a: perkPct(k, n), b: perkPct(k, n + 1), n: n + 1, s: sg }) : t('nx.first', { b: perkPct(k, 1), s: sg }))}</span>`);
      b.type = 'button'; b.dataset.i = String(i); b.onclick = () => opts.onPick(i);
      box.appendChild(b);
    });
  } else {
    opts.offers.forEach((o, i) => {
      const lv = opts.level + o.bump, fac = opts.story ? opts.storyFac : o.faction, bio = opts.story ? opts.storyBiome : o.biome;
      const b = el('button', 'nx-c nx-offer bump-' + o.bump + (fac ? ' fac-' + fac : ''), `<span class="nx-tag">${esc(o.bump ? t('nx.bump', { n: o.bump }) : t('nx.bump0'))}</span>`
        + `<b class="nx-n">${esc(fac ? t('fac.' + fac) : '')}${bio ? ` · ${esc(t('biome.' + bio))}` : ''}</b>`
        + `<span class="nx-b">${esc(o.obj ? t('obj.name.' + o.obj) : opts.storyObj || '')}</span>`
        + `<span class="nx-v">${esc(opts.prev == null ? t('nx.level', { n: lv, name: t(...levelName(lv)) }) : lv > opts.prev ? t('nx.harder', { n: lv - opts.prev }) : lv < opts.prev ? t('nx.easier', { n: opts.prev - lv }) : t('nx.same'))}</span><span class="nx-pay">${esc(t('nx.pay', { x: (reward(lv) * (1 + C.offers.payPer * o.bump)).toFixed(2) }))}</span>`);
      b.type = 'button'; b.dataset.i = String(i); b.onclick = () => opts.onPick(i);
      box.appendChild(b);
    });
  }
}
// (0.50.1) the key an order or a weapon is on now (keys.js), for the buttons that show it
export const orderKey = (o) => (o === 'pickup' ? '⇧' + keyLabelOf('seaf') : o === 'pause' ? keyLabelOf('pause') : keyLabelOf(o));
// (0.50.1) CHANGE KEYS: every action, grouped, with its key; opts.listening: the action waiting for a key; opts.onPick(action)
export function renderKeys(root, opts = {}) {
  root.innerHTML = '';
  root.appendChild(el('p', 'keys-hint', esc(t('keys.hint'))));
  for (const [g, list] of KEY_GROUPS) {
    const box = el('div', 'keys-g');
    box.appendChild(el('h4', 'keys-h', esc(t('keys.g.' + g))));
    for (const [a] of list) {
      const on = opts.listening === a, k = keyOfAction(a), dflt = k === defaultKeyOf(a);
      const r = el('div', 'keys-r' + (on ? ' on' : ''));
      r.appendChild(el('span', 'keys-a', esc(t('keys.a.' + a))));
      const b = el('button', 'btn small keys-k' + (dflt ? '' : ' own'), on ? esc(t('keys.press')) : `<kbd>${esc(keyLabelOf(a))}</kbd>`);
      b.type = 'button'; b.dataset.a = a; b.onclick = () => opts.onPick && opts.onPick(a);
      r.appendChild(b); box.appendChild(r);
    }
    root.appendChild(box);
  }
}
// (0.25) The rank bar: your rank and its name, one segment a rank (filled as far as your missions go), and what comes next.
export function rankBar(tier, done, kills = false) {
  const at = kills ? C.ranks.tutKills : C.ranks.at, N = at.length, box = el('div', 'rankbar');
  const lo = tier ? at[tier - 1] : 0, hi = at[tier], frac = tier >= N ? 0 : Math.max(0, Math.min(1, (done - lo) / (hi - lo)));
  const pct = ((tier + frac) / N) * 100;
  let ticks = '';
  for (let i = 1; i <= N; i++) ticks += `<i class="rb-t${i > 5 ? ' cls' : ''}${i <= tier ? ' on' : ''}" style="left:${(i / N) * 100}%"><b>${i}</b></i>`;
  box.innerHTML = `<div class="rb-top"><b>${esc(t('arm.rankN', { n: tier }))}</b><span class="rb-name">${esc(t('rank.' + tier))}</span><span class="rb-done">${esc(kills ? t('arm.killsN', { n: done }) : done === 1 ? t('arm.done1') : t('arm.doneN', { n: done }))}</span></div>`
    + `<div class="rb-track" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${tier}" aria-valuetext="${esc(t('arm.rankN', { n: tier }))}"><i class="rb-fill" style="width:${pct.toFixed(1)}%"></i>${ticks}</div>`
    + `<p class="rb-next">${esc(tier >= N ? t('arm.rankMax') : t(kills ? 'arm.rankNextKills' : 'arm.rankNext', { n: tier + 1, name: t('rank.' + (tier + 1)), m: hi, left: hi - done }))}</p>`;
  return box;
}
let shopTab = 'orb';
// (0.61) PAY IN is a "+": a tap puts in one credit; held, it keeps paying, faster the longer it is held (up to cap a step).
// step(n) pays n and returns the payment ({ ok, paid, bought }); end(total, last) is called once when the hold ends.
export function holdPay(btn, cap, step, end) {
  // by the clock, not by the tick (a slow frame must not slow the paying): a credit every 70 ms to start with, a fifth more each
  // 70 ms it is held, up to cap a 70 ms (the whole price in about a second, at full speed)
  let timer = 0, k = 0, total = 0, on = false, last = null, t0 = 0, tl = 0;
  // (the click that follows the press must not land on whatever the redraw puts under the finger: it is swallowed)
  const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
  const stop = () => {
    if (!on) return; on = false; clearTimeout(timer); btn.classList.remove('held');
    // (swallowed until the finger is off the glass and a moment more: a hold that ends by buying leaves the finger down)
    const off = () => { setTimeout(() => document.removeEventListener('click', eat, true), 350); for (const e of ['pointerup', 'pointercancel', 'touchend']) document.removeEventListener(e, off, true); };
    document.addEventListener('click', eat, true);
    if (down) { for (const e of ['pointerup', 'pointercancel', 'touchend']) document.addEventListener(e, off, true); setTimeout(off, 8000); } else off();
    end(total, last);
  };
  const tick = () => {
    if (!on) return;
    const now = performance.now();
    let n = 1;
    if (k > 0) { const held = (now - t0) / 70, dt = Math.min(6, (now - tl) / 70); n = Math.max(1, Math.round(Math.min(Math.max(1, cap()), Math.pow(1.2, held)) * dt)); }
    else t0 = now + 380;
    tl = k > 0 ? now : t0; k++;
    const r = step(n);
    last = r;
    if (!r || !r.ok) { stop(); return; }
    total += r.paid || 0;
    if (r.bought || r.done) { stop(); return; }
    timer = setTimeout(tick, k === 1 ? 380 : 70);
  };
  const start = () => { if (on) return; on = true; k = 0; total = 0; last = null; btn.classList.add('held'); tick(); };
  let down = false;
  btn.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; ev.preventDefault(); down = true; try { btn.setPointerCapture(ev.pointerId); } catch { /* fine */ } start(); });
  for (const e of ['pointerup', 'pointercancel']) btn.addEventListener(e, () => { down = false; stop(); });
  btn.addEventListener('lostpointercapture', stop);
  btn.addEventListener('keydown', (ev) => { if ((ev.code === 'Enter' || ev.code === 'Space') && !ev.repeat) { ev.preventDefault(); start(); } else if (ev.code === 'Enter' || ev.code === 'Space') ev.preventDefault(); });
  btn.addEventListener('keyup', (ev) => { if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); stop(); } });
  btn.addEventListener('blur', stop);
  // a click with no press before it (a screen reader's, a script's): one credit
  btn.addEventListener('click', () => { if (on) return; const r = step(1); end(r && r.ok ? r.paid || 0 : 0, r); });
  btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
export function renderShop(root, opts) {
  const { kit, wallet, live } = opts, tier = opts.tier ?? TIER_MAX, fresh = new Set(opts.fresh || []);
  // (0.25) everything shows; what your rank has not reached is locked (and a classified one is blacked out)
  const items = shopItems(kit), rankOf = (it) => itemTier(it.id), open = (it) => shownAt(it, tier);
  const later = (it) => live && !it.live && !opts.any;      // (0.61) in a mission: only between missions (the tutorial has none: opts.any)
  // (0.24) SHOW ME: open the tab with the first new item in it
  if (opts.focus && fresh.size) { const f = firstNew(items, opts.fresh); if (f) shopTab = (SHOP_TABS.find((x) => x.secs.includes(f.section)) || SHOP_TABS[0]).id; }
  const scroll = root.querySelector('.shop-scroll'), keep = scroll ? scroll.scrollTop : 0;
  // (0.53.9) on a phone the whole page scrolls (css): where it stood is kept across the redraw too (a purchase redraws it)
  const page = root.closest('.screen'), pageKeep = page ? page.scrollTop : 0;
  root.innerHTML = '';
  root.appendChild(el('div', 'shop-cr', `<span class="cr-l">${icon('credits')}${t('arm.credits')}</span> <b>${fmtNum(wallet.bal)}</b>${opts.note ? `<span class="note">${esc(opts.note)}</span>` : ''}`));
  // (0.44) SESF coins: SPEND A COIN, then pick anything open but the Classified ones, free
  const coinMode = !live && opts.coinMode && opts.coins > 0;
  if (!live && opts.coins > 0) {
    const cv = opts.coinVal || 0;      // (0.50) a coin is credits paid toward an item: the next one spent is worth this
    const cb = el('div', 'coinbar' + (coinMode ? ' on' : ''), `<i class="coin" aria-hidden="true"></i><span>${esc(t(coinMode ? 'arm.coinPick' : 'arm.coinHave', { n: opts.coins, v: fmtNum(cv) }))}</span>`);
    const b = el('button', 'btn small' + (coinMode ? '' : ' primary'), esc(t(coinMode ? 'arm.coinCancel' : 'arm.coinUse')));
    b.type = 'button'; b.id = 'coin-use'; b.onclick = () => opts.onCoin && opts.onCoin();
    cb.appendChild(b); root.appendChild(cb);
  }

  // Loadout row
  const lo = el('div', 'shop-lo');
  for (let i = 0; i < C.kit.slotsMax; i++) {
    const id = kit.loadout[i], open = i < kit.slots;
    const s = el('div', 'slot' + (open ? (id ? ' filled' : ' empty') : ' locked'));
    if (open && id) {
      const o = orbStats(id, kit.owned[id] || 1);
      s.innerHTML = `${plateIcon(id)}<span class="sn">${t('arm.slot', { n: i + 1 })}</span><span class="nm">${esc(shortName(id))}</span><span class="lv">L${o.level}</span>`;
      if (!live) { const x = el('button', 'x', '×'); x.setAttribute('aria-label', `${t('arm.unequipAria')}: ${shortName(id)}`); x.onclick = () => opts.onUnequip(i); s.appendChild(x); }
    } else s.innerHTML = `<span class="noplate" aria-hidden="true"></span><span class="sn">${t('arm.slot', { n: i + 1 })}</span><span class="nm">${t(open ? 'arm.empty' : 'arm.locked')}</span>`;
    lo.appendChild(s);
  }
  root.appendChild(lo);
  // (0.50) the troop mix: who comes down with each SEAF drop, picked between missions like the orbitals (it heads the SEAF tab)
  let mixRow = null;
  if (!live && opts.onMix) {
    const mx = mixRow = el('div', 'shop-mix');
    mx.appendChild(el('span', 'mx-l', esc(t('arm.mix'))));
    for (const k of MIXES) {
      const ok = mixOpen(kit, k), on = (kit.mix || 'standard') === k;
      const b = el('button', 'btn small mix' + (on ? ' on' : '') + (ok ? '' : ' shut'), `${esc(t('mix.' + k))}${ok ? '' : `<small>${esc(t('mix.needs.' + mixNeeds(k)))}</small>`}`);
      b.type = 'button'; b.dataset.mix = k; b.title = t('mix.' + k + '.b'); b.setAttribute('aria-pressed', String(on));
      if (ok && !on) b.onclick = () => opts.onMix(k); else if (!ok) b.disabled = true;
      mx.appendChild(b);
    }
    mx.appendChild(el('div', 'mx-b', esc(t('mix.' + (kit.mix || 'standard') + '.b'))));
  }
  // (0.25) your rank, and a bar to the next one: one segment a rank, the classified ones (6 to 9) in red
  if (!live && opts.done !== undefined) root.appendChild(rankBar(tier, opts.done));

  // The armory is tabbed: orbitals (and the loadout slots), the ship (gun, UAV, support), SEAF troops, and buildables. Every item
  // is in the page; only the open tab shows. A tab with something affordable in it carries a dot.
  const tabs = el('div', 'shop-tabs');
  tabs.setAttribute('role', 'tablist');
  const tabOf = (sec) => SHOP_TABS.find((x) => x.secs.includes(sec)) || SHOP_TABS[0];
  const shownTabs = SHOP_TABS.filter((tb) => items.some((it) => tb.secs.includes(it.section)));      // (0.24: the Hangar's comes with its milestone)
  if (!shownTabs.some((tb) => tb.id === shopTab)) shopTab = (shownTabs[0] || SHOP_TABS[0]).id;
  for (const tb of shownTabs) {
    const can = items.some((it) => tb.secs.includes(it.section) && it.cost !== null && !it.locked && open(it) && (coinMode ? coinOk(it) : wallet.bal >= it.due) && !later(it));
    const b = el('button', 'btn tab' + (shopTab === tb.id ? ' on' : '') + (can ? ' can' : ''), `${icon('tab.' + tb.id)}<span>${esc(t('arm.tab.' + tb.id))}</span>`);
    if (can) b.setAttribute('aria-label', `${t('arm.tab.' + tb.id)}, ${t('arm.canBuy')}`);
    b.type = 'button'; b.dataset.tab = tb.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(shopTab === tb.id));
    b.onclick = () => { shopTab = tb.id; root.querySelectorAll('.shop-tabs .tab').forEach((x) => { x.classList.toggle('on', x.dataset.tab === shopTab); x.setAttribute('aria-selected', String(x.dataset.tab === shopTab)); }); root.querySelectorAll('.tabpane').forEach((x) => x.classList.toggle('on', x.dataset.tab === shopTab)); const sc = root.querySelector('.shop-scroll'); if (sc) sc.scrollTop = 0; const tbar = root.querySelector('.shop-tabs'); if (tbar && tbar.getBoundingClientRect().top < 0) tbar.scrollIntoView({ block: 'start' }); };     // (0.53.9: a phone's page scrolled past the tabs comes back to them)
    tabs.appendChild(b);
  }
  root.appendChild(tabs);
  const body = el('div', 'shop-scroll');
  const panes = {};
  for (const tb of SHOP_TABS) { const p = el('div', 'tabpane' + (shopTab === tb.id ? ' on' : '')); p.dataset.tab = tb.id; panes[tb.id] = p; body.appendChild(p); }
  if (mixRow) (panes.seaf || panes[SHOP_TABS[0].id]).appendChild(mixRow);
  const sections = [];
  for (const it of items) { let s = sections.find((x) => x.name === it.section); if (!s) sections.push(s = { name: it.section, list: [] }); s.list.push(it); }
  for (const sec of sections) {
    if (sec.name === 'orbitals' || sec.name === 'utilities' || sec.name === 'eagles' || sec.name === 'defense') sec.list.sort((a, b) => (a.id === 'hangar' ? -2 : a.owned ? -1 : 0) - (b.id === 'hangar' ? -2 : b.owned ? -1 : 0));     // (the Hangar first, then what is owned)
    const slug = SEC_SLUG[sec.name] || sec.name, pane = panes[tabOf(sec.name).id];
    const hd = el('h3', 'shop-h sec-' + slug, esc(t('kit.sec.' + sec.name)));
    const grid = el('div', 'shop-sec'); pane.appendChild(hd); pane.appendChild(grid);
    for (const it of sec.list) {
      const inLoad = it.orb && kit.loadout.slice(0, kit.slots).includes(it.orb);
      const isNew = fresh.has(it.id) || (it.orb && fresh.has('own:' + it.orb));
      const shut = !open(it), rk = rankOf(it), black = shut && it.secret;       // (0.25) locked by rank; a classified one stays blacked out
      const card = el('div', 'item sec-' + slug + (it.owned || it.level > 0 ? ' owned' : '') + (it.cost === null ? ' maxed' : '') + (inLoad ? ' equipped' : '') + (isNew ? ' fresh' : '') + (shut ? ' ranklock' : '') + (black ? ' redacted' : ''));
      if (isNew) card.dataset.fresh = '1';
      // (0.64) a card is a tile: its picture, its name, its level and its price. A tap (or Enter) opens it across the whole row,
      // with what it does, its numbers and the other buttons; the one that was open stays open when the page is redrawn
      const key = it.orb || it.id, isOpen = shopOpen === key;
      card.dataset.id = it.id; if (isOpen) card.classList.add('open');
      const main = el('div', 'it-main'), nm = it.orb ? shortName(it.orb) : it.name, slotN = inLoad ? kit.loadout.indexOf(it.orb) + 1 : 0;
      const top = el('div', 'it-top', black
        ? `${plateIcon('tab.classified')}<div class="it-name"><span class="bars" aria-label="${esc(t('arm.redactedAria'))}">${nm.replace(/\S/g, '█')}</span></div>`
        : `${plateIcon(it.orb || it.id)}<div class="it-name"><span class="it-nm">${esc(nm)}</span>${isNew ? `<span class="newc">${esc(t('arm.new'))}</span>` : ''}${it.endless ? `<span class="pips num">${t('arm.lv', { n: it.level })}</span>` : ''}</div>`
          + (it.max > 1 && isFinite(it.max) ? `<span class="pips" role="img" aria-label="${esc(t('card.levelOf', { n: it.level, max: it.max }))}">${pips(it.level, it.max)}</span>` : '<span class="pips"></span>')
          + (inLoad ? `<span class="tagq">${esc(t('arm.slot', { n: slotN }))}</span>` : ''));
      const setOpen = (c, on) => { c.classList.toggle('open', on); const h = c.querySelector('.it-top'); if (h) h.setAttribute('aria-expanded', String(on)); };
      top.setAttribute('role', 'button'); top.tabIndex = 0; top.setAttribute('aria-expanded', String(isOpen));
      const flip = () => { const was = card.classList.contains('open'); for (const c of pane.querySelectorAll('.item.open')) setOpen(c, false); setOpen(card, !was); shopOpen = was ? null : key; if (!was) card.scrollIntoView({ block: 'nearest' }); };
      top.addEventListener('keydown', (ev) => { if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); ev.stopPropagation(); flip(); } });
      main.addEventListener('click', flip);
      main.appendChild(top);
      main.appendChild(el('div', 'it-more', black
        ? `<div class="it-blurb">${esc(t('arm.redacted'))}</div><div class="it-stat">${esc(t('arm.clearance', { n: rk, name: t('rank.' + rk), m: C.ranks.at[rk - 1] }))}</div>`
        : `${it.orb && it.name !== nm ? `<div class="it-full">${esc(it.name)}</div>` : ''}<div class="it-blurb">${esc(it.plain ?? it.blurb)}</div>${upgradeLines(it, kit)}${it.mult ? penBars(it.mult) : ''}`));
      const btns = el('div', 'it-btns');
      const b = el('button', 'btn buy');
      if (shut && it.cost !== null) { b.innerHTML = `<span class="rk">${icon('lock')}${t('arm.rankN', { n: rk })}</span><small>${esc(t('rank.' + rk))}</small>`; b.disabled = true; b.classList.add('small', 'rankb'); }     // (0.25) not your rank yet
      else if (it.cost === null) { b.textContent = t(it.locked ? 'arm.locked' : 'arm.max'); b.disabled = true; }
      else if (it.locked && it.needs) { b.innerHTML = `${t('arm.needs.' + it.needs)}<small>${t('arm.cr', { n: fmtNum(it.cost) })}</small>`; b.disabled = true; b.classList.add('small'); }     // (0.23: Eagles need the Hangar)
      else if (later(it)) { b.textContent = t('arm.between'); b.disabled = true; b.classList.add('small'); }
      else if (coinMode && !coinOk(it)) { b.innerHTML = `${t('arm.coinNo')}<small></small>`; b.disabled = true; b.classList.add('small'); }      // (0.44) no coin for the Classified ones
      else if (coinMode) {
        const cv = opts.coinVal || 0, all = cv >= it.due;      // (0.50) the coin's credits: the whole of what is left, or toward it
        b.innerHTML = `${t(all ? (it.orb || it.build ? (it.owned ? 'arm.upgrade' : 'arm.unlock') : 'arm.upgrade') : 'arm.payIn')}<small>${t(all ? 'arm.coinFree' : 'arm.coinPart', { n: fmtNum(Math.min(cv, it.due)) })}</small>`;
        b.classList.add('coinb'); b.onclick = () => opts.onBuy(it.id);
      }
      else {
        const verb = t(it.orb || it.build ? (it.owned ? 'arm.upgrade' : 'arm.unlock') : 'arm.upgrade');
        b.innerHTML = `<span class="vb">${verb} </span><small>${icon('credits')}<span class="amt">${t('arm.cr', { n: fmtNum(it.due) })}</span></small>`;
        if (wallet.bal < it.due) { b.disabled = true; b.classList.add('poor'); b.appendChild(el('span', 'short', ' ' + esc(t('arm.short', { n: fmtNum(it.due - wallet.bal) })))); }
        else b.onclick = () => opts.onBuy(it.id);
      }
      btns.appendChild(b);
      // (0.50) PAY IN: put credits toward it now; what is paid stays on it. (0.61) a "+": a credit a tap, and held it runs up,
      // faster the longer it is held; the card and the credits follow as it goes, and the page is redrawn when the hold ends
      if (!shut && it.cost !== null && !it.locked && !coinMode && !later(it) && opts.onPayStep && wallet.bal > 0) {
        const p = el('button', 'btn small pay', `<b>+</b><small>${t('arm.payIn')}</small>`);
        p.type = 'button'; p.title = t('arm.payHold'); p.setAttribute('aria-label', `${t('arm.payIn')}: ${it.orb ? shortName(it.orb) : it.name}. ${t('arm.payHold')}`);
        holdPay(p, () => Math.ceil(it.cost / 15), (n) => {
          const r = opts.onPayStep(it.id, n);
          if (r && r.ok && !r.bought) {
            const cr = root.querySelector('.shop-cr b'); if (cr) cr.textContent = fmtNum(wallet.bal);
            const paid = it.cost - r.left;
            let bar = main.querySelector('.it-paid');
            if (!bar) { bar = el('div', 'it-paid', '<i></i><span></span>'); main.appendChild(bar); }
            bar.firstChild.style.width = Math.round((paid / it.cost) * 100) + '%';
            bar.lastChild.textContent = t('arm.paid', { n: fmtNum(paid), c: fmtNum(it.cost) });
            const sm = b.querySelector('small .amt'); if (sm) sm.textContent = t('arm.cr', { n: fmtNum(r.left) });
            if (wallet.bal <= 0) r.done = true;
          }
          return r;
        }, (total, last) => opts.onPayEnd && opts.onPayEnd(it.id, total, last));
        btns.appendChild(p);
      }
      if (it.paid > 0 && it.cost !== null && !black) {
        const bar = el('div', 'it-paid', `<i style="width:${Math.round((it.paid / it.cost) * 100)}%"></i><span>${esc(t('arm.paid', { n: fmtNum(it.paid), c: fmtNum(it.cost) }))}</span>`);
        main.appendChild(bar);
      }
      if (it.owned && it.orb && (!live || (opts.liveEquip && !inLoad))) {          // (orbitals and utilities go in a loadout slot; buildables do not. 0.61: the tutorial's armory in the field puts one back in the bar)
        const q = el('button', 'btn small', t(inLoad ? 'arm.unequip' : 'arm.equip'));
        q.onclick = () => (inLoad ? opts.onUnequip(kit.loadout.indexOf(it.orb)) : opts.onEquip(it.orb));
        btns.appendChild(q);
      }
      card.appendChild(main); card.appendChild(btns); grid.appendChild(card);
    }
  }
  root.appendChild(body);
  body.scrollTop = keep;
  if (page) page.scrollTop = pageKeep;
  if (opts.focus) {        // (0.24) SHOW ME: bring the first new item into view and make the new ones pulse
    const f = body.querySelector('.tabpane.on .item.fresh');
    if (f) { body.scrollTop = Math.max(0, f.offsetTop - body.offsetTop - 12); body.querySelectorAll('.tabpane.on .item.fresh').forEach((c) => c.classList.add('pulse')); }
  }
}

// (0.26) the first of the new things, in the order the rank's prompt names them (so SHOW ME opens on the one it named first)
function firstNew(items, fresh) {
  for (const id of fresh || []) { const f = items.find((it) => it.id === id || (it.orb && 'own:' + it.orb === id)); if (f) return f; }
  return null;
}

// (0.20) The armory during a mission, in the command panel: the game runs on, and nothing scrolls. A row of the four kinds (a dot on
// those with something you can afford), then the upgrades you can buy now as small buttons (name, level, price) in pages that fit
// the panel (‹ › when there are more). What each one does is in its tip (hover, or a finger held on it).
let liveTab = 'orb', livePage = 0;
export function renderLiveArmory(root, opts) {
  const { kit, wallet } = opts;
  // (0.26) opts.any: everything open can be bought now (the tutorial has no time between missions); opts.fresh: marked NEW, and
  // opts.focus opens the tab with the first of them
  const fresh = new Set(opts.fresh || []), isNew = (it) => fresh.has(it.id) || (it.orb && fresh.has('own:' + it.orb));
  const all = shopItems(kit).filter((it) => (it.live || opts.any) && it.cost !== null && !it.locked && shownAt(it, opts.tier ?? TIER_MAX));
  // (0.47) the tutorial: a stratagem owned but out of the bar (a new one took its slot) can be put back, from the front of its tab
  if (opts.onEquip) for (const it of shopItems(kit)) if (it.orb && kit.owned[it.orb] && !kit.loadout.slice(0, kit.slots).includes(it.orb) && (it.id.startsWith('up:'))) all.unshift({ ...it, id: 'equip:' + it.orb, equip: true, cost: 0 });
  const tabOf = (it) => (SHOP_TABS.find((x) => x.secs.includes(it.section)) || SHOP_TABS[0]).id;
  if (opts.focus) { const f = firstNew(all, opts.fresh); if (f) { liveTab = tabOf(f); livePage = 0; } }
  if (!all.some((it) => tabOf(it) === liveTab)) { const f = SHOP_TABS.find((tb) => all.some((it) => tabOf(it) === tb.id)); if (f) liveTab = f.id; }
  const list = all.filter((it) => tabOf(it) === liveTab);
  const box = root.getBoundingClientRect(), z = parseFloat(getComputedStyle(document.body).getPropertyValue('--ui')) || 1;
  const touch = document.body.classList.contains('touch'), short = window.innerHeight <= 520;
  const cols = Math.max(2, Math.floor((box.width / z + 4) / (short ? 96 : 120))), rows = Math.max(1, Math.floor(((box.height / z) - (short ? 26 : 30) + 4) / (short ? 30 : 38)));
  const per = cols * rows, pages = Math.max(1, Math.ceil(list.length / per));
  livePage = Math.min(livePage, pages - 1);
  root.innerHTML = '';
  const top = el('div', 'la-top');
  for (const tb of SHOP_TABS) {
    const has = all.filter((it) => tabOf(it) === tb.id);
    if (!has.length) continue;
    const can = has.some((it) => wallet.bal >= it.cost);
    const b = el('button', 'la-tab' + (liveTab === tb.id ? ' on' : '') + (can ? ' can' : ''), `${icon('tab.' + tb.id)}${esc(t('arm.tab.' + tb.id))}`);
    b.type = 'button'; b.onclick = () => { liveTab = tb.id; livePage = 0; renderLiveArmory(root, opts); };
    top.appendChild(b);
  }
  if (pages > 1) {
    const pg = el('span', 'la-pg', `<button type="button" class="la-p" data-d="-1">‹</button><i>${livePage + 1}/${pages}</i><button type="button" class="la-p" data-d="1">›</button>`);
    pg.querySelectorAll('.la-p').forEach((b) => { b.onclick = () => { livePage = (livePage + Number(b.dataset.d) + pages) % pages; renderLiveArmory(root, opts); }; });
    top.appendChild(pg);
  }
  if (opts.note) top.appendChild(el('span', 'la-note', esc(opts.note)));
  if (opts.rank) { const rk = el('span', 'la-rank', esc(opts.rank)); rk.title = opts.rank; top.appendChild(rk); }     // (0.26) the rank, and what the next one needs
  root.appendChild(top);
  const grid = el('div', 'la-grid'); grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`; grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  if (!list.length) grid.appendChild(el('p', 'fine la-none', esc(t('arm.noneLive'))));
  for (const it of list.slice(livePage * per, livePage * per + per)) {
    const poor = !it.equip && wallet.bal < it.cost, name = it.orb ? shortName(it.orb) : it.name;
    const lv = it.max > 1 && isFinite(it.max) ? `L${it.level}→${it.level + 1}` : '';
    const b = el('button', 'la-it sec-' + (SEC_SLUG[it.section] || it.section) + (poor ? ' poor' : '') + (isNew(it) ? ' fresh' : ''), `<span class="la-n">${icon(it.orb || it.id)}${esc(name)}${isNew(it) ? `<em>${esc(t('arm.new'))}</em>` : ''}</span><span class="la-s">${it.equip ? `<b>${esc(t('arm.equip'))}</b>` : `${lv ? `<i>${lv}</i>` : ''}<b>${fmtNum(it.cost)}</b>`}</span>`);
    b.type = 'button'; b.title = `${name}: ${it.blurb}`;
    if (it.equip) b.classList.add('la-eq');
    b.onclick = () => (it.equip ? opts.onEquip(it.orb) : poor ? opts.onPoor && opts.onPoor(it) : opts.onBuy(it.id));
    if (opts.onTip) { b.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') opts.onTip(b, it, 0); }); b.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && opts.onTipLeave) opts.onTipLeave(); }); }
    if (touch && opts.onTip) { let ht = 0; b.addEventListener('pointerdown', () => { ht = setTimeout(() => opts.onTip(b, it, 3000), 450); }); b.addEventListener('pointerup', () => clearTimeout(ht)); b.addEventListener('pointerleave', () => clearTimeout(ht)); }
    grid.appendChild(b);
  }
  root.appendChild(grid);
}
// ---------------- squad names ----------------
export function buildNames(names) {
  const body = $('names-body'); body.innerHTML = '';
  body.appendChild(el('div', 'nrow nhead', `<b></b><span>${t('names.ship')}</span><span>${t('names.hd')}</span>`));
  for (let i = 0; i < 4; i++) {
    const r = el('div', 'nrow'); r.style.setProperty('--tc', TEAM_COLOR[i]);
    r.innerHTML = `<b>${LETTERS[i]}</b><input class="nship" maxlength="${MAX_NAME}" placeholder="${esc(t('names.randomShip'))}" spellcheck="false" autocomplete="off"><input class="nhd" maxlength="${MAX_NAME}" placeholder="${esc(t('names.auto', { l: LETTERS[i] }))}" spellcheck="false" autocomplete="off">`;
    r.querySelector('.nship').value = names.ships[i] || ''; r.querySelector('.nhd').value = names.hd[i] || '';
    body.appendChild(r);
  }
}
export function readNames(clean) {
  const ships = [...document.querySelectorAll('#names-body .nship')].map((i) => clean(i.value));
  const hd = [...document.querySelectorAll('#names-body .nhd')].map((i) => clean(i.value));
  return { ships, hd };
}
export function clearNames() { document.querySelectorAll('#names-body input').forEach((i) => { i.value = ''; }); }

// ---------------- debrief ----------------
const pct = (v) => `${Math.round(v * 100)}%`;
function deathList(res) {
  const d = res.deaths;
  if (!d.length) return `<div class="d-none">${esc(t('deb.none'))}</div>`;
  const rows = d.slice(0, 140).map((x) => {
    const h = x.type === 'H', col = h ? TEAM_COLOR[x.team] || '#fff' : 'var(--g-dim)';
    return `<div class="dr${h ? ' hd' : ''}"><span class="tm">${fmtTime(x.t)}</span><span class="tg" style="color:${col}">${esc(x.tag)}</span><span class="cs">${esc(x.cause)}</span>${h ? `<span class="sh">${esc(x.ship.replace(/^SES /, ''))}</span>` : ''}</div>`;
  });
  if (d.length > 140) rows.push(`<div class="d-none">${esc(t('deb.more', { n: d.length - 140 }))}</div>`);
  return rows.join('');
}
// (0.53.12) the Super Destroyer each group flew from, and how many of its Helldivers were lost
function shipLine(res) {
  const tms = (res.teams || []).filter((tm) => tm.ship);
  if (!tms.length) return '';
  return `<br><span class="d-ships">${esc(t('deb.x.ships'))} ` + tms.map((tm, i) => `<b style="color:${TEAM_COLOR[i] || '#fff'}">${esc(tm.letter)}</b> ${esc(tm.ship)}`
    + (tm.deaths ? ` <small>(${esc(t('deb.x.shipLost', { n: tm.deaths }))})</small>` : '')).join(' · ') + '</span>';
}
export function fillDebrief(info, res, session, block = '', startCr = null) {
  $('d-op').textContent = info.chapter ? info.op : `${info.op} · ${t('hud.mission')} ${session && session.missions ? session.missions.length : 1}`;     // (0.37: the operation, and which mission of it)
  const o = $('d-outcome'); o.textContent = t('out.' + res.outcome); o.className = res.outcome;
  $('d-why').textContent = t('deb.why.' + res.outcome);
  const b = res.breakdown, s = res.stats;
  const objNames = res.objectives.map((q) => (q.done ? OBJ_NAME[q.type] : t('obj.failed', { name: OBJ_NAME[q.type] }))).join(', ');
  const rows = [
    [t('deb.r.kills', { n: s.killsPlayer }), b.kills],
    [t('deb.r.allyKills', { n: s.killsAlly }), b.allyKills],
    [t('deb.r.objective', { names: objNames }), b.objective],
    [t('deb.r.time'), b.timeBonus],
    [t('deb.r.bases', { n: res.bases, t: res.baseTotal }), b.bases],
    [t('deb.r.pois', { n: res.pois, t: res.poiTotal }), b.pois],
    [t('deb.r.sides', { n: res.sides || 0, t: res.sideTotal || 0 }), b.sides || 0],
    [t('deb.r.clear'), b.clear || 0],
    [t('deb.r.breaches', { n: res.breaches }), b.breaches],
    [t('deb.r.drops', { n: s.dropsDown || 0 }), b.drops || 0],
    [t('deb.r.civ', { a: res.civSaved, b: res.civLost }), b.civ || 0],
    [t('deb.r.boss', { a: s.bossKills || 0, b: s.bosses || 0 }), b.boss || 0],
    [t('deb.r.extraction'), b.extraction],
    [t('deb.r.lives', { n: res.livesLeft }), b.lives],
    [t('deb.r.survivors', { a: res.survivorsH, b: res.survivorsS }), b.survivor],
    [t('deb.r.lost', { n: s.lostH }), b.deaths],
    [t('deb.r.wipes', { n: s.wipes }), b.wipes],
    [t('deb.r.ff', { n: s.ff }), b.ff],
    [t('deb.r.diff', { n: res.difficulty || LEVELS, name: t(...levelName(res.difficulty || LEVELS)), x: (res.reward || 1).toFixed(2) }), (res.score || 0) - (res.base ?? res.score ?? 0)],
  ].filter(([, v]) => v !== 0);
  if (!rows.length) rows.push([t('deb.r.nothing'), 0]);
  const tbl = (r) => r.map(([k, v, cls]) => `<tr${cls ? ` class="${cls}"` : ''}><td>${esc(k)}</td><td class="${v < 0 ? 'neg' : ''}">${v < 0 ? '-' : ''}${fmtNum(Math.abs(v))}</td></tr>`).join('');
  $('d-table').innerHTML = tbl(rows);
  const c = res.credits;
  $('d-credits').innerHTML = tbl([
    [t('deb.c.kills'), c.kills], [t('deb.c.bases'), c.bases], [t('deb.c.pois'), c.pois], [t('deb.c.sides'), c.sides || 0], [t('deb.r.clear'), c.clear || 0], [t('deb.c.breaches'), c.breaches],
    [t('deb.c.drops'), c.drops || 0], [t('deb.c.civ'), c.civ || 0], [t('deb.c.boss'), c.boss || 0], [t('deb.c.site'), c.site || 0], [t('deb.c.objective'), c.objective], [t('deb.c.extraction'), c.extraction],
    [res.opBonus > 1 ? t('deb.c.earnedB', { x: res.opBonus.toFixed(1) }) : t('deb.c.earned'), c.total, 'sum'], [t('deb.c.spent'), -c.spent], [t(res.leftS ? 'deb.c.seafLivesLeft' : 'deb.c.seafLives', { n: c.seafLost || 0, k: res.leftS || 0 }), -(c.seafLives || 0)], [t('deb.c.balance'), c.balance, 'sum', true],
  ].filter(([, v, , keep]) => v !== 0 || keep));
  $('d-deaths').innerHTML = deathList(res);
  const top = Object.entries(s.stratBy).sort((a, q) => q[1] - a[1]).slice(0, 3).map(([id, n]) => `${STRATS[id].name} x${n}`).join(', ');
  $('d-extra').innerHTML = `${esc(t(res.objDone ? (res.extracted ? 'deb.x.extracted' : 'deb.x.noExtract') : 'deb.x.noObj'))}<br>`
    + esc(t('deb.x.share', { a: pct(res.share.player), b: pct(res.share.squad), c: pct(res.share.strat) }))
    + (s.stratCalls ? `<br>${esc(t('deb.x.calls', { n: s.stratCalls, top: top ? ` (${top})` : '', u: s.uavs, o: s.orbCalls }))}` : '')
    + shipLine(res);
  // (0.51) the score is the credits earned: the mission's, and the operation's so far
  $('d-mscore').textContent = fmtNum(c.total);
  $('d-sscore').textContent = fmtNum(session.score);
  $('d-diff').textContent = t('deb.diffPay', { n: res.difficulty || LEVELS, name: t(...levelName(res.difficulty || LEVELS)), x: ((res.reward || 1) * (res.bumpPay || 1)).toFixed(2) });
  const win = carriesOn(res.outcome);
  $('btn-continue').textContent = t(win ? 'deb.next' : 'deb.report');
  $('btn-end-d').classList.toggle('hidden', !win);
  // RETRY MISSION: the same map from the start, credits back to what they were at the drop.
  $('btn-retry').textContent = t('deb.retry');
  $('d-retry-note').textContent = startCr === null ? '' : t(win ? 'deb.retryNoteWin' : 'deb.retryNoteFail', { n: fmtNum(startCr) });
  $('d-retry-note').dataset.cr = startCr === null ? '' : fmtNum(startCr);
  armRetry(false);
  // The session so far, ready to paste, without ending the session.
  const ta = $('d-text'); ta.value = block; ta.rows = Math.min(15, block.split('\n').length);
  $('d-msg').textContent = '';
}
// (0.44) END OPERATION: what ending pays under it (an SESF coin), and TAP AGAIN TO END after the first tap.
export function endBtn(b, armed, sub) {
  if (!b) return;
  b.classList.add('endop'); b.classList.toggle('armed', !!armed);
  b.innerHTML = `${esc(t(armed ? 'end.confirm' : 'ui.endSession'))}${sub ? `<small>${esc(sub)}</small>` : ''}`;
}
// The first tap on RETRY MISSION says what it does; the second does it.
export function armRetry(on) {
  const b = $('btn-retry');
  b.classList.toggle('armed', !!on);
  b.textContent = t(on ? 'deb.retryConfirm' : 'deb.retry');
  $('d-retry-note').classList.toggle('warn', !!on);
}

// ---------------- final ----------------
export function fillFinal(session, fin, block, coin = null) {
  const tt = sessionTotals(session);
  $('f-score').textContent = fmtNum(session.score);
  $('f-eyebrow').textContent = session.op ? t('fin.eyebrowOp', { op: session.op }) : t('fin.eyebrow');     // (0.37: the operation's name)
  $('f-local').textContent = fin.isBest ? t('fin.best') : fin.bestBefore ? t('fin.bestWas', { n: fmtNum(Math.max(fin.bestBefore, session.score)) }) : '';
  // (0.44) the SESF coin this ending paid (or why it paid none)
  $('f-coin').classList.toggle('hidden', !coin);
  if (coin) $('f-coin').innerHTML = `<i class="coin" aria-hidden="true"></i><span>${esc(coin.got ? t('fin.coin', { n: coin.n, v: fmtNum(coin.v || 0) }) : t('fin.coin.' + coin.why, { n: coin.n }))}</span>`;
  const dl = session.difficulty || LEVELS, top = levelReached(session);
  $('f-diff').textContent = t('fin.diff', { n: dl, name: t(...levelName(dl)).toUpperCase() }) + (top > dl ? ' · ' + t('fin.reached', { n: top, name: t(...levelName(top)).toUpperCase() }) : '');
  $('f-totals').textContent = t('fin.totals', { e: fmtNum(tt.earned), s: fmtNum(tt.spent), k: fmtNum(tt.kills), h: tt.lostH, f: tt.lostS });
  $('f-table').innerHTML = session.missions.map((m, i) => {
    const boss = m.boss ? t('fin.boss', { name: bossName(m.boss), fate: t(m.boss.killed ? 'fin.killed' : 'fin.escaped') }) : '';
    const name = m.op && m.op !== session.op ? m.op.replace(/^Operation\s+/i, '') : t('hud.mission') + ' ' + (i + 1);     // (0.37: one operation; its missions by number)
    return `<tr><td>${i + 1}. ${esc(name)}<br><small style="color:var(--g-dim)">${esc(t('fin.row', { fac: FACTIONS[m.faction].name, biome: BIOMES[m.biome].name, out: t('out.' + m.outcome), kills: fmtNum(m.kills || 0) }) + boss)}</small></td><td>${fmtNum(m.score)}</td></tr>`;
  }).join('') || `<tr><td>${esc(t('fin.none'))}</td><td>0</td></tr>`;
  $('f-text').value = block; $('f-text').rows = Math.min(14, block.split('\n').length);
  $('f-msg').textContent = '';
  $('btn-share').classList.toggle('hidden', !navigator.share);
  $('btn-post').classList.toggle('hidden', !C.share.channelUrl);
  $('btn-post').textContent = t('fin.post');
}
// A recorded super heavy: its name in the current language (older saves only have the English name).
const bossName = (b) => (b.id || b.fac ? t('boss.' + (b.id || b.fac)) : b.name || t('boss.generic'));

// The version, on the title screen and under every mission's result and the final screen.
export function fillVersion() { for (const id of ['ver-t', 'ver-d', 'ver-f']) $(id).textContent = t('ui.ver', { v: C.share.version }); }

export function setupBest() {
  let best = 0;
  try { best = (JSON.parse(localStorage.getItem('ofs.history') || '[]')[0] || {}).score || 0; } catch { best = 0; }
  $('best').textContent = best ? t('title.best', { n: fmtNum(best) }) : '';
}


// ---------------- settings ----------------
export function buildSettings(settings, onChange) {
  const body = $('settings-body');
  body.innerHTML = '';
  const row = (label, hint, control) => {
    const r = el('div', 'set-row');
    const l = el('div', '', `${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}`);
    r.appendChild(l); r.appendChild(control); body.appendChild(r);
  };
  const toggle = (key) => {
    const b = el('button', 'btn tog');
    const paint = () => { b.textContent = t(settings[key] ? 'set.on' : 'set.off'); b.classList.toggle('on', !!settings[key]); };
    b.onclick = () => { settings[key] = !settings[key]; paint(); onChange(key); }; paint(); return b;
  };
  const select = (key, opts) => {
    const s = el('select');
    for (const [v, label] of opts) { const o = el('option'); o.value = v; o.textContent = label; s.appendChild(o); }
    s.value = String(settings[key]); s.onchange = () => { settings[key] = key === 'uiScale' || key === 'mini' ? Number(s.value) : s.value; onChange(key); }; return s;
  };
  const range = (key, min, max, step) => {
    const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = settings[key]; r.dataset.k = key;
    if (max !== 1) { r.oninput = () => { settings[key] = Number(r.value); onChange(key); }; return r; }
    // (0.29) a volume: the slider and its value in per cent beside it
    const w = el('span', 'set-vol'), v = el('b', ''); const paint = () => { v.textContent = `${Math.round(Number(r.value) * 100)}%`; };
    r.oninput = () => { settings[key] = Number(r.value); paint(); onChange(key); }; paint(); w.append(r, v); return w;
  };
  // (0.29) in sections: the game, audio, display and controls
  const sec = (key) => { body.appendChild(el('h3', 'set-sec', esc(t(key)))); };
  sec('set.sec.game');
  row(t('set.lang'), t('set.langHint'), select('lang', Object.entries(LANGS).map(([k, v]) => [k, v.name])));
  row(t('set.enemy'), t('set.enemyHint'), select('enemy', ENEMIES.map((e) => [e, t('enemy.' + e)])));
  row(t('set.feed'), t('set.feedHint'), toggle('feed'));     // (0.43)
  sec('set.sec.audio');
  row(t('set.volume'), t('set.volumeHint'), range('volume', 0, 1, 0.05));
  if (C.musicOn) row(t('set.music'), t('set.musicHint'), range('music', 0, 1, 0.05));
  if (C.musicOn) row(t('set.style'), t('set.styleHint'), select('musicStyle', [['dynamic', t('set.st.dynamic')], ['ambient', t('set.st.ambient')], ['off', t('set.st.off')]]));
  row(t('set.sfx'), t('set.sfxHint'), range('sfx', 0, 1, 0.05));
  row(t('set.mute'), t('set.muteHint'), toggle('muted'));
  sec('set.sec.display');
  row(t('set.layout'), t('set.layoutHint'), select('layout', [['auto', t('set.lay.auto')], ['phone', t('set.lay.phone')], ['tab', t('set.lay.tab')], ['desk', t('set.lay.desk')]]));
  row(t('set.ui'), t('set.uiHint'), select('uiScale', [['0.8', '80%'], ['0.9', '90%'], ['1', '100%'], ['1.15', '115%'], ['1.3', '130%']]));
  row(t('set.mini'), t('set.miniHint'), select('mini', [['1', '1×'], ['1.5', '1.5×'], ['2', '2×'], ['2.5', '2.5×']]));
  row(t('set.thermal'), t('set.thermalHint'), select('polarity', [['white', t('set.white')], ['black', t('set.black')]]));
  row(t('set.relief'), t('set.reliefHint'), toggle('relief'));
  row(t('set.gfx'), t('set.gfxHint'), select('quality', [['auto', t('set.auto')], ['high', t('set.high')], ['low', t('set.low')]]));
  row(t('set.fps'), t('set.fpsHint'), select('fps', [['auto', t('set.fpsAuto')], ['30', '30'], ['60', '60'], ['144', '144'], ['max', t('set.fpsMax')]]));     // (0.42)
  row(t('set.light'), t('set.lightHint'), toggle('lighting'));
  row(t('set.bubbles'), t('set.bubblesHint'), toggle('bubbles'));
  row(t('set.cards'), t('set.cardsHint'), select('cards', [['side', t('set.on')], ['off', t('set.off')]]));
  row(t('set.flash'), t('set.flashHint'), toggle('reduceFlash'));
  row(t('set.color'), t('set.colorHint'), toggle('colorblind'));
  row(t('set.names'), t('set.namesHint'), toggle('showNames'));     // (0.54)
  row(t('set.blasts'), t('set.blastsHint'), toggle('showBlasts'));     // (0.58)
  row(t('set.relief3d'), t('set.relief3dHint'), select('relief3d', [['auto', t('set.auto')], ['on', t('set.on')], ['off', t('set.off')]]));     // (0.61.2)
  row(t('set.debug'), t('set.debugHint'), toggle('debug'));     // (0.62.3)
  sec('set.sec.controls');
  row(t('set.lefty'), t('set.leftyHint'), toggle('lefty'));
  row(t('set.touch'), '', range('touchSens', 0.5, 2, 0.1));
}
// The enemy picker on the title screen (0.18): random (the default) or one faction for every mission.
export const ENEMIES = ['random', 'bugs', 'bots', 'squids'];
export function buildEnemy(cur, onPick) {
  const box = $('enemy-row'); if (!box) return;
  box.innerHTML = '';
  for (const e of ENEMIES) {
    const b = el('button', 'btn el el-' + e + (e === cur ? ' on' : ''), esc(t('enemy.' + e)));
    b.type = 'button'; b.dataset.e = e; b.setAttribute('aria-pressed', String(e === cur));
    b.onclick = () => onPick(e);
    box.appendChild(b);
  }
  $('enemy-note').textContent = t('enemy.note');
}
// (0.19) The end of the tutorial: Mars is glassed. How long the base held, how many got off Mars, and what it cost.
// (0.28) the command radio's log: the briefing, the mission and the debrief, each under its heading; a line is the speaker's tag in
// their colour, then what they said (the tutorial's narration has no speaker; chatter is a little dimmer)
function fillRadioBox(box, log) {
  const items = (log && log.items) || [];
  if (!items.length) { box.innerHTML = `<p class="rl-none">${esc(t('radio.none'))}</p>`; return; }
  let h = '', part = '';
  for (const it of items) {
    if (it.part !== part) { part = it.part; h += `<h4 class="rl-sec">${esc(t(part === 'brief' ? 'radio.brief' : part === 'debrief' ? 'radio.debrief' : 'radio.mission'))}</h4>`; }
    h += `<p class="rl-l${it.flavor ? ' fl' : ''}${it.narr ? ' nr' : ''}${it.tone ? ' t-' + esc(it.tone) : ''}"${it.col ? ` style="--cc:${esc(it.col)}"` : ''}>${it.tag ? `<b title="${esc(it.unit || '')}">${esc(it.tag)}</b>` : ''}<span>${esc(it.text)}</span></p>`;
  }
  box.innerHTML = h;
}
export function fillRadio(log) { const box = $('radio-body'); fillRadioBox(box, log); requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; }); }
export function radioBtn(id, on) { $(id).classList.toggle('hidden', !on); }

export function fillGlass(res, block = '') {
  const L = res.lastStand || { lifted: 0, held: 0, fallen: false, pop: 0 }, s = res.stats || {};
  const mm = Math.floor((L.held || 0) / 60), ss = String((L.held || 0) % 60).padStart(2, '0');
  $('g-title').textContent = t(res.outcome === 'retired' ? 'glass.titleLeft' : 'glass.title');
  $('g-lede').textContent = t(res.outcome === 'retired' ? 'glass.ledeLeft' : 'glass.lede', { saved: res.civSaved || 0, lifts: L.lifted || 0, t: `${mm}:${ss}` });
  const rows = [
    [t('glass.r.saved'), `${res.civSaved || 0} / ${L.pop || 0}`],
    [t('glass.r.lifts'), String(L.lifted || 0)],
    [t('glass.r.held'), `${mm}:${ss}`],
    [t('glass.r.kills'), fmtNum(res.kills || 0)],
    [t('glass.r.lost'), `${s.lostH || 0} · ${s.lostS || 0}`],
    [t('glass.r.civLost'), String(res.civLost || 0)],
  ];
  $('g-table').innerHTML = rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
  const ta = $('g-text'); ta.value = block; ta.rows = Math.min(9, block.split('\n').length); $('g-msg').textContent = '';     // (0.27) the after action report
}

// The difficulty picker of NEW OPERATION: the levels, the chosen one's name, and what it does. climb: (0.64) whether RISING
// DIFFICULTY is on, and onClimb its button.
export function buildDiff(cur, climb, onPick, onClimb) {
  const box = $('diff-row'); box.innerHTML = '';
  for (let d = 1; d <= PICK; d++) {
    const nm = t(...levelName(d)), b = el('button', 'btn dl' + (d === cur ? ' on' : '') + (d >= 9 ? ' hot' : ''), String(d));
    b.type = 'button'; b.title = nm; b.setAttribute('aria-pressed', String(d === cur));
    b.setAttribute('aria-label', `${d} ${nm}`);
    b.onclick = () => onPick(d);
    box.appendChild(b);
  }
  $('diff-name').textContent = `${cur} · ${t(...levelName(cur)).toUpperCase()}`;
  const f = levelFactors(cur), pay = f.reward.toFixed(2);
  let note = cur >= PICK ? t('title.diffMax', { pay }) : t('title.diffNote', { spawn: Math.round(f.spawn * 100), heavy: Math.round(f.heavy * 100), pay });
  note += ' ' + t(climb ? 'lock.climbs' : 'lock.stay');
  if (advanceAt(cur)) note += ' ' + t('lock.advance', { cr: fmtNum(advanceAt(cur)) });
  const c = $('btn-climb');
  c.classList.toggle('on', !!climb); c.setAttribute('aria-pressed', String(!!climb)); c.onclick = onClimb;
  c.innerHTML = `<span>${esc(t('title.climb'))}</span> <b>${esc(t(climb ? 'title.on' : 'title.off'))}</b>`;
  $('diff-note').textContent = note;
}

// (0.37) NEW OPERATION: what QUICK PLAY and a campaign chapter ask before they start (callsign, squad names, the starting level,
// for QUICK PLAY the enemy, and how an operation works); the tutorial only asks the callsign. mode: 'quick', 'camp' or 'tut';
// o: { level, chapter (the campaign's), from (a checkpoint: the chapter cleared it carries on from), replaces (a saved run goes) }
export function fillLock(mode, o = {}) {
  const lives = C.helldivers.lives, tut = mode === 'tut', camp = mode === 'camp', level = o.level || 3;
  $('lock-eyebrow').textContent = t(tut ? 'lock.eyebrowTut' : camp ? 'lock.eyebrowCamp' : 'lock.eyebrowQuick');
  $('lock-h').textContent = t(tut ? 'title.tutName' : 'lock.title');
  let sub = '';
  if (tut) sub = t('lock.subTut');
  else if (camp && o.chapter) sub = t('lock.subCamp', { n: o.chapter.n, name: t(`cp.${STORY.id}.c${o.chapter.n}`) }) + (o.from ? ' ' + t('lock.subFrom', { n: o.from }) : '');
  else sub = t('lock.subQuick');
  if (o.replaces) sub += ' ' + t(camp ? 'lock.replacesCamp' : 'lock.replaces');
  $('lock-sub').textContent = sub;
  $('diff').classList.toggle('hidden', tut);
  $('enemy').classList.toggle('hidden', tut || camp);
  $('lock-op').classList.toggle('hidden', tut || camp);     // (0.45) the campaign's operation has its name
  $('lock-run').classList.toggle('hidden', tut);
  $('lock-rules').innerHTML = ['lock.r0', 'lock.r1', 'lock.r2', 'lock.r3', 'lock.r4', 'lock.r5'].map((k) => `<li>${esc(t(k, { n: lives }))}</li>`).join('');
  $('btn-lock').textContent = tut ? t('lock.goTut') : t('lock.go', { n: level });
  $('s-lock').classList.toggle('hot', !tut && level >= 9);
  $('s-lock').dataset.mode = mode;
}

// The field manual: everything the gunner can do, and the tips, by section (lists in the language tables).
const TC_TABS = { units: 'tac.tUnitsH', build: 'tac.title', armory: 'tac.tArmH' };     // (0.20: the command panel's contexts)
export const MANUAL = ['you', 'seaf', 'build', 'hd', 'enemy', 'armory', 'session'];
export function fillManual() {
  const body = $('manual-body');
  body.innerHTML = MANUAL.map((k) => `<section class="man-sec"><h3>${esc(t('man.h.' + k))}</h3><ul>${tl('man.l.' + k).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`).join('');
  body.scrollTop = 0;
}

// The language buttons on the title screen.
export function buildLangs(cur, onPick) {
  const box = $('langs'); box.innerHTML = '';
  for (const [k, v] of Object.entries(LANGS)) {
    const b = el('button', 'btn lang' + (k === cur ? ' on' : ''), esc(v.name));
    b.type = 'button'; b.lang = k; b.setAttribute('aria-pressed', String(k === cur));
    b.onclick = () => onPick(k);
    box.appendChild(b);
  }
}

// ---------------- info cards and the mission info panel ----------------
const row = (k, v) => `<div class="ic-row"><span>${k}</span><b>${v}</b></div>`;
const pctS = (v) => `${Math.round(v * 100)}%`;

// What a weapon slot does, with its real numbers at its current level.
// (0.58) a weapon's penetration in short: the class it beats, and its damage against light / medium / heavy armour
function penShort(mult) { const p = penOf(mult); return p ? `${t('pen.' + p.lvl)} · ${pctS(p.l)}/${pctS(p.m)}/${pctS(p.h)}` : ''; }
export function weaponInfo(m, i) {
  const s = m.player.slots[i];
  if (!s || s.type === 'empty') return '';
  const K = C.combat.crit, M = (n) => t('card.m', { n }), S = (n) => t('card.s', { n }), f0 = (v) => v.toFixed(0);
  if (s.type === 'uav') {
    const u = uavStats(m.kit.uav), lv = Math.min(C.radar.every.length, m.kit.uav);
    return `<div class="ic-h">${t('hud.w.uav')} <i>${t('card.level', { n: m.kit.uav })}</i></div>` + row(t('card.uav.circle'), M(u.r)) + row(t('card.uav.lasts'), S(u.sec)) + row(t('card.recharge'), S(u.cd))
      + row(t('card.uav.radar'), t('card.every', { n: C.radar.every[lv - 1] })) + `<div class="ic-b">${esc(t('card.uav.b'))}</div>`;
  }
  if (s.type === 'gun') {
    const g = gunStats(m.kit), lv = m.kit.gun;
    return `<div class="ic-h">${t('hud.w.gun')} <i>${t('card.gun.h', { a: lv.dmg, b: lv.ammo, c: lv.regen, d: lv.spread })}</i></div>`
      + row(t('card.dmg'), t('card.gun.dmgV', { d: g.dmg.toFixed(1), r: C.gun.rps })) + row(t('card.gun.mag'), t('card.gun.magV', { n: Math.round(g.ammo), r: g.regen.toFixed(1) }))
      + row(t('card.gun.spread'), t('card.gun.spreadV', { a: g.spread.toFixed(1), b: (g.spread + g.bloom).toFixed(1) })) + row(t('card.crit'), t('card.critV', { p: pctS(K.gun), m: K.mul }))
      + row(t('card.pen'), esc(penShort(GUN_PEN(m.kit))))
      + `<div class="ic-b">${esc(t('card.gun.b'))}</div>`;
  }
  if (s.type === 'arty') {
    const a = slotStats(m, i), n = (m.arty || []).length;
    return `<div class="ic-h">${t('hud.w.arty')} <i>${t('card.level', { n: Math.max(1, (m.kit.build || {}).arty || 0) })}</i></div>` + row(t('card.dmg'), fmtNum(a.dmg)) + row(t('card.blast'), M(a.r))
      + row(t('card.range'), t('tip.wholeMap')) + row(t('card.impact'), S(a.delay)) + row(t('card.recharge'), S(a.cd)) + row(t('card.guns'), String(n)) + row(t('card.rounds'), `${s.ammo || 0}/${s.max || n}`)
      + `<div class="ic-b">${esc(t('card.arty.b'))}</div>`;
  }
  if (s.type === 'nuke') {
    const N = C.objective.nuke;
    return `<div class="ic-h">${t('card.nuke.h')}</div>` + row(t('card.blast'), M(N.blastR)) + row(t('card.dmg'), fmtNum(N.blastDmg)) + row(t('card.impact'), t('card.nuke.impactV', { n: N.delaySec }))
      + `<div class="ic-b">${esc(t(m.nukeReady() ? 'card.nuke.armed' : 'card.nuke.locked'))}</div>`;
  }
  const st = orbStats(s.id, s.level), cd = Math.round(st.cd);
  let h = `<div class="ic-h">${esc(shortName(s.id)).toUpperCase()} <i>${t('card.levelOf', { n: s.level, max: C.orbital.maxLevel })}</i></div>`;
  const gn = gearNums(st);
  if (gn) {                          // (0.64) something for the Helldivers
    h += gn.map(([, k, v]) => row(t('st.l.' + k), v)).join('');
    const mu = st.sw && !st.sw.gas ? st.sw.mult : null; if (mu) h += row(t('card.pen'), esc(penShort(mu))) + row(t('card.vs'), `${pctS(mu.H)} / ${pctS(mu.B)}`);
    if (isGear(st)) h += row(t('card.gearFor'), t('card.gearForV'));
    return h + row(t('card.recharge'), S(cd)) + `<div class="ic-b">${esc(isGear(st) ? t('card.gear.b', { b: st.blurb }) : st.blurb)}</div>`;
  }
  if (st.k === 'util') {             // a utility: what it does for the squad
    if (st.util === 'med' || st.util === 'cheer') h += row(t('card.heals'), t('card.healsV', { p: Math.round(st.heal * 100) })) + row(t('card.area'), M(f0(st.r)));
    else if (st.util === 'smoke') h += row(t('card.smoke'), t('card.smokeV', { r: f0(st.zone.r), s: f0(st.zone.sec) })) + row(t('card.smokeFire'), t('card.smokeMiss'));
    else if (st.util === 'shield') h += row(t('card.dome'), M(f0(st.r))) + row(t('card.soaks'), t('card.soaksV', { n: fmtNum(st.shield) })) + row(t('card.lasts'), S(f0(st.life)));
    h += row(t('card.arrives'), S(st.delay)) + row(t('card.recharge'), S(cd));
    return h + `<div class="ic-b">${esc(t('card.util.b', { b: st.blurb }))}</div>`;
  }
  if (st.k === 'beam') h += row(t('card.beam'), t('card.beamV', { d: Math.round(st.beam.dps), s: f0(st.beam.dur) })) + row(t('card.steer'), t('card.steerV', { n: st.beam.leash }));
  else if (st.k === 'zone') h += row(t('card.field'), t('card.smokeV', { r: f0(st.zone.r), s: f0(st.zone.sec) }));
  else {
    h += row(t('card.dmg'), st.n > 1 ? t('card.shells', { d: Math.round(st.dmg), n: st.n }) : String(Math.round(st.dmg))) + row(t('card.blast'), M(f0(st.splash)) + (st.len ? t('card.spread', { n: st.len }) : ''));
    if (st.zone) h += row(t('card.then'), t('card.thenV', { kind: t('card.zone.' + st.zone.kind), r: f0(st.zone.r), s: f0(st.zone.sec) }));
    h += row(t('card.pen'), esc(penShort(st.mult))) + row(t('card.vs'), `${pctS(st.mult.H)} / ${pctS(st.mult.B)}`);     // (0.58: penetration)
  }
  h += row(t('card.impact'), S(st.delay)) + row(t('card.recharge'), S(cd)) + row(t('card.crit'), t('card.critV', { p: pctS(K.player), m: K.mul }));
  if (s.uses !== Infinity) h += row(t('card.uses'), String(s.uses));
  return h + `<div class="ic-b">${esc(t('card.orb.b', { b: st.blurb }))}</div>`;
}

// What a SEAF squad (or all of them) is made of and doing.
// A buildable, for the tactical menu's hover card: what it does, its cost and build time at the armory level.
export function buildInfo(m, what) {
  const lvl = buildLevel(m.kit, what), B = { ...buildStats(what, Math.max(1, lvl)), cost: m.buildPrice(what, Math.max(1, lvl)) };     // (the price now, 0.62.13)
  let h = `<div class="ic-h">${esc(t('build.' + what).toUpperCase())}${!noLvl(what) ? ` <i>${lvl ? t('card.level', { n: lvl }) : t('hud.b.locked')}</i>` : ''}</div>`;
  h += row(t('card.cost'), B.cost ? `${B.cost} CR` : t('hud.b.freeShort')) + row(t('card.buildTime'), `${B.sec} S`);
  if (B.hp) h += row(t('sel.hp'), String(B.hp));
  if (B.cap) h += row(t('sel.crew'), String(B.cap));
  return h + `<div class="ic-b">${esc(t('sel.' + what))}</div>`;
}
export function squadInfo(m, i) {
  const list = i >= 0 ? m.seafAlive.filter((a) => a.sq === i) : m.seafAlive;
  const roles = {}; for (const a of list) roles[a.role] = (roles[a.role] || 0) + 1;
  const q = i >= 0 ? m.seaf.squads[i] : null;
  let h = `<div class="ic-h">${i >= 0 ? t('card.sq', { n: i + 1 }) : t('card.sqAll')} <i>${t('card.troopers', { n: list.length })}</i></div>`;
  h += Object.entries(roles).map(([r, n]) => row(t('card.role.' + r), n)).join('') || row(t('card.trooperRow'), t('card.noneYet'));
  if (q && q.n) h += row(t('card.order'), t('card.ord.' + q.order.kind));
  return h + `<div class="ic-b">${esc(t(i >= 0 ? 'card.sq.b' : 'card.sqAll.b'))}</div>`;
}

// What one of the Helldivers' stratagems is, who calls it and when it is ready.
export function stratInfo(m, id) {
  const g = m.strat.groups[id]; if (!g) return '';
  const d = g.def, tm = m.teams[g.team], left = Math.max(0, g.readyAt - m.t);
  let h = `<div class="ic-h">${esc(d.name).toUpperCase()} <i>${t('cat.' + d.cat)}</i></div>`;
  h += row(t('card.calledBy'), d.shared ? t('card.anyHd') : `${tm.letter} ${esc(m.slotTag(tm))}`)
    + row(t('card.state'), stratOnline(m, id) ? (left > 0 ? t('card.recharging', { n: Math.ceil(left) }) : t('card.ready')) : t('card.offline'));
  h += row(t('card.recharge'), t('card.s', { n: d.cd }));
  if (d.anti) h += row(t('card.anti'), t('card.yes'));
  return h + `<div class="ic-b">${esc(t('card.strat.b', { b: d.blurb }))}</div>`;
}

// ---- the one-line tips (the full cards above are behind ⓘ): a name, the numbers that matter, and its state
const tl1 = (name, lvl, parts, state, bad) => `<b>${esc(name)}</b>${lvl ? ` <i>${esc(lvl)}</i>` : ''}${parts.filter(Boolean).map((x) => ` <span>· ${esc(x)}</span>`).join('')}${state ? ` <em${bad ? ' class="bad"' : ''}>${esc(state)}</em>` : ''}`;
const BAD = /^(NO |SPENT|LOCKED|RELOAD|OUT)/;
export function weaponShort(m, i, state = '') {
  const s = m.player.slots[i];
  if (!s || s.type === 'empty') return '';
  const bad = BAD.test(state) || /\d+S$/.test(state);
  if (s.type === 'uav') { const u = uavStats(m.kit.uav); return tl1(t('hud.w.uav'), `L${m.kit.uav}`, [t('st.k.m', { n: u.r }), t('tip.lasts', { n: u.sec })], state, bad); }
  if (s.type === 'gun') {
    const g = gunStats(m.kit), G = m.player.gun;
    return tl1(t('hud.w.gun'), '', [t('tip.dmg', { n: g.dmg.toFixed(0) }) + ' ' + t('tip.perSec', { n: C.gun.rps }), t('tip.rounds', { a: Math.floor(G.ammo), b: Math.round(g.ammo) })], G.dry ? state : '', bad);
  }
  if (s.type === 'arty') { const a = slotStats(m, i); return tl1(t('hud.w.arty'), '', [t('tip.dmg', { n: fmtNum(a.dmg) }), t('tip.blast', { n: Math.round(a.r) }), t('tip.wholeMap')], state, bad); }
  if (s.type === 'nuke') return tl1(t('card.nuke.h'), '', [t('tip.blast', { n: C.objective.nuke.blastR })], state, bad);
  const st = orbStats(s.id, s.level), f0 = (v) => Math.round(v);
  let parts;
  const gn = gearNums(st);
  if (gn) parts = gn.slice(0, 2).map(([, k, v]) => gearTip(st, k, v));     // (0.64)
  else if (st.k === 'util') {
    parts = st.util === 'med' || st.util === 'cheer' ? [t('tip.heals', { p: Math.round(st.heal * 100) }), t('st.k.m', { n: f0(st.r) })]
      : st.util === 'smoke' ? [t('st.k.m', { n: f0(st.zone.r) }), t('tip.lasts', { n: f0(st.zone.sec) })]
      : [t('tip.soaks', { n: fmtNum(st.shield) }), t('tip.lasts', { n: f0(st.life) })];
  } else if (st.k === 'beam') parts = [t('tip.dps', { n: Math.round(st.beam.dps) }), t('tip.lasts', { n: f0(st.beam.dur) })];
  else if (st.k === 'zone') parts = [t('st.k.m', { n: f0(st.zone.r) }), t('tip.lasts', { n: f0(st.zone.sec) })];
  else parts = [t('tip.dmg', { n: st.n > 1 ? `${Math.round(st.dmg)}×${st.n}` : Math.round(st.dmg) }), t('tip.blast', { n: f0(st.splash) })];
  return tl1(shortName(s.id), `L${s.level}`, parts, state, bad);
}
export function buildShort(m, what) {
  const lvl = buildLevel(m.kit, what), B = { ...buildStats(what, Math.max(1, lvl)), cost: m.buildPrice(what, Math.max(1, lvl)) };     // (the price now, 0.62.13)
  if (!lvl) return tl1(t('build.' + what), '', [], t('hud.b.locked'), true);
  const parts = [B.cost ? t('hud.b.costN', { cr: B.cost }) : t('hud.b.freeShort'), t('tip.build', { n: Math.round(B.sec / seafStats(m.kit).buildSpeed) })];
  if (B.cap) parts.push(t('tip.crew', { n: B.cap }));
  return tl1(t('build.' + what), !noLvl(what) ? `L${lvl}` : '', parts, m.wallet.bal < B.cost ? t('tip.poor') : '', m.wallet.bal < B.cost);
}
export function stratShort(m, id) {
  const g = m.strat.groups[id]; if (!g) return '';
  const d = g.def, left = Math.max(0, g.readyAt - m.t), on = stratOnline(m, id);
  return tl1(d.name, t('cat.' + d.cat), [], !on ? t('tip.offline') : left > 0 ? t('hud.o.sec', { n: Math.ceil(left) }) : t('hud.w.ready'), !on || left > 0);
}
export function squadShort(m, i) {
  const list = i >= 0 ? m.seafAlive.filter((a) => a.sq === i) : m.seafAlive, q = i >= 0 ? m.seaf.squads[i] : null;
  return tl1(i >= 0 ? `S${i + 1}` : t('hud.all'), '', [t('tac.troopers', { n: list.length }), q && q.n ? (q.order.kind === 'auto' ? t('hud.auto') : q.order.kind === 'build' ? t('card.ord.build') : t('hud.q.' + q.order.kind)) : ''], '');
}

// The steps of each objective, in order; the text comes from info.<type>.<step>.
const STEPS = { nuke: ['travel', 'hold', 'armed'], vip: ['travel', 'pick', 'carry', 'deliver'], fortress: ['travel', 'bomb'], evac: ['travel', 'run', 'done'],
  oil: ['travel', 'pump', 'load'], cannon: ['travel', 'attack'], dome: ['travel', 'nodes', 'bases'], gun: ['travel', 'fire'] };
const ORDER = { nuke: ['travel', 'hold', 'armed', 'inbound', 'done'], vip: ['travel', 'pick', 'carry', 'deliver', 'done'], fortress: ['travel', 'bomb', 'done'], evac: ['travel', 'run', 'done'],
  oil: ['travel', 'setup', 'pump', 'load', 'done'], cannon: ['travel', 'attack', 'done'], dome: ['travel', 'nodes', 'bases', 'done'], gun: ['travel', 'setup', 'fire', 'done'] };
// The step an objective is on, for the list (a few are worked out rather than stored).
const stepOf = (m, o) => (o.type === 'dome' && o.state !== 'travel' ? (o.dome.up ? 'nodes' : 'bases') : o.type === 'fortress' && m.hellbomb && m.hellbomb.o === o ? 'bomb' : o.state);
export function fillMissionInfo(m, info) {
  const f = FACTIONS[m.faction.id], h = todAt(m), E = C.objective.evac;
  $('info-eyebrow').textContent = `${info ? info.op : t('info.op')} · ${f.name} · ${m.biome.name} · ${todName(h)} ${todClock(h)}`;
  $('info-title').textContent = m.objectives.map((o) => OBJ_NAME[o.type]).join(' + ');
  const vals = { r: C.objective.nuke.blastR, n: E.need, s: E.shuttle };
  const parts = [];
  m.objectives.forEach((o, n) => {
    const order = ORDER[o.type], cur = o.done ? order.length : Math.max(0, order.indexOf(stepOf(m, o)));
    const steps = STEPS[o.type].map((st) => {
      const k = order.indexOf(st), cls = o.done || k < cur ? 'done' : k === cur || (k > cur && k === cur + 1 && st === 'done') ? 'now' : '';
      const v = o.type === 'evac' && st === 'run' ? { r: E.hdR } : o.type === 'oil' ? { n: C.objective.oil.trips } : o.type === 'gun' ? { n: C.objective.gun.shots } : o.type === 'fortress' ? { n: C.objective.hellbomb.fuseSec, r: C.objective.hellbomb.blastR } : vals;
      return `<li class="${cls}">${esc(t(`info.${o.type}.${st}`, v))}</li>`;
    }).join('');
    parts.push(`<h3>${m.objectives.length > 1 ? `${n + 1}. ` : ''}${OBJ_NAME[o.type]}${o.done ? ` <span class="ok">${t('info.done')}</span>` : ''}</h3><ol class="steps">${steps}</ol>`);
  });
  const ex = m.extraction;
  parts.push(`<h3>${t('info.then')}</h3><ol class="steps"><li class="${m.phase === 'clear' ? 'now' : m.phase === 'extract' || m.over ? 'done' : ''}">${esc(t('info.then.sides', { n: C.plan.clearLives }))}</li>`
    + `<li class="${m.phase === 'extract' && ex.state === 'open' ? 'now' : ex.state && ex.state !== 'open' ? 'done' : ''}">${esc(t('info.then.live'))}</li>`
    + `<li class="${ex.state === 'called' || ex.state === 'landing' ? 'now' : ex.state === 'boarding' || ex.state === 'away' ? 'done' : ''}">${esc(t('info.then.hold'))}</li>`
    + `<li class="${ex.state === 'boarding' ? 'now' : ex.state === 'away' ? 'done' : ''}">${esc(t('info.then.board'))}</li></ol>`);
  parts.push(`<h3>${esc(t('info.enemy', { name: f.name }))}</h3><p>${esc(t('info.fac.' + m.faction.id))}</p>`);
  parts.push(`<h3>${t('info.patrols')}</h3><p>${esc(t('info.patrolsV'))}</p>`);
  parts.push(`<h3>${t('info.sides')}</h3><p>${t('info.sidesV')}${m.faction.id === 'bugs' ? ' ' + t('info.side.spore') : ''}</p>`);     // (0.40: the bugs' spore tower)
  parts.push(`<h3>${t('info.beacons')}</h3><p>${esc(t('info.beaconsV', { n: C.beacons.r }))}</p>`);
  parts.push(`<h3>${t('info.build')}</h3><p>${t('info.buildV')}</p>`);
  parts.push(`<h3>${t('info.cover')}</h3><p>${t('info.coverV')}</p>`);
  parts.push(`<h3>${t('info.uavBuff')}</h3><p>${t('info.uavBuffV')}</p>`);
  parts.push(`<h3>${t('info.time')}</h3><p>${t('info.timeV')}</p>`);
  parts.push(`<h3>${t('info.radar')}</h3><p>${esc(t('info.radarV', { n: C.reveal.lockSec }))}</p>`);
  const CR = C.combat.crit, BD = C.combat.bands;
  parts.push(`<h3>${t('info.hits')}</h3><p>${esc(t('info.hitsV', { a: C.combat.back.mul, b: C.combat.back.heavy, m: CR.mul, p: pctS(CR.player), g: pctS(CR.gun), s: pctS(CR.ally), e: pctS(CR.enemy) }))}</p>`);
  parts.push(`<h3>${t('info.ff')}</h3><p>${esc(t('info.ffV', { own: pctS(C.ff.own), react: C.ff.react, fuse: C.combat.grenadier.fuse }))}</p><p>${esc(t('info.penV', { g: penShort(C.combat.grenadier.mult), r: penShort(C.combat.rocketeer.mult), s: penShort(GUN_PEN(m && m.kit)) }))}</p><p>${esc(t('info.rocksV', { p: pctS(1 - C.scenery.coverMul) }))}</p>`);     // (0.58, 0.59)
  parts.push(`<h3>${t('info.range')}</h3><p>${esc(t('info.rangeV', { a: pctS(BD.short), b: pctS(BD.dmg[0]), c: pctS(BD.acc[1]), d: pctS(BD.dmg[1]), e: pctS(BD.acc[2]), f: pctS(BD.dmg[2]) }))}</p>`);
  parts.push(`<h3>${t('info.variants')}</h3><p>${esc(t('info.variantsV'))}</p>`);     // (0.54)
  parts.push(`<h3>${t('info.roster')}</h3><p>${esc(t('info.roster.' + m.faction.id))}</p>`);     // (0.64)
  if (m.strain) parts.push(`<h3>${t('info.strain')}</h3><p><b>${esc(t('strain.' + m.strain))}</b> ${esc(t('strain.how.' + m.strain))}</p>`);     // (0.64)
  const Bm = m.boss;
  parts.push(`<h3>${t('info.boss')}</h3><p>${Bm && !Bm.dead ? t('info.bossOn', { name: esc(Bm.name) }) : Bm ? esc(t('info.bossDead', { name: Bm.name })) : ''}${esc(t('info.bossV', { lvl: C.boss.minLevel, fac: f.name.toLowerCase(), name: t('boss.' + giantOf(m, true)), cr: fmtNum(C.boss.reward), how: t('info.boss.' + (Bm ? Bm.bk : giantOf(m, true))) }))}</p>`);
  parts.push(`<h3>${t('info.supply')}</h3><p>${esc(t('info.supplyV', { f: C.supply.fastSec, b: C.supply.boostSec }))}</p>`);
  parts.push(`<h3>${t('info.fail')}</h3><p>${esc(t('info.failV', { n: Math.round(m.limitSec / 60) }))}</p>`);
  $('info-body').innerHTML = parts.map((x) => `<section class="ib-sec">${x}</section>`).join('');      // (0.27.1: a section each, for the desktop grid)
}

// (0.53.4) What the work site is for, in its tactical panel.
function workB(m, p) {
  const g = siteGain(m, p);
  return t('sel.workB', { gain: t(g.key, { p: g.full }), c: p.cap, n: g.per, s: g.every });
}
