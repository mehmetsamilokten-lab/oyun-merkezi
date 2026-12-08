import { createRoom, params, qs } from '../../shared/net.js?v=0912-0117';
import { setupKit } from '../../shared/kit.js?v=0912-0117';
// ===================== İÇERİK =====================
const DEBT = 10_000_000;
const TICKETS = [
  { id: 'cifte', ad: 'Çifte Şans', fiyat: 10, renk: ['#3a8a4a', '#bfe8a8'], cells: 3, k: 2, sym: ['🍒', '🍋', '🔔', '⭐', '🍀', '🍇', '🍉'], tab: [['🍒', 1, .22], ['🍋', 2, .12], ['🔔', 4, .05], ['⭐', 12, .015]], acik: '2 aynı sembol eşleştir' },
  { id: 'hizli', ad: 'Hızlı Para', fiyat: 100, renk: ['#e8892a', '#ffe0a8'], cells: 6, k: 3, sym: ['💵', '💰', '💎', '🃏', '⭐', '🎲', '🪙', '💳'], tab: [['💵', 1, .2], ['💰', 2.5, .1], ['💎', 6, .04], ['⭐', 25, .01]], acik: '3 aynı sembol', kilit: 150 },
  { id: 'elma', ad: 'Yeşil Elma', fiyat: 1000, renk: ['#5aa02c', '#e6f7c0'], cells: 9, k: 3, sym: ['🍏', '🍎', '🐝', '🍃', '🌳', '🐛'], tab: [['🍏', 1, .2], ['🍎', 3, .09], ['🐝', 8, .03], ['🌳', 40, .006]], acik: '3 aynı sembol', kilit: 3000 },
  { id: 'hazine', ad: 'Gömülü Hazine', fiyat: 25000, renk: ['#8a5a2a', '#f2dcae'], cells: 9, k: 3, sym: ['🗝️', '💰', '🏴‍☠️', '⚓', '💎', '🦜'], tab: [['🗝️', 1, .2], ['⚓', 3, .1], ['💰', 8, .035], ['💎', 50, .005]], acik: 'Hazineyi bul: 3 aynı', kilit: 60000 },
  { id: 'kedi', ad: 'Şanslı Kedi', fiyat: 500000, renk: ['#c23a7a', '#ffd6ea'], cells: 12, k: 3, sym: ['🐱', '🐟', '🧶', '🍀', '💎', '🥛', '🐭'], tab: [['🐟', 1, .2], ['🧶', 3, .1], ['💎', 10, .03], ['🐱', 100, .004]], acik: 'JACKPOT: 3 kedi = x100', kilit: 1500000 },
];
const COINS = [{ ad: 'Parmak', r: 9 }, { ad: 'Teneke Bozukluk', r: 13, f: 40 }, { ad: 'Alüminyum Bozukluk', r: 18, f: 400 }, { ad: 'Bakır Bozukluk', r: 24, f: 4000 }, { ad: 'Gümüş Bozukluk', r: 31, f: 50000 }, { ad: 'Altın Bozukluk', r: 40, f: 600000 }];
const UPGS = [
  { id: 'coin', ad: 'Bozukluk', acik: 'Daha geniş kazırsın' },
  { id: 'sans', ad: 'Şans', acik: 'Kazanma ihtimali artar', max: 15, f: l => 60 * 3 ** l },
  { id: 'sunger', ad: 'Sünger', acik: 'Tabaklar daha hızlı temizlenir, daha çok öder', max: 6, f: l => 15 * 4 ** l },
  { id: 'robot', ad: 'Kazı Robotu', acik: 'Biletleri kendi kazır (robota sürükle)', max: 1, f: () => 2500 },
  { id: 'rhiz', ad: 'Robot Hızı', acik: 'Robot daha hızlı kazır', max: 8, f: l => 2000 * 2.6 ** l, need: 'robot' },
  { id: 'rkap', ad: 'Robot Kapasitesi', acik: 'Robot aynı anda daha çok bilet kazır', max: 4, f: l => 6000 * 3 ** l, need: 'robot' },
  { id: 'pervane', ad: 'Masa Pervanesi', acik: 'Seçili bileti otomatik alıp robota üfler', max: 1, f: () => 20000, need: 'robot' },
  { id: 'cop', ad: 'Çöp Kutusu', acik: 'Zarar eden biletleri çöpe atınca ücretin %50’si iade', max: 1, f: () => 300 },
];
const PERKS = [
  { id: 'p5', ad: 'Tüm biletlerde +%10 ödül', max: 5 },
  { id: 'probot', ad: 'Oyuna kazı robotuyla başla', max: 1 },
  { id: 'psunger', ad: 'Büyük süngerle başla', max: 1 },
  { id: 'pxp', ad: 'Elle kazılan biletler 3x XP', max: 1 },
  { id: 'psans', ad: 'Kalıcı +2 şans seviyesi', max: 3 },
];
const CALLS = [500, 2500, 12000, 60000, 300000, 1200000, 4000000];

// ===================== DURUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Kumarbaz' + (Math.random() * 99 | 0);
const KEY = 'kazi-' + P.room + '-' + P.name;
const fresh = perks => ({ para: 20, borc: DEBT, upg: { coin: 0, sans: 0, sunger: perks?.psunger ? 2 : 0, robot: perks?.probot ? 1 : 0, rhiz: 0, rkap: 0, pervane: 0, cop: 0 }, xp: {}, kazanc: 0, call: 0, callT: 240, autoT: 'cifte', plates: 0, perks: perks || {}, pts: 0, olum: 0, bitti: false });
let S; try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const fmt = n => n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? '$' + (n / 1e3).toFixed(1) + 'K' : '$' + (Math.round(n * 100) / 100).toLocaleString('tr-TR');
const lvlOf = id => Math.floor(Math.sqrt((S.xp[id] || 0) / 5));
const luck = () => S.upg.sans + (S.perks.psans || 0) * 2;
const coinR = () => COINS[S.upg.coin].r;

// ===================== SONUÇ ÜRETİMİ =====================
function roll(T) {
  const L = 1 + luck() * .07; let r = Math.random(), acc = 0;
  for (const [s, mult, p] of [...T.tab].reverse()) { acc += p * L; if (r < acc) return { s, mult }; }
  return null;
}
// %7 şansla bir hücrede 🎁 çıkar: bilet bitince aynı türden bedava bilet verir
function bonusify(c, win) { if (Math.random() < .07) { const free = c.map((s, i) => i).filter(i => !win || c[i] !== win.s); c[free[Math.random() * free.length | 0]] = '🎁'; } return c; }
function fill(T, win) {
  const c = Array(T.cells), pool = T.sym.filter(s => !win || s !== win.s);
  let idx = [...Array(T.cells).keys()].sort(() => Math.random() - .5);
  if (win) for (let i = 0; i < T.k; i++) c[idx[i]] = win.s;
  const cnt = {}; if (win) cnt[win.s] = T.k;
  for (const i of idx) if (!c[i]) { let s; do s = pool[Math.random() * pool.length | 0]; while ((cnt[s] || 0) >= T.k - 1); c[i] = s; cnt[s] = (cnt[s] || 0) + 1; }
  return c;
}
const prizeOf = (T, win) => win ? T.fiyat * win.mult * (1 + lvlOf(T.id) * .05) * (1 + (S.perks.p5 || 0) * .1) : 0;

// ===================== BİLET =====================
const W = 340, H = 210;
let tickets = [], active = null, zTop = 10;
function layout(T) { const cols = T.cells <= 3 ? 3 : T.cells <= 6 ? 3 : T.cells <= 9 ? 3 : 4, rows = Math.ceil(T.cells / cols), cw = 62, ch = 46, gx = 12, x0 = 18, y0 = 62; return [...Array(T.cells)].map((_, i) => ({ x: x0 + (i % cols) * (cw + gx), y: y0 + Math.floor(i / cols) * (ch + 10), w: cw, h: ch })); }
function drawBase(cv, T, cells) {
  const x = cv.getContext('2d'); const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, T.renk[0]); g.addColorStop(1, T.renk[0] + 'cc'); x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, W, H, 10); x.fill();
  x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 12; i++) x.fillRect(i * 32 - 10, 0, 12, H);
  x.fillStyle = '#fff'; x.font = '900 26px Trebuchet MS'; x.shadowColor = '#0006'; x.shadowBlur = 4; x.fillText(T.ad.toUpperCase(), 16, 38); x.shadowBlur = 0;
  x.font = '700 12px Trebuchet MS'; x.fillStyle = T.renk[1]; x.fillText(T.acik + ' · ' + fmt(T.fiyat), 16, 54);
  // ödül tablosu
  const tx = W - 104; x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.roundRect(tx - 6, 62, 96, H - 74, 8); x.fill();
  x.font = '700 12px Trebuchet MS'; T.tab.forEach(([s, m], i) => { x.fillStyle = '#fff'; x.fillText(`${s}×${T.k}`, tx, 82 + i * 26); x.fillStyle = '#ffd34a'; x.fillText(fmt(T.fiyat * m * (1 + lvlOf(T.id) * .05)), tx + 34, 82 + i * 26); });
  layout(T).forEach((c, i) => { x.fillStyle = T.renk[1]; x.beginPath(); x.roundRect(c.x, c.y, c.w, c.h, 6); x.fill(); x.font = '30px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(cells[i], c.x + c.w / 2, c.y + c.h / 2 + 2); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; });
}
function drawFoil(cv, T) { const x = cv.getContext('2d'); layout(T).forEach(c => { const g = x.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h); g.addColorStop(0, '#c9ced6'); g.addColorStop(.5, '#f2f4f7'); g.addColorStop(1, '#9aa1ab'); x.fillStyle = g; x.beginPath(); x.roundRect(c.x - 2, c.y - 2, c.w + 4, c.h + 4, 7); x.fill(); x.fillStyle = 'rgba(80,90,100,.35)'; x.font = '900 11px Trebuchet MS'; x.fillText('KAZI', c.x + 18, c.y + 27); }); }
function newTicket(T, toRobot) {
  const win = roll(T), cells = bonusify(fill(T, win), win), el = document.createElement('div'); el.className = 'ticket';
  const base = document.createElement('canvas'), foil = document.createElement('canvas'); base.width = foil.width = W; base.height = foil.height = H; foil.className = 'foil';
  drawBase(base, T, cells); drawFoil(foil, T); el.append(base, foil);
  const t = { T, win, cells, el, base, foil, prize: prizeOf(T, win), bonus: cells.includes('🎁'), done: false, manual: !toRobot, cellsLeft: layout(T).map((c, i) => i), prog: 0 };
  if (toRobot) { robotQ.push(t); renderRobot(); return t; }
  const d = $('table').getBoundingClientRect(); el.style.left = (d.width / 2 - W / 2 + (Math.random() - .5) * 120) + 'px'; el.style.top = (d.height / 2 - H / 2 + (Math.random() - .5) * 80) + 'px';
  $('table').appendChild(el); tickets.push(t); bindTicket(t); focus(t); return t;
}
function focus(t) { if (active) active.el.classList.remove('active'); active = t; t.el.classList.add('active'); t.el.style.zIndex = ++zTop; }
function bindTicket(t) {
  let mode = null, last = null, ox = 0, oy = 0;
  t.el.addEventListener('pointerdown', e => {
    focus(t); t.el.setPointerCapture(e.pointerId); const r = t.foil.getBoundingClientRect(), lx = (e.clientX - r.left) * W / r.width, ly = (e.clientY - r.top) * H / r.height;
    const onCell = !t.done && layout(t.T).some(c => lx > c.x - 4 && lx < c.x + c.w + 4 && ly > c.y - 4 && ly < c.y + c.h + 4);
    mode = onCell ? 'scratch' : 'drag'; last = [lx, ly]; ox = e.clientX - t.el.offsetLeft; oy = e.clientY - t.el.offsetTop; if (onCell) scratch(t, lx, ly, lx, ly);
  });
  t.el.addEventListener('pointermove', e => {
    if (!mode) return; const r = t.foil.getBoundingClientRect(), lx = (e.clientX - r.left) * W / r.width, ly = (e.clientY - r.top) * H / r.height;
    if (mode === 'scratch') { scratch(t, last[0], last[1], lx, ly); last = [lx, ly]; }
    else { t.el.style.left = (e.clientX - ox) + 'px'; t.el.style.top = (e.clientY - oy) + 'px'; }
  });
  t.el.addEventListener('pointerup', e => { if (mode === 'drag') dropTicket(t, e); mode = null; });
}
// ----- efektler: kazıma talaşı, kazanma konfetisi, JACKPOT -----
const fxCss = document.createElement('style'); fxCss.textContent = `.shav{position:fixed;width:5px;height:3px;border-radius:2px;pointer-events:none;z-index:50;animation:shav .7s ease-in forwards}@keyframes shav{to{transform:translate(var(--dx),60px) rotate(400deg);opacity:0}}
.conf{position:fixed;top:-20px;width:9px;height:14px;pointer-events:none;z-index:80;animation:conf linear forwards}@keyframes conf{to{transform:translate(var(--dx),110vh) rotate(900deg)}}
.jack{position:fixed;inset:0;z-index:79;display:flex;align-items:center;justify-content:center;pointer-events:none;font:900 clamp(40px,10vw,110px) system-ui;color:#ffd34a;text-shadow:0 0 30px #ff8a00,0 6px 0 #a04000;animation:jk 2.2s ease forwards}@keyframes jk{0%{transform:scale(.2);opacity:0}15%{transform:scale(1.15);opacity:1}80%{opacity:1}100%{transform:scale(1);opacity:0}}
.shake{animation:shk .5s}@keyframes shk{20%,60%{transform:translate(-8px,4px)}40%,80%{transform:translate(8px,-4px)}}`; document.head.appendChild(fxCss);
function shavings(t, x, y, n = 3) { const r = t.foil.getBoundingClientRect(), sx = r.width / t.foil.width, col = t.T.renk[0]; for (let i = 0; i < n; i++) { const e = document.createElement('div'); e.className = 'shav'; e.style.left = r.left + x * sx + 'px'; e.style.top = r.top + y * sx + 'px'; e.style.background = i % 2 ? '#c8c8c8' : col; e.style.setProperty('--dx', (Math.random() - .5) * 60 + 'px'); document.body.appendChild(e); setTimeout(() => e.remove(), 750); } }
function confetti(n = 60) { const cols = ['#ffd34a', '#ff4a6a', '#4ad0ff', '#7dff6a', '#c46aff']; for (let i = 0; i < n; i++) { const e = document.createElement('div'); e.className = 'conf'; e.style.left = Math.random() * 100 + 'vw'; e.style.background = cols[i % cols.length]; e.style.animationDuration = 1.6 + Math.random() * 1.6 + 's'; e.style.setProperty('--dx', (Math.random() - .5) * 200 + 'px'); document.body.appendChild(e); setTimeout(() => e.remove(), 3400); } }
function jackpot(v) { confetti(160); const j = document.createElement('div'); j.className = 'jack'; j.textContent = 'JACKPOT! ' + fmt(v); document.body.appendChild(j); setTimeout(() => j.remove(), 2300); document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); S.jackpot = (S.jackpot || 0) + 1; }
function scratch(t, x0, y0, x1, y1) {
  if (Math.random() < .45) shavings(t, x1, y1);
  const x = t.foil.getContext('2d'); x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineWidth = coinR() * 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 + .1, y1); x.stroke(); x.globalCompositeOperation = 'source-over';
  sfx.scr(); checkCells(t);
}
function checkCells(t) {
  const x = t.foil.getContext('2d');
  t.cellsLeft = t.cellsLeft.filter(i => { const c = layout(t.T)[i], d = x.getImageData(c.x, c.y, c.w, c.h).data; let a = 0; for (let k = 3; k < d.length; k += 16) if (d[k] > 40) a++; if (a / (d.length / 16) < .35) { x.clearRect(c.x - 3, c.y - 3, c.w + 6, c.h + 6); return false; } return true; });
  if (!t.cellsLeft.length && !t.done) resolve(t);
}
function resolve(t) {
  t.done = true; S.xp[t.T.id] = (S.xp[t.T.id] || 0) + (t.manual ? (S.perks.pxp ? 3 : 1) * 3 : 1);
  const r = document.createElement('div'); r.className = 'res ' + (t.prize > 0 ? 'win' : 'lose'); r.textContent = t.prize > 0 ? `KAZANDIN ${fmt(t.prize)}` : `KAYBETTİN -${fmt(t.T.fiyat)}`; t.el.appendChild(r);
  if (t.prize > 0) { addMoney(t.prize); sfx.win(t.prize / t.T.fiyat); if (t.prize >= t.T.fiyat * 10) jackpot(t.prize); else confetti(Math.min(80, 15 + (t.prize / t.T.fiyat) * 8)); if (t.prize >= t.T.fiyat * 10) brag(`${P.name} ${t.T.ad} biletinden ${fmt(t.prize)} kazandı! 🎉`); }
  else sfx.lose();
  if (t.bonus) { toast('🎁 BONUS: bedava ' + t.T.ad + ' bileti!'); setTimeout(() => newTicket(t.T, !t.manual), 900); }
  setTimeout(() => { if (tickets.includes(t)) { t.el.style.transition = 'transform .4s, opacity .4s'; t.el.style.transform = 'translateY(-40px) scale(.9)'; t.el.style.opacity = '0'; setTimeout(() => remove(t), 400); } }, t.prize > 0 ? 1500 : 2200);
  ui(); save();
}
function remove(t) { t.el.remove(); tickets = tickets.filter(x => x !== t); if (active === t) active = null; }
function dropTicket(t, e) {
  const hit = el => { const r = $(el).getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
  if (hit('trash')) { if (!t.done && S.upg.cop) { addMoney(t.T.fiyat * .5); toast('Çöpe attın, %50 iade'); } else if (!t.done) toast('Kazınmamış bileti çöpe attın…'); remove(t); sfx.lose(); }
  else if (S.upg.robot && !$('robot').classList.contains('hidden') && hit('robot') && !t.done) { if (robotQ.length < robotCap()) { remove(t); t.manual = false; robotQ.push(t); renderRobot(); } else toast('Robot dolu'); }
}
function buy(T, toRobot) { if (S.para < T.fiyat) return toast('Paran yetmiyor'), false; S.para -= T.fiyat; newTicket(T, toRobot); ui(); save(); return true; }
function addMoney(v) { S.para += v; S.kazanc += v; ui(); }

// ===================== ROBOT =====================
let robotQ = [];
const robotCap = () => 1 + S.upg.rkap;
function renderRobot() {
  $('robot').classList.toggle('hidden', !S.upg.robot);
  $('rinfo').textContent = `${robotQ.length}/${robotCap()} · hız ${S.upg.rhiz + 1}`;
  $('rslots').innerHTML = ''; for (let i = 0; i < robotCap(); i++) { const s = document.createElement('div'); s.className = 'rslot'; const t = robotQ[i]; if (t) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(t.base, 0, 0); c.getContext('2d').drawImage(t.foil, 0, 0); s.append(c); const b = document.createElement('i'); b.style.width = t.prog * 100 + '%'; s.append(b); } $('rslots').append(s); }
}
function robotTick(dt) {
  if (!S.upg.robot) return;
  for (const t of robotQ.slice(0, robotCap())) { t.prog += dt * (.25 + S.upg.rhiz * .2) / (t.T.cells / 3); if (t.prog >= 1 && !t.done) { t.done = true; S.xp[t.T.id] = (S.xp[t.T.id] || 0) + 1; if (t.prize > 0) { addMoney(t.prize); if (t.prize >= t.T.fiyat * 10) brag(`${P.name}'in robotu ${fmt(t.prize)} kazandı!`); } else if (S.upg.cop) addMoney(t.T.fiyat * .5); } }
  const before = robotQ.length; robotQ = robotQ.filter(t => !t.done); if (before !== robotQ.length) save();
  if (S.upg.pervane && robotQ.length < robotCap()) { const T = TICKETS.find(t => t.id === S.autoT); if (T && S.para >= T.fiyat && unlocked(T)) buy(T, true); }
}
const unlocked = T => !T.kilit || S.kazanc >= T.kilit;

// ===================== TABAK =====================
function plateGame() {
  if ($('plate')) return;
  const sz = Math.min(360, innerWidth * .45), cv = document.createElement('canvas'); cv.id = 'plate'; cv.width = cv.height = 360; cv.style.width = cv.style.height = sz + 'px';
  const x = cv.getContext('2d');
  const drawPlate = () => { x.clearRect(0, 0, 360, 360); x.fillStyle = '#eef2f6'; x.beginPath(); x.arc(180, 180, 175, 0, 7); x.fill(); x.strokeStyle = '#4a7ad0'; x.lineWidth = 6; x.beginPath(); x.arc(180, 180, 160, 0, 7); x.stroke(); x.fillStyle = '#f8fafc'; x.beginPath(); x.arc(180, 180, 120, 0, 7); x.fill(); };
  drawPlate();
  const dirt = document.createElement('canvas'); dirt.width = dirt.height = 360; const d = dirt.getContext('2d');
  for (let i = 0; i < 26; i++) { d.fillStyle = ['#c8642a', '#d9a03a', '#8a4a20', '#e0c070'][i % 4]; d.globalAlpha = .85; d.beginPath(); const a = Math.random() * 6.28, r = Math.random() * 120; d.ellipse(180 + Math.cos(a) * r, 180 + Math.sin(a) * r, 14 + Math.random() * 26, 10 + Math.random() * 18, Math.random() * 3, 0, 7); d.fill(); }
  d.globalAlpha = 1; for (let i = 0; i < 40; i++) { d.fillStyle = '#f2e6a0'; d.fillRect(100 + Math.random() * 160, 100 + Math.random() * 160, 18, 5); }
  const total = () => { const p = d.getImageData(0, 0, 360, 360).data; let a = 0; for (let i = 3; i < p.length; i += 32) if (p[i] > 30) a++; return a; };
  const t0 = total(); let fast = 0, last = null;
  const render = () => { drawPlate(); x.drawImage(dirt, 0, 0); };
  render(); $('desk').appendChild(cv); $('hintb').textContent = 'Tabağı süngerle ov! (çok hızlı ovarsan kırılabilir)';
  const sp = 18 + S.upg.sunger * 7;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); last = pos(e); });
  cv.addEventListener('pointermove', e => { if (!last) return; const p = pos(e), v = Math.hypot(p[0] - last[0], p[1] - last[1]); d.globalCompositeOperation = 'destination-out'; d.lineWidth = sp * 2; d.lineCap = 'round'; d.globalAlpha = .35; d.beginPath(); d.moveTo(...last); d.lineTo(...p); d.stroke(); d.globalAlpha = 1; d.globalCompositeOperation = 'source-over'; last = p; render(); sfx.scr();
    fast = v > 60 ? fast + 1 : Math.max(0, fast - 1); if (fast > 14 && Math.random() < .08) { done(false); return; }
    if (total() < t0 * .04) done(true); });
  cv.addEventListener('pointerup', () => last = null);
  function pos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 360 / r.width, (e.clientY - r.top) * 360 / r.height]; }
  function done(ok) { if (!cv.isConnected) return; cv.remove(); $('hintb').textContent = ''; if (ok) { const v = platePay(); S.plates++; addMoney(v); toast(`Tabak tertemiz! +${fmt(v)}`); sfx.win(1); } else { toast('💥 Tabak kırıldı! Yavaş yıka…'); sfx.lose(); } save(); }
}
const platePay = () => 1 + S.upg.sunger * 2 + Math.floor(S.plates / 25);

// ===================== PATRON =====================
let ringing = false;
function callTick(dt) {
  if (S.bitti) return;
  S.callT -= dt; if (S.callT > 0) return;
  if (!ringing) { ringing = true; $('phone').classList.add('ring'); sfx.ring(); toast('☎ Patron arıyor! Telefona tıkla'); }
  if (S.callT < -60) { ringing = false; $('phone').classList.remove('ring'); gameOver('Telefona bakmadın. Patron adamlarını yolladı…'); }
}
function answer() {
  if (!ringing) { modal(`<h2>☎ Patron</h2><p>Borcun: <b>${fmt(S.borc)}</b><br>Bir sonraki arama: ${Math.max(0, S.callT | 0)} sn sonra.<br>İstersen şimdiden borç öde.</p><div class="btns"><button class="grn" id="pay10">${fmt(Math.min(S.borc, S.para))} öde</button><button id="mx">Kapat</button></div>`); $('pay10').onclick = () => { const v = Math.min(S.borc, S.para); S.para -= v; S.borc -= v; closeM(); ui(); checkWin(); }; $('mx').onclick = closeM; return; }
  ringing = false; $('phone').classList.remove('ring');
  const due = Math.min(S.borc, CALLS[Math.min(S.call, CALLS.length - 1)] * (1 + Math.max(0, S.call - CALLS.length + 1)));
  modal(`<h2>☎ "Paramı istiyorum."</h2><p>Bu haftaki taksit: <b>${fmt(due)}</b><br>Kalan borç: ${fmt(S.borc)}</p><div class="btns"><button class="grn" id="pay" ${S.para < due ? 'disabled' : ''}>Öde</button><button class="red" id="nopay">Param yok</button></div>`);
  $('pay').onclick = () => { S.para -= due; S.borc -= due; S.call++; S.callT = 240 + S.call * 30; closeM(); toast('Patron şimdilik memnun.'); ui(); save(); checkWin(); };
  $('nopay').onclick = () => { closeM(); gameOver('Taksiti ödeyemedin. Patron "şanssızlık" dedi ve gitti… sen de gittin.'); };
}
function checkWin() { if (S.borc <= 0 && !S.bitti) { S.bitti = true; save(); modal(`<h2>🎉 ARTIK PATRON BİZİZ!</h2><p>Bütün borcu kazı kazanla ödedin. Patron şimdi senin için tabak yıkıyor.<br><br>Toplam kazanç: <b>${fmt(S.kazanc)}</b></p><div class="btns"><button class="grn" id="mx">Kazımaya devam</button></div>`); $('mx').onclick = closeM; brag(`${P.name} bütün borcu ödedi! 👑`); } }
function gameOver(why) {
  const pts = Math.max(1, Math.floor(Math.log10(Math.max(10, S.kazanc))) - 1);
  modal(`<h2>☠ ÖLDÜN</h2><p>${why}<br><br>Kazandığın şans puanı: <b>+${pts} ⭐</b><br>Kalıcı şanslarla baştan başlıyorsun.</p><div class="btns"><button class="grn" id="mx">Baştan başla</button></div>`);
  $('mx').onclick = () => { const perks = S.perks, total = S.pts + pts, olum = S.olum + 1; S = fresh(perks); S.pts = total; S.olum = olum; tickets.forEach(t => t.el.remove()); tickets = []; robotQ = []; closeM(); ui(); save(); };
}

// ===================== UI =====================
function ui() {
  $('money').textContent = fmt(S.para); $('debt').textContent = fmt(S.borc); $('platepay').textContent = '+' + fmt(platePay());
  $('tickets').innerHTML = TICKETS.map(T => unlocked(T) ? `<button class="row" data-t="${T.id}" ${S.para < T.fiyat ? 'disabled' : ''}><span>${T.ad} <span class="lv">Sv.${lvlOf(T.id)}</span>${S.upg.pervane ? `<small>${S.autoT === T.id ? '🌀 pervane bunu alıyor' : 'sağ tık: pervaneye seç'}</small>` : ''}</span><b>${fmt(T.fiyat)}</b></button>` : `<button class="row lock" disabled><span>🔒 ${T.ad}<small>Toplam ${fmt(T.kilit)} kazanınca</small></span></button>`).join('');
  document.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => buy(TICKETS.find(t => t.id === b.dataset.t)); b.oncontextmenu = e => { e.preventDefault(); S.autoT = b.dataset.t; ui(); }; });
  $('upgs').innerHTML = UPGS.map(u => {
    if (u.need && !S.upg[u.need]) return '';
    if (u.id === 'coin') { const n = COINS[S.upg.coin + 1]; return `<button class="row" data-u="coin" ${!n || S.para < n.f ? 'disabled' : ''}><span>${n ? n.ad : COINS[S.upg.coin].ad}<small>Kazı boyutu ${COINS[S.upg.coin].r} → ${n ? n.r : 'MAKS'}</small></span><b>${n ? fmt(n.f) : '✓'}</b></button>`; }
    const l = S.upg[u.id], mx = l >= u.max, c = mx ? 0 : u.f(l); return `<button class="row" data-u="${u.id}" ${mx || S.para < c ? 'disabled' : ''}><span>${u.ad} ${u.max > 1 ? `<span class="lv">${l}/${u.max}</span>` : ''}<small>${u.acik}</small></span><b>${mx ? '✓' : fmt(c)}</b></button>`;
  }).join('');
  document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const id = b.dataset.u; if (id === 'coin') { const n = COINS[S.upg.coin + 1]; if (n && S.para >= n.f) { S.para -= n.f; S.upg.coin++; } } else { const u = UPGS.find(u => u.id === id), c = u.f(S.upg[id]); if (S.para >= c) { S.para -= c; S.upg[id]++; } } sfx.win(1); renderRobot(); ui(); save(); });
  $('perkpts').textContent = `${S.pts} puan · ${S.olum} ölüm`;
  $('perks').innerHTML = PERKS.map(p => { const l = S.perks[p.id] || 0; return `<button class="row" data-p="${p.id}" ${S.pts < 1 || l >= p.max ? 'disabled' : ''}><span>${p.ad}<small>${l}/${p.max}</small></span><b>1 ⭐</b></button>`; }).join('');
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { S.perks[b.dataset.p] = (S.perks[b.dataset.p] || 0) + 1; S.pts--; if (b.dataset.p === 'probot') S.upg.robot = 1; renderRobot(); ui(); save(); });
}
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }
function modal(h) { $('mbody').innerHTML = h; $('modal').classList.remove('hidden'); }
function closeM() { $('modal').classList.add('hidden'); }
$('phone').onclick = answer; $('bplate').onclick = plateGame;
$('trash').onclick = () => { if (active && !active.done) { if (S.upg.cop) addMoney(active.T.fiyat * .5); remove(active); } };
$('blobby').onclick = () => { save(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'kazi' }), 400); };
addEventListener('keydown', e => { if (e.code === 'Space' && active?.done === false) { /* boş */ } });

// ===================== SES =====================
let AC; const ac = () => AC || (AC = new (window.AudioContext || window.webkitAudioContext)());
function tone(f, d, type = 'sine', v = .1) { try { const a = ac(), o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d); } catch {} }
let scrT = 0;
const sfx = { scr: () => { const n = performance.now(); if (n - scrT < 60) return; scrT = n; tone(1800 + Math.random() * 900, .04, 'sawtooth', .02); }, win: k => { [523, 659, 784, 1046].slice(0, k > 5 ? 4 : 3).forEach((f, i) => setTimeout(() => tone(f, .2, 'triangle', .12), i * 90)); }, lose: () => tone(160, .3, 'square', .05), ring: () => { for (let i = 0; i < 6; i++) setTimeout(() => tone(i % 2 ? 900 : 1100, .12, 'square', .05), i * 140); } };

// ===================== AĞ (arkadaş masaları) =====================
const friends = {}, feed = [];
function brag(s) { feed.unshift(s); feed.length = Math.min(feed.length, 6); room?.send({ t: 'b', s }); drawFeed(); }
function drawFeed() { $('feed').innerHTML = Object.entries(friends).map(([n, f]) => `💼 <b>${n}</b> ${fmt(f.para)} · borç ${fmt(f.borc)} <button class="gift" data-n="${n}" title="Paranın %10'unu gönder">🎁</button>`).join('<br>') + (feed.length ? '<hr style="border-color:#34507a">' + feed.join('<br>') : '') || 'Aynı oda kodundaki arkadaşların burada görünür.'; }
const room = createRoom('kazi-' + P.room, {
  onMessage: (from, m) => { if (room.isHost) room.relay(from, m); if (m.t === 'st') { friends[m.n] = m; drawFeed(); } else if (m.t === 'g') onGift(m); else if (m.t === 'b') { feed.unshift(m.s); feed.length = Math.min(feed.length, 6); drawFeed(); toast(m.s); } },
});
// Arkadaşa para gönderme (borcu birlikte kapatmak için)
$('feed').addEventListener('click', e => { const b = e.target.closest('.gift'); if (!b) return; const v = Math.floor(S.para * .1); if (v < 1) return toast('Gönderecek paran yok'); S.para -= v; save(); ui(); room.send({ t: 'g', to: b.dataset.n, from: P.name, v }); brag(`🎁 ${P.name} → ${b.dataset.n}: $${fmt(v)}`); });
function onGift(m) { if (m.to !== P.name) return; S.para += m.v; save(); ui(); toast(`🎁 ${m.from} sana $${fmt(m.v)} gönderdi!`); }
setInterval(() => room.send({ t: 'st', n: P.name, para: S.para, borc: S.borc }), 3000);

// ===================== DÖNGÜ =====================
let lastT = performance.now(), uiT = 0, rT = 0;
function loop(now) { const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; robotTick(dt); callTick(dt); rT -= dt; if (rT <= 0) { rT = .3; renderRobot(); } uiT -= dt; if (uiT <= 0) { uiT = 1; ui(); } requestAnimationFrame(loop); }
ui(); renderRobot(); drawFeed(); requestAnimationFrame(loop);
setTimeout(() => $('flash').classList.remove('on'), 300);
if (!S.plates && !S.kazanc) { modal(`<h2>Batmışsın.</h2><p>Patrona <b>${fmt(DEBT)}</b> borcun var. Cebinde $20.<br><br>Önce tabak yıkayarak biraz para kazan, sonra kazı kazanla şansını dene. Patron arayınca telefonu aç!</p><p style="font-size:12px;opacity:.7">Bu bir oyun: gerçek hayatta kumar insanı batırır.</p><div class="btns"><button class="grn" id="mx">Tabak yıkamaya başla</button></div>`); $('mx').onclick = () => { closeM(); plateGame(); }; }
setInterval(save, 5000);
window.DBG = { S, buy, TICKETS, get tickets() { return tickets; }, resolve, newTicket };

// ===================== %100 LİSTESİ =====================
setupKit({ game: 'kazi', ad: 'Kazı Kazan', P, amac: 'Tabak yıkayıp para kazan, kazı kazan biletleri al, şansını zorla ve 10 milyon dolarlık borcu kapat.',
  ipuclari: ['Tabağı yavaşça sil, hızlı silersen kırılır.', 'Bileti kazı: aynı sembollerden yeterince çıkarsa kazanırsın.', 'Patron arayınca ödeme yap, yoksa oyun biter.', '🎁 sembolü bedava bilet verir. Arkadaşına 🎁 ile para gönderebilirsin.'],
  ctx: () => `para ${Math.round(S.para)} · borç ${Math.round(S.borc)} · tabak ${S.plates} · arama ${S.call}`,
  goals: [
    { id: 'tabak', ad: 'İlk tabağı yıka', ok: () => S.plates >= 1 }, { id: 'tabak50', ad: '50 tabak', ok: () => S.plates >= 50 },
    ...TICKETS.map(T => ({ id: 'b_' + T.id, ad: `${T.ad} bileti kazı`, ok: () => (S.xp[T.id] || 0) > 0 })),
    { id: 'robot', ad: 'Kazıyıcı robot al', ok: () => S.upg.robot > 0 }, { id: 'coin', ad: 'Daha iyi bozukluk', ok: () => S.upg.coin >= 2 }, { id: 'sans', ad: 'Şans yükselt', ok: () => S.upg.sans >= 3 },
    { id: 'k1k', ad: '$1.000 kazan', ok: () => S.kazanc >= 1e3 }, { id: 'k100k', ad: '$100.000 kazan', ok: () => S.kazanc >= 1e5 }, { id: 'k1m', ad: '$1.000.000 kazan', ok: () => S.kazanc >= 1e6 },
    { id: 'patron3', ad: 'Patronu 3 kez öde', ok: () => S.call >= 3 }, { id: 'jackpot', ad: 'JACKPOT vur (x10 ve üstü)', ok: () => (S.jackpot || 0) > 0 }, { id: 'borc', ad: 'BORCU KAPAT', ok: () => S.borc <= 0 },
  ] });
