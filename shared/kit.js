// Ortak oyun araçları: HUD, ses, modal, lobiye dönüş, host-otoriter ağ yardımcıları.
// Kullanım: import { $, toast, hint, tone, chime, Modal, lobbyButton, HostSync } from '../../shared/kit.js';
import { createRoom, qs } from './net.js';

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
