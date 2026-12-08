import * as THREE from 'three';
import { Input } from '../../shared/input.js?v=0912-0117';
import { makeAvatar } from '../../shared/avatar.js?v=0912-0117';
import { createRoom, Remotes, params, qs } from '../../shared/net.js?v=0912-0117';
import { toast, hint, tone, chime, setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';
import { Particles } from '../../shared/fx.js?v=0912-0117';

// ===================== İÇERİK =====================
// Katmanlar (dıştan içe). ag: vuruş başına tedirginlik, val: satış değeri
const LAY = [
  { ad: 'Kabuk', c: 0xe9dfc6, hp: 2, ag: .5, val: 1 },
  { ad: 'Zar', c: 0xd98a9a, hp: 2, ag: 1.8, val: 3 },
  { ad: 'Et', c: 0xb0603a, hp: 1, ag: .8, val: 1 },
  { ad: 'Atardamar', c: 0xd01a2a, hp: 2, ag: 2.4, val: 6 },
  { ad: 'Kemik', c: 0xf2d77a, hp: 3, ag: 1.4, val: 8 },
  { ad: 'Kristal', c: 0x5ae8ff, hp: 4, ag: 2, val: 22 },
  { ad: 'Muhafız', c: 0x3a1a4a, hp: 255, ag: 0, val: 0 },
  { ad: 'Kalp', c: 0xff2040, hp: 10, ag: 6, val: 0 },
];
const TOOLS = {
  kazma1: { ad: 'Kazma', ic: '⛏️', dmg: 1, dur: 60, can: [0, 2, 7] },
  keski: { ad: 'Keski', ic: '🪛', dmg: 2, dur: 50, can: [1, 2, 3, 7] },
  kazma2: { ad: 'Kazma II', ic: '⚒️', dmg: 2, dur: 100, can: [0, 1, 2, 4, 7] },
  kazma3: { ad: 'Kazma III', ic: '🔨', dmg: 3, dur: 160, can: [0, 1, 2, 3, 4, 5, 7] },
  siva: { ad: 'Sıva (topla)', ic: '🧹' },
  dinamit: { ad: 'Dinamit', ic: '🧨' },
};
const SHOP = [
  { id: 'kazma1', ad: 'Kazma', acik: 'Kabuk ve et kırar', f: 15, tier: 0 },
  { id: 'kova', ad: 'Büyük Kova', acik: 'Kova kapasitesi 15 → 40', f: 60, tier: 1 },
  { id: 'keski', ad: 'Keski', acik: 'Zar ve atardamar keser', f: 40, tier: 1 },
  { id: 'botkazi', ad: 'Kazı Robotu', acik: 'Bulunduğun yere kurulur, etrafındaki kabuk ve eti kendi kazar (tedirginliği artırır!)', f: 200, tier: 1 },
  { id: 'kazma2', ad: 'Kazma II', acik: 'Kabuk, zar, kemik. 2x hasar', f: 120, tier: 1 },
  { id: 'kazma3', ad: 'Kazma III', acik: 'Kristal dahil her şey. 3x hasar', f: 380, tier: 2 },
  { id: 'bottopla', ad: 'Toplayıcı Robot', acik: 'Etrafındaki parçaları süpürüp kendisi satar, para sana gelir', f: 350, tier: 2 },
  { id: 'dinamit', ad: 'Dinamit', acik: 'Patlama: geniş alan. Muhafız katmanını kırar', f: 150, tier: 2 },
];
const QUESTS = [
  { t: 0, v: 60, msg: 'ORTA SEVİYE kilidi açıldı! Terminalde yeni aletler var.', tier: 1 },
  { t: 1, v: 120, msg: 'Zar raporu tamam. Atardamar numunesi isteniyor.' },
  { t: 3, v: 200, msg: 'PROFESYONEL seviye açıldı! Dinamit ve Kazma III.', tier: 2 },
  { t: 4, v: 300, msg: 'Muhafız katmanına ulaşıldı. Artık patlayıcılarla kaldırılabilir!', tier: 3 },
];

// ===================== KURULUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Bilimci' + (Math.random() * 99 | 0);
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a1410); scene.fog = new THREE.Fog(0x0a1410, 30, 95);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .05, 200); scene.add(camera);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, ...o });
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return s - Math.floor(s); };

// ----- laboratuvar -----
scene.add(new THREE.HemisphereLight(0xf4fff8, 0x2a3a30, 1.3));
const key = new THREE.SpotLight(0xfff4e0, 420, 55, .55, .5); key.position.set(0, 25, 9); key.target.position.set(0, 10, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key, key.target);
for (const [x, z] of [[-12, 10], [12, 8], [0, -14]]) { const s2 = new THREE.SpotLight(0xfff0dc, 260, 60, .5, .6); s2.position.set(x * 1.5, 17, z * 1.5); s2.target.position.set(0, 10, 0); scene.add(s2, s2.target); }
for (const [x, z] of [[-24, -24], [24, -24], [-24, 24], [24, 24], [0, -27], [0, 27], [-27, 0], [27, 0]]) { const l = new THREE.PointLight(0x5aff8a, 12, 26); l.position.set(x, 8, z); scene.add(l); add(new THREE.BoxGeometry(3, .2, .5), new THREE.MeshBasicMaterial({ color: 0x8affb0 }), x, 25.9, z); }
const floorTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#2a332e'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#1a201c'; g.lineWidth = 4; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(15, 15); t.colorSpace = THREE.SRGBColorSpace; return t; })();
add(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), M(0xffffff, { map: floorTex }));
for (const [x, z, r] of [[0, -30, 0], [0, 30, Math.PI], [-30, 0, Math.PI / 2], [30, 0, -Math.PI / 2]]) { const w = add(new THREE.PlaneGeometry(60, 26), M(0x26302a), x, 13, z); w.rotation.y = r; }
add(new THREE.PlaneGeometry(60, 60).rotateX(Math.PI / 2), M(0x141a16), 0, 26, 0);
// stripes
const stripe = new THREE.MeshBasicMaterial({ color: 0x3aff7a }); for (const [x, z, r] of [[0, -29.9, 0], [0, 29.9, Math.PI], [-29.9, 0, Math.PI / 2], [29.9, 0, -Math.PI / 2]]) add(new THREE.PlaneGeometry(60, .12), stripe, x, 2.4, z).rotation.y = r;
// kaide + iskele
add(new THREE.CylinderGeometry(4.6, 5, .5, 32), M(0x444c48, { metalness: .5 }), 0, .25, 0);
const ring = (y, r1, r2) => { const m = add(new THREE.RingGeometry(r1, r2, 40).rotateX(-Math.PI / 2), M(0x6a706c, { metalness: .6, side: THREE.DoubleSide }), 0, y, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.CylinderGeometry(.08, .08, y), M(0x3a403c), Math.cos(a) * (r2 - .2), y / 2, Math.sin(a) * (r2 - .2)); } return m; };
ring(6, 7.2, 10); ring(15, 7.2, 9.8); ring(19, 4.4, 7);
const ramp = add(new THREE.BoxGeometry(8.5, .2, 2.4), M(0x6a706c, { metalness: .6 }), 14, 3, 0); ramp.rotation.z = Math.atan2(6, 8);
const padM = new THREE.MeshBasicMaterial({ color: 0x3aff7a }); const pad1 = add(new THREE.CylinderGeometry(.7, .7, .06, 20), padM, -8.6, 6.05, 0), pad2 = add(new THREE.CylinderGeometry(.7, .7, .06, 20), padM, -8.5, 15.05, 0), pad3 = add(new THREE.CylinderGeometry(.7, .7, .06, 20), padM, -5.7, 19.05, 0);
// istasyonlar
const ST = { depo: [-20, 14], shop: [20, -16], calm: [-20, -16] };
function station(x, z, col, label) { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); add(new THREE.BoxGeometry(2.2, 1.6, 1.2), M(0x3a423e, { metalness: .4 }), 0, .8, 0, g); const s = add(new THREE.PlaneGeometry(1.9, .9), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 380; c.height = 180; const q = c.getContext('2d'); q.fillStyle = '#041008'; q.fillRect(0, 0, 380, 180); q.fillStyle = col; q.font = '900 40px monospace'; q.textAlign = 'center'; label.split('\n').forEach((l, i) => q.fillText(l, 190, 76 + i * 50)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }), 0, 2.2, 0, g); s.lookAt(0, 2.2, 0); s.position.set(0, 2.2, 0); g.lookAt(0, 0, 0); const l = new THREE.PointLight(col, 8, 6); l.position.set(0, 2.5, 1); g.add(l); return g; }
station(...ST.depo, '#6dff9a', 'KAYNAK\nDEPOSU'); station(...ST.shop, '#ffd34a', 'ALET\nTERMİNALİ'); station(...ST.calm, '#5ae8ff', 'IŞIKLI\nTERMİNAL');
const colliders = Object.values(ST).map(([x, z]) => [x, z, 1.5]);

// ===================== YUMURTA (voksel) =====================
const VS = .5, A = 7.5, B = 10, EC = new THREE.Vector3(0, 10.5, 0), HX = 15, HY = 20, NX = 2 * HX + 1, NY = 2 * HY + 1, NZ = NX, N = NX * NY * NZ;
const vtype = new Int8Array(N).fill(-1), hp = new Uint8Array(N), vidx = new Int32Array(N).fill(-1), cells = [];
const idx = (ix, iy, iz) => (ix + HX) + NX * ((iy + HY) + NY * (iz + HX));
function layerAt(x, y, z, seed) {
  const r = Math.hypot(x / A, y / B, z / A); if (r > 1) return -1;
  if (r > .88) return 0; if (r > .78) return 1;
  if (r > .6) { const th = Math.atan2(z, x), ph = Math.acos(Math.max(-1, Math.min(1, y / B / r))); return Math.abs(Math.sin(th * 4 + ph * 6 + seed) * Math.cos(ph * 3 - th * 2)) < .14 ? 3 : 2; }
  if (r > .44) { const h = hash(x, y, z + seed); return h < .1 ? 5 : h < .7 ? 4 : 2; }
  if (r > .24) return 6; return 7;
}
let eggMesh;
const speckTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 260; i++) { const v = 200 + Math.random() * 55 | 0; x.fillStyle = `rgba(${v - 40},${v - 50},${v - 70},${Math.random() * .5})`; x.beginPath(); x.arc(Math.random() * 64, Math.random() * 64, Math.random() * 2.2, 0, 7); x.fill(); } x.strokeStyle = 'rgba(0,0,0,.12)'; x.strokeRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function buildEgg(seed) {
  if (eggMesh) { scene.remove(eggMesh); eggMesh.dispose(); }
  vtype.fill(-1); hp.fill(0); vidx.fill(-1); cells.length = 0;
  for (let iz = -HX; iz <= HX; iz++) for (let iy = -HY; iy <= HY; iy++) for (let ix = -HX; ix <= HX; ix++) { const t = layerAt(ix * VS, iy * VS, iz * VS, seed); if (t < 0) continue; const i = idx(ix, iy, iz); vtype[i] = t; hp[i] = LAY[t].hp; vidx[i] = cells.length; cells.push(i); }
  eggMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(VS, VS, VS), new THREE.MeshStandardMaterial({ roughness: .55, map: speckTex, bumpMap: speckTex, bumpScale: .4 }), cells.length);
  eggMesh.castShadow = eggMesh.receiveShadow = true; const m = new THREE.Matrix4(), c = new THREE.Color();
  cells.forEach((i, k) => { m.setPosition(...cellPos(i).toArray()); eggMesh.setMatrixAt(k, m); c.setHex(LAY[vtype[i]].c).multiplyScalar(.85 + hash(i, 1, 2) * .3); eggMesh.setColorAt(k, c); });
  // Performans: sadece dışarıdan görünen (komşusu boş) parçalar çizilir; kazdıkça içerisi açılır.
  cells.forEach((i, k) => { if (!exposed(i)) eggMesh.setMatrixAt(k, zero); });
  eggMesh.computeBoundingSphere(); scene.add(eggMesh);
}
function nbrs(i) { const ix = i % NX - HX, iy = Math.floor(i / NX) % NY - HY, iz = Math.floor(i / NX / NY) - HX, o = []; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = ix + a, y = iy + b, z = iz + c; o.push(Math.abs(x) > HX || Math.abs(y) > HY || Math.abs(z) > HX ? -1 : idx(x, y, z)); } return o; }
function exposed(i) { return nbrs(i).some(n => n < 0 || hp[n] <= 0); }
const _m4 = new THREE.Matrix4();
function cellPos(i) { const ix = i % NX - HX, iy = Math.floor(i / NX) % NY - HY, iz = Math.floor(i / NX / NY) - HX; return new THREE.Vector3(EC.x + ix * VS, EC.y + iy * VS, EC.z + iz * VS); }
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
function applyHp(i, v) { hp[i] = v; const k = vidx[i]; if (k < 0) return; if (v <= 0) { eggMesh.setMatrixAt(k, zero); for (const n of nbrs(i)) if (n >= 0 && hp[n] > 0 && vidx[n] >= 0) eggMesh.setMatrixAt(vidx[n], _m4.makeTranslation(cellPos(n))); } else { const c = new THREE.Color(LAY[vtype[i]].c).multiplyScalar((.55 + .45 * v / LAY[vtype[i]].hp) * (.85 + hash(i, 1, 2) * .3)); eggMesh.setColorAt(k, c); eggMesh.instanceColor.needsUpdate = true; } eggMesh.instanceMatrix.needsUpdate = true; }
function cellAt(x, y, z) { const ix = Math.round((x - EC.x) / VS), iy = Math.round((y - EC.y) / VS), iz = Math.round((z - EC.z) / VS); if (Math.abs(ix) > HX || Math.abs(iy) > HY || Math.abs(iz) > HX) return -1; return idx(ix, iy, iz); }
const solid = (x, y, z) => { const i = cellAt(x, y, z); return i >= 0 && hp[i] > 0; };
const heartGlow = new THREE.PointLight(0xff2040, 30, 8); heartGlow.position.copy(EC); scene.add(heartGlow);

// ===================== DURUM =====================
const st = { egg: 1, q: 0, qp: [0, 0, 0, 0, 0, 0], tier: 0, ag: 0, chick: null, done: false, charges: [], bots: [] };
const deb = new Map(); // id → {t,x,y,z}
const ME = (() => { const d = { para: 20, tools: [{ id: 'kazma1', dur: 60 }, { id: 'siva' }], kova: [], kap: 15, sel: 0, din: 0 }; try { return Object.assign(d, JSON.parse(localStorage.getItem('yum-' + P.room + '-' + P.name) || '{}')); } catch { return d; } })();
const saveMe = () => { try { localStorage.setItem('yum-' + P.room + '-' + P.name, JSON.stringify(ME)); } catch {} };
const pl = { p: new THREE.Vector3(0, 0, 20), yaw: 0, pitch: 0, vy: 0, ground: true, kb: new THREE.Vector3() };
const input = new Input(canvas, [{ act: 'mouse', label: 'KULLAN', size: 86, right: 24, bottom: 120 }, { act: 'key_KeyE', label: 'E', size: 64, right: 116, bottom: 30 }, { act: 'jump', label: 'ZIPLA', size: 60, right: 24, bottom: 30 }, { act: 'key_KeyQ', label: 'ALET', size: 56, right: 116, bottom: 106 }]);
let room = null; const isHost = () => !room || room.isHost; const send = m => room?.send(m); const myId = () => room?.id || 'me';
function act(m) { if (isHost()) hostAct(m, myId()); else send({ t: 'act', ...m }); }
function fx(m) { const msg = { t: 'fx', ...m }; onFx(msg); send(msg); }

// ----- host mantığı -----
let nid = 1, vxBuf = [];
function breakCell(i, by) { const t = vtype[i]; applyHp(i, 0); vxBuf.push([i, 0]); if (t === 7) return release(); if (LAY[t].val > 0) { const p = cellPos(i), x = p.x + (Math.random() - .5) * .3, z = p.z + (Math.random() - .5) * .3; spawnDeb(t, x, floorAt(x, z, p.y) + .11, z); } }
function spawnDeb(t, x, y, z) { fx({ f: 'deb+', l: [['d' + nid++, t, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2)]] }); }
function addAg(v) { st.ag = Math.min(100, st.ag + v); if (st.ag >= 100) { st.ag = 40; fx({ f: 'outburst' }); } }
function hostAct(m, from) {
  if (m.a === 'hit') { const i = m.i; if (hp[i] <= 0) return; const t = vtype[i]; if (t === 6) return; const nv = Math.max(0, hp[i] - m.d); if (nv <= 0) breakCell(i, from); else { applyHp(i, nv); vxBuf.push([i, nv]); } addAg(LAY[t].ag * (m.d > 1 ? 1.2 : 1)); }
  else if (m.a === 'collect') { const got = []; for (const id of m.ids) { const d = deb.get(id); if (d && got.length < m.max) got.push([id, d.t]); } if (got.length) { fx({ f: 'deb-', ids: got.map(g => g[0]) }); fx({ f: 'got', to: from, l: got.map(g => g[1]) }); } }
  else if (m.a === 'deliver') { for (const [t, v] of m.l) st.qp[t] += v; checkQuest(); }
  else if (m.a === 'gift') fx({ f: 'gift', to: m.to, v: m.v, n: m.n });
  else if (m.a === 'bot') { st.bots.push({ id: 'r' + nid++, k: m.k, x: m.x, z: m.z, owner: m.owner, n: m.n, t: 0 }); fx({ f: 'toast', s: `🤖 ${m.n} bir ${m.k === 'botkazi' ? 'Kazı' : 'Toplayıcı'} Robotu kurdu` }); }
  else if (m.a === 'calm') { st.ag = 0; fx({ f: 'toast', s: '🧪 Numune sakinleşti. Tedirginlik sıfırlandı.' }); }
  else if (m.a === 'charge') { if (st.tier < 3) return fx({ f: 'toast', s: 'Patlayıcı izni yok! Önce kemik görevini bitir.', to: from }); st.charges.push({ id: 'c' + nid++, x: m.x, y: m.y, z: m.z, t: 3 }); }
  else if (m.a === 'catch' && st.chick && !st.done) { st.done = true; st.chick = null; st.guards = []; fx({ f: 'end', by: m.n }); }
  else if (m.a === 'newegg') { st.egg++; st.q = 0; st.qp = [0, 0, 0, 0, 0, 0]; st.tier = Math.min(st.tier, 2); st.ag = 0; st.done = false; st.chick = null; buildEgg(st.egg); st.bots = []; deb.clear(); debDirty = true; send({ t: 'full', st, hp: Array.from(hp), deb: [...deb] }); fx({ f: 'toast', s: `🥚 Yumurta #${st.egg} geldi!` }); }
}
// ----- ROBOTLAR (host) -----
function simBots(dt) {
  for (const b of st.bots) {
    b.t -= dt; if (b.t > 0) continue;
    if (b.k === 'botkazi') { b.t = 1.6; let best = -1, bd = 4.5; const by = 1.4; for (const i of cells) { if (hp[i] <= 0 || (vtype[i] !== 0 && vtype[i] !== 2)) continue; const p = cellPos(i), d = Math.hypot(p.x - b.x, p.y - by, p.z - b.z); if (d < bd) { bd = d; best = i; } } if (best >= 0) { b.hit = best; hostAct({ a: 'hit', i: best, d: 1 }, 'bot'); const cp = cellPos(best); PFX.burst(cp.x, cp.y, cp.z, 'chips', { color: LAY[vtype[best]].c, n: 6 }); } else b.hit = -1; }
    else { b.t = 1; const got = []; for (const [id, d] of deb) { if (Math.hypot(d.x - b.x, d.z - b.z) < 7 && got.length < 4) got.push([id, d.t]); } if (got.length) { fx({ f: 'deb-', ids: got.map(g => g[0]) }); const by = {}; let v = 0; for (const [, t] of got) { v += LAY[t].val; by[t] = (by[t] || 0) + LAY[t].val; } for (const [t, vv] of Object.entries(by)) st.qp[+t] += vv; checkQuest(); fx({ f: 'gift', to: b.owner, v, n: '🤖 Robot', sessiz: true }); } }
  }
}
function checkQuest() { const Q = QUESTS[st.q]; if (!Q) return; if (st.qp[Q.t] >= Q.v) { st.q++; if (Q.tier) st.tier = Math.max(st.tier, Q.tier); fx({ f: 'quest', s: Q.msg }); checkQuest(); } }
function release() { fx({ f: 'toast', s: '🚨 NUMUNE SERBEST KALMIŞTIR! Güvenlik robotları devrede! Robotlardan kaç, numuneyi yakala!' }); st.chick = { x: EC.x, z: EC.z + 9, tx: 0, tz: 0, t: 0 }; st.guards = [0, 1, 2].map(k => ({ id: 'g' + k, x: Math.cos(k * 2.1) * 22, z: Math.sin(k * 2.1) * 22, cd: 0 })); }
function explode(c) {
  const R = 1.7, r = Math.ceil(R / VS); const ci = cellAt(c.x, c.y, c.z); fx({ f: 'boom', x: c.x, y: c.y, z: c.z });
  if (ci < 0) return; const [cx, cy, cz] = [ci % NX - HX, Math.floor(ci / NX) % NY - HY, Math.floor(ci / NX / NY) - HX];
  for (let dz = -r; dz <= r; dz++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.hypot(dx, dy, dz) * VS > R) continue; const ix = cx + dx, iy = cy + dy, iz = cz + dz; if (Math.abs(ix) > HX || Math.abs(iy) > HY || Math.abs(iz) > HX) continue; const i = idx(ix, iy, iz); if (hp[i] > 0) breakCell(i); }
  addAg(18);
}
function simHost(dt) {
  st.ag = Math.max(0, st.ag - dt * .8); simBots(dt);
  for (const g of st.guards || []) { const ps = [[myId(), pl.p.x, pl.p.z, pl.p.y], ...[...remotes.map].map(([id, r]) => [id, r.m.x, r.m.z, r.m.y])]; let tg = null, td = 1e9; for (const p of ps) { if (p[3] > 1) continue; const d = Math.hypot(p[1] - g.x, p[2] - g.z); if (d < td) { td = d; tg = p; } } g.cd -= dt; if (!tg) continue; const dx = tg[1] - g.x, dz = tg[2] - g.z, l = Math.hypot(dx, dz) || 1; g.x += dx / l * 3.4 * dt; g.z += dz / l * 3.4 * dt; g.r = Math.atan2(dx, dz); if (l < 1.3 && g.cd <= 0) { g.cd = 2; fx({ f: 'zap', to: tg[0], x: g.x, z: g.z }); } }
  for (const c of st.charges) { c.t -= dt; if (c.t <= 0) explode(c); } st.charges = st.charges.filter(c => c.t > 0);
  const ch = st.chick; if (ch) { ch.t -= dt; if (ch.t <= 0) { ch.t = .8 + Math.random() * 1.5; const a = Math.random() * 6.28, d = 6 + Math.random() * 10; ch.tx = Math.cos(a) * d; ch.tz = Math.sin(a) * d; } const dx = ch.tx - ch.x, dz = ch.tz - ch.z, l = Math.hypot(dx, dz); if (l > .2) { ch.x += dx / l * 6 * dt; ch.z += dz / l * 6 * dt; ch.r = Math.atan2(dx, dz); } }
}

// ----- herkes -----
let debDirty = true, shakeT = 0;
function onFx(m) {
  if (m.to && m.to !== myId()) return;
  if (m.f === 'toast') toast(m.s);
  if (m.f === 'deb+') { for (const [id, t, x, y, z] of m.l) deb.set(id, { t, x, y, z, born: performance.now() }); debDirty = true; }
  if (m.f === 'deb-') { for (const id of m.ids) deb.delete(id); debDirty = true; }
  if (m.f === 'got') { for (const t of m.l) if (ME.kova.length < ME.kap) ME.kova.push(t); tone(700, .08, 'triangle'); bucketUI(); saveMe(); }
  if (m.f === 'quest') { toast('✅ GÖREV TAMAM · ' + m.s); chime(); }
  if (m.f === 'outburst') { shakeT = 1.6; tone(50, 1.2, 'sawtooth', .3); toast('💢 NUMUNE ÖFKELENDİ! Kovalar döküldü!'); ME.ofke = 1; const d = pl.p.clone().sub(EC).setY(0).normalize(); pl.kb.copy(d.multiplyScalar(14)); pl.vy = 6; ME.kova = []; bucketUI(); saveMe(); }
  if (m.f === 'boom') { PFX.burst(m.x, m.y, m.z, 'spark', { n: 40, sp: 8 }); PFX.burst(m.x, m.y, m.z, 'smoke', { n: 25, sp: 2 }); shakeT = .6; tone(70, .7, 'sawtooth', .3); const p = new THREE.Vector3(m.x, m.y, m.z); booms.push({ m: add(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true }), m.x, m.y, m.z), t: 0 }); if (pl.p.distanceTo(p) < 4) { pl.kb.copy(pl.p.clone().sub(p).setY(0).normalize().multiplyScalar(10)); pl.vy = 5; } }
  if (m.f === 'end') endScreen(m.by);
  if (m.f === 'zap') { shakeT = .5; tone(160, .3, 'square', .2); pl.kb.copy(pl.p.clone().sub(new THREE.Vector3(m.x, pl.p.y, m.z)).setY(0).normalize().multiplyScalar(12)); pl.vy = 5; if (ME.kova.length) { ME.kova.splice(0, Math.ceil(ME.kova.length / 2)); bucketUI(); } toast('⚡ Güvenlik robotu seni çarptı! Kovanın yarısı döküldü.'); ME.carpildi = 1; }
  if (m.f === 'gift') { ME.para += m.v; ME.robotPara = (ME.robotPara || 0) + (m.sessiz ? m.v : 0); if (!m.sessiz) toast(`💸 ${m.n} sana $${m.v} gönderdi`); saveMe(); }
}
const booms = [];
const remotes = new Remotes(scene, m => makeAvatar(m.c, m.n, { helmet: true }));
room = createRoom('yumurta-' + P.room, {
  onReady: h => { if (h) { try { const s = JSON.parse(localStorage.getItem('yum2-oda-' + P.room) || 'null'); if (s) { Object.assign(st, s.st, { charges: [], chick: null }); buildEgg(st.egg); s.hp.forEach((v, i) => { if (hp[i] !== v) applyHp(i, v); }); for (const [id, d] of s.deb || []) deb.set(id, d); debDirty = true; } } catch {} } toast(h ? 'Laboratuvara hoş geldin. Yumurtayı kaz, parçaları topla, depoya sat!' : 'Bilim ekibine katıldın'); },
  onJoin: id => room.sendTo(id, { t: 'full', st, hp: Array.from(hp), deb: [...deb] }), onLeave: id => remotes.del(id),
  onMessage: (from, m) => {
    if (m.t === 'p') { if (isHost()) room.relay(from, m); remotes.upd(m); return; }
    if (m.t === 'act') { if (isHost()) hostAct(m, from); return; }
    if (m.t === 'fx') return onFx(m);
    if (isHost()) return;
    if (m.t === 's') Object.assign(st, m.st);
    if (m.t === 'vx') for (const [i, v] of m.c) applyHp(i, v);
    if (m.t === 'full') { const egg = st.egg; Object.assign(st, m.st); if (egg !== st.egg || !eggMesh) buildEgg(st.egg); m.hp.forEach((v, i) => { if (hp[i] !== v) applyHp(i, v); }); deb.clear(); for (const [id, d] of m.deb) deb.set(id, d); debDirty = true; }
  },
});
buildEgg(st.egg);

// ===================== HAREKET =====================
function floorAt(x, z, feet) {
  let f = 0; const r = Math.hypot(x, z);
  if (r < 4.6) f = .5;
  if (r > 7.2 && r < 10 && feet >= 5.4) f = 6;
  if (x > 9.8 && x < 18.2 && Math.abs(z) < 1.2) { const h = 6 * (18 - x) / 8; if (feet >= h - .7) f = Math.max(f, h); }
  if (r > 7.2 && r < 9.8 && feet >= 14.4) f = Math.max(f, 15);
  if (r > 4.4 && r < 7 && feet >= 18.4) f = Math.max(f, 19);
  const ix = Math.round((x - EC.x) / VS), iz = Math.round((z - EC.z) / VS);
  if (Math.abs(ix) <= HX && Math.abs(iz) <= HX) for (let iy = HY; iy >= -HY; iy--) { const i = idx(ix, iy, iz); if (hp[i] > 0) { const top = EC.y + iy * VS + VS / 2; if (top <= feet + .55) { f = Math.max(f, top); break; } } }
  return f;
}
const blocked = (x, y, z) => { for (const [ox, oz] of [[.25, 0], [-.25, 0], [0, .25], [0, -.25]]) for (const h of [.8, 1.5]) if (solid(x + ox, y + h, z + oz)) return true; for (const [cx, cz, cr] of colliders) if (Math.hypot(x - cx, z - cz) < cr) return true; return false; };
function move(dt) {
  const l = input.takeLook(); pl.yaw -= l.x * .0028; pl.pitch = Math.max(-1.45, Math.min(1.45, pl.pitch - l.y * .0025));
  const sp = 4.6 * (input.isHeld('run') ? 1.5 : 1), fx_ = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
  let vx = (fx_ * input.move.y - fz * input.move.x) * sp + pl.kb.x, vz = (fz * input.move.y + fx_ * input.move.x) * sp + pl.kb.z; pl.kb.multiplyScalar(Math.pow(.05, dt));
  const nx = Math.max(-29.5, Math.min(29.5, pl.p.x + vx * dt)); if (!blocked(nx, pl.p.y, pl.p.z)) pl.p.x = nx;
  const nz = Math.max(-29.5, Math.min(29.5, pl.p.z + vz * dt)); if (!blocked(pl.p.x, pl.p.y, nz)) pl.p.z = nz;
  const g = floorAt(pl.p.x, pl.p.z, pl.p.y);
  if (pl.ground && input.took('jump')) { pl.vy = 5.6; pl.ground = false; }
  pl.vy -= 16 * dt; pl.p.y += pl.vy * dt; if (solid(pl.p.x, pl.p.y + 1.75, pl.p.z) && pl.vy > 0) pl.vy = 0;
  if (pl.p.y <= g) { if (g - pl.p.y < .6) pl.p.y = g; else pl.p.y = Math.min(g, pl.p.y + 8 * dt); pl.vy = 0; pl.ground = true; } else pl.ground = pl.p.y - g < .05;
  // asansör pedleri
  if (pl.ground && Math.hypot(pl.p.x - pad1.position.x, pl.p.z - pad1.position.z) < .7 && Math.abs(pl.p.y - 6) < .2) { pl.p.set(pad2.position.x + 1.2, 15, 0); toast('⬆ Orta iskele'); }
  else if (pl.ground && Math.hypot(pl.p.x - pad2.position.x, pl.p.z - pad2.position.z) < .7 && Math.abs(pl.p.y - 15) < .2) { pl.p.set(pad3.position.x + 1.2, 19, 0); toast('⬆ Tepe iskelesi'); }
  const sh = shakeT > 0 ? (shakeT -= dt, shakeT * .15) : 0;
  camera.position.set(pl.p.x + (Math.random() - .5) * sh, pl.p.y + 1.62 + (Math.random() - .5) * sh, pl.p.z); camera.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
  $('shake').style.opacity = st.ag > 80 ? (Math.sin(performance.now() / 120) * .5 + .5) * (st.ag - 80) / 20 : 0;
}

// ===================== ALETLER =====================
const view = new THREE.Group(); camera.add(view); const toolM = new THREE.Group(); view.add(toolM); toolM.position.set(.32, -.3, -.55); toolM.scale.setScalar(.55);
function toolModel() {
  toolM.clear(); const t = ME.tools[ME.sel]; if (!t) return;
  const handle = M(0x6a4a2a), steel = M(0xaab0b8, { metalness: .8, roughness: .3 });
  if (t.id.startsWith('kazma')) { add(new THREE.CylinderGeometry(.025, .03, .6), handle, 0, 0, 0, toolM); const h = add(new THREE.BoxGeometry(.5, .06, .06), t.id === 'kazma3' ? M(0x5ae8ff, { metalness: .8 }) : t.id === 'kazma2' ? M(0xffc040, { metalness: .8 }) : steel, 0, .28, 0, toolM); h.rotation.z = .1; }
  else if (t.id === 'keski') { add(new THREE.CylinderGeometry(.03, .03, .25), M(0xd02020), 0, -.1, 0, toolM); add(new THREE.BoxGeometry(.04, .3, .015), steel, 0, .15, 0, toolM); }
  else if (t.id === 'siva') { add(new THREE.CylinderGeometry(.02, .02, .3), handle, 0, -.05, 0, toolM); add(new THREE.BoxGeometry(.22, .015, .3), steel, 0, .1, -.1, toolM).rotation.x = .4; }
  else if (t.id === 'dinamit') { for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(.04, .04, .3), M(0xd02020), (i - 1) * .085, 0, 0, toolM); }
  toolM.traverse(o => o.castShadow = false);
}
const ray = new THREE.Raycaster(); ray.far = 3.8; let swingT = 0, useCd = 0;
function aim() { const o = camera.getWorldPosition(new THREE.Vector3()), d = camera.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3(); for (let t = .2; t <= 3.8; t += .05) { p.copy(o).addScaledVector(d, t); const i = cellAt(p.x, p.y, p.z); if (i >= 0 && hp[i] > 0) return { i, p: p.clone(), d: t }; } return null; }
function useTool(dt) {
  useCd -= dt; swingT = Math.max(0, swingT - dt * 4); toolM.rotation.x = -Math.sin(swingT * Math.PI) * 1.1;
  const t = ME.tools[ME.sel]; if (!t) return; const T = TOOLS[t.id]; const a = aim();
  if (t.id === 'siva') { const p = a ? a.p : camera.getWorldPosition(new THREE.Vector3()).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2)); let n = 0, ids = []; for (const [id, d] of deb) { const dd = Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z); if (dd < 2.2) { n++; ids.push(id); } } if (!n) { const pp = pl.p; for (const [id, d] of deb) if (Math.hypot(d.x - pp.x, d.z - pp.z) < 2.4 && Math.abs(d.y - pp.y) < 2) ids.push(id); }
    if (ids.length) hint(`Tıkla · ${ids.length} parça topla (kova ${ME.kova.length}/${ME.kap})`);
    if (input.held.mouse && useCd <= 0 && ids.length) { useCd = .35; swingT = 1; if (ME.kova.length >= ME.kap) return toast('Kova dolu! Depoya götür.'); act({ a: 'collect', ids: ids.slice(0, 30), max: ME.kap - ME.kova.length }); }
    return; }
  if (t.id === 'dinamit') { if (a) hint(`Tıkla · dinamit yerleştir (${ME.din})`); if (input.took('mouse_click') && a && ME.din > 0) { if (st.tier < 3) return toast('Patlayıcı izni yok: önce kemik görevini bitir.'); ME.din--; if (!ME.din) { ME.tools.splice(ME.sel, 1); ME.sel = 0; } act({ a: 'charge', x: a.p.x, y: a.p.y, z: a.p.z }); invUI(); saveMe(); } return; }
  if (!a) return; const ty = vtype[a.i];
  hint(`${LAY[ty].ad}${T.can.includes(ty) ? '' : ' · ' + (ty === 6 ? 'sadece patlayıcı' : 'bu aletle olmaz')}`);
  if (input.held.mouse && useCd <= 0) {
    useCd = .32; swingT = 1;
    if (!T.can.includes(ty)) { tone(160, .08, 'square'); return; }
    tone(ty === 0 ? 420 : 260 + Math.random() * 60, .06, 'square', .06); act({ a: 'hit', i: a.i, d: T.dmg }); PFX.burst(a.p.x, a.p.y, a.p.z, 'chips', { color: LAY[ty].c, n: 8 }); if (ty === 3 || ty === 7) PFX.burst(a.p.x, a.p.y, a.p.z, 'splash', { color: 0xc01020, n: 10, up: 2 });
    t.dur--; if (t.dur <= 0) { toast(`💥 ${T.ad} kırıldı!`); ME.tools.splice(ME.sel, 1); ME.sel = 0; toolModel(); } invUI(); saveMe();
  }
}

// ===================== ETKİLEŞİM + ARAYÜZ =====================
const near = (k, r = 3.2) => Math.hypot(pl.p.x - ST[k][0], pl.p.z - ST[k][1]) < r && pl.p.y < 1;
function interact() {
  if (near('depo')) { const v = ME.kova.reduce((s, t) => s + LAY[t].val, 0); hint(ME.kova.length ? `E · ${ME.kova.length} parçayı sat ($${v})` : 'Kaynak Deposu · kovan boş'); if (input.took('key_KeyE') && v) { const by = {}; for (const t of ME.kova) by[t] = (by[t] || 0) + LAY[t].val; ME.para += v; ME.kova = []; act({ a: 'deliver', l: Object.entries(by).map(([t, v]) => [+t, v]) }); toast(`+$${v}`); chime(); bucketUI(); saveMe(); } }
  else if (near('shop')) { hint('E · Alet Terminali'); if (input.took('key_KeyE')) shop(); }
  else if (near('calm')) { hint('E · Işıklı Terminal (numuneyi sakinleştir)'); if (input.took('key_KeyE')) simon(); }
  if (st.chick && Math.hypot(pl.p.x - st.chick.x, pl.p.z - st.chick.z) < 2) { hint('E · YAKALA!'); if (input.took('key_KeyE')) act({ a: 'catch', n: P.name }); }
}
function invUI() {
  $('inv').innerHTML = ME.tools.map((t, i) => { const T = TOOLS[t.id]; return `<div class="${ME.sel === i ? 'on' : ''}" data-i="${i}">${T.dur ? `<em><i style="width:${t.dur / T.dur * 100}%"></i></em>` : ''}${T.ic}<small>${t.id === 'dinamit' ? 'x' + ME.din : T.ad.split(' ')[0]}</small></div>`; }).join('');
  $('inv').querySelectorAll('[data-i]').forEach(e => e.onclick = () => { ME.sel = +e.dataset.i; invUI(); toolModel(); });
  $('money').textContent = ME.para;
}
function bucketUI() { const c = {}; for (const t of ME.kova) c[t] = (c[t] || 0) + 1; $('bucket').innerHTML = `🪣 Kova ${ME.kova.length}/${ME.kap}<br>` + (Object.entries(c).map(([t, n]) => `<span style="color:#${LAY[t].c.toString(16).padStart(6, '0')}">■</span> ${LAY[t].ad} x${n}`).join('<br>') || '<small>boş</small>'); }
function questUI() { const Q = QUESTS[st.q]; $('quest').innerHTML = st.done ? '<b>🐔 Gizem çözüldü!</b>' : Q ? `<b>GÖREV ${st.q + 1}/${QUESTS.length}</b>$${Q.v} değerinde ${LAY[Q.t].ad} teslim et<div class="b"><i style="width:${Math.min(100, st.qp[Q.t] / Q.v * 100)}%"></i></div><small>${Math.min(st.qp[Q.t], Q.v)}/${Q.v} · Yumurta #${st.egg}</small>` : `<b>SON GÖREV</b>Muhafızı dinamitle aş, yumurtanın KALBİNE ulaş.<br><small>Yumurta #${st.egg}</small>`; }
let cardIn = false;
function shop() {
  if (!cardIn) { modal(`<h2>▣ ALET TERMİNALİ</h2><p>Personel kartını tak.</p><div style="font-size:60px;text-align:center">💳</div><button id="card" style="width:100%">Kartı tak</button>`); $('card').onclick = () => { $('card').textContent = 'Okunuyor…'; tone(1200, .08, 'square'); setTimeout(() => { tone(1600, .1, 'square'); cardIn = true; shop(); }, 600); }; return; }
  const has = id => ME.tools.some(t => t.id === id);
  modal(`<h2>▣ ALET TERMİNALİ</h2><p>Bakiye: <b>$${ME.para}</b> · Erişim: ${['TEMEL', 'ORTA', 'PROFESYONEL', 'PROFESYONEL+'][st.tier]}</p>${SHOP.map(s => { const locked = s.tier > st.tier; return `<div class="row"><span><b>${locked ? '🔒 ' : ''}${s.ad}</b><small>${s.acik}</small></span><button data-s="${s.id}" ${locked || ME.para < s.f || (s.id === 'kova' && ME.kap > 15) ? 'disabled' : ''}>$${s.f}</button></div>`; }).join('')}<p><small>Para kişisel. Arkadaşına para göndermek için: </small><button id="give">Yakındakine $20 ver</button></p><button id="mx" style="width:100%;margin-top:8px">Kapat</button>`);
  $('mbody').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const s = SHOP.find(s => s.id === b.dataset.s); if (ME.para < s.f) return; ME.para -= s.f; if (s.id === 'botkazi' || s.id === 'bottopla') { if (pl.p.y > 1) { ME.para += s.f; return toast('Robotu zemine kur (iskeleden in)'); } act({ a: 'bot', k: s.id, x: +pl.p.x.toFixed(1), z: +pl.p.z.toFixed(1), owner: myId(), n: P.name }); ME.robot = (ME.robot || 0) + 1; } else if (s.id === 'kova') ME.kap = 40; else if (s.id === 'dinamit') { ME.din++; if (!has('dinamit')) ME.tools.push({ id: 'dinamit' }); } else ME.tools.push({ id: s.id, dur: TOOLS[s.id].dur }); tone(880, .15, 'triangle'); saveMe(); invUI(); bucketUI(); toolModel(); shop(); });
  $('give').onclick = () => { if (ME.para < 20) return; let best = null, bd = 6; for (const [id, r] of remotes.map) { const d = r.obj ? r.obj.position.distanceTo(pl.p) : 99; if (d < bd) { bd = d; best = id; } } if (!best) return toast('Yakında kimse yok'); ME.para -= 20; act({ a: 'gift', to: best, v: 20, n: P.name }); invUI(); saveMe(); toast('$20 gönderildi'); };
  $('mx').onclick = () => { cardIn = false; closeM(); };
}
function simon() {
  let round = 0, seq = [], pos = 0, busy = true;
  modal(`<h2>◉ IŞIKLI TERMİNAL</h2><p>Kalibrasyon: yanan yumurtaların sırasını tekrarla.</p><p id="sr">Tur 1/3</p><div class="simon">${[0, 1, 2, 3].map(i => `<button data-e="${i}">${i}</button>`).join('')}</div><button id="mx">Vazgeç</button>`);
  const btn = i => $('mbody').querySelector(`[data-e="${i}"]`);
  const flash = (i, d = 380) => new Promise(r => { btn(i).classList.add('lit'); tone(330 + i * 110, d / 1000, 'triangle'); setTimeout(() => { btn(i)?.classList.remove('lit'); setTimeout(r, 140); }, d); });
  async function next() { busy = true; seq = Array.from({ length: 3 + round }, () => Math.random() * 4 | 0); $('sr').textContent = `Tur ${round + 1}/3 · izle…`; await new Promise(r => setTimeout(r, 500)); for (const i of seq) { if ($('modal').classList.contains('hidden')) return; await flash(i); } pos = 0; busy = false; $('sr').textContent = `Tur ${round + 1}/3 · tekrarla!`; }
  $('mbody').querySelectorAll('[data-e]').forEach(b => b.onclick = async () => { if (busy) return; const i = +b.dataset.e; flash(i, 160); if (i !== seq[pos]) { $('sr').textContent = '✗ Yanlış! Baştan…'; tone(120, .4, 'sawtooth'); round = 0; busy = true; setTimeout(next, 900); return; } pos++; if (pos === seq.length) { round++; if (round >= 3) { act({ a: 'calm' }); ME.sakin = 1; saveMe(); $('sr').textContent = '✓ Kalibrasyon tamam'; setTimeout(closeM, 700); } else { busy = true; setTimeout(next, 600); } } });
  $('mx').onclick = closeM; next();
}
function endScreen(by) { chime(); modal(`<h2>🐔 GİZEM ÇÖZÜLDÜ</h2><p>Dev yumurtanın içinden… bir <b>TAVUK</b> çıktı. ${by} yakaladı!</p><p>Yumurta #${st.egg} tamamlandı. Paran: $${ME.para}</p>${isHost() ? '<button id="ne">Yeni yumurta getir</button>' : '<p><small>Oda sahibi yeni yumurtayı getirecek.</small></p>'} <button id="mx">Kapat</button>`); if ($('ne')) $('ne').onclick = () => { act({ a: 'newegg' }); closeM(); }; $('mx').onclick = closeM; }
function modal(h) { $('mbody').innerHTML = h; $('modal').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); }
function closeM() { $('modal').classList.add('hidden'); input.blocked = false; if (!touch) canvas.requestPointerLock?.(); }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeM(); });
$('blobby').onclick = () => { saveMe(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'yumurta' }), 400); };
canvas.addEventListener('mousedown', e => { if (e.button === 0 && (input.locked || touch)) input.pressed.mouse_click = true; });

// ===================== GÖRSEL =====================
const debMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .2, .2), new THREE.MeshStandardMaterial({ roughness: .6 }), 6000); debMesh.count = 0; scene.add(debMesh);
function debVis() { if (!debDirty) return; debDirty = false; const m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1); let k = 0; for (const [id, d] of deb) { if (k >= 6000) break; q.setFromEuler(new THREE.Euler(hash(d.x, 1, 0) * 6, hash(d.z, 2, 0) * 6, 0)); m.compose(new THREE.Vector3(d.x, d.y, d.z), q, s); debMesh.setMatrixAt(k, m); debMesh.setColorAt(k, c.setHex(LAY[d.t].c)); k++; } debMesh.count = k; debMesh.instanceMatrix.needsUpdate = true; if (debMesh.instanceColor) debMesh.instanceColor.needsUpdate = true; }
const chickM = new THREE.Group(); scene.add(chickM); chickM.visible = false; { const w = M(0xffffff); add(new THREE.SphereGeometry(.45, 14, 10), w, 0, .55, 0, chickM).scale.set(1, .9, 1.25); add(new THREE.SphereGeometry(.28, 12, 8), w, 0, 1.05, .35, chickM); add(new THREE.ConeGeometry(.08, .22, 6).rotateX(Math.PI / 2), M(0xffa020), 0, 1.02, .68, chickM); add(new THREE.BoxGeometry(.08, .18, .22), M(0xe02020), 0, 1.36, .35, chickM); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.03, .03, .3), M(0xffa020), s * .15, .15, 0, chickM); }
const chargeM = new Map(), botM = new Map(), guardM = new Map();
function botMesh(k) { const g = new THREE.Group(); const body = add(new THREE.BoxGeometry(.9, .9, .9), M(k === 'botkazi' ? 0xe0a030 : 0x30a0e0, { metalness: .5 }), 0, .7, 0, g); add(new THREE.SphereGeometry(.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0x6dff9a }), 0, .85, .46, g); const arm = new THREE.Group(); arm.position.set(0, 1.1, 0); g.add(arm); add(new THREE.BoxGeometry(.12, .12, 1.2), M(0x888888, { metalness: .7 }), 0, 0, .6, arm); if (k === 'botkazi') add(new THREE.BoxGeometry(.5, .08, .08), M(0xaab0b8, { metalness: .8 }), 0, 0, 1.2, arm); else add(new THREE.CylinderGeometry(.25, .3, .3, 12), M(0x333333), 0, -.1, 1.2, arm); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.2, .2, .12, 12).rotateZ(Math.PI / 2), M(0x222222), s * .5, .2, 0, g); g.userData.arm = arm; scene.add(g); return g; }
function syncVis(dt) {
  debVis();
  chickM.visible = !!st.chick; if (st.chick) { chickM.position.set(st.chick.x, Math.abs(Math.sin(performance.now() / 90)) * .2, st.chick.z); chickM.rotation.y = st.chick.r || 0; }
  for (const b of st.bots) { let m = botM.get(b.id); if (!m) { m = botMesh(b.k); m.position.set(b.x, 0, b.z); botM.set(b.id, m); } if (b.k === 'botkazi' && b.hit >= 0 && b.hit !== undefined) { const p = cellPos(b.hit); m.rotation.y = Math.atan2(p.x - b.x, p.z - b.z); m.userData.arm.rotation.x = -Math.abs(Math.sin(performance.now() / 160)) * .9 + (p.y - 1.4) * -.15; } else m.rotation.y += dt * .5; }
  for (const g of st.guards || []) { let m = guardM.get(g.id); if (!m) { m = botMesh('guard'); m.scale.setScalar(1.3); m.children[0].material = M(0xc02020, { metalness: .5 }); const sl = new THREE.PointLight(0xff2020, 6, 6); sl.position.y = 2; m.add(sl); m.userData.sl = sl; guardM.set(g.id, m); } m.position.set(g.x, 0, g.z); m.rotation.y = g.r || 0; m.userData.sl.color.setHex(Math.sin(performance.now() / 120) > 0 ? 0xff2020 : 0x2040ff); }
  for (const [id, m] of guardM) if (!(st.guards || []).find(g => g.id === id)) { scene.remove(m); guardM.delete(id); }
  for (const [id, m] of chargeM) if (!st.charges.find(c => c.id === id)) { scene.remove(m); chargeM.delete(id); }
  for (const c of st.charges) { let m = chargeM.get(c.id); if (!m) { m = add(new THREE.CylinderGeometry(.08, .08, .35), new THREE.MeshStandardMaterial({ color: 0xd02020, emissive: 0xff3000 }), c.x, c.y, c.z); chargeM.set(c.id, m); } m.material.emissiveIntensity = Math.sin(performance.now() / (40 + c.t * 60)) > 0 ? 1.5 : 0; }
  for (const b of booms) { b.t += dt; b.m.scale.setScalar(1 + b.t * 6); b.m.material.opacity = Math.max(0, 1 - b.t * 2); if (b.t > .5) scene.remove(b.m); } for (let i = booms.length - 1; i >= 0; i--) if (booms[i].t > .5) booms.splice(i, 1);
  heartGlow.intensity = 20 + Math.sin(performance.now() / (300 - st.ag * 2)) * 15;
  const ag = Math.round(st.ag); $('agv').textContent = ag; $('ag').querySelector('i').style.width = ag + '%'; $('ag').classList.toggle('hot', ag > 75);
  $('room').textContent = `· Oda ${P.room} · ${remotes.size + 1} kişi`; $('money').textContent = ME.para;
}

// ===================== DÖNGÜ =====================
const PFX = new Particles(scene);
const gfx = makeGfx(renderer, scene, camera, { env: .2, bloom: [.35, .4, .95], grade: { vig: .5, con: 1.12, warm: -.02 } });
const clock = new THREE.Clock(); let sendT = 0, hostT = 0, vxT = 0, saveT = 10, qT = 0;
invUI(); bucketUI(); toolModel();
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  input.update(); if (touch && input.took('mouse')) input.pressed.mouse_click = true;
  if (!input.blocked) { if (input.took('key_KeyQ')) { ME.sel = (ME.sel + 1) % Math.max(1, ME.tools.length); invUI(); toolModel(); } for (let i = 1; i <= 6; i++) if (input.took('key_Digit' + i) && ME.tools[i - 1]) { ME.sel = i - 1; invUI(); toolModel(); } move(dt); hint(''); useTool(dt); interact(); } else input.takeLook();
  input.took('mouse_click');
  if (isHost()) {
    simHost(dt);
    vxT -= dt; if (vxT <= 0 && vxBuf.length) { vxT = .08; send({ t: 'vx', c: vxBuf }); vxBuf = []; }
    hostT -= dt; if (hostT <= 0) { hostT = .15; send({ t: 's', st }); }
    saveT -= dt; if (saveT <= 0) { saveT = 8; try { localStorage.setItem('yum2-oda-' + P.room, JSON.stringify({ st: { ...st, charges: [], chick: null }, hp: Array.from(hp), deb: [...deb].slice(-1500) })); } catch {} }
  }
  sendT -= dt; if (sendT <= 0 && room) { sendT = 1 / 12; send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +pl.p.x.toFixed(2), y: +pl.p.y.toFixed(2), z: +pl.p.z.toFixed(2), r: +(pl.yaw + Math.PI).toFixed(2), a: 0 }); }
  qT -= dt; if (qT <= 0) { qT = .3; questUI(); }
  remotes.tick(dt); syncVis(dt);
  gfx.render();
}
setTimeout(() => $('flash').classList.remove('on'), 300);
addEventListener('beforeunload', saveMe);
loop();
window.DBG = { st, ME, pl, hp, vtype, cells, deb, act, aim, cellPos, layerAt };

// ===================== %100 LİSTESİ =====================
setupKit({ game: 'yumurta', ad: 'Dev Yumurta', P, amac: 'Dev yumurtayı kat kat kazın, parçaları satın, numuneyi sakin tutun ve içindeki gizemi ortaya çıkarın.',
  ipuclari: ['Kazma ile kabuğu kır, sıva (🧹) ile parçaları kovaya topla, Kaynak Deposu’na sat.', 'Her katman için doğru alet lazım: zar için keski, kemik için Kazma II…', 'Tedirginlik %100 olursa numune öfkelenir! Işıklı Terminal’de ışık bulmacasıyla sakinleştir.', 'Robotlar alıp işi otomatiğe bağla. Muhafız katmanı sadece dinamitle kırılır.'],
  ctx: () => `$${ME.para} · görev ${st.q} · seviye ${st.tier} · tedirginlik ${Math.round(st.ag)} · kova ${ME.kova.length}`,
  goals: [
    { id: 'ilk', ad: 'İlk parçayı sat', ok: () => st.qp.some(v => v > 0) }, { id: 'q1', ad: 'Orta seviyeyi aç', ok: () => st.tier >= 1 }, { id: 'q3', ad: 'Profesyonel seviyeyi aç', ok: () => st.tier >= 2 }, { id: 'q4', ad: 'Patlayıcı izni', ok: () => st.tier >= 3 },
    { id: 'keski', ad: 'Keski al', ok: () => ME.tools.some(t => t.id === 'keski') }, { id: 'kazma3', ad: 'Kazma III', ok: () => ME.tools.some(t => t.id === 'kazma3') }, { id: 'kova', ad: 'Büyük kova', ok: () => ME.kap > 15 },
    { id: 'robot', ad: 'İlk robotu kur', ok: () => (ME.robot || 0) > 0 }, { id: 'robot3', ad: '3 robot çalışıyor', ok: () => st.bots.length >= 3 }, { id: 'robotpara', ad: 'Robotlar $200 kazandırdı', ok: () => (ME.robotPara || 0) >= 200 },
    { id: 'sakin', ad: 'Numuneyi sakinleştir', ok: () => !!ME.sakin }, { id: 'ofke', ad: 'Numune öfkelendi (hayatta kaldın)', ok: () => !!ME.ofke },
    { id: 'kristal', ad: 'Kristal sat', ok: () => st.qp[5] > 0 }, { id: 'kalp', ad: 'Kalbe ulaş', ok: () => !!st.chick || st.done }, { id: 'tavuk', ad: 'GİZEMİ ÇÖZ', ok: () => st.done }, { id: 'carpildi', ad: 'Güvenlik robotuna yakalan', ok: () => !!ME.carpildi }, { id: 'egg2', ad: 'İkinci yumurta', ok: () => st.egg >= 2 },
  ] });
