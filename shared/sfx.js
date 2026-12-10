// Ortak ses motoru: tek AudioContext, kanal (bus) karışımı, hazır efektler, ortam sesi ve kendiliğinden çalan müzik.
// Oyunların kendi `new AudioContext()` çağrıları da bu motora bağlanır; yani eski bip sesleri de
// "Efekt" kanalından geçer, yankı alır, sıkıştırılır ve ayarlardaki ses düğmesine uyar.
//
// Kullanım:
//   import { sfx } from '../../shared/sfx.js?v=...';
//   sfx.play('coin');                 // hazır efekt (aşağıdaki LIB listesine bak)
//   sfx.play('hit', { pitch: 1.2, vol: .8 });
//   sfx.scene('balik');               // o oyunun ortam sesi + müziği (kit.js setupKit bunu kendisi çağırır)
//   sfx.duck(.5, .6);                 // müziği kısa süre kıs (büyük patlamalarda)

const Native = window.AudioContext || window.webkitAudioContext;
const KEY = 'ogm-ses';
const DEF = { master: .9, sfx: .85, music: .45, amb: .6 };
const S = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; } })();

let ctx = null, B = null, noiseBuf = null, pending = null;

function build() {
  const real = ctx.destination;
  const g = () => ctx.createGain();
  const master = g(), sfxBus = g(), musicBus = g(), musicDuck = g(), ambBus = g(), dry = g(), wet = g();
  // Tutkal kompresör + güvenlik limitleyici: üst üste binen sesler patlamasın
  const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.ratio.value = 3; glue.attack.value = .01; glue.release.value = .2;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .1;
  master.connect(glue).connect(lim).connect(real);
  // Efektler: kuru + biraz yankı
  const rev = ctx.createConvolver(); rev.buffer = impulse(1.8, 2.6);
  sfxBus.connect(dry).connect(master); sfxBus.connect(rev).connect(wet).connect(master); wet.gain.value = .14;
  musicBus.connect(musicDuck).connect(master); musicBus.connect(rev);
  ambBus.connect(master);
  B = { master, sfx: sfxBus, music: musicBus, musicDuck, amb: ambBus, real };
  applyVol();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Eski kodların "destination"ı artık Efekt kanalı
  Object.defineProperty(ctx, 'destination', { configurable: true, get: () => sfxBus });
}
function impulse(sec, decay) {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
function getCtx() {
  if (!ctx) { ctx = new Native(); build(); }
  return ctx;
}
// Oyunlardaki `new AudioContext()` hep aynı motoru döndürsün
function SharedAC() { return getCtx(); }
SharedAC.prototype = Native.prototype;
try { window.AudioContext = SharedAC; window.webkitAudioContext = SharedAC; } catch {}

const vol = v => v * v; // kaydırıcı → kazanç (kulağa doğrusal gelsin)
function applyVol() {
  if (!B) return; const t = ctx.currentTime;
  B.master.gain.setTargetAtTime(vol(S.master), t, .05);
  B.sfx.gain.setTargetAtTime(vol(S.sfx), t, .05);
  B.music.gain.setTargetAtTime(vol(S.music) * .55, t, .05);
  B.amb.gain.setTargetAtTime(vol(S.amb) * .7, t, .05);
}

// İlk dokunuşta sesi aç (tarayıcı kuralı)
const unlock = () => { getCtx(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (pending) { const p = pending; pending = null; startScene(p); } };
for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, unlock, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; (document.hidden ? ctx.suspend() : ctx.resume()).catch?.(() => {}); });

// ---------- küçük sentez yardımcıları ----------
const rnd = (a, b) => a + Math.random() * (b - a);
function env(node, t, a, peak, d, sustain = 0) {
  const g = node.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a); g.exponentialRampToValueAtTime(Math.max(sustain, .0001), t + a + d);
}
function osc(type, f, t, dur, peak, out, o = {}) {
  const x = ctx.createOscillator(), g = ctx.createGain(); x.type = type; x.frequency.setValueAtTime(f, t);
  if (o.to) x.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? dur));
  if (o.detune) x.detune.value = o.detune;
  env(g, t, o.a ?? .005, peak, dur); x.connect(g).connect(out); x.start(t); x.stop(t + dur + .05); return x;
}
function noise(t, dur, peak, out, o = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = o.rate ?? 1;
  const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f ?? 1200, t); f.Q.value = o.q ?? 1;
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const g = ctx.createGain(); env(g, t, o.a ?? .005, peak, dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .05); return s;
}

// ---------- efekt kütüphanesi ----------
// Her efekt: (t zamanı, p perde çarpanı, out çıkış) → ses çalar
const LIB = {
  click: (t, p, o) => { osc('triangle', 1800 * p, t, .04, .18, o); },
  hover: (t, p, o) => { osc('sine', 1200 * p, t, .03, .06, o); },
  pickup: (t, p, o) => { osc('triangle', 520 * p, t, .09, .22, o, { to: 1040 * p, glide: .08 }); osc('sine', 1560 * p, t + .05, .12, .08, o); },
  coin: (t, p, o) => { osc('square', 988 * p, t, .06, .08, o); osc('square', 1319 * p, t + .06, .22, .08, o); osc('sine', 2637 * p, t + .06, .2, .05, o); },
  cash: (t, p, o) => { noise(t, .08, .25, o, { f: 6000, q: 2 }); [1047, 1319, 1568, 2093].forEach((f, i) => osc('triangle', f * p, t + .03 + i * .045, .25, .12, o)); },
  hit: (t, p, o) => { osc('sine', 160 * p, t, .18, .6, o, { to: 50 * p }); noise(t, .09, .35, o, { f: 1800 * p, q: .8 }); },
  thud: (t, p, o) => { osc('sine', 110 * p, t, .25, .7, o, { to: 40 * p }); noise(t, .12, .2, o, { type: 'lowpass', f: 500 }); },
  crack: (t, p, o) => { noise(t, .18, .5, o, { f: 2500 * p, q: 3, to: 600 }); osc('square', 90 * p, t, .06, .15, o); },
  whoosh: (t, p, o) => { noise(t, .45, .3, o, { f: 300 * p, q: 2.5, to: 3200 * p, a: .15 }); },
  splash: (t, p, o) => { noise(t, .5, .45, o, { type: 'lowpass', f: 3000 * p, to: 400, a: .01 }); noise(t + .05, .35, .2, o, { f: 5000, q: 1.5 }); osc('sine', 300 * p, t, .15, .15, o, { to: 120 }); },
  explode: (t, p, o) => { noise(t, 1.2, .9, o, { type: 'lowpass', f: 2200 * p, to: 80, a: .003 }); osc('sine', 70 * p, t, .8, .9, o, { to: 28 }); duck(.35, 1); },
  step: (t, p, o) => { noise(t, .06, .12, o, { type: 'lowpass', f: rnd(500, 900) * p, q: .7 }); },
  jump: (t, p, o) => { osc('square', 280 * p, t, .14, .08, o, { to: 560 * p }); },
  land: (t, p, o) => { noise(t, .1, .25, o, { type: 'lowpass', f: 700 }); osc('sine', 90 * p, t, .12, .3, o, { to: 50 }); },
  success: (t, p, o) => { [523, 659, 784, 1047].forEach((f, i) => { osc('triangle', f * p, t + i * .09, .35, .16, o); osc('sine', f * 2 * p, t + i * .09, .2, .04, o); }); duck(.6, .8); },
  fanfare: (t, p, o) => { [[523, 0], [659, .12], [784, .24], [1047, .36], [784, .5], [1047, .62]].forEach(([f, d]) => { osc('sawtooth', f * p, t + d, .3, .07, o, { a: .02 }); osc('triangle', f * p, t + d, .45, .12, o); }); duck(.4, 1.4); },
  fail: (t, p, o) => { osc('sawtooth', 300 * p, t, .25, .12, o, { to: 150 * p }); osc('sawtooth', 220 * p, t + .22, .4, .12, o, { to: 90 * p }); },
  error: (t, p, o) => { osc('square', 180 * p, t, .09, .1, o); osc('square', 140 * p, t + .1, .14, .1, o); },
  levelup: (t, p, o) => { for (let i = 0; i < 6; i++) osc('triangle', 440 * Math.pow(1.26, i) * p, t + i * .06, .25, .12, o); duck(.5, 1); },
  zap: (t, p, o) => { osc('sawtooth', 1400 * p, t, .2, .12, o, { to: 120 }); },
  pop: (t, p, o) => { osc('sine', 600 * p, t, .07, .3, o, { to: 1300 * p, glide: .05 }); },
  scrape: (t, p, o) => { noise(t, .12, .15, o, { f: 3500 * p, q: 4 }); },
  engine: (t, p, o) => { osc('sawtooth', 55 * p, t, .4, .15, o); },
  bell: (t, p, o) => { [1, 2.76, 5.4].forEach((m, i) => osc('sine', 660 * p * m, t, 1.2 / (i + 1), .15 / (i + 1), o)); },
  horn: (t, p, o) => { osc('sawtooth', 220 * p, t, .5, .1, o, { a: .04 }); osc('sawtooth', 277 * p, t, .5, .08, o, { a: .04 }); },
  cannon: (t, p, o) => { noise(t, .8, .8, o, { type: 'lowpass', f: 1500, to: 60, a: .002 }); osc('sine', 55 * p, t, .6, .8, o, { to: 30 }); duck(.5, .8); },
  dig: (t, p, o) => { noise(t, .14, .35, o, { type: 'lowpass', f: 900 * p, q: 1.5 }); osc('sine', 130 * p, t, .08, .2, o, { to: 70 }); },
};
let lastPlay = {};
export function play(name, o = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const f = LIB[name]; if (!f) return;
  const now = ctx.currentTime;
  if (lastPlay[name] && now - lastPlay[name] < .025) return; // aynı karede 20 kez çalmasın
  lastPlay[name] = now;
  const g = ctx.createGain(); g.gain.value = (o.vol ?? 1); g.connect(B.sfx);
  const p = (o.pitch ?? 1) * rnd(.96, 1.04); // küçük perde farkı: makineli tüfek tekrarı olmasın
  try { f(now + (o.delay || 0), p, g); } catch {}
  setTimeout(() => g.disconnect(), 3000);
}
export function duck(level = .5, sec = .6) {
  if (!B) return; const g = B.musicDuck.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(level, t, .03); g.setTargetAtTime(1, t + sec * .4, sec * .4);
}

// ---------- ortam sesleri ----------
// Filtrelenmiş gürültü katmanları + yavaş dalgalanma (LFO). Her oyun için farklı karışım.
const AMB = {
  lobi: [{ f: 400, type: 'lowpass', g: .05 }, { f: 2600, q: .8, g: .03, lfo: .3 }],
  balik: [{ f: 500, type: 'lowpass', g: .22, lfo: .09, depth: .8 }, { f: 1800, q: .5, g: .05, lfo: .13 }, { birds: 1 }],
  cuceler: [{ f: 380, type: 'lowpass', g: .26, lfo: .08, depth: .9 }, { f: 900, q: .4, g: .07, lfo: .21 }, { gulls: 1 }],
  moon: [{ f: 90, type: 'lowpass', g: .18 }, { tone: 55, g: .02 }, { f: 3000, q: 8, g: .006, lfo: .05 }],
  robrun: [{ f: 220, type: 'lowpass', g: .12, lfo: .05 }, { f: 1200, q: .4, g: .03 }, { birds: .4 }],
  patates: [{ f: 160, type: 'lowpass', g: .09 }, { tone: 60, g: .012 }],
  igne: [{ f: 1400, q: .6, g: .05, lfo: .15, depth: .7 }, { f: 300, type: 'lowpass', g: .05 }, { birds: 1 }],
  yumurta: [{ f: 250, type: 'lowpass', g: .08 }, { f: 2200, q: .5, g: .02, lfo: .2 }],
  kazi: [{ f: 300, type: 'lowpass', g: .04 }],
};
// ---------- müzik: akor + bas + arpej, her oyuna kendi tonu ----------
const MUS = {
  lobi: { bpm: 92, root: 57, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], lead: 'triangle', pad: 'sine', arp: .5 },
  balik: { bpm: 84, root: 55, scale: [0, 2, 4, 7, 9], prog: [0, 3, 4, 0], lead: 'sine', pad: 'triangle', arp: .35 },
  cuceler: { bpm: 112, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 6, 4], lead: 'square', pad: 'triangle', arp: .55 },
  moon: { bpm: 76, root: 45, scale: [0, 2, 3, 7, 8], prog: [0, 5, 3, 6], lead: 'sine', pad: 'sawtooth', arp: .3 },
  robrun: { bpm: 118, root: 52, scale: [0, 3, 5, 7, 10], prog: [0, 0, 5, 3], lead: 'square', pad: 'triangle', arp: .6 },
  patates: { bpm: 72, root: 48, scale: [0, 3, 5, 7, 10], prog: [0, 5, 3, 4], lead: 'triangle', pad: 'sine', arp: .25 },
  igne: { bpm: 96, root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 4, 5, 3], lead: 'triangle', pad: 'sine', arp: .45 },
  yumurta: { bpm: 100, root: 53, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 4], lead: 'triangle', pad: 'sine', arp: .5 },
  kazi: { bpm: 104, root: 57, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], lead: 'square', pad: 'triangle', arp: .5 },
};
let scene = null, ambNodes = [], musTimer = null;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function stopScene() {
  ambNodes.forEach(n => { try { n.stop?.(); n.disconnect(); } catch {} }); ambNodes = [];
  clearInterval(musTimer); musTimer = null;
}
function startScene(id) {
  stopScene(); scene = id;
  const t = ctx.currentTime;
  for (const L of AMB[id] || []) {
    if (L.birds || L.gulls) { const k = L.birds || L.gulls; const iv = setInterval(() => { if (ctx.state === 'running' && Math.random() < .35 * k) chirp(!!L.gulls); }, 1500); ambNodes.push({ stop: () => clearInterval(iv), disconnect() {} }); continue; }
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(L.g, t, 2); g.connect(B.amb);
    let src;
    if (L.tone) { src = ctx.createOscillator(); src.frequency.value = L.tone; src.connect(g); }
    else { src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = L.type || 'bandpass'; f.frequency.value = L.f; f.Q.value = L.q ?? .7; src.connect(f).connect(g); }
    if (L.lfo) { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = L.lfo; lg.gain.value = L.g * (L.depth ?? .5); lfo.connect(lg).connect(g.gain); lfo.start(); ambNodes.push(lfo); }
    src.start(); ambNodes.push(src, g);
  }
  const M = MUS[id]; if (!M) return;
  const step = 60 / M.bpm / 2; // sekizlik nota
  let next = ctx.currentTime + .3, i = 0;
  const note = (deg, oct) => { const s = M.scale, n = s.length; const o = Math.floor(deg / n); return M.root + 12 * (oct + o) + s[((deg % n) + n) % n]; };
  musTimer = setInterval(() => {
    if (ctx.state !== 'running') { next = ctx.currentTime + .1; return; }
    while (next < ctx.currentTime + .25) {
      const bar = Math.floor(i / 8), beat = i % 8, ch = M.prog[bar % M.prog.length];
      if (beat === 0) { // akor (pad)
        for (const d of [0, 2, 4]) osc(M.pad, mtof(note(ch + d, 0)), next, step * 7.5, .035, B.music, { a: .35, detune: rnd(-6, 6) });
        osc('sine', mtof(note(ch, -1)), next, step * 3.5, .12, B.music, { a: .02 }); // bas
      }
      if (beat === 4) osc('sine', mtof(note(ch + 4, -1)), next, step * 3, .08, B.music, { a: .02 });
      if (Math.random() < M.arp && bar % 8 !== 7) { // arpej / ezgi
        const d = ch + [0, 2, 4, 7, 4, 2, 5, 3][beat] + (Math.random() < .2 ? 1 : 0);
        osc(M.lead, mtof(note(d, 1)), next, step * 1.6, M.lead === 'square' ? .018 : .045, B.music, { a: .01 });
      }
      if (beat % 2 === 0 && bar % 4 !== 3 && M.bpm > 100) noise(next, .04, .025, B.music, { type: 'highpass', f: 7000 }); // hafif hi-hat
      next += step; i++;
    }
  }, 60);
}
function chirp(gull) {
  const t = ctx.currentTime, g = ctx.createGain(); g.gain.value = .25; g.connect(B.amb);
  if (gull) { for (let k = 0; k < 2 + (Math.random() * 3 | 0); k++) osc('sawtooth', rnd(900, 1200), t + k * .22, .18, .03, g, { to: rnd(500, 700), a: .03 }); }
  else { for (let k = 0; k < 2 + (Math.random() * 4 | 0); k++) osc('sine', rnd(2800, 4200), t + k * .09, .06, .03, g, { to: rnd(3000, 5000) }); }
  setTimeout(() => g.disconnect(), 3000);
}
export function setScene(id) {
  if (!ctx || ctx.state !== 'running') { pending = id; return; }
  startScene(id);
}

export function settings() { return S; }
export function setVol(k, v) { S[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} applyVol(); }

export const sfx = { play, duck, scene: setScene, settings, setVol, get ctx() { return getCtx(); } };
