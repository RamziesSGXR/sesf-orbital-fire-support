// The soundtrack: recordings by a composer (js/data/tracks.js says which plays where), played from music/.
//
// What plays: the menu's track on the title and in the armory; the calm track in the briefing and while a mission is quiet; the
// enemy's own fight track once a fight builds up; the gun's track for a super heavy, a mothership or the defence gun; and one each
// for a win and a loss. Ambient keeps a mission on the calm track. Tracks crossfade, a fight has to last a moment before the music
// answers it, and a track that comes back in the same mission goes on from where it was.
//
// Loading: nothing is fetched until the first click or tap has let sound start, and then one track at a time, when it is about to
// be needed. With the music off or silent nothing is fetched at all. If a track can't be had (offline and never heard before), the
// one playing carries on.
//
// How it plays: two <audio> elements that take turns, so a track is never unpacked into memory whole (a phone would run out). On the
// website each goes through the sound's music bus. The offline download is a file, and browsers silence a file's audio on that route,
// so there the element's own volume is set instead.
import { TRACKS } from './data/tracks.js';

export const MUSIC_STYLES = ['dynamic', 'ambient', 'off'];
export const THEME_NAMES = ['bugs', 'bots', 'squids', 'gun'];
export const DIR = 'music/';
export const HOT = 0.32, COOL = 0.12;     // how hot a fight brings its track in, and how quiet lets it go
export const HOT_SEC = 1.5, COOL_SEC = 10, STAY_SEC = 20;     // for how long, and the least time a mission's track stays
const FADE = 2.5, KEEP = 4, RETRY = 30;     // seconds of crossfade; downloaded tracks held in memory; seconds before asking again
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const asFile = () => typeof location !== 'undefined' && !/^https?:$/.test(location.protocol);

export class Music {
  constructor(audio) {
    this.a = audio; this.style = 'dynamic'; this.scene = 'menu'; this.theme = 'bugs'; this.heat = 0; this.level = 0;
    this.cueName = null; this.run = null; this.fight = false; this.fightT = 0; this.since = 0; this.out = 0;
    this.decks = []; this.cur = -1; this.files = new Map(); this.failed = new Map(); this.at = {}; this.clock = 0; this.blocked = false;
  }
  setStyle(s) { this.style = MUSIC_STYLES.includes(s) ? s : 'dynamic'; }
  get deck() { return this.decks[this.cur] || null; }
  get silent() { const a = this.a; return this.style === 'off' || a.muted || !(a.volume > 0) || !(a.music > 0); }

  // From inside a click or a tap: phones only let an element play later on if it was first played by a touch.
  unlock() {
    if (typeof document === 'undefined' || !this.a.ctx) return;
    if (!this.decks.length) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* iOS: keep to the ringer switch, as the effects do */ }
      for (let i = 0; i < 2; i++) this.decks.push(this.makeDeck());
      document.addEventListener('visibilitychange', () => { if (document.hidden) for (const d of this.decks) d.el.pause(); });
      this.blocked = true;
    }
    if (!this.blocked) return;
    this.blocked = false;
    for (const d of this.decks) { if (!d.cue) d.el.src = SILENCE; this.start(d); }
  }
  makeDeck() {
    const el = new window.Audio(), d = { el, g: null, cue: null, v: 0 };
    el.preload = 'auto'; el.setAttribute('playsinline', '');
    if (!asFile()) {
      d.g = this.a.ctx.createGain(); d.g.gain.value = 0; d.g.connect(this.a.musBus);
      this.a.ctx.createMediaElementSource(el).connect(d.g);
    } else el.volume = 0;
    return d;
  }
  start(d) { const p = d.el.play(); if (p) p.catch((e) => { if (e && e.name === 'NotAllowedError') this.blocked = true; }); }

  // A track's address once it is here (null while it is on its way).
  fetchTrack(cue) {
    const file = TRACKS[cue].file, url = DIR + file;
    if (asFile()) return url;
    const f = this.files.get(file);
    if (f) { this.files.delete(file); this.files.set(file, f); return f.url; }     // (the newest used last, so the oldest goes first)
    if (this.failed.has(file) && this.clock - this.failed.get(file) < RETRY) return null;
    const rec = { url: null }; this.files.set(file, rec);
    fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => {
      rec.url = URL.createObjectURL(b); this.failed.delete(file);
      for (const [k, o] of this.files) {
        if (this.files.size <= KEEP) break;
        if (o.url && k !== file && !this.decks.some((d) => d.cue && TRACKS[d.cue].file === k)) { URL.revokeObjectURL(o.url); this.files.delete(k); }
      }
    }).catch(() => { this.files.delete(file); this.failed.set(file, this.clock); });
    return null;
  }

  // Bring a cue in on the other deck; the one playing fades under it. Waits (the old one playing on) until the track is here.
  play(cue, at) {
    const url = this.fetchTrack(cue); if (!url) return false;
    const old = this.deck, i = (this.cur + 1) % 2, d = this.decks[i], tr = TRACKS[cue];
    if (old && old.cue) this.at[old.cue] = old.el.currentTime;
    d.cue = cue; d.v = 0; this.gain(d, true);
    d.el.src = url; const from = at || tr.from || 0; if (from) d.el.currentTime = from;
    this.cur = i; this.cueName = cue; this.start(d);
    return true;
  }
  gain(d, now) {
    const a = this.a, v = d.v * this.out * (d.cue ? TRACKS[d.cue].gain ?? 1 : 0);
    if (!d.g) { d.el.volume = Math.min(1, a.muted ? 0 : v * a.music * 0.7 * (a.lev ? a.lev.mul : 1) * a.volume * 0.8); return; }     // (the same sums as the music and master buses)
    const t = a.ctx.currentTime; if (now) { d.g.gain.cancelScheduledValues(t); d.g.gain.setValueAtTime(v, t); } else d.g.gain.setTargetAtTime(v, t, 0.05);
  }

  // Which cue a moment calls for.
  pick(dt, scene, o) {
    if (scene === 'menu') return 'menu';
    if (scene === 'loading') return 'calm';
    if (scene === 'end') return o.mood === 'win' ? 'win' : 'lose';
    if (scene !== 'play') return this.cueName || 'menu';     // a cinematic or the pause: what is playing goes on, lower
    if (o.run && o.run !== this.run) { this.run = o.run; this.fight = false; this.fightT = 0; this.at = {}; }     // a new mission starts quiet
    if (this.style === 'ambient') { this.fight = false; this.fightT = 0; return 'calm'; }
    const turn = this.fight ? this.heat < COOL : this.heat > HOT;
    this.fightT = turn ? this.fightT + dt : 0;
    if (this.fightT >= (this.fight ? COOL_SEC : HOT_SEC)) { this.fight = !this.fight; this.fightT = 0; }
    if (this.theme === 'gun') return 'gun';
    const want = this.fight ? this.theme : 'calm';
    const mid = this.cueName === 'calm' || THEME_NAMES.includes(this.cueName);
    return mid && this.since < STAY_SEC && want === 'calm' ? this.cueName : want;     // a fight may cut in; the calm waits its turn
  }

  // Each frame: what is on screen (menu | loading | play | pause | cine | end), how hot the fight is near the squad (0..1), and o:
  //   run  the mission,  mood  'win' | 'lose' at the end,  faction  whose fight track ('gun' for the boss's)
  update(dt, scene, heat = 0, o = {}) {
    this.scene = scene; this.clock += dt; this.since += dt;
    if (THEME_NAMES.includes(o.faction)) this.theme = o.faction;
    const h = Math.max(0, Math.min(1, heat));
    this.heat += (h - this.heat) * (1 - Math.exp(-dt / (h > this.heat ? 1.5 : 7)));     // up in a second or two, down slowly
    const want = this.pick(dt, scene, o);
    this.level = this.fight ? 2 : 0;
    if (!this.decks.length || document.hidden) return;
    // the master fader: off, or lower under a cinematic and the pause
    const to = this.silent ? 0 : scene === 'cine' ? 0.3 : scene === 'pause' ? 0.6 : 1;
    const ease = (v, t, s) => (v < t ? Math.min(t, v + dt / s) : Math.max(t, v - dt / s));
    this.out = ease(this.out, to, 0.8);
    if (this.silent) {
      if (this.out === 0) for (const d of this.decks) if (!d.el.paused) d.el.pause();
    } else {
      if (want !== this.cueName) { if (this.play(want, this.at[want])) this.since = 0; }
      else {
        const d = this.deck, tr = TRACKS[want], end = Math.min(tr.to || Infinity, d.el.duration || Infinity);
        if (d.el.ended || d.el.currentTime > end - FADE) this.play(want);     // round again, over its own ending
        else if (d.el.paused && !this.blocked) this.start(d);
      }
      // the track most likely to be wanted next, once this one is playing
      if (scene === 'play' && this.cueName === 'calm' && this.style === 'dynamic' && !asFile() && this.deck.v === 1) this.fetchTrack(this.theme);
    }
    this.a.level(dt, { quiet: this.cueName === 'calm', gain: this.deck && this.deck.v === 1 ? this.out : 0, heard: !asFile() });
    for (const d of this.decks) {
      const on = d === this.deck;
      if (!d.cue) continue;
      d.v = ease(d.v, on ? 1 : 0, FADE);
      if (!on && d.v === 0) { d.el.pause(); d.cue = null; }
      this.gain(d);
    }
  }
}
