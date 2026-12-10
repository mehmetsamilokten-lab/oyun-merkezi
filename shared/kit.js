// Ortak oyun araçları: HUD, ses, modal, lobiye dönüş, host-otoriter ağ yardımcıları.
// Kullanım: import { $, toast, hint, tone, chime, Modal, lobbyButton, HostSync } from '../../shared/kit.js?v=1210-2002';
import { createRoom, qs } from './net.js?v=1210-2002';
import { V } from '../ver.js?v=1210-2002';
import { sfx } from './sfx.js?v=1210-2002';
import { prefs as juicePrefs, setPref as setJuicePref } from './juice.js?v=1210-2002';
export { sfx };
// Yeni sürüm yayınlandıysa (tarayıcı eski dosyayı tutuyorsa) sayfayı taze adresle yeniden aç
fetch(new URL('../version.json', import.meta.url).href + '?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.v !== V && V !== 'dev') { const q = new URLSearchParams(location.search); if (q.get('r')) return; q.set('r', Date.now()); location.replace(location.pathname + '?' + q); } }).catch(() => {});

export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return s - Math.floor(s); };
export const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : (Math.round(n * 100) / 100).toString();

let toastT;
export function toast(s, ms = 2800) { const e = $('toast'); if (!e) return; e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
let lastHint = null;
export function hint(s) { if (s === lastHint) return; lastHint = s; const e = $('prompt'); if (!e) return; e.textContent = s; e.classList.toggle('on', !!s); }

let AC;
export function tone(f, d = .1, type = 'sine', v = .1) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d); } catch {} }
export const chime = () => { tone(660, .2, 'triangle'); setTimeout(() => tone(990, .25, 'triangle'), 90); };

// Modal: #modal (.overlay) + #mbody. Açılınca girdiyi kilitler.
export class Modal {
  constructor(input, canvas) { this.input = input; this.canvas = canvas; this.touch = matchMedia('(pointer:coarse)').matches; $('modal')?.addEventListener('click', e => { if (e.target.id === 'modal') this.close(); }); }
  get open() { return !$('modal').classList.contains('hidden'); }
  show(html, binds = {}) { $('mbody').innerHTML = html; $('modal').classList.remove('hidden'); this.input.blocked = true; document.exitPointerLock?.(); for (const [sel, fn] of Object.entries(binds)) $('mbody').querySelectorAll(sel).forEach(el => el.onclick = () => fn(el)); }
  close() { $('modal').classList.add('hidden'); this.input.blocked = false; if (!this.touch) this.canvas.requestPointerLock?.(); }
}

export function lobbyButton(P, from, beforeLeave) { const b = $('blobby'); if (b) b.onclick = () => { beforeLeave?.(); $('flash')?.classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from }), 400); }; setTimeout(() => $('flash')?.classList.remove('on'), 300); }

// Host-otoriter oda: istemci act() gönderir, host hostAct() çalıştırır ve fx() ile herkese yayar.
// h: { key, onAct(m, from), onFx(m), getState(), setState(s), getFull(), setFull(f), onReady(isHost), remotes }
export class HostSync {
  constructor(h) {
    this.h = h;
    this.room = createRoom(h.key, {
      onReady: isH => h.onReady?.(isH),
      onJoin: id => { const f = h.getFull?.(); if (f) this.room.sendTo(id, { t: 'full', ...f }); },
      onLeave: id => h.remotes?.del(id),
      onMessage: (from, m) => {
        if (m.t === 'p') { if (this.isHost) this.room.relay(from, m); h.remotes?.upd(m); return; }
        if (m.t === 'act') { if (this.isHost) h.onAct(m, from); return; }
        if (m.t === 'fx') return this.#deliver(m);
        if (this.isHost) return;
        if (m.t === 's') h.setState?.(m.st);
        else if (m.t === 'full') h.setFull?.(m);
        else h.onMsg?.(m);
      },
    });
  }
  get isHost() { return !this.room || this.room.isHost; }
  get id() { return this.room?.id || 'me'; }
  send(m) { this.room?.send(m); }
  act(m) { if (this.isHost) this.h.onAct(m, this.id); else this.send({ t: 'act', ...m }); }
  fx(m) { const msg = { t: 'fx', ...m }; this.#deliver(msg); this.send(msg); }
  #deliver(m) { if (m.to && m.to !== this.id) return; this.h.onFx?.(m); }
  pushState() { this.send({ t: 's', st: this.h.getState() }); }
  pos(P, x, y, z, r, a = 0) { if (this.room) this.send({ t: 'p', id: this.room.id, n: P.name, c: P.color, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2), a }); }
}

// Kişisel kayıt (oda + isim bazlı)
export function personal(key, def) { let d = def; try { d = Object.assign(def, JSON.parse(localStorage.getItem(key) || '{}')); } catch {} return [d, () => { try { localStorage.setItem(key, JSON.stringify(d)); } catch {} }]; }

// ===================== %100 BAŞARI SİSTEMİ + AMAÇ KARTI + EKSİK BİLDİR =====================
// setupKit({ game:'balik', ad:'Büyük Balık', P, amac:'Tek cümlelik amaç', ipuclari:['...'], goals:[{id, ad, ok:()=>bool}], ctx:()=>'durum özeti' })
export const goalPct = id => { try { const s = JSON.parse(localStorage.getItem('ogm-basari-' + id) || 'null'); return s ? Math.round(s.done.length / s.total * 100) : null; } catch { return null; } };
const REPO = 'mehmetsamilokten-lab/oyun-merkezi';
export function setupKit(o) {
  const key = 'ogm-basari-' + o.game;
  let done = []; try { done = JSON.parse(localStorage.getItem(key) || '{}').done || []; } catch {}
  const save = () => { try { localStorage.setItem(key, JSON.stringify({ done, total: o.goals.length })); } catch {} };
  save();
  const css = document.createElement('style'); css.textContent = `
#kitbar{position:fixed;right:14px;top:58px;z-index:11;display:flex;gap:6px}#kitbar button{background:rgba(10,14,24,.78);color:#fff;border:1px solid #ffffff33;border-radius:8px;padding:6px 9px;font:700 13px system-ui;cursor:pointer}
#kitpop{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}#kitpop .k{background:#fffaf0;color:#2a2010;border-radius:14px;padding:18px 20px;width:min(460px,92vw);max-height:84vh;overflow:auto;font:15px system-ui;box-shadow:0 10px 40px #0008}
#kitpop h2{margin:0 0 8px;font-size:20px}#kitpop .g{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #0001}#kitpop .g.ok{color:#1d7a3a}#kitpop .bar{height:10px;background:#0002;border-radius:5px;overflow:hidden;margin:6px 0 12px}#kitpop .bar i{display:block;height:100%;background:#e0a030}
#kitpop button{background:#2a2010;color:#fff;border:0;border-radius:8px;padding:9px 14px;font:700 14px system-ui;margin:4px 4px 0 0;cursor:pointer}#kitpop .chip{background:#efe4cc;color:#2a2010;padding:6px 10px;font-weight:600}#kitpop .chip.on{background:#e0a030;color:#fff}
#kitpop textarea{width:100%;box-sizing:border-box;min-height:80px;border-radius:8px;border:1px solid #0003;padding:8px;font:15px system-ui;margin-top:8px}
#kittoast{position:fixed;left:50%;top:18%;transform:translateX(-50%) scale(.9);z-index:61;background:linear-gradient(90deg,#e0a030,#f5c860);color:#2a1a00;padding:10px 18px;border-radius:12px;font:800 16px system-ui;opacity:0;transition:.3s;pointer-events:none;box-shadow:0 6px 20px #0006}#kittoast.on{opacity:1;transform:translateX(-50%) scale(1)}`;
  document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'kitbar'; if (o.pos) Object.assign(bar.style, o.pos); bar.innerHTML = `<button id="kitset" title="Ses ve görüntü ayarları">⚙️</button><button id="kitgoal">🏆 <span></span></button><button id="kitbug" title="Eksik / hata bildir">🐞</button><button id="kithelp">❔</button>`; document.body.appendChild(bar);
  const tst = document.createElement('div'); tst.id = 'kittoast'; document.body.appendChild(tst);
  const upd = () => { bar.querySelector('#kitgoal span').textContent = `%${Math.round(done.length / o.goals.length * 100)}`; };
  const pop = (html, binds = {}) => { close(); const d = document.createElement('div'); d.id = 'kitpop'; d.innerHTML = `<div class="k">${html}</div>`; d.onclick = e => { if (e.target === d) close(); }; document.body.appendChild(d); document.exitPointerLock?.(); for (const [s, f] of Object.entries(binds)) d.querySelectorAll(s).forEach(el => el.onclick = () => f(el)); return d; };
  const close = () => document.getElementById('kitpop')?.remove();
  const showGoals = () => pop(`<h2>🏆 %100 Listesi · ${o.ad}</h2><div class="bar"><i style="width:${done.length / o.goals.length * 100}%"></i></div><b>${done.length}/${o.goals.length}</b>${o.goals.map(g => `<div class="g ${done.includes(g.id) ? 'ok' : ''}">${done.includes(g.id) ? '✅' : '⬜'} ${g.ad}</div>`).join('')}<br><button id="x">Kapat</button>`, { '#x': close });
  const showHelp = () => pop(`<h2>${o.ad}</h2><p style="font-size:17px"><b>Amaç:</b> ${o.amac}</p>${(o.ipuclari || []).map(t => `<div class="g">👉 ${t}</div>`).join('')}<br><button id="x">Başla!</button>`, { '#x': close });
  const TAGS = ['Bozuk / hata', 'Anlamadım', 'Sıkıcı', 'Çok zor', 'Çok kolay', 'Eksik özellik', 'Videodaki gibi değil', 'Tablette sorun', 'Görüntü kötü'];
  const showBug = () => {
    const sel = new Set();
    const d = pop(`<h2>🐞 Eksik / Hata Bildir</h2><p style="margin:0 0 6px">Neyi beğenmedin? Seç ve istersen birkaç kelime yaz (tabletin mikrofonuyla da yazdırabilirsin).</p>${TAGS.map(t => `<button class="chip" data-t="${t}">${t}</button>`).join('')}<textarea id="kbt" placeholder="Örn: balık tutunca hiçbir şey olmuyor / videodaki gibi tekne yok"></textarea><br><button id="gh">GitHub'a gönder</button><button id="cp">Kopyala (sohbete yapıştır)</button><button id="x" style="background:#999">Vazgeç</button><p id="kbm" style="font-size:12px;opacity:.7"></p>`,
      { '.chip': el => { const t = el.dataset.t; sel.has(t) ? sel.delete(t) : sel.add(t); el.classList.toggle('on'); }, '#x': close });
    const text = () => `Oyun: ${o.ad} (${o.game})\nEtiket: ${[...sel].join(', ') || '-'}\nNot: ${d.querySelector('#kbt').value || '-'}\nDurum: ${(o.ctx?.() || '-')}\nBaşarı: ${done.length}/${o.goals.length}\nCihaz: ${navigator.userAgent.slice(0, 90)} · ${innerWidth}x${innerHeight}`;
    d.querySelector('#gh').onclick = () => { const t = text(); open(`https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`[${o.ad}] ${[...sel][0] || 'Not'}: ${(d.querySelector('#kbt').value || '').slice(0, 50)}`)}&body=${encodeURIComponent(t)}&labels=geri-bildirim`, '_blank'); d.querySelector('#kbm').textContent = 'GitHub sayfası açıldı: orada yeşil "Submit" düğmesine bas. Claude bunları okuyabiliyor.'; };
    d.querySelector('#cp').onclick = async () => { try { await navigator.clipboard.writeText(text()); d.querySelector('#kbm').textContent = 'Kopyalandı! Claude ile sohbete yapıştır.'; } catch { d.querySelector('#kbt').value = text(); d.querySelector('#kbm').textContent = 'Kutudaki yazıyı seçip kopyala.'; } };
  };
  const showSet = () => {
    const st = sfx.settings(), row = (k, ad, v) => `<div class="g" style="align-items:center"><span style="width:110px">${ad}</span><input type="range" min="0" max="1" step=".05" value="${v}" data-k="${k}" style="flex:1"></div>`;
    const q = (() => { try { return localStorage.getItem('ogm-kalite'); } catch { return null; } })();
    const d = pop(`<h2>⚙️ Ayarlar</h2>${row('master', '🔊 Genel ses', st.master)}${row('music', '🎵 Müzik', st.music)}${row('sfx', '💥 Efektler', st.sfx)}${row('amb', '🌊 Ortam sesi', st.amb)}${row('shake', '📳 Ekran sallanması', juicePrefs.shake)}
      <div class="g"><label style="display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" id="kfl" ${juicePrefs.flash ? '' : 'checked'} style="width:auto;margin:0"> Parlamaları azalt</label></div>
      <div class="g" style="align-items:center"><span style="width:110px">🖥️ Grafik</span><button class="chip ${q !== 'dusuk' && q !== 'yuksek' ? 'on' : ''}" data-q="">Otomatik</button><button class="chip ${q === 'dusuk' ? 'on' : ''}" data-q="dusuk">Düşük (tablet)</button><button class="chip ${q === 'yuksek' ? 'on' : ''}" data-q="yuksek">Yüksek</button></div>
      <br><button id="x">Kapat</button>`, { '#x': close });
    d.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => { const k = r.dataset.k, v = +r.value; if (k === 'shake') setJuicePref('shake', v); else sfx.setVol(k, v); if (k === 'sfx') sfx.play('click'); });
    d.querySelector('#kfl').onchange = e => setJuicePref('flash', e.target.checked ? 0 : 1);
    d.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { try { b.dataset.q ? localStorage.setItem('ogm-kalite', b.dataset.q) : localStorage.removeItem('ogm-kalite'); } catch {} location.reload(); });
  };
  bar.querySelector('#kitset').onclick = showSet;
  sfx.scene(o.game);
  bar.querySelector('#kitgoal').onclick = showGoals; bar.querySelector('#kitbug').onclick = showBug; bar.querySelector('#kithelp').onclick = showHelp;
  const introKey = 'ogm-intro-' + o.game; if (!localStorage.getItem(introKey)) { try { localStorage.setItem(introKey, '1'); } catch {} setTimeout(showHelp, 900); }
  let tT; const award = g => { done.push(g.id); save(); upd(); tst.textContent = `🏆 ${g.ad}  (%${Math.round(done.length / o.goals.length * 100)})`; tst.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => tst.classList.remove('on'), 2600); sfx.play('levelup'); if (done.length === o.goals.length) { sfx.play('fanfare'); }
    if (done.length === o.goals.length) setTimeout(() => pop(`<h2>🎉 %100 TAMAMLANDI!</h2><p>${o.ad} oyununun bütün hedeflerini bitirdin.</p><button id="x">Harika</button>`, { '#x': close }), 2800); };
  setInterval(() => { for (const g of o.goals) if (!done.includes(g.id)) { let ok = false; try { ok = g.ok(); } catch {} if (ok) { award(g); break; } } }, 1000);
  upd();
  return { done: id => { const g = o.goals.find(g => g.id === id); if (g && !done.includes(id)) award(g); }, open: showGoals };
}
