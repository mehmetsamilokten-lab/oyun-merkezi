// Ortak "his" katmanı: ekran sarsıntısı (trauma), parlama, uçan yazı, darbe paketleri.
// Sarsıntı kameranın KENDİSİNİ değil, sadece çizim anındaki görüntüyü oynatır (oyun mantığı bozulmaz).
// gfx.js render() bunu kendisi uygular; oyunun yapması gereken tek şey olay anında feedback() çağırmak.
//
//   import { feedback, shake, popText, flash } from '../../shared/juice.js?v=...';
//   feedback('medium', { pos: mesh.position, sound: 'hit', text: '+50', color: '#ffd34a' });
import * as THREE from 'three';
import { play, duck } from './sfx.js?v=1210-2002';

const KEY = 'ogm-his';
export const prefs = (() => { try { return { shake: 1, flash: 1, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { shake: 1, flash: 1 }; } })();
export function setPref(k, v) { prefs[k] = v; try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} }

let trauma = 0, t = 0, last = performance.now(), camera = null, particles = null;
export function bind(o) { if (o.camera) camera = o.camera; if (o.particles) particles = o.particles; }
export function shake(amount) { trauma = Math.min(1, trauma + amount); }

// gfx.render() çizimden önce apply(), sonra restore() çağırır
const saved = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
let applied = false;
export function apply(cam = camera) {
  const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; // gerçek zaman: oyun yavaşlasa da söner
  if (!cam || trauma <= 0 || prefs.shake <= 0) { trauma = Math.max(0, trauma - 1.4 * dt); return; }
  trauma = Math.max(0, trauma - 1.4 * dt); t += dt * 30;
  const s = trauma * trauma * prefs.shake; // kare: hafif darbe az, büyük darbe çok sallar
  saved.p.copy(cam.position); saved.q.copy(cam.quaternion); applied = true;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  cam.position.addScaledVector(right, .22 * s * Math.sin(t * 1.7)).addScaledVector(up, .16 * s * Math.sin(t * 2.3 + 1));
  cam.rotateZ(.035 * s * Math.sin(t * 1.1 + 2)); // gürültü değil, uyumsuz sinüsler: titreşim değil sallanma
  cam.updateMatrixWorld();
}
export function restore(cam = camera) { if (!applied || !cam) return; cam.position.copy(saved.p); cam.quaternion.copy(saved.q); cam.updateMatrixWorld(); applied = false; }

// Ekran parlaması (ışığa duyarlılık: saniyede en fazla 3; "parlamayı azalt" açıksa hafif renk)
let flashEl = null, lastFlash = 0;
export function flash(color = '#fff', strength = .35) {
  const now = performance.now(); if (now - lastFlash < 340) return; lastFlash = now;
  if (!flashEl) { flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;opacity:0;transition:opacity .25s ease-out'; document.body.appendChild(flashEl); }
  flashEl.style.transition = 'none'; flashEl.style.background = color; flashEl.style.opacity = String(prefs.flash ? strength : strength * .25);
  requestAnimationFrame(() => requestAnimationFrame(() => { flashEl.style.transition = 'opacity .35s ease-out'; flashEl.style.opacity = '0'; }));
}

// Uçan yazı: dünyadaki bir noktanın üstünde (+50, KRİTİK!, vb.) ya da ekran ortasında
let css = false;
export function popText(text, pos = null, o = {}) {
  if (!css) { css = true; const st = document.createElement('style'); st.textContent = `.jpop{position:fixed;z-index:44;pointer-events:none;font:900 22px system-ui;color:#fff;text-shadow:0 2px 0 #0008,0 0 10px #0006;transform:translate(-50%,-50%) scale(.4);animation:jpop 1s cubic-bezier(.2,1.6,.4,1) forwards;white-space:nowrap}
@keyframes jpop{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}15%{transform:translate(-50%,-60%) scale(1.15);opacity:1}30%{transform:translate(-50%,-70%) scale(1)}100%{transform:translate(-50%,-180%) scale(.95);opacity:0}}`; document.head.appendChild(st); }
  let x = innerWidth / 2, y = innerHeight * .42;
  if (pos && camera) { const v = new THREE.Vector3().copy(pos); v.y += o.lift ?? 1.2; v.project(camera); if (v.z > 1) return; x = (v.x + 1) / 2 * innerWidth; y = (1 - v.y) / 2 * innerHeight; }
  const e = document.createElement('div'); e.className = 'jpop'; e.textContent = text; e.style.left = x + 'px'; e.style.top = y + 'px';
  if (o.color) e.style.color = o.color; if (o.size) e.style.fontSize = o.size + 'px';
  document.body.appendChild(e); setTimeout(() => e.remove(), 1100);
}

// Darbe paketleri (game-feel kademeleri)
const TIER = {
  small: { trauma: .12, n: .3, flash: 0 },
  medium: { trauma: .38, n: .7, flash: .12 },
  large: { trauma: .85, n: 1.6, flash: .3 },
};
// o: { pos, sound, pitch, text, color, fx:'dust'|'spark'|..., fxColor, flashColor }
export function feedback(tier = 'medium', o = {}) {
  const T = TIER[tier] || TIER.medium;
  shake(T.trauma);
  if (o.sound !== false) play(o.sound || (tier === 'large' ? 'explode' : tier === 'medium' ? 'hit' : 'pop'), { pitch: o.pitch });
  if (o.pos && particles && o.fx !== false) particles.burst(o.pos.x, o.pos.y + (o.fxY ?? .5), o.pos.z, o.fx || (tier === 'small' ? 'dust' : 'spark'), { ...(o.fxColor ? { color: o.fxColor } : {}), n: Math.round(14 * T.n) });
  if (T.flash && o.flashColor !== false) flash(o.flashColor || '#fff', T.flash);
  if (o.text) popText(o.text, o.pos, { color: o.color, size: tier === 'large' ? 34 : tier === 'medium' ? 26 : 20 });
  if (tier === 'large') duck(.4, 1);
}
