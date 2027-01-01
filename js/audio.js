// The sound effects, synthesised: no audio files. Everything is built from noise and oscillators.
// Every weapon has its own voice, including the enemy ones, so a firefight can be read by ear:
//   squad rifles crack, SMGs tick, grenades thunk, rockets whoosh, sentries chug, tesla zaps,
//   bugs skitter and spit, bots blast and boom, squids hum and pulse.
// Every enemy type also has a voice of its own when it is on screen (a bug's chitter, a bot's servos, a squid's whisper), and
// each faction's reinforcements arrive with their own sound. Sounds are placed where they happen: panned left or right by where
// they are on screen and quieter the farther they are from the middle of the view (main.js works out pan and loudness).
import { CONFIG as C } from './config.js';

// Levelling (0.64): the effects go through a compressor, so a big blast is nearer the rest; and the music is held a set distance
// under the effects, whatever track or fight is on, and dips for a moment under a loud one. All in dB. Both sides are measured
// without the player's sliders, so those still say how much of each there is.
//   under  the music's place below the effects at the sliders' defaults (quiet: the quiet track's, further down)
//   ref    the effects' average it goes by: kept between the two, and `calm` where nothing is heard (the menus)
//   trim   the least and the most it may turn the music; slew: dB a second. dip: from how far above their average, how much of it, the most
export const LEVEL = { under: 5, quiet: 8, ref: [-33, -22], calm: -28, trim: [-8, 12], slew: 2, avg: 3, dip: { over: 2.5, by: 1, max: 9 },
  comp: { threshold: -26, knee: 12, ratio: 3, attack: 0.004, release: 0.2 }, compOut: 0.43, song: -26, slider: 0.35 };
const dB = (p) => 10 * Math.log10(p + 1e-10);
export class Audio {
  constructor() {
    this.ctx = null; this.master = null; this.volume = 0.6; this.muted = false; this.voices = 0; this.hum = null; this.noiseBuf = null;
    // (0.29) two buses under the master: the sound effects and the music, each with its own volume
    this.sfxBus = null; this.musBus = null; this.music = 0.5; this.sfx = 1;
    this.last = {}; this._pan = 0;
    this.ear = { x: 0, y: 0, h: 60, pw: 100 }; this.scape = new Map(); this.said = 0;     // (0.62.10) where the listener is; the sources playing; lines voiced
  }

  // Browsers only allow audio after a user gesture, so call this from a click or tap.
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {}); return; }     // (0.62.28: iOS also has 'interrupted')
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      // (0.30) a gentle limiter after the master, so music and a big blast together don't clip
      try {
        const lim = this.ctx.createDynamicsCompressor();
        lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.25;
        this.master.connect(lim); lim.connect(this.ctx.destination);
      } catch { this.master.connect(this.ctx.destination); }
      const even = this.ctx.createDynamicsCompressor(), evenOut = this.ctx.createGain();
      for (const [k, v] of Object.entries(LEVEL.comp)) even[k].value = v;
      evenOut.gain.value = LEVEL.compOut;     // (the browser's compressor turns everything up; this takes that back)
      even.connect(evenOut); evenOut.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(even);
      this.musLev = this.ctx.createGain(); this.musLev.connect(this.master);
      this.musBus = this.ctx.createGain(); this.musBus.connect(this.musLev);
      const ear = (n) => { const a = this.ctx.createAnalyser(); a.fftSize = 2048; n.connect(a); return a; };
      this.sfxEar = ear(evenOut); this.musEar = ear(this.musBus);
      // (0.62.10) under the effects: the field's standing sounds (packs, squads, fights, buildings) and the voices
      this.ambBus = this.ctx.createGain(); this.ambBus.gain.value = 0.9; this.ambBus.connect(this.sfxBus);
      this.voiceBus = this.ctx.createGain(); this.voiceBus.gain.value = 0.9; this.voiceBus.connect(this.sfxBus);
      this._applyVolume();
      const len = this.ctx.sampleRate * 1.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch { this.ctx = null; }
  }

  // master volume (0..1), mute everything, and (0.29) the music's and the effects' own volumes (0..1)
  set(volume, muted, music = this.music, sfx = this.sfx) {
    const n = (v, d) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(1, Number(v))) : d);
    this.volume = n(volume, 0.6); this.muted = !!muted; this.music = n(music, 0.5); this.sfx = n(sfx, 1); this._applyVolume();
  }
  _applyVolume() {
    if (!this.master) return;
    const t = this.ctx.currentTime, to = (g, v) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, 0.03); };
    to(this.master, this.muted ? 0 : this.volume * 0.8);
    to(this.sfxBus, this.sfx);
    to(this.musBus, this.music * 0.7);
  }

  // Keep the music under the effects (LEVEL). Each frame, with how the music is playing: quiet, the quiet track; gain, its own fade
  // (0 while tracks change over: nothing is learned from that); heard, whether it comes through here at all (not in the offline file).
  level(dt, { quiet = false, gain = 1, heard = true } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const L = LEVEL, lv = this.lev || (this.lev = { t: 0, buf: new Float32Array(2048), sfx: null, fast: 0, song: null, trim: 0, dip: 0, mul: 1 });
    lv.t += dt; if (lv.t < 0.05) return;
    const h = Math.min(0.3, lv.t); lv.t = 0;
    const power = (ear) => { ear.getFloatTimeDomainData(lv.buf); let s = 0; for (const v of lv.buf) s += v * v; return s / lv.buf.length; };
    const slow = 1 - Math.exp(-h / L.avg);
    let ref = L.calm;
    if (this.sfx > 0.02) {
      const p = power(this.sfxEar) / (this.sfx * this.sfx);
      const now = Math.max(-50, dB(p)); lv.sfx = lv.sfx === null ? now : lv.sfx + (now - lv.sfx) * slow;     // (averaged in dB: one blast hardly moves it)
      lv.fast = p > lv.fast ? p : lv.fast + (p - lv.fast) * (1 - Math.exp(-h / 0.35));
      const avg = lv.sfx; if (avg > -48) ref = Math.max(L.ref[0], Math.min(L.ref[1], avg));
      const over = Math.min(dB(lv.fast) - Math.max(avg, L.ref[0]) - L.dip.over, L.dip.max / L.dip.by);
      lv.dip = Math.max(0, over) * L.dip.by;
    } else { lv.sfx = null; lv.fast = 0; lv.dip = 0; }
    if (heard && gain > 0.05 && this.music > 0.02) {
      const p = power(this.musEar) / Math.pow(gain * this.music * 0.7, 2);
      if (dB(p) > -50) lv.song = lv.song === null ? p : lv.song + (p - lv.song) * slow;
    }
    const song = heard && lv.song !== null ? dB(lv.song) : L.song;
    const want = Math.max(L.trim[0], Math.min(L.trim[1], ref - (quiet ? L.quiet : L.under) - 20 * Math.log10(L.slider) - song));
    lv.trim += Math.max(-L.slew * h, Math.min(L.slew * h, want - lv.trim));
    lv.mul = Math.pow(10, (lv.trim - lv.dip) / 20);
    this.musLev.gain.setTargetAtTime(lv.mul, this.ctx.currentTime, 0.06);
  }

  // True when this key may sound again (each sound has its own minimum gap, so a swarm doesn't turn into static).
  _ok(key, gap) {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last[key] || 0) < gap) return false;
    this.last[key] = now; return true;
  }

  // Where a voice goes: straight to the master, or through a stereo panner when the sound is off to one side.
  _out(pan = this._pan) {
    const c = this.ctx;
    if (!pan || !c.createStereoPanner) return this.sfxBus;
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.sfxBus);
    return p;
  }
  _noise(dur, f0, f1, gain, type = 'lowpass', q = 0.7, delay = 0) {
    const c = this.ctx; if (!c || this.voices > 30) return;
    const t = c.currentTime + delay, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true;
    flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f0, t); flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(Math.max(0.0002, gain), t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this._out());
    this.voices++; src.start(t, Math.random()); src.stop(t + dur + 0.05);
    src.onended = () => { this.voices--; };
  }
  _tone(f0, f1, dur, gain, type = 'sine', delay = 0) {
    const c = this.ctx; if (!c || this.voices > 30) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.01, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this._out());
    this.voices++; o.start(t); o.stop(t + dur + 0.05);
    o.onended = () => { this.voices--; };
  }

  // One shot of a named weapon or voice. `v` is how loud it is where the camera is (0..1), pan where it is (-1 left .. 1 right).
  snd(key, v = 1, pan = 0) {
    if (!this.ctx || !key) return;
    const S = VOICES[key]; if (!S) return;
    if (!this._ok(key, S.gap)) return;
    // A global gunfire budget: when the field is busy, only the louder shots get through.
    const now = this.ctx.currentTime;
    this._budget = (this._budget || 0) * Math.exp(-(now - (this._bt || now)) * 5) + 1; this._bt = now;
    if (this._budget > 9 && v < 0.6) return;
    this._pan = pan; S.f(this, v * (S.vol || 1)); this._pan = 0;
  }

  boom(r, v = 1, pan = 0) {
    if (!this.ctx) return;
    if (r < 3) return;
    const big = Math.min(1, r / 30);
    this._pan = pan * (1 - big * 0.5);
    this._noise(0.35 + big * 0.9, 1400 - big * 700, 60, (0.25 + big * 0.55) * v);
    if (r >= 8) this._tone(90 - big * 30, 28, 0.5 + big * 0.7, (0.35 + big * 0.35) * v);
    this._pan = 0;
  }
  // ---- reinforcements, each faction its own way in
  reinf(kind, v = 1, pan = 0) {
    if (!this.ctx || !this._ok('reinf' + kind, 0.8)) return;
    this._pan = pan;
    if (kind === 'bugs') { this._noise(1.6, 220, 50, 0.32 * v, 'lowpass', 0.9); this._tone(48, 32, 1.4, 0.28 * v, 'sawtooth'); this._noise(0.5, 900, 300, 0.1 * v, 'bandpass', 2, 1.1); }
    else if (kind === 'bots') { this._tone(160, 340, 1.8, 0.07 * v, 'sawtooth'); this._noise(2.2, 700, 1500, 0.12 * v, 'bandpass', 0.8); this._tone(80, 95, 2, 0.1 * v, 'square'); }
    else { this._tone(300, 600, 0.9, 0.08 * v, 'sine'); this._tone(450, 225, 0.9, 0.07 * v, 'triangle', 0.15); this._noise(1.2, 3000, 6000, 0.05 * v, 'bandpass', 4); }
    this._pan = 0;
  }
  // a group stepping out of the hole, off the ramp, or out of a teleport beam
  arrive(kind, v = 1, pan = 0) {
    if (!this.ctx || !this._ok('arrive' + kind, 0.35)) return;
    this._pan = pan;
    if (kind === 'bugs') { this._noise(0.4, 1800, 400, 0.12 * v, 'bandpass', 1.5); this._tone(240, 120, 0.25, 0.06 * v, 'sawtooth'); }
    else if (kind === 'ship') { this._tone(120, 70, 0.2, 0.14 * v, 'square'); this._noise(0.15, 1200, 300, 0.1 * v); }
    else { this._tone(1800, 300, 0.35, 0.08 * v, 'sine'); this._tone(2400, 900, 0.2, 0.05 * v, 'triangle', 0.05); }
    this._pan = 0;
  }
  flare(v = 1, pan = 0) { if (!this._ok('flare', 0.4)) return; this._pan = pan; this._tone(900, 2600, 0.6, 0.07 * v, 'sine'); this._noise(0.3, 3000, 1200, 0.08 * v, 'bandpass', 1.5, 0.55); this._pan = 0; }
  dropDown(v = 1, pan = 0) { if (!this.ctx) return; this._pan = pan; this._tone(700, 90, 1.1, 0.12 * v, 'sawtooth'); this._noise(1.4, 1200, 50, 0.6 * v, 'lowpass', 0.7, 0.9); this._tone(70, 25, 1.2, 0.5 * v, 'sine', 0.9); this._pan = 0; }
  // a critical hit from the destroyer: a short metallic ping; a hit on a heavy's back: a heavier clank
  crit(rear, v = 1, pan = 0) { if (!this._ok('crit', 0.09)) return; this._pan = pan; if (rear) { this._tone(300, 180, 0.12, 0.09 * v, 'square'); this._tone(1200, 800, 0.08, 0.05 * v, 'triangle'); } else this._tone(2400, 1700, 0.09, 0.05 * v, 'triangle'); this._pan = 0; }
  // Resupply: the request, a tap loading the pod, a full compartment, the launch and the landing.
  supAsk() { if (!this.ctx) return; [784, 988, 784, 1175].forEach((f, i) => this._tone(f, f, 0.11, 0.08, 'triangle', i * 0.13)); }
  supTap(i = 0) { if (!this._ok('suptap', 0.03)) return; this._noise(0.07, 1400 - i * 250, 300, 0.12, 'bandpass', 2); this._tone(300 + i * 70, 160, 0.06, 0.08, 'square'); }
  supFull(i = 0) { if (!this.ctx) return; this._tone(1046 + i * 196, 1046 + i * 196, 0.16, 0.07, 'triangle'); }
  supLaunch(fast) { if (!this.ctx) return; this._noise(0.9, 300, 3000, 0.22, 'bandpass', 0.8); this._tone(220, 880, 0.6, 0.07, 'sawtooth'); if (fast) [1318, 1568, 2093].forEach((f, i) => this._tone(f, f, 0.12, 0.06, 'triangle', 0.3 + i * 0.09)); }
  supDown(v = 1, pan = 0) { if (!this.ctx) return; this._pan = pan; this._noise(0.5, 700, 90, 0.4 * v); this._tone(110, 45, 0.35, 0.35 * v); this._tone(880, 1320, 0.15, 0.05 * v, 'triangle', 0.35); this._pan = 0; }
  slowIn() { if (!this.ctx) return; this._tone(600, 140, 0.5, 0.08, 'sine'); }
  slowOut() { if (!this.ctx) return; this._tone(140, 600, 0.35, 0.07, 'sine'); }
  board() { if (!this._ok('board', 0.12)) return; this._tone(660, 990, 0.12, 0.07, 'triangle'); }
  shuttle(v = 1, pan = 0) { if (!this.ctx) return; this._pan = pan; this._noise(2.2, 400, 2400, 0.16 * v, 'bandpass', 0.7); this._tone(110, 330, 2, 0.08 * v, 'sawtooth'); this._pan = 0; }
  civDown(v = 1, pan = 0) { if (!this._ok('civ', 0.6)) return; this._pan = pan; this._tone(700, 380, 0.3, 0.05 * v, 'triangle'); this._pan = 0; }
  strikeCall(id) { if (!this.ctx) return; this._tone(1800, 500, 0.5, 0.12, 'sawtooth'); if (id === 'strike_barrage' || id === 'strike_rail') this._tone(300, 900, 3, 0.07, 'sawtooth'); }
  deny() { if (!this.ctx) return; this._tone(160, 150, 0.18, 0.18, 'square'); }
  chirp() { if (!this._ok('chirp', 0.12)) return; this._tone(1500, 1900, 0.06, 0.07, 'square'); this._tone(1900, 1500, 0.06, 0.07, 'square', 0.08); }
  alarm() { if (!this.ctx) return; this._tone(880, 880, 0.12, 0.14, 'square'); this._tone(660, 660, 0.12, 0.14, 'square', 0.16); }
  ready() { if (!this.ctx) return; this._tone(700, 1000, 0.08, 0.08, 'triangle'); }
  baseDown() { if (!this.ctx) return; this._noise(1.6, 900, 40, 0.8); this._tone(70, 25, 1.4, 0.7); }
  podLand() { if (!this._ok('pod', 0.2)) return; this._noise(0.4, 600, 100, 0.35); this._tone(120, 50, 0.3, 0.3); }
  allyDown() { if (!this._ok('down', 0.15)) return; this._tone(420, 120, 0.4, 0.12, 'sawtooth'); }
  win() { if (!this.ctx) return; [523, 659, 784, 1046].forEach((f, i) => this._tone(f, f, 0.3, 0.12, 'triangle', i * 0.14)); }
  lose() { if (!this.ctx) return; [392, 330, 262, 196].forEach((f, i) => this._tone(f, f * 0.98, 0.4, 0.14, 'sawtooth', i * 0.2)); }
  stratCall() { if (!this._ok('sc', 0.1)) return; this._tone(900, 1300, 0.12, 0.08, 'triangle'); this._tone(1300, 1700, 0.12, 0.08, 'triangle', 0.13); }
  objective() { if (!this.ctx) return; [440, 554, 659, 880].forEach((f, i) => this._tone(f, f, 0.22, 0.1, 'triangle', i * 0.1)); }
  siren() { if (!this.ctx) return; this._tone(500, 900, 0.7, 0.12, 'sawtooth'); this._tone(900, 500, 0.7, 0.12, 'sawtooth', 0.7); }
  beam() { if (!this._ok('beam', 0.3)) return; this._tone(220, 880, 0.5, 0.14, 'sawtooth'); this._noise(0.4, 2400, 300, 0.18, 'bandpass', 2); }
  // (0.40) the nuke leaving the launch site: a long rising roar
  nukeLaunch() { if (!this.ctx) return; this._noise(3.4, 180, 1400, 0.38, 'bandpass', 0.7); this._tone(48, 90, 3, 0.3); this._tone(96, 160, 2.6, 0.08, 'sawtooth'); }
  nukeBlast() { if (!this.ctx) return; this._noise(3.2, 1500, 30, 0.95); this._tone(60, 22, 2.8, 0.9); this._tone(120, 30, 1.8, 0.5, 'sawtooth'); }
  click() { if (!this.ctx) return; this._tone(900, 700, 0.04, 0.08, 'square'); }
  // (0.19) The Mars cinematics: a long low swell under a line of text, a heavy hit, and the hiss and crack of a glassing beam.
  cineSwell(sec = 6) { if (!this.ctx) return; this._tone(41, 55, sec, 0.22, 'sine'); this._tone(82, 98, sec, 0.06, 'triangle'); this._noise(sec, 180, 60, 0.08, 'lowpass', 0.5); }
  cineHit() { if (!this.ctx) return; this._tone(70, 28, 2.4, 0.5, 'sine'); this._noise(1.6, 900, 40, 0.35); }
  cineLine() { if (!this._ok('cline', 0.4)) return; this._tone(1320, 1320, 0.05, 0.03, 'square'); }
  glassBeam(v = 1, pan = 0) { if (!this._ok('gbeam', 0.11)) return; this._pan = pan; this._noise(0.9, 3000, 120, 0.28 * v, 'bandpass', 0.9); this._tone(240, 50, 0.8, 0.22 * v, 'sawtooth'); this._pan = 0; }
  // Credits coming in: a small bright ping, rate limited so a kill streak is a trill and not a wall.
  coin() { if (!this._ok('coin', 0.09)) return; this._tone(1500, 2100, 0.07, 0.045, 'triangle'); }
  // The UAV scan: a rising sweep and two radar blips.
  uav() {
    if (!this.ctx) return;
    this._tone(260, 1300, 0.7, 0.1, 'sine');
    this._tone(1900, 1900, 0.05, 0.08, 'square', 0.75); this._tone(1900, 1900, 0.05, 0.08, 'square', 0.9);
  }

  // The radar's sweep: one soft ping, quieter than the UAV scan.
  ping() { if (!this._ok('ping', 2)) return; this._tone(1320, 1320, 0.09, 0.035, 'sine'); this._tone(1320, 1250, 0.25, 0.015, 'sine', 0.1); }
  // A side mission: done (a short rising pair), lost (a falling pair); beacons relit (three bright blips).
  sideDone() { if (!this.ctx) return; [587, 880, 1175].forEach((f, i) => this._tone(f, f, 0.16, 0.09, 'triangle', i * 0.09)); }
  sideLost() { if (!this.ctx) return; this._tone(440, 300, 0.35, 0.1, 'sawtooth'); this._tone(330, 220, 0.4, 0.08, 'sawtooth', 0.25); }
  beacons() { if (!this.ctx) return; [1568, 1760, 2093].forEach((f, i) => this._tone(f, f, 0.07, 0.06, 'square', i * 0.12)); }

  // A troop pelican arriving: rotor wash.
  rotor() { if (!this._ok('rotor', 0.5)) return; this._noise(1.4, 500, 140, 0.22, 'bandpass', 0.8); this._tone(70, 50, 1.0, 0.16, 'sawtooth'); }

  // Low ship hum while a mission runs.
  humStart() {
    const c = this.ctx; if (!c || this.hum) return;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 55; o2.type = 'sine'; o2.frequency.value = 110.5;
    f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = 0.035;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfxBus);
    o.start(); o2.start(); this.hum = { o, o2, g };
  }
  // ---------------------------------------------------------------- (0.62.10) the field's own sound
  // The listener is over the middle of the view, as high as the view is wide: zoom in and the field is louder and closer.
  listen(x, y, view) { const S = C.scape; this.ear = { x, y, h: view * S.height, pw: view * 0.55 }; }
  heard(x, y) {
    const E = this.ear, R = C.scape.ref, dx = x - E.x, dy = y - E.y;
    return { g: R * R / (R * R + dx * dx + dy * dy + E.h * E.h), pan: Math.max(-1, Math.min(1, dx / E.pw)) * 0.85 };
  }
  // list: [{ key, kind, x, y, vol, moving }] (soundscape.js). Called a few times a second: the nearest few play, each from its
  // place, and the rest fade out.
  emitters(list, max = C.scape.voices) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const scored = list.filter((e) => KINDS[e.kind]).map((e) => ({ e, h: this.heard(e.x, e.y) })).map((q) => { q.v = q.h.g * (q.e.vol ?? 1) * (KINDS[q.e.kind].vol || 1); return q; })
      .filter((q) => q.v > 0.02).sort((a, b) => b.v - a.v).slice(0, max);
    const keep = new Set(scored.map((q) => q.e.key));
    for (const [k, v] of this.scape) if (!keep.has(k)) this._drop(k, v, t);
    for (const { e, h, v: vol } of scored) {
      let v = this.scape.get(e.key);
      const K = KINDS[e.kind];
      if (!v) {
        const g = c.createGain(); g.gain.value = 0;
        const p = c.createStereoPanner ? c.createStereoPanner() : null;
        if (p) { p.pan.value = h.pan; g.connect(p); p.connect(this.ambBus); } else g.connect(this.ambBus);
        v = { g, p, out: c.createGain(), stop: [], next: t + Math.random() * 0.8, kind: e.kind }; v.out.connect(g);
        if (K.loop) K.loop(this, v);
        this.scape.set(e.key, v);
      }
      v.g.gain.setTargetAtTime(Math.min(1, vol * 2.4), t, 0.18); if (v.p) v.p.pan.setTargetAtTime(h.pan, t, 0.18);
      if (v.eng) v.eng.frequency.setTargetAtTime((e.moving ? 1.5 : 1) * v.eng0, t, 0.4);
      if (K.tick && t >= v.next) { K.tick(this, v.out, t + 0.02, e); v.next = t + (K.every ? K.every * (0.85 + Math.random() * 0.3) : 1.2 + Math.random() * 2.4); }
    }
  }
  _drop(k, v, t) {
    v.g.gain.setTargetAtTime(0, t, 0.2);
    setTimeout(() => { for (const n of v.stop) try { n.stop(); } catch { /* stopped */ } try { v.g.disconnect(); if (v.p) v.p.disconnect(); } catch { /* gone */ } }, 1100);
    this.scape.delete(k);
  }
  scapeStop() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [k, v] of this.scape) this._drop(k, v, t); }
  scapeInfo() { return { n: this.scape.size, kinds: [...this.scape.values()].map((v) => v.kind), keys: [...this.scape.keys()], said: this.said }; }
  // a held sound inside a source: an oscillator, or filtered noise
  _osc(v, type, f, vol, lp) {
    const c = this.ctx, n = c.createOscillator(), g = c.createGain(); n.type = type; n.frequency.value = f; g.gain.value = vol;
    if (lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; n.connect(fl); fl.connect(g); } else n.connect(g);
    g.connect(v.out); n.start(); v.stop.push(n); return n;
  }
  _hiss(v, f, vol, q = 1, type = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(v.out); s.start(0, Math.random() * 1.4); v.stop.push(s); return g;
  }
  _lfo(v, param, rate, depth) { const c = this.ctx, l = c.createOscillator(), g = c.createGain(); l.frequency.value = rate; g.gain.value = depth; l.connect(g); g.connect(param); l.start(); v.stop.push(l); }
  // one short sound into a source (or any node): a burst of filtered noise, or a note
  _n1(dest, t, dur, vol, freq = 1200, q = 1, type = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  _t1(dest, t, f0, f1, dur, vol, type = 'sine') {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.012, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
  }
  // A little voice: not words, the sound of someone saying something (as in FOB Super Commander). Syllables on a buzzing
  // source through two vowel filters. pitch: the speaker's voice. type 'square' and a flat pitch make a machine of it.
  babble(dest, t, syll = 8, pitch = 150, vol = 0.18, type = 'sawtooth') {
    const c = this.ctx, flat = type === 'square';
    for (let i = 0; i < syll; i++) {
      const [f1, f2] = VOWELS[(Math.random() * VOWELS.length) | 0], len = 0.08 + Math.random() * 0.09, p = pitch * (flat ? 1 : 0.9 + Math.random() * 0.25);
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(p, t);
      if (!flat) o.frequency.linearRampToValueAtTime(p * (Math.random() < 0.3 ? 1.15 : 0.95), t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.linearRampToValueAtTime(0, t + len);
      for (const [ff, q] of [[f1, 6], [f2, 8]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; o.connect(bp); bp.connect(g); }
      g.connect(dest); o.start(t); o.stop(t + len + 0.02);
      t += len + (Math.random() < 0.18 ? 0.11 : 0.02);
    }
    return t;
  }
  // Someone at (x, y) says a line: their own voice, from where they stand. radio: over a handset (a click, thinner).
  say(x, y, o = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this._ok('say', 0.25)) return;
    const h = this.heard(x, y), vol = Math.min(1, h.g * 2.6); if (vol < 0.05) return;
    const g = c.createGain(); g.gain.value = vol; let dest = g;
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (p) { p.pan.value = h.pan; g.connect(p); p.connect(this.voiceBus); } else g.connect(this.voiceBus);
    const t = c.currentTime + 0.02;
    if (o.radio) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9; bp.connect(g); dest = bp; this._n1(g, t, 0.05, 0.1, 3200, 2); }
    const end = this.babble(dest, t + (o.radio ? 0.06 : 0), o.syll || 7, o.pitch || 150, o.vol || 0.16);
    if (o.radio) this._n1(g, end + 0.02, 0.06, 0.08, 2800, 2);
    this.said++;
    setTimeout(() => { try { g.disconnect(); if (p) p.disconnect(); } catch { /* gone */ } }, (end - c.currentTime + 0.5) * 1000);
  }

  humStop() {
    this.scapeStop();
    if (!this.hum) return;
    try { this.hum.o.stop(); this.hum.o2.stop(); } catch { /* already stopped */ }
    this.hum = null;
  }
}

// (0.62.10) What each kind of source on the field sounds like: a held sound (loop), and things that happen now and then
// (tick, every `every` seconds or at random). A: the Audio, v: the source (v.out is where its sound goes), s: the source's entry.
const VOWELS = [[730, 1090], [270, 2290], [530, 1840], [570, 840], [440, 1020], [300, 870]];
const steps = (A, o, t, n, vol) => { for (let i = 0; i < n; i++) A._n1(o, t + i * (0.5 / n) + Math.random() * 0.03, 0.06, vol, 800 + Math.random() * 300, 1.2); };
const KINDS = {
  // a pack of bugs: a bed of skittering, then chitters and now and then a screech
  bugs:   { loop: (A, v) => { const g = A._hiss(v, 3200, 0.03, 1.2); A._lfo(v, g.gain, 9, 0.02); A._hiss(v, 240, 0.03, 0.7, 'lowpass'); },
    tick: (A, o, t) => { const n = 3 + (Math.random() * 5 | 0); for (let i = 0; i < n; i++) A._n1(o, t + i * 0.045 + Math.random() * 0.02, 0.03, 0.16, 3600 + Math.random() * 2400, 5); if (Math.random() < 0.25) A._t1(o, t + 0.3, 520, 260, 0.35, 0.05, 'sawtooth'); } },
  // a column of bots: servos and engines, clanks, and a flat machine voice giving orders
  bots:   { loop: (A, v) => { A._osc(v, 'sawtooth', 46, 0.05, 170); A._hiss(v, 150, 0.05, 0.7, 'lowpass'); },
    tick: (A, o, t) => { if (Math.random() < 0.55) { A._t1(o, t, 240 + Math.random() * 260, 200, 0.22, 0.04, 'square'); A._n1(o, t, 0.05, 0.16, 1900, 3); } if (Math.random() < 0.3) A.babble(o, t + 0.25, 3 + (Math.random() * 4 | 0), 78, 0.07, 'square'); if (Math.random() < 0.3) A._t1(o, t + 0.1, 300, 900, 0.3, 0.02, 'sawtooth'); } },
  // squids: a slow beating hum, whispers, a glassy note
  squids: { loop: (A, v) => { A._osc(v, 'sine', 96, 0.05); A._osc(v, 'sine', 97.3, 0.05); A._hiss(v, 5200, 0.012, 0.6, 'highpass'); },
    tick: (A, o, t) => { if (Math.random() < 0.6) A._n1(o, t, 0.7, 0.07, 2400 + Math.random() * 1800, 7); if (Math.random() < 0.35) A._t1(o, t + 0.2, 1300 + Math.random() * 500, 1250, 0.9, 0.03); } },
  // the Helldivers: boots when they move, a handset now and then
  squad:  { every: 0.5, tick: (A, o, t, s) => { if (s.moving) steps(A, o, t, 3, 0.12); if (Math.random() < 0.05) { A._n1(o, t, 0.05, 0.05, 3000, 2); A.babble(o, t + 0.06, 3 + (Math.random() * 4 | 0), 120 + Math.random() * 60, 0.05); } } },
  // a SEAF squad: more boots, kit, and talk when they stand about
  seaf:   { every: 0.5, tick: (A, o, t, s) => { if (s.moving) { steps(A, o, t, Math.min(6, 2 + (s.n >> 1)), 0.1); if (Math.random() < 0.3) A._n1(o, t + 0.2, 0.04, 0.05, 2600, 6); } else if (Math.random() < 0.09) A.babble(o, t, 4 + (Math.random() * 5 | 0), 105 + Math.random() * 110, 0.05); } },
  // a fight: the crackle and thump of fire traded, busier with more of it. Heard a long way off
  fight:  { vol: 1.6, every: 0.22, loop: (A, v) => { A._hiss(v, 260, 0.05, 0.6, 'lowpass'); },
    tick: (A, o, t, s) => { const n = 1 + Math.round((s.vol || 0.3) * 4); for (let i = 0; i < n; i++) if (Math.random() < 0.75) A._n1(o, t + Math.random() * 0.2, 0.07, 0.13, 700 + Math.random() * 900, 0.8, 'lowpass'); if (Math.random() < 0.18) A._t1(o, t, 80, 38, 0.35, 0.16); } },
  // a bug nest: wet, breathing
  nest:   { loop: (A, v) => { const g = A._hiss(v, 210, 0.07, 0.8, 'lowpass'); A._lfo(v, g.gain, 0.4, 0.04); },
    tick: (A, o, t) => { if (Math.random() < 0.6) A._t1(o, t, 140 + Math.random() * 80, 60, 0.25, 0.09); if (Math.random() < 0.3) A._n1(o, t + 0.2, 0.25, 0.06, 900, 3); } },
  // a bot fabricator: heavy plant, a press, steam
  fab:    { loop: (A, v) => { A._osc(v, 'sawtooth', 38, 0.06, 130); A._hiss(v, 110, 0.08, 0.7, 'lowpass'); },
    every: 1.3, tick: (A, o, t) => { A._t1(o, t, 110, 55, 0.2, 0.14, 'square'); A._n1(o, t, 0.06, 0.14, 1500, 2); if (Math.random() < 0.3) A._n1(o, t + 0.5, 0.6, 0.05, 4200, 0.8, 'highpass'); } },
  // a squid ship on the ground: a deep chord that swells, a chime
  ship:   { loop: (A, v) => { const a = A._osc(v, 'sine', 62, 0.08), g = A._hiss(v, 1400, 0.012, 3); A._osc(v, 'sine', 93.4, 0.05); A._lfo(v, a.frequency, 0.25, 1.5); A._lfo(v, g.gain, 0.3, 0.008); },
    tick: (A, o, t) => { if (Math.random() < 0.4) A._t1(o, t, 1568, 1560, 1.2, 0.025); } },
  // a SEAF post: a generator, a set left on
  post:   { loop: (A, v) => { A._osc(v, 'sawtooth', 52, 0.025, 150); },
    tick: (A, o, t) => { if (Math.random() < 0.25) { A._n1(o, t, 0.3, 0.02, 2400, 1.4); A.babble(o, t + 0.05, 3 + (Math.random() * 3 | 0), 150, 0.025); } } },
  // a mast: static, Morse, a voice in the static
  radio:  { loop: (A, v) => { A._hiss(v, 2600, 0.016, 1.2); },
    tick: (A, o, t) => { if (Math.random() < 0.3) A.babble(o, t, 4 + (Math.random() * 5 | 0), 160, 0.045); else if (Math.random() < 0.5) for (let i = 0; i < 6; i++) A._t1(o, t + i * 0.11, 820, 820, Math.random() < 0.5 ? 0.05 : 0.1, 0.035); } },
  // a Pelican: turbines over a heavy thrum, higher as it moves off
  pelican:{ vol: 1.3, every: 0.12, loop: (A, v) => { v.eng = A._osc(v, 'sawtooth', 55, 0.07, 300); v.eng0 = 55; A._osc(v, 'triangle', 1900, 0.005); A._hiss(v, 420, 0.09, 0.5, 'lowpass'); },
    tick: (A, o, t) => { A._n1(o, t, 0.08, 0.05, 160, 1); } },
};
export const SCAPE_KINDS = Object.keys(KINDS);

// The voice of every weapon. gap = minimum seconds between two of them, vol = base loudness, f = how it sounds.
const VOICES = {
  // ---- Helldivers, SEAF and stratagem weapons
  rifle:   { gap: 0.07, vol: 1, f: (a, v) => { a._noise(0.07, 3200, 1100, 0.11 * v, 'bandpass', 1.3); a._tone(900, 300, 0.05, 0.03 * v, 'square'); } },
  smg:     { gap: 0.05, vol: 1, f: (a, v) => a._noise(0.035, 4200, 2200, 0.07 * v, 'bandpass', 1.6) },
  grenade: { gap: 0.2,  vol: 1, f: (a, v) => { a._tone(210, 70, 0.14, 0.14 * v, 'triangle'); a._noise(0.1, 700, 200, 0.12 * v); } },
  rocket:  { gap: 0.15, vol: 1, f: (a, v) => { a._noise(0.4, 500, 2400, 0.16 * v, 'bandpass', 0.9); a._tone(140, 55, 0.2, 0.18 * v); } },
  mg:      { gap: 0.06, vol: 1, f: (a, v) => { a._noise(0.07, 2000, 500, 0.12 * v); a._tone(150, 110, 0.05, 0.07 * v, 'square'); } },
  gat:     { gap: 0.045, vol: 1, f: (a, v) => a._noise(0.04, 2600, 1100, 0.08 * v, 'bandpass', 1.1) },
  ac:      { gap: 0.1,  vol: 1, f: (a, v) => { a._noise(0.16, 1600, 140, 0.26 * v); a._tone(120, 52, 0.14, 0.2 * v); } },
  pelican: { gap: 0.11, vol: 0.9, f: (a, v) => { a._noise(0.12, 1500, 200, 0.2 * v); a._tone(130, 60, 0.1, 0.16 * v); } },
  shipgat: { gap: 0.045, vol: 1, f: (a, v) => { a._noise(0.06, 1500, 380, 0.17 * v); a._tone(92, 62, 0.06, 0.12 * v, 'square'); } },
  ult:     { gap: 0.4,  vol: 1, f: (a, v) => { a._noise(0.22, 2200, 160, 0.34 * v); a._tone(210, 48, 0.2, 0.3 * v); a._tone(1500, 300, 0.1, 0.06 * v, 'sawtooth'); } },
  stim:    { gap: 0.4,  vol: 0.8, f: (a, v) => { a._noise(0.18, 5000, 2200, 0.07 * v, 'highpass', 0.8); a._tone(520, 900, 0.18, 0.06 * v, 'triangle', 0.05); } },
  dodge:   { gap: 0.25, vol: 0.7, f: (a, v) => a._noise(0.16, 1200, 3800, 0.08 * v, 'bandpass', 0.9) },
  heal:    { gap: 0.3,  vol: 0.7, f: (a, v) => { a._tone(880, 1320, 0.14, 0.06 * v, 'sine'); a._tone(1320, 1760, 0.12, 0.04 * v, 'sine', 0.1); } },
  thud:    { gap: 0.12, vol: 0.7, f: (a, v) => { a._tone(110, 55, 0.09, 0.12 * v); a._noise(0.06, 700, 200, 0.07 * v); } },
  mortar:  { gap: 0.2,  vol: 1, f: (a, v) => { a._tone(100, 38, 0.22, 0.28 * v); a._noise(0.18, 500, 90, 0.18 * v); a._tone(1300, 450, 0.35, 0.03 * v, 'sine', 0.1); } },
  zap:     { gap: 0.08, vol: 1, f: (a, v) => { a._tone(1500, 260, 0.1, 0.07 * v, 'sawtooth'); a._noise(0.08, 5000, 1500, 0.06 * v, 'bandpass', 2); } },
  beamy:   { gap: 0.12, vol: 1, f: (a, v) => a._tone(720, 690, 0.14, 0.05 * v, 'sawtooth') },     // (0.65) the laser sentry's hum
  flame:   { gap: 0.11, vol: 1, f: (a, v) => a._noise(0.26, 1000, 450, 0.1 * v, 'lowpass', 0.5) },
  rail:    { gap: 0.3,  vol: 1, f: (a, v) => { a._tone(2600, 280, 0.2, 0.16 * v, 'sawtooth'); a._noise(0.14, 3200, 200, 0.2 * v); } },
  missile: { gap: 0.2,  vol: 1, f: (a, v) => { a._noise(0.5, 900, 3400, 0.14 * v, 'highpass', 0.7); a._tone(380, 1100, 0.35, 0.07 * v, 'sawtooth'); } },
  dog:     { gap: 0.1,  vol: 1, f: (a, v) => a._tone(1900, 650, 0.08, 0.06 * v, 'square') },
  frvgun:  { gap: 0.07, vol: 1, f: (a, v) => { a._noise(0.08, 1300, 300, 0.16 * v); a._tone(95, 70, 0.07, 0.1 * v, 'square'); } },
  mechgat: { gap: 0.05, vol: 1, f: (a, v) => { a._tone(105, 85, 0.05, 0.08 * v, 'sawtooth'); a._noise(0.05, 1800, 600, 0.1 * v, 'bandpass', 0.9); } },
  mechrkt: { gap: 0.25, vol: 1, f: (a, v) => { a._noise(0.5, 400, 2000, 0.22 * v, 'bandpass', 0.8); a._tone(90, 40, 0.3, 0.26 * v); } },
  // ---- Terminids: skitter, spit, stomp
  bugsL:   { gap: 0.09, vol: 0.8, f: (a, v) => { a._noise(0.025, 5200, 3600, 0.05 * v, 'bandpass', 3); a._noise(0.025, 4600, 3000, 0.04 * v, 'bandpass', 3, 0.04); } },
  bugsM:   { gap: 0.15, vol: 1, f: (a, v) => { a._noise(0.12, 1500, 500, 0.1 * v, 'bandpass', 1.4); a._tone(320, 140, 0.1, 0.06 * v, 'sine'); } },
  bugsH:   { gap: 0.25, vol: 1, f: (a, v) => { a._tone(75, 38, 0.3, 0.26 * v, 'sawtooth'); a._noise(0.25, 500, 70, 0.2 * v); } },
  // ---- Automatons: blaster, cannon, tank gun
  botsL:   { gap: 0.07, vol: 1, f: (a, v) => { a._tone(1200, 520, 0.06, 0.06 * v, 'square'); a._noise(0.04, 3000, 1500, 0.04 * v, 'bandpass', 1.2); } },
  botsM:   { gap: 0.12, vol: 1, f: (a, v) => { a._tone(620, 190, 0.1, 0.1 * v, 'square'); a._noise(0.09, 1800, 400, 0.12 * v); } },
  botsH:   { gap: 0.3,  vol: 1, f: (a, v) => { a._noise(0.4, 900, 50, 0.3 * v); a._tone(80, 30, 0.35, 0.32 * v); a._tone(700, 200, 0.12, 0.05 * v, 'square'); } },
  // ---- what each enemy type sounds like on screen, between shots
  idle_bugsL:   { gap: 0.5, vol: 0.7, f: (a, v) => { for (let i = 0; i < 3; i++) a._noise(0.02, 6000, 4200, 0.04 * v, 'bandpass', 4, i * 0.05); } },
  idle_bugsM:   { gap: 1.2, vol: 0.8, f: (a, v) => { a._tone(900, 520, 0.35, 0.05 * v, 'sawtooth'); a._noise(0.3, 2500, 900, 0.05 * v, 'bandpass', 2); } },
  idle_bugsH:   { gap: 2.2, vol: 1, f: (a, v) => { a._tone(120, 60, 0.9, 0.16 * v, 'sawtooth'); a._noise(0.8, 400, 90, 0.16 * v, 'lowpass', 1); } },
  idle_botsL:   { gap: 0.6, vol: 0.7, f: (a, v) => { a._tone(500, 760, 0.07, 0.04 * v, 'square'); a._tone(760, 500, 0.06, 0.03 * v, 'square', 0.09); } },
  idle_botsM:   { gap: 1.3, vol: 0.8, f: (a, v) => { a._tone(70, 50, 0.12, 0.12 * v, 'square'); a._noise(0.25, 3000, 900, 0.05 * v, 'highpass', 0.7, 0.08); } },
  idle_botsH:   { gap: 2.0, vol: 1, f: (a, v) => { a._tone(55, 62, 1.1, 0.1 * v, 'sawtooth'); a._noise(1.0, 300, 200, 0.1 * v, 'lowpass', 1.2); } },
  idle_squidsL: { gap: 0.8, vol: 0.7, f: (a, v) => { a._tone(1300, 1450, 0.3, 0.03 * v, 'sine'); a._noise(0.25, 7000, 5000, 0.02 * v, 'bandpass', 3); } },
  idle_squidsM: { gap: 1.4, vol: 0.8, f: (a, v) => { a._tone(880, 880, 0.18, 0.04 * v, 'triangle'); a._tone(1320, 1320, 0.25, 0.03 * v, 'triangle', 0.12); } },
  idle_squidsH: { gap: 2.4, vol: 1, f: (a, v) => { a._tone(70, 46, 1.2, 0.12 * v, 'sine'); a._tone(140, 92, 1.2, 0.05 * v, 'triangle'); a._noise(0.9, 800, 300, 0.04 * v, 'bandpass', 1.5); } },
  civ:          { gap: 0.8, vol: 0.6, f: (a, v) => a._tone(520, 640, 0.15, 0.03 * v, 'sine') },
  // ---- Illuminate: cold hum, warble, deep pulse
  squidsL: { gap: 0.1,  vol: 1, f: (a, v) => a._tone(1700, 950, 0.09, 0.05 * v, 'triangle') },
  // (0.40) an overseer's rifle: a sharp crack with a cold ring after it
  squidsM: { gap: 0.1, vol: 1, f: (a, v) => { a._noise(0.06, 3200, 900, 0.09 * v, 'bandpass', 1.1); a._tone(980, 430, 0.06, 0.05 * v, 'square'); a._tone(1500, 1500, 0.07, 0.018 * v, 'triangle', 0.03); } },
  squidsH: { gap: 0.3,  vol: 1, f: (a, v) => { a._tone(95, 55, 0.4, 0.26 * v, 'sine'); a._tone(190, 130, 0.3, 0.08 * v, 'triangle', 0.05); a._noise(0.25, 600, 120, 0.1 * v); } },
};
