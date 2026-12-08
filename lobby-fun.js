// Lobi etkileşimleri: atari makinelerinde mini oyunlar (rekor tablosu odayla paylaşılır), çeşmeye dilek parası,
// banka oturma, bitki sallama, dron çağırma, tekmelenebilir toplar.
import * as THREE from 'three';
import { Particles } from './shared/fx.js?v=0912-0117';

export function setupFun({ scene, getMe, input, toast, room, P, FR, audio }) {
  const pfx = new Particles(scene, 600);
  const items = [];
  const best = (() => { try { return JSON.parse(localStorage.getItem('ogm-atari') || '{}'); } catch { return {}; } })();
  const board = {}; // oyun → {n, v}
  const tone = (f, d = .1, type = 'triangle', v = .1) => { try { const A = audio(); const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, A.currentTime); g.gain.exponentialRampToValueAtTime(.001, A.currentTime + d); o.connect(g).connect(A.destination); o.start(); o.stop(A.currentTime + d); } catch {} };

  // ---------- mini oyun penceresi ----------
  const css = document.createElement('style'); css.textContent = `#arc{position:fixed;inset:0;z-index:90;background:rgba(10,8,30,.75);display:flex;align-items:center;justify-content:center;font:16px system-ui}
#arc .box{background:#120c2e;border:3px solid #ff5ab4;border-radius:16px;padding:14px;color:#fff;box-shadow:0 0 40px #ff5ab488;text-align:center;max-width:94vw}
#arc canvas{background:#05051a;border-radius:10px;touch-action:none;max-width:88vw;max-height:60vh}#arc button{background:#ff5ab4;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-weight:800;margin:6px}
#arc h2{margin:2px 0 6px;font-size:22px;color:#ffd84a;text-shadow:0 0 12px #ff8a00}`; document.head.appendChild(css);
  const GAMES = {
    balon: { ad: '🎈 Balon Patlat', acik: '15 saniyede olabildiğince çok balon patlat!', run: balon },
    refleks: { ad: '⚡ Refleks', acik: 'Ekran YEŞİL olunca hemen dokun! (5 tur, ortalama ms – düşük iyi)', run: refleks, low: true },
    kule: { ad: '🏗 Kule', acik: 'Kayan bloğu tam üstüne bırak. Kaç kat çıkabilirsin?', run: kule },
    balon2: { ad: '🎈 Balon Patlat (Zor)', acik: 'Daha küçük ve hızlı balonlar. 15 saniye!', run: (c, done) => balon(c, done, true) },
  };
  function openArc(key) {
    const G = GAMES[key]; document.exitPointerLock?.(); input.blocked = true;
    const rec = board[key] ? `Oda rekoru: <b>${board[key].v}</b> (${board[key].n})` : 'Oda rekoru yok';
    const d = document.createElement('div'); d.id = 'arc'; d.innerHTML = `<div class="box"><h2>${G.ad}</h2><div>${G.acik}</div><div style="margin:4px 0;opacity:.8">Senin rekorun: <b>${best[key] ?? '-'}</b> · ${rec}</div><canvas width="420" height="300"></canvas><div><button id="ag">BAŞLA</button><button id="ax" style="background:#444">Çık</button></div></div>`;
    document.body.appendChild(d); const c = d.querySelector('canvas'), x = c.getContext('2d');
    x.fillStyle = '#ffd84a'; x.font = '900 30px system-ui'; x.textAlign = 'center'; x.fillText('HAZIR?', 210, 160);
    const close = () => { d.remove(); input.blocked = false; };
    d.querySelector('#ax').onclick = close;
    d.querySelector('#ag').onclick = () => { d.querySelector('#ag').disabled = true; G.run(c, score => {
      d.querySelector('#ag').disabled = false; d.querySelector('#ag').textContent = 'TEKRAR';
      const better = best[key] === undefined || (G.low ? score < best[key] : score > best[key]);
      if (better) { best[key] = score; try { localStorage.setItem('ogm-atari', JSON.stringify(best)); } catch {} }
      const rb = !board[key] || (G.low ? score < board[key].v : score > board[key].v);
      if (rb) { board[key] = { n: P.name, v: score }; room()?.send({ t: 'skor', g: key, n: P.name, v: score }); }
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 0, 420, 300); x.fillStyle = '#ffd84a'; x.font = '900 34px system-ui'; x.fillText(`SKOR: ${score}`, 210, 140); x.font = '700 18px system-ui'; x.fillStyle = '#fff'; x.fillText(rb ? '🏆 ODA REKORU!' : better ? '⭐ Kişisel rekor!' : 'Bir daha dene', 210, 180);
      tone(rb ? 1046 : 660, .3);
    }); };
  }
  const ptr = (c, e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  function balon(c, done, hard) {
    const x = c.getContext('2d'); let t = 15, score = 0, bs = [], last = performance.now(), sp = 0;
    c.onpointerdown = e => { const [px, py] = ptr(c, e); for (const b of bs) if (!b.pop && Math.hypot(b.x - px, b.y - py) < b.r) { b.pop = .25; score++; tone(500 + score * 20, .06, 'square', .08); break; } };
    (function f() { const now = performance.now(), dt = (now - last) / 1000; last = now; t -= dt; sp -= dt; if (sp <= 0) { sp = hard ? .35 : .5; bs.push({ x: 30 + Math.random() * 360, y: 330, r: hard ? 14 + Math.random() * 8 : 20 + Math.random() * 12, v: (hard ? 110 : 70) + Math.random() * 60, c: `hsl(${Math.random() * 360},90%,60%)` }); }
      x.fillStyle = '#05051a'; x.fillRect(0, 0, 420, 300);
      for (const b of bs) { b.y -= b.v * dt; if (b.pop) { b.pop -= dt; x.strokeStyle = b.c; x.beginPath(); x.arc(b.x, b.y, b.r * (1.6 - b.pop * 2), 0, 7); x.stroke(); continue; } x.fillStyle = b.c; x.beginPath(); x.ellipse(b.x, b.y, b.r * .85, b.r, 0, 0, 7); x.fill(); x.strokeStyle = '#fff6'; x.beginPath(); x.moveTo(b.x, b.y + b.r); x.lineTo(b.x, b.y + b.r + 18); x.stroke(); }
      bs = bs.filter(b => b.y > -40 && !(b.pop !== undefined && b.pop < 0));
      x.fillStyle = '#fff'; x.font = '800 20px system-ui'; x.textAlign = 'left'; x.fillText(`🎈 ${score}`, 12, 28); x.textAlign = 'right'; x.fillText(`⏱ ${Math.max(0, t).toFixed(1)}`, 408, 28); x.textAlign = 'center';
      if (t > 0 && document.getElementById('arc')) requestAnimationFrame(f); else { c.onpointerdown = null; done(score); } })();
  }
  function refleks(c, done) {
    const x = c.getContext('2d'); let round = 0, times = [], state = 'wait', t0 = 0, tid;
    const draw = (col, txt) => { x.fillStyle = col; x.fillRect(0, 0, 420, 300); x.fillStyle = '#fff'; x.font = '900 28px system-ui'; x.textAlign = 'center'; x.fillText(txt, 210, 160); };
    const next = () => { state = 'wait'; draw('#7a1030', `Tur ${round + 1}/5 · BEKLE…`); tid = setTimeout(() => { state = 'go'; t0 = performance.now(); draw('#10a050', 'ŞİMDİ!'); tone(880, .1); }, 900 + Math.random() * 2200); };
    c.onpointerdown = () => { if (state === 'wait') { clearTimeout(tid); draw('#555', 'Erken! +500 ms ceza'); times.push(500); state = 'x'; } else if (state === 'go') { const ms = Math.round(performance.now() - t0); times.push(ms); draw('#103060', `${ms} ms`); state = 'x'; } else return; round++; setTimeout(() => { if (round >= 5) { c.onpointerdown = null; done(Math.round(times.reduce((a, b) => a + b, 0) / times.length)); } else next(); }, 700); };
    next();
  }
  function kule(c, done) {
    const x = c.getContext('2d'); const H = 22; let stack = [{ x: 110, w: 200 }], cur = { x: 0, w: 200, d: 1 }, sp = 160, last = performance.now(), over = false;
    c.onpointerdown = () => { if (over) return; const top = stack[stack.length - 1], l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w); if (r <= l) { over = true; c.onpointerdown = null; done(stack.length - 1); return; } stack.push({ x: l, w: r - l }); tone(300 + stack.length * 30, .08); cur = { x: cur.d > 0 ? 420 - (r - l) : 0, w: r - l, d: -cur.d }; sp += 12; };
    (function f() { const now = performance.now(), dt = (now - last) / 1000; last = now; if (!over) { cur.x += cur.d * sp * dt; if (cur.x < 0) { cur.x = 0; cur.d = 1; } if (cur.x + cur.w > 420) { cur.x = 420 - cur.w; cur.d = -1; } }
      const off = Math.max(0, stack.length - 10) * H; x.fillStyle = '#05051a'; x.fillRect(0, 0, 420, 300);
      stack.forEach((s, i) => { x.fillStyle = `hsl(${i * 25},80%,55%)`; x.fillRect(s.x, 280 - i * H + off, s.w, H - 2); });
      if (!over) { x.fillStyle = `hsl(${stack.length * 25},80%,65%)`; x.fillRect(cur.x, 280 - stack.length * H + off, cur.w, H - 2); }
      x.fillStyle = '#fff'; x.font = '800 20px system-ui'; x.textAlign = 'left'; x.fillText(`Kat: ${stack.length - 1}`, 12, 28); x.textAlign = 'center';
      if (!over && document.getElementById('arc')) requestAnimationFrame(f); })();
  }

  // ---------- etkileşimli nesneler ----------
  const arcs = [[-14, 9, 'balon'], [14, 9, 'refleks'], [-17, -4, 'kule'], [17, -4, 'balon2']];
  for (const [x, z, k] of arcs) items.push({ x, z, r: 2.6, label: () => `Atari: ${GAMES[k].ad}`, fn: () => openArc(k) });
  const FORT = ['Bugün bütün iğneler seni bulacak.', 'Dev balina yemi senden kaçamaz.', 'Ay tozunu bir sen sileceksin.', 'Patatesin gözü sende, seninki ondan çok.', 'Bilet kazırken şans seninle… belki.', 'Korsanlar seni görünce rotayı değiştirecek.', 'Yumurtanın içindekini ilk sen göreceksin.', 'Polis seni tanımayacak.'];
  items.push({ x: 0, z: 0, r: FR + 1.6, label: () => 'Çeşmeye dilek parası at', fn: () => { const me = getMe(); const coin = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .03, 16), new THREE.MeshStandardMaterial({ color: 0xffd34a, metalness: .9, roughness: .2 })); scene.add(coin); const from = me.position.clone().setY(1.6), to = new THREE.Vector3(me.position.x * .4, .62, me.position.z * .4); let t = 0; (function f() { t += 1 / 50; coin.position.lerpVectors(from, to, t).y += Math.sin(t * Math.PI) * 1.5; coin.rotation.x += .4; if (t < 1) requestAnimationFrame(f); else { scene.remove(coin); pfx.burst(to.x, .7, to.z, 'splash', { n: 30, up: 3 }); tone(1200, .15, 'sine'); toast('🪙 Dilek: ' + FORT[Math.random() * FORT.length | 0]); } })(); } });
  let sitting = null;
  for (const a of [0.5, 2.6, 3.7, 5.8]) items.push({ x: Math.sin(a) * 9.5, z: Math.cos(a) * 9.5, r: 2.2, label: () => sitting ? 'Kalk' : 'Banka otur', fn: () => { sitting = sitting ? null : { x: Math.sin(a) * 9.3, z: Math.cos(a) * 9.3, a }; if (!sitting) toast('Kalktın'); } });
  const plants = [];
  scene.traverse(o => { if (o.isMesh && o.material?.color && o.geometry?.type === 'IcosahedronGeometry' && o.material.flatShading) plants.push(o); });
  for (const a of [1.15, 2.0, 4.3, 5.15]) { const px = Math.sin(a) * 18.5, pz = Math.cos(a) * 18.5; items.push({ x: px, z: pz, r: 2.4, label: () => 'Bitkiyi salla', fn: () => { pfx.burst(px, 2.2, pz, 'chips', { color: 0x2fae66, n: 20, up: 2 }); tone(200, .2, 'sawtooth', .04); const ls = plants.filter(l => Math.hypot(l.position.x - px, l.position.z - pz) < 1.5); ls.forEach(l => l.userData.w = 1); } }); }
  // toplar
  const balls = [];
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.45, 20, 14), new THREE.MeshStandardMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); ['#ff5a5a', '#ffffff', '#5ab4ff', '#ffd84a'].forEach((col, k) => { x.fillStyle = col; x.fillRect(k * 32, 0, 32, 64); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: .4 })); m.castShadow = true; const a = i * 2.1 + .4; m.position.set(Math.sin(a) * 13, .45, Math.cos(a) * 13); scene.add(m); balls.push({ m, v: new THREE.Vector3() }); }
  let follow = null;
  items.push({ x: 0, z: 0, r: FR + 3.2, rIn: FR + 1.6, label: () => 'Q · Dron çağır', key: 'key_KeyQ', fn: () => { follow = { t: 25 }; toast('🛸 Bir dron seni takip ediyor (25 sn)'); tone(900, .1); } });

  return {
    onMsg(m) { if (m.t === 'skor' && (!board[m.g] || (GAMES[m.g].low ? m.v < board[m.g].v : m.v > board[m.g].v))) { board[m.g] = { n: m.n, v: m.v }; toast(`🏆 ${m.n} ${GAMES[m.g].ad} oda rekorunu kırdı: ${m.v}`); } },
    tick(dt, drones) {
      const me = getMe(); let hint = '';
      if (me) {
        let best = null, bd = 1e9; for (const it of items) { const d = Math.hypot(me.position.x - it.x, me.position.z - it.z); if (d < it.r && !(it.rIn && d < it.rIn) && d < bd) { bd = d; best = it; } }
        if (best) { hint = (best.key ? '' : 'E · ') + best.label(); if (input.took(best.key || 'key_KeyE')) best.fn(); }
        if (sitting) { me.position.set(sitting.x, .05, sitting.z); me.rotation.y = sitting.a + Math.PI; me.anim = 'Sitting_Idle_Loop'; if (input.move.x || input.move.y) { sitting = null; me.position.y = 0; me.anim = null; } }
        else if (me.anim === 'Sitting_Idle_Loop') me.anim = null;
        if (input.took('key_KeyG')) { me.anim = me.anim === 'Dance_Loop' ? null : 'Dance_Loop'; if (me.anim) toast('💃 Dans! (G ile dur, yürüyünce biter)'); }
        if (me.anim === 'Dance_Loop' && (input.move.x || input.move.y)) me.anim = null;
        for (const b of balls) { const d = b.m.position.clone().setY(0).sub(me.position.clone().setY(0)); const l = d.length(); if (l < .95) { b.v.add(d.normalize().multiplyScalar(9)); b.v.y = 3.5; tone(140, .08, 'sine', .15); }
          b.v.y -= 15 * dt; b.m.position.addScaledVector(b.v, dt); if (b.m.position.y < .45) { b.m.position.y = .45; b.v.y = Math.abs(b.v.y) * .5; if (b.v.y < .5) b.v.y = 0; } b.v.x *= Math.pow(.4, dt); b.v.z *= Math.pow(.4, dt);
          const r = Math.hypot(b.m.position.x, b.m.position.z); if (r < FR + .5) { const n = b.m.position.clone().setY(0).normalize(); b.m.position.x = n.x * (FR + .5); b.m.position.z = n.z * (FR + .5); b.v.reflect(n).multiplyScalar(.8); }
          if (r > 21 && b.m.position.z > -8) { const n = b.m.position.clone().setY(0).normalize(); b.m.position.x = n.x * 21; b.m.position.z = n.z * 21; b.v.reflect(n).multiplyScalar(.7); }
          b.m.rotation.x += b.v.z * dt * 2; b.m.rotation.z -= b.v.x * dt * 2; }
        if (follow && drones?.[0]) { follow.t -= dt; const g = drones[0].g; g.position.lerp(new THREE.Vector3(me.position.x + 1.2, me.position.y + 2.6, me.position.z + 1), Math.min(1, dt * 3)); if (follow.t <= 0) follow = null; }
      }
      for (const l of plants) if (l.userData.w) { l.userData.w = Math.max(0, l.userData.w - dt * 1.2); l.rotation.z = Math.sin(performance.now() / 50) * .3 * l.userData.w; }
      return { hint, droneBusy: !!follow };
    },
  };
}
