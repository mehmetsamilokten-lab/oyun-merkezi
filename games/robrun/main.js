import * as THREE from 'three';
import { Input, TPController } from '../../shared/input.js?v=0912-0117';
import { makeAvatar } from '../../shared/avatar.js?v=0912-0117';
import { createRoom, Remotes, params, qs } from '../../shared/net.js?v=0912-0117';
import { setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';
import { place as placeModel, scatter } from '../../shared/models.js?v=0912-0117';

// ===================== ŞEHİR VERİSİ =====================
const B = 40, R = 12, N = 8, CITY = N * B + (N + 1) * R; // blok, yol, blok sayısı
const ORG = -CITY / 2;
const blockXY = (i, j) => [ORG + R + i * (B + R) + B / 2, ORG + R + j * (B + R) + B / 2];
const SPECIAL = { // [i,j]: tip
  '0,0': 'hapis', '2,2': 'motel', '1,2': 'kafe', '3,1': 'market', '3,3': 'kuyumcu', '2,0': 'banka', '0,3': 'villa', '1,4': 'villa', '0,1': 'karapazar', '4,2': 'kiralama', '4,0': 'polis', '3,4': 'villa', '1,0': 'benzinlik', '5,1': 'market', '6,3': 'kafe', '5,5': 'kuyumcu', '7,6': 'banka', '6,6': 'villa', '2,6': 'villa', '4,7': 'villa', '7,1': 'benzinlik', '0,6': 'villa', '6,0': 'market', '3,6': 'kafe',
};
const TARGETS = {
  kafe: { ad: 'Kafe', lv: 1, loot: [[120, 4], [80, 3]], alarm: .5, renk: 0xe04a5a },
  market: { ad: 'Market', lv: 1, loot: [[200, 5], [150, 4], [90, 3]], alarm: .6, renk: 0x3aa860 },
  benzinlik: { ad: 'Benzinlik', lv: 1, loot: [[160, 4]], alarm: .55, renk: 0xffb81c },
  villa: { ad: 'Villa', lv: 2, loot: [[400, 6], [1500, 8], [300, 5]], alarm: 1, house: true, renk: 0xf2efe6 },
  kuyumcu: { ad: 'Kuyumcu', lv: 3, loot: [[2500, 9], [1800, 8]], alarm: 1, renk: 0xd9b25a },
  banka: { ad: 'Banka Kasası', lv: 5, loot: [[12000, 20]], alarm: 1, renk: 0x6a7a9a },
};
const LEVELS = [0, 500, 2500, 8000, 20000, 50000];
const GADGETS = [
  { id: 'maymuncuk', ad: 'Maymuncuk', acik: 'Soygunlar %40 daha hızlı', fiyat: 600 },
  { id: 'kirici', ad: 'Alarm Kırıcı', acik: 'Ev alarmlarını 2 sn’de bozar', fiyat: 900 },
  { id: 'sok', ad: 'Şok Cihazı (3 şarj)', acik: 'Q: yakındaki polisi 6 sn bayıltır', fiyat: 1500, sarj: 3 },
  { id: 'ayakkabi', ad: 'Koşu Ayakkabısı', acik: 'Yaya %25 hızlı', fiyat: 1200 },
  { id: 'canta', ad: 'Büyük Çanta', acik: 'Çanta kapasitesi 3 katı', fiyat: 2000 },
  { id: 'spor', ad: 'Spor Araba Anahtarı', acik: 'Kiralamada süper hızlı araba', fiyat: 5000 },
];

// ===================== KURULUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Lavuk' + (Math.random() * 99 | 0);
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff); scene.fog = new THREE.Fog(0xbfe6ff, 140, 520);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .1, 1000);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); };
function ctex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x6a5a40, 1.1));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 250 }); scene.add(sun, sun.target);
// zemin: asfalt + kaldırım + deniz
const road = ctex(256, 256, (x, w, h) => { x.fillStyle = '#3c3f45'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${hash(i, 1) * .05})`; x.fillRect(hash(i, 2) * w, hash(i, 3) * h, 2, 2); } }, [CITY / 8, CITY / 8]);
add(new THREE.PlaneGeometry(CITY + 40, CITY + 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: road, roughness: .9 }));
const sea = add(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f8fd0, roughness: .2, metalness: .3 }), CITY / 2 + 20 + 400, -.5, 0);
add(new THREE.PlaneGeometry(30, CITY + 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe9d7a8 }), CITY / 2 + 15, .02, 0);
const lineM = new THREE.MeshBasicMaterial({ color: 0xf2f2e0 });
for (let k = 0; k <= N; k++) { const c = ORG + R / 2 + k * (B + R); for (let s = ORG; s < -ORG; s += 6) { add(new THREE.PlaneGeometry(.3, 3).rotateX(-Math.PI / 2), lineM, c, .03, s).receiveShadow = false; add(new THREE.PlaneGeometry(3, .3).rotateX(-Math.PI / 2), lineM, s, .03, c).receiveShadow = false; } }
// binalar
const colliders = []; // {x,z,hx,hz}
const facade = (col, win) => ctex(128, 256, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); for (let yy = 10; yy < h - 10; yy += 22) for (let xx = 8; xx < w - 8; xx += 24) { x.fillStyle = win; x.fillRect(xx, yy, 16, 14); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(xx, yy, 16, 3); } });
const palette = [['#f2c6a0', '#4a6a8a'], ['#e8e2d6', '#3a5a7a'], ['#a8d8e0', '#2a4a6a'], ['#f2a6b6', '#3a4a6a'], ['#d6e6b8', '#3a5a4a'], ['#ffffff', '#5a8ab0']];
const facs = palette.map(p => facade(...p));
// Hazır model (Kenney) ile bina: çarpışma kutusu aynı, görüntü model
const KB = 'abcdefghijklmn'.split('').map(c => 'commercial/building-' + c), KS = 'abcde'.split('').map(c => 'commercial/building-skyscraper-' + c), KH = 'abcdefghijklmnopqrstu'.split('').map(c => 'suburban/building-type-' + c);
function kbuild(x, z, w, d, name, rot = 0) { colliders.push({ x, z, hx: w / 2, hz: d / 2 }); placeModel(scene, name, { pos: [x, 0, z], rotY: rot, len: Math.max(w, d) * 1.05, center: true }); }
function building(x, z, w, d, h, tex) { const m = new THREE.MeshStandardMaterial({ map: tex.clone(), roughness: .8 }); m.map.repeat.set(Math.max(1, w / 8), Math.max(1, h / 16)); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.needsUpdate = true; add(new THREE.BoxGeometry(w, h, d), m, x, h / 2, z); add(new THREE.BoxGeometry(w + .4, .4, d + .4), new THREE.MeshStandardMaterial({ color: 0xdddddd }), x, h + .2, z); colliders.push({ x, z, hx: w / 2, hz: d / 2 }); }
const sidewalk = new THREE.MeshStandardMaterial({ color: 0xbab7ae, roughness: .9 });
function sign(txt, col, x, y, z, rot = 0) { const m = add(new THREE.PlaneGeometry(8, 1.6), new THREE.MeshBasicMaterial({ map: ctex(512, 100, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 58px system-ui'; c.textAlign = 'center'; c.fillText(txt, w / 2, 72); }) }), x, y, z); m.rotation.y = rot; m.castShadow = false; return m; }
const lootSpots = []; // {id, tip, ad, x, z, val, t, house, alarmBox?}
const places = {};
function palm(x, z) { colliders.push({ x, z, hx: .3, hz: .3 }); placeModel(scene, 'nature/tree_palmTall', { pos: [x, 0, z], rotY: x * 7 % 6, h: 8 }); return; const t = add(new THREE.CylinderGeometry(.18, .3, 7, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a40 }), x, 3.5, z); t.rotation.z = .1; for (let i = 0; i < 6; i++) { const l = add(new THREE.ConeGeometry(.5, 3.6, 4), new THREE.MeshStandardMaterial({ color: 0x2f9a40, flatShading: true }), x + Math.cos(i) * 1.2, 6.8, z + Math.sin(i) * 1.2); l.rotation.set(Math.sin(i) * 1.2, 0, -Math.cos(i) * 1.2); } colliders.push({ x, z, hx: .3, hz: .3 }); }
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const [cx, cz] = blockXY(i, j), sp = SPECIAL[i + ',' + j];
  add(new THREE.BoxGeometry(B, .2, B), sidewalk, cx, .1, cz);
  if (!sp) { const k = (i * 7 + j * 3) % 4; const parts = k === 0 ? [[0, 0, 30, 30]] : [[-9, -9, 16, 16], [9, -9, 16, 16], [-9, 9, 16, 16], [9, 9, 16, 16]]; parts.forEach((p, n) => kbuild(cx + p[0], cz + p[1], p[2], p[3], k === 0 ? KS[(i + j) % KS.length] : KB[(i * 5 + j * 3 + n) % KB.length], (p[1] < 0 ? Math.PI : 0) + (p[0] === 0 ? 0 : 0))); continue; }
  places[sp] = places[sp] || []; places[sp].push({ x: cx, z: cz });
  const front = cz + B / 2 - 2; // kapı yola bakar (+z)
  if (sp === 'hapis') { building(cx, cz - 6, 30, 22, 9, facade('#8a8a8a', '#222')); sign('FEDERAL HAPİSHANE', '#333', cx, 7, cz + 5.1); for (let k = -14; k <= 14; k += 2) add(new THREE.CylinderGeometry(.08, .08, 3), new THREE.MeshStandardMaterial({ color: 0x777 }), cx + k, 1.5, cz + 12); }
  else if (sp === 'motel') { building(cx, cz - 8, 32, 16, 7, facade('#f6d27a', '#2a6a9a')); sign("LENNY'S MOTEL", '#d0306a', cx, 8.5, cz + .1); add(new THREE.BoxGeometry(4, 2.6, 1), new THREE.MeshStandardMaterial({ color: 0x5a3a2a }), cx, 1.3, cz + .4); }
  else if (sp === 'karapazar') { building(cx, cz - 6, 20, 20, 6, facade('#3a3a40', '#7a2a2a')); sign('KARA PAZAR', '#111', cx, 6.5, cz + 4.1); }
  else if (sp === 'kiralama') { building(cx, cz - 10, 24, 14, 6, facade('#e8f0ff', '#2a5aa0')); sign('ARAÇ KİRALAMA', '#2a6ad0', cx, 6.5, cz - 2.9); }
  else if (sp === 'polis') { building(cx, cz - 6, 30, 22, 10, facade('#dfe6f2', '#1a3a7a')); sign('POLİS MERKEZİ', '#1a3a9a', cx, 8, cz + 5.1); }
  else if (TARGETS[sp]) {
    const T = TARGETS[sp], hgt = T.house ? 6 : 8;
    if (T.house) { kbuild(cx - 4, cz - 4, 20, 16, KH[(i * 3 + j) % KH.length]); add(new THREE.BoxGeometry(10, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0xd8d2c4 }), cx + 12, 1.7, cz + 2); colliders.push({ x: cx + 12, z: cz + 2, hx: 5, hz: 4 }); add(new THREE.BoxGeometry(20, .2, 12), new THREE.MeshStandardMaterial({ color: 0x5aa0d8 }), cx - 4, .15, cz + 12); palm(cx - 15, cz + 15); }
    else { building(cx, cz - 6, 26, 22, hgt + hash(i, j) * 10, facade(sp === 'kafe' ? '#ffd6da' : sp === 'kuyumcu' ? '#2a2a30' : sp === 'banka' ? '#e6e6ea' : '#eaf6ea', '#2a4a6a')); sign(T.ad.toUpperCase(), '#' + T.renk.toString(16).padStart(6, '0'), cx, 6.5, cz + 5.1); }
    const baseZ = T.house ? cz + 5 : cz + 7.5;
    T.loot.forEach(([val, t], k) => { const lx = cx - 8 + k * 8, lz = baseZ; lootSpots.push({ id: `${i}${j}${k}`, tip: sp, ad: k === 0 ? (T.house ? 'Garaj dolabı' : 'Kasa') : k === 1 ? (T.house ? 'Laptop' : 'Raf') : 'Çekmece', x: lx, z: lz, val, t }); add(new THREE.BoxGeometry(1.2, 1.1, .8), new THREE.MeshStandardMaterial({ color: k === 0 ? 0x5a5a62 : 0x8a6a40 }), lx, .65, lz - .6); });
    if (T.house) lootSpots.push({ id: `${i}${j}a`, tip: sp, ad: 'Alarm kutusu', x: cx + 6, z: cz + 4.5, alarmBox: true, t: 4 });
  }
  else if (sp === 'benzinlik') {}
}
// benzinlik (soyulabilir) ve sahil palmiyeleri
for (let z = ORG; z < -ORG; z += 14) palm(CITY / 2 + 8, z);
// sokak lambaları, çöp kutuları, trafik ışıkları (tek seferde çoklanmış modeller)
{ const L = [], T = [], D = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = ORG + R / 2 + i * (B + R), z = ORG + R / 2 + j * (B + R); if ((i + j) % 2) L.push([x + R / 2 + .5, 0, z + R / 2 + .5, Math.PI / 4]); else T.push([x + R / 2 + .5, 0, z - R / 2 - .5, 0]); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if ((i * 3 + j) % 3 === 0) { const [cx, cz] = blockXY(i, j); D.push([cx + B / 2 - 1.5, .2, cz + B / 2 - 3, 0]); }
  scatter(scene, 'roads/light-square', L, { h: 7 }); scatter(scene, 'roads/traffic-light', T, { h: 5.5 }); scatter(scene, 'roads/dumpster', D, { h: 1.6 }); }
// harita çıkışları
const EXITS = [{ x: 0, z: ORG - 6 }, { x: 0, z: -ORG + 6 }, { x: ORG - 6, z: 0 }];
for (const e of EXITS) { const r = add(new THREE.CylinderGeometry(5, 5, .3, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dff6a, transparent: true, opacity: .5, side: THREE.DoubleSide }), e.x, .2, e.z); r.castShadow = false; }

// ===================== ARAÇLAR =====================
const CARS = ['car/sedan', 'car/taxi', 'car/suv', 'car/hatchback-sports', 'car/van', 'car/sedan-sports', 'car/suv-luxury', 'car/delivery'];
function carMesh(col, police) { const g = new THREE.Group();
  placeModel(g, police ? 'car/police' : CARS[Math.abs(col) % CARS.length], { len: 4.4, center: true, rotY: 0, onLoad: (m, holder) => g.children.forEach(c => { if (c !== holder && c.isMesh && !(g.userData.siren || []).includes(c)) c.visible = false; }) }); const body = new THREE.MeshStandardMaterial({ color: col, roughness: .3, metalness: .5 }); add(new THREE.BoxGeometry(2, .7, 4.2), body, 0, .7, 0, g); add(new THREE.BoxGeometry(1.8, .6, 2.2), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: .1, metalness: .6 }), 0, 1.3, -.2, g); if (police) { add(new THREE.BoxGeometry(2.02, .2, 1.4), new THREE.MeshStandardMaterial({ color: 0xffffff }), 0, .85, .3, g); g.userData.siren = [add(new THREE.BoxGeometry(.5, .2, .3), new THREE.MeshBasicMaterial({ color: 0xff2020 }), -.35, 1.7, -.2, g), add(new THREE.BoxGeometry(.5, .2, .3), new THREE.MeshBasicMaterial({ color: 0x2060ff }), .35, 1.7, -.2, g)]; } for (const [x, z] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) add(new THREE.CylinderGeometry(.38, .38, .3, 14), new THREE.MeshStandardMaterial({ color: 0x111 }), x, .38, z, g).rotation.z = Math.PI / 2; for (const x of [-.7, .7]) add(new THREE.BoxGeometry(.3, .15, .05), new THREE.MeshBasicMaterial({ color: 0xffffcc }), x, .8, 2.11, g); return g; }
const parked = [];
for (let k = 0; k < 14; k++) { const lane = k % 2 ? 1 : -1, ax = ORG + R / 2 + ((k * 3) % (N + 1)) * (B + R) + lane * 3.5, az = ORG + R + (k * 37 % (CITY - 2 * R)); const m = carMesh([0xd03030, 0x30a0d0, 0xf0f0f0, 0x202020, 0xf0c020, 0x40a040][k % 6]); m.position.set(ax, 0, az); scene.add(m); parked.push({ id: 'pk' + k, m, x: ax, z: az, yaw: 0, hiz: 18 }); }

// ===================== DURUM =====================
const ME = (() => { const d = { bank: 0, xp: 0, gad: {}, role: null }; try { return Object.assign(d, JSON.parse(localStorage.getItem('robrun-' + P.room + '-' + P.name) || '{}')); } catch { return d; } })();
const saveMe = () => { try { localStorage.setItem('robrun-' + P.room + '-' + P.name, JSON.stringify(ME)); } catch {} };
const lvl = () => LEVELS.filter(l => ME.xp >= l).length;
// Polis helikopteri: 3+ yıldızda tepende uçar, ışığıyla izler; altındayken aranma düşmez
const heli = new THREE.Group(); { const b = new THREE.MeshStandardMaterial({ color: 0x1a2a4a }); const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), b); body.scale.set(1, .8, 1.6); heli.add(body); const tail = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, 4), b); tail.position.z = -3.6; heli.add(tail); const rot = new THREE.Mesh(new THREE.BoxGeometry(8, .08, .3), new THREE.MeshStandardMaterial({ color: 0x222222 })); rot.position.y = 1.4; heli.add(rot); heli.userData.rot = rot; const sl = new THREE.SpotLight(0xffffff, 400, 60, .28, .4); sl.position.y = -1; heli.add(sl, sl.target); heli.userData.sl = sl; heli.visible = false; }
let heliOn = false; scene.add(heli);
let bag = 0, wanted = 0, wantT = 0, jailT = 0, stunT = 0, car = null, act = null;
const bagCap = () => ME.gad.canta ? 30000 : 10000;
const cool = {}; // lootId -> zaman (host paylaşır)
const pl = makeAvatar(P.color, ''); scene.add(pl);
const input = new Input(canvas, [{ act: 'key_KeyG', label: 'KAP', size: 52, right: 190, bottom: 30 }, { act: 'key_KeyY', label: 'PAYLAŞ', size: 52, right: 190, bottom: 92 }, { act: 'key_KeyH', label: 'İHBAR', size: 52, right: 190, bottom: 154 }, { act: 'key_KeyE', label: 'E', size: 74, right: 24, bottom: 120 }, { act: 'key_KeyF', label: 'ARABA', size: 64, right: 110, bottom: 30 }, { act: 'key_KeyQ', label: 'Q', size: 60, right: 24, bottom: 30 }, { act: 'jump', label: 'ZIPLA', size: 56, right: 110, bottom: 110 }]);
function collide(p, r = .5) { for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, ox = c.hx + r - Math.abs(dx), oz = c.hz + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz; } } const L = -ORG + 8; p.x = Math.max(-L, Math.min(CITY / 2 + 25, p.x)); p.z = Math.max(-L, Math.min(L, p.z)); }
const ctrl = new TPController(camera, input, { collide: p => collide(p), speed: 6, dist: 7, camH: 1.8 });
function spawnAt(k) { const s = places[k]?.[0]; if (s) { pl.position.set(s.x, 0, s.z + B / 2 + 3); pl.rotation.y = 0; } }

// ===================== AĞ =====================
const remotes = new Remotes(scene, m => { const g = new THREE.Group(); const av = makeAvatar(m.ro === 'polis' ? '#2a5adf' : m.c, (m.ro === 'polis' ? '👮 ' : '🦹 ') + m.n); g.add(av); const cm = carMesh(m.ro === 'polis' ? 0x1a2a6a : 0xd03030, m.ro === 'polis'); cm.visible = false; g.add(cm); g.animate = (dt, sp, a, mm) => { cm.visible = !!mm.car; av.visible = !mm.car; av.animate(dt, sp, a); if (cm.userData.siren) cm.userData.siren.forEach((s, i) => s.visible = (performance.now() / 200 | 0) % 2 === i); }; return g; });
let cops = []; const copMeshes = new Map();
const room = createRoom('robrun-' + P.room, {
  onReady: () => {},
  onLeave: id => remotes.del(id),
  onMessage: (from, m) => {
    if (room.isHost && m.t !== 'cops') room.relay(from, m);
    if (m.t === 'p') remotes.upd(m);
    else if (m.t === 'cool') Object.assign(cool, m.c);
    else if (m.t === 'cops') cops = m.c;
    else if (m.t === 'arrest' && m.to === room.id) arrested(m.by);
    else if (m.t === 'snatch' && m.to === room.id) { if (bag > 0) { send({ t: 'loot', to: m.from, v: bag, by: P.name }); toast(`😱 ${m.by} çantanı kapıp kaçtı! ($${bag})`); bag = 0; ME.kapildi = (ME.kapildi || 0) + 1; } }
    else if (m.t === 'ihbar' && m.to === room.id) { raise(2, `📞 Biri seni polise ihbar etti! (${m.by})`); }
    else if (m.t === 'loot' && m.to === room.id && m.pay) { bag = Math.min(bagCap() * 2, bag + m.v); toast(`🤝 ${m.by} ganimeti seninle paylaştı: +$${m.v}`); chime(); }
    else if (m.t === 'loot' && m.to === room.id) { bag = Math.min(bagCap() * 2, bag + m.v); ME.kapti = (ME.kapti || 0) + 1; saveMe(); toast(`💰 ${m.by}’in çantasını kaptın! +$${m.v}. Şimdi kaç!`); chime(); }
    else if (m.t === 'stun' && m.to === room.id) { stunT = 3; toast('⚡ Şok yedin!'); }
    else if (m.t === 'heat' && room.isHost) heat[m.id] = { x: m.x, z: m.z, w: m.w, t: performance.now() };
    else if (m.t === 'copstun' && room.isHost) { const c = cops.find(c => c.id === m.id); if (c) c.stun = 6; }
    else if (m.t === 'say') toast(m.s);
  },
});
const send = m => room.send(m);
const heat = {}; // host: id -> son görülen konum + aranma

// ===================== ROL SEÇİMİ =====================
function chooseRole() {
  modal(`<h2>Hırsız mı, polis mi?</h2><p>Hırsızlar dükkân ve villa soyar, parayı <b>Lenny's Motel</b>'e ya da <b>şehir çıkışına</b> (yeşil halka, x1.5) götürür. Polisler hırsızları yakalayıp ödül alır.</p><div class="choice"><button id="rh" style="background:#ff4a5a">🦹 HIRSIZ</button><button id="rp" style="background:#3a8cff">👮 POLİS</button></div>`);
  $('rh').onclick = () => { ME.role = 'hirsiz'; saveMe(); closeM(); spawnAt('motel'); toast('Hapisten kaçtın! Önce bir dükkân soy.'); };
  $('rp').onclick = () => { ME.role = 'polis'; saveMe(); closeM(); spawnAt('polis'); toast('Göreve başla! Şok: Q · Yakala: E (hırsızın yanında)'); };
}
$('brole').onclick = () => { if (bag > 0) return toast('Çantan doluyken rol değiştiremezsin'); exitCar(); chooseRole(); };

// ===================== OYUN =====================
let holdT = 0, holdTarget = null;
const lootBy = id => lootSpots.find(l => l.id === id);
function nearestLoot() { let best = null, bd = 2.6; for (const l of lootSpots) { const d = Math.hypot(l.x - pl.position.x, l.z - (pl.position.z)); if (d < bd) { bd = d; best = l; } } return best; }
const alarmOff = {}; // ev id -> kırıldı
function hint(s) { $('prompt').textContent = s; $('prompt').classList.toggle('on', !!s); }
function robberTick(dt) {
  const l = !car && nearestLoot(); let txt = '';
  if (l) {
    const T = TARGETS[l.tip], cd = (cool[l.id] || 0) - Date.now(), houseKey = l.id.slice(0, 2);
    if (lvl() < T.lv) txt = `🔒 ${T.ad}: seviye ${T.lv} gerekli`;
    else if (l.alarmBox) txt = alarmOff[houseKey] ? 'Alarm devre dışı ✔' : 'E basılı tut: alarmı boz';
    else if (cd > 0) txt = `${l.ad} boş (${Math.ceil(cd / 1000)} sn)`;
    else txt = `E basılı tut: ${l.ad} soy ($${l.val})`;
    const can = lvl() >= T.lv && (l.alarmBox ? !alarmOff[houseKey] : cd <= 0);
    if (can && input.keys.has('KeyE') || (can && input.held.key_KeyE)) {
      if (holdTarget !== l) { holdTarget = l; holdT = 0; }
      const need = l.alarmBox ? (ME.gad.kirici ? 2 : l.t) : l.t * (ME.gad.maymuncuk ? .6 : 1);
      holdT += dt; $('prog').style.display = 'block'; $('prog').firstChild.style.width = Math.min(100, holdT / need * 100) + '%';
      if (holdT >= need) { holdT = 0; holdTarget = null;
        if (l.alarmBox) { alarmOff[houseKey] = Date.now(); toast('Alarm bozuldu. Sessizce soy!'); }
        else { if (bag + l.val > bagCap()) toast('Çanta dolu! Parayı motele götür.'); else { bag += l.val; ME.soy = ME.soy || {}; ME.soy[l.tip] = (ME.soy[l.tip] || 0) + 1; cool[l.id] = Date.now() + 120000; send({ t: 'cool', c: { [l.id]: cool[l.id] } }); chime(); toast(`+$${l.val} çantaya`); const silent = T.house && alarmOff[houseKey]; if (!silent && Math.random() < T.alarm) raise(T.house ? 2 : T.lv >= 3 ? 3 : 1, `🚨 ${T.ad} alarmı çaldı!`); } } }
    } else { holdT = 0; $('prog').style.display = 'none'; }
  } else $('prog').style.display = 'none';
  // teslim
  const mo = places.motel[0];
  if (bag === 0 && wanted > 0 && ME.role === 'hirsiz' && Math.hypot(pl.position.x - mo.x, pl.position.z - (mo.z + 2)) < 8) { const seen = cops.some(c => Math.hypot(c.x - pl.position.x, c.z - pl.position.z) < 25); txt = seen ? 'Polis yakında! Kılık değiştiremezsin.' : `E: Kılık değiştir ($${wanted * 150}) · aranma sıfırlanır`; if (!seen && input.took('key_KeyE')) { if (ME.bank < wanted * 150) toast('Paran yetmiyor'); else { ME.bank -= wanted * 150; wanted = 0; saveMe(); toast('🕶 Yeni kıyafet, yeni sen. Aranmıyorsun.'); chime(); } } }
  if (bag > 0 && Math.hypot(pl.position.x - mo.x, pl.position.z - (mo.z + 2)) < 8) { txt = `E: $${bag} motele bırak (güvende)`; if (input.took('key_KeyE')) { bank(bag); toast('Para güvende. Lenny selam söyledi.'); } }
  for (const e of EXITS) if (bag > 0 && Math.hypot(pl.position.x - e.x, pl.position.z - e.z) < 6) { bank(bag * 1.5); toast('🏁 Şehirden kaçtın! Para x1.5'); wanted = 0; }
  // kara pazar
  const kp = places.karapazar[0]; if (!car && Math.hypot(pl.position.x - kp.x, pl.position.z - (kp.z + 5)) < 6) { txt = 'E: Kara Pazar'; if (input.took('key_KeyE')) shop(); }
  // şok
  { let tgt = null; for (const [id, r] of remotes.map) if (r.m.ro === 'hirsiz' && r.obj.position.distanceTo(pl.position) < 2.8) tgt = [id, r]; if (tgt && !car) { const nb = tgt[1].m.b || 0; txt = (nb > 0 ? `G: ${tgt[1].m.n}’in çantasını KAP ($${nb})` : `${tgt[1].m.n} yanında`) + (bag > 1 ? ` · Y: ganimeti PAYLAŞ ($${Math.floor(bag / 2)})` : ''); if (nb > 0 && input.took('key_KeyG')) { send({ t: 'snatch', to: tgt[0], from: room.id, by: P.name }); siren(); } if (bag > 1 && input.took('key_KeyY')) { const v = Math.floor(bag / 2); bag -= v; send({ t: 'loot', to: tgt[0], v, by: P.name, pay: 1 }); ME.paylasti = 1; saveMe(); toast(`🤝 ${tgt[1].m.n} ile ganimeti paylaştın (-$${v})`); } } }
  // İHBAR: en dolu çantalı hırsızı polise ihbar et (ödül al, onun aranma seviyesi artar)
  if (ME.role === 'hirsiz' && input.took('key_KeyH')) { let best = null; for (const [id, r] of remotes.map) if (r.m.ro === 'hirsiz' && (r.m.b || 0) > 0 && (!best || r.m.b > best[1].m.b)) best = [id, r]; if (!best) toast('İhbar edecek çantası dolu bir hırsız yok'); else { const v = Math.round(best[1].m.b * .25); ME.bank += v; ME.ihbar = 1; saveMe(); send({ t: 'ihbar', to: best[0], by: P.name }); toast(`📞 ${best[1].m.n}’i ihbar ettin! Muhbir ödülü $${v}. Arkanı kolla…`); } }
  if (input.took('key_KeyQ') && (ME.gad.sok || 0) > 0) { const c = cops.find(c => Math.hypot(c.x - pl.position.x, c.z - pl.position.z) < 9); if (c) { ME.gad.sok--; saveMe(); send({ t: 'copstun', id: c.id }); if (room.isHost) c.stun = 6; toast('⚡ Polis bayıldı!'); } }
  hint(txt);
}
function bank(v) { ME.bank += v; ME.xp += v; bag = 0; saveMe(); chime(); const L = lvl(); toast(`Banka: $${Math.round(ME.bank)} · Seviye ${L}`); }
function raise(n, msg) { wanted = Math.min(5, wanted + n); wantT = 0; toast(msg); siren(); }
function arrested(by) { if (jailT > 0) return; ME.yakalandi = (ME.yakalandi || 0) + 1; exitCar(); toast(`🚔 Yakalandın! Çantadaki $${bag} yandı.`); bag = 0; wanted = 0; jailT = 15; spawnAt('hapis'); if (by) send({ t: 'say', s: `👮 ${by} bir hırsızı yakaladı!` }); }
function copTick(dt) {
  let txt = '';
  let near = null, nd = 3; for (const [id, r] of remotes.map) { if (r.m.ro !== 'hirsiz') continue; const d = r.obj.position.distanceTo(pl.position); if (d < nd) { nd = d; near = id; } }
  if (near) { txt = 'E: hırsızı yakala'; if (input.took('key_KeyE')) { send({ t: 'arrest', to: near, by: P.name }); ME.bank += 500; ME.xp += 500; saveMe(); toast('Yakaladın! +$500 ödül'); } }
  if (input.took('key_KeyQ')) { let tgt = null, td = 12; for (const [id, r] of remotes.map) { if (r.m.ro !== 'hirsiz') continue; const d = r.obj.position.distanceTo(pl.position); if (d < td) { td = d; tgt = id; } } if (tgt) { send({ t: 'stun', to: tgt }); toast('⚡ Şok!'); } }
  hint(txt);
}
// araba
function tryCar() {
  if (car) return exitCar();
  const k = places.kiralama[0];
  if (Math.hypot(pl.position.x - k.x, pl.position.z - (k.z + 4)) < 8) { if (ME.bank < 100 && !ME.gad.spor) return toast('Kiralama $100'); if (!ME.gad.spor) ME.bank -= 100; saveMe(); car = { m: carMesh(ME.role === 'polis' ? 0x1a2a6a : ME.gad.spor ? 0xff6a00 : 0x30a0d0, ME.role === 'polis'), sp: 0, hiz: ME.gad.spor ? 34 : 22 }; car.m.position.copy(pl.position); scene.add(car.m); pl.visible = false; toast('Araba kiraladın. F: in/bin'); return; }
  const pk = parked.find(c => c.m.visible && Math.hypot(c.x - pl.position.x, c.z - pl.position.z) < 4);
  if (pk) { if (ME.role === 'hirsiz') raise(1, '🚗 Araba çaldın! Aranıyorsun.'); car = { m: pk.m, sp: 0, hiz: 20, pk }; pl.visible = false; return; }
  if (ME.role === 'polis') { car = { m: carMesh(0x1a2a6a, true), sp: 0, hiz: 26 }; car.m.position.copy(pl.position); scene.add(car.m); pl.visible = false; return; }
  toast('Yakında araba yok (Araç Kiralama ya da park etmiş bir araba)');
}
function exitCar() { if (!car) return; pl.position.set(car.m.position.x + Math.cos(car.m.rotation.y) * 2.4, 0, car.m.position.z - Math.sin(car.m.rotation.y) * 2.4); pl.visible = true; if (car.pk) { car.pk.x = car.m.position.x; car.pk.z = car.m.position.z; } car = null; }
let camYaw = 0;
function drive(dt) {
  const c = car, th = input.move.y; c.sp += (th * c.hiz - c.sp) * Math.min(1, dt * (th ? 1.5 : 2.2));
  c.m.rotation.y -= input.move.x * dt * 2 * Math.min(1, Math.abs(c.sp) / 5) * Math.sign(c.sp || 1);
  const p = c.m.position, ox = p.x, oz = p.z; p.x += Math.sin(c.m.rotation.y) * c.sp * dt; p.z += Math.cos(c.m.rotation.y) * c.sp * dt; collide(p, 1.4); if (Math.hypot(p.x - ox, p.z - oz) < Math.abs(c.sp) * dt * .4) c.sp *= .5;
  pl.position.copy(p);
  const l = input.takeLook(); camYaw -= l.x * .003;
  const cy = c.m.rotation.y + camYaw, cx = p.x - Math.sin(cy) * 10, cz = p.z - Math.cos(cy) * 10;
  camera.position.lerp(new THREE.Vector3(cx, 5, cz), Math.min(1, dt * 6)); camera.lookAt(p.x, 1.5, p.z);
  if (c.m.userData.siren) c.m.userData.siren.forEach((s, i) => s.visible = (performance.now() / 200 | 0) % 2 === i);
}
// ===================== POLİS YAPAY ZEKASI (host) =====================
let copId = 0;
function simCops(dt) {
  const now = performance.now();
  const targets = Object.entries(heat).filter(([, h]) => h.w > 0 && now - h.t < 4000);
  const want = targets.reduce((s, [, h]) => s + h.w, 0);
  while (cops.length < Math.min(8, want)) { const s = places.polis[0]; cops.push({ id: 'c' + copId++, x: s.x, z: s.z + B / 2 + 4, yaw: 0, sp: 0, stun: 0 }); }
  if (want === 0 && cops.length) { cops.forEach(c => c.leave = (c.leave || 0) + dt); cops = cops.filter(c => c.leave < 8); }
  for (const c of cops) {
    if (c.stun > 0) { c.stun -= dt; c.sp = 0; continue; }
    let best = null, bd = 1e9; for (const [id, h] of targets) { const d = Math.hypot(h.x - c.x, h.z - c.z); if (d < bd) { bd = d; best = [id, h]; } }
    if (!best) { c.sp *= .95; continue; }
    const [tid, h] = best, ang = Math.atan2(h.x - c.x, h.z - c.z); let d = ang - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, d));
    c.sp += ((bd > 6 ? 21 : 6) - c.sp) * dt; const p = { x: c.x + Math.sin(c.yaw) * c.sp * dt, z: c.z + Math.cos(c.yaw) * c.sp * dt }, o = { ...p }; collide(p, 1.4);
    if (Math.hypot(p.x - o.x, p.z - o.z) > .01) { c.yaw += 1.2 * dt * (c.id.charCodeAt(1) % 2 ? 1 : -1); }
    c.x = p.x; c.z = p.z;
    if (bd < 3.2) { c.catch = (c.catch || 0) + dt; if (c.catch > 1.2) { c.catch = 0; if (tid === room.id) arrested('Polis'); else send({ t: 'arrest', to: tid, by: 'Polis' }); delete heat[tid]; } } else c.catch = 0;
  }
}
function syncCops() { const ids = new Set(cops.map(c => c.id)); for (const [id, m] of copMeshes) if (!ids.has(id)) { scene.remove(m); copMeshes.delete(id); } for (const c of cops) { let m = copMeshes.get(c.id); if (!m) { m = carMesh(0x1a2a6a, true); scene.add(m); copMeshes.set(c.id, m); m.position.set(c.x, 0, c.z); } m.position.x += (c.x - m.position.x) * .3; m.position.z += (c.z - m.position.z) * .3; m.rotation.y = c.yaw; m.userData.siren.forEach((s, i) => s.visible = c.stun > 0 ? false : (performance.now() / 180 | 0) % 2 === i); } }

// ===================== UI =====================
function modal(h) { $('mbody').innerHTML = h; $('modal').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); }
function closeM() { $('modal').classList.add('hidden'); input.blocked = false; }
function shop() { modal(`<h2>🕶 KARA PAZAR</h2><p>Banka: <b>$${Math.round(ME.bank)}</b></p>${GADGETS.map(g => `<div class="shopit"><span><b>${g.ad}</b><small>${g.acik}</small></span><button data-g="${g.id}" ${ME.bank < g.fiyat || (ME.gad[g.id] && !g.sarj) ? 'disabled' : ''}>${ME.gad[g.id] && !g.sarj ? 'Var' : '$' + g.fiyat}</button></div>`).join('')}<div class="choice" style="margin-top:12px"><button id="mx" style="background:#444">Kapat</button></div>`); $('mbody').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = GADGETS.find(x => x.id === b.dataset.g); if (ME.bank < g.fiyat) return; ME.bank -= g.fiyat; ME.gad[g.id] = g.sarj ? (ME.gad[g.id] || 0) + g.sarj : 1; saveMe(); shop(); }); $('mx').onclick = closeM; }
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); }
function hud() {
  $('role').innerHTML = ME.role === 'polis' ? '<span style="color:#3a8cff">👮 POLİS</span>' : '<span style="color:#ff4a5a">🦹 HIRSIZ</span>';
  $('stars').textContent = ME.role === 'hirsiz' ? '★'.repeat(wanted) + '☆'.repeat(5 - wanted) : '';
  $('bag').textContent = '$' + bag; $('bank').textContent = '$' + Math.round(ME.bank); $('lvl').textContent = `Seviye ${lvl()} · XP ${Math.round(ME.xp)}${ME.gad.sok ? ' · ⚡' + ME.gad.sok : ''}`;
  const mc = $('mini').getContext('2d'), s = 190 / (CITY + 40), m = (x, z) => [(x - ORG + 20) * s, (z - ORG + 20) * s];
  mc.fillStyle = '#3c3f45'; mc.fillRect(0, 0, 190, 190); mc.fillStyle = '#1f8fd0'; mc.fillRect(m(CITY / 2 + 25, 0)[0], 0, 190, 190);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const [cx, cz] = blockXY(i, j), sp = SPECIAL[i + ',' + j]; const [a, b] = m(cx - B / 2, cz - B / 2); mc.fillStyle = sp === 'motel' ? '#d0306a' : sp === 'karapazar' ? '#111' : sp === 'polis' ? '#2a5adf' : sp === 'kiralama' ? '#2a9ad0' : TARGETS[sp] ? '#ffd34a' : '#8a8f98'; mc.fillRect(a, b, B * s, B * s); }
  mc.fillStyle = '#7dff6a'; for (const e of EXITS) { const [a, b] = m(e.x, e.z); mc.beginPath(); mc.arc(a, b, 5, 0, 7); mc.fill(); }
  for (const c of cops) { const [a, b] = m(c.x, c.z); mc.fillStyle = (performance.now() / 250 | 0) % 2 ? '#f22' : '#26f'; mc.fillRect(a - 3, b - 3, 6, 6); }
  for (const [, r] of remotes.map) { const [a, b] = m(r.obj.position.x, r.obj.position.z); mc.fillStyle = r.m.ro === 'polis' ? '#6af' : '#f88'; mc.beginPath(); mc.arc(a, b, 4, 0, 7); mc.fill(); }
  const [a, b] = m(pl.position.x, pl.position.z); mc.fillStyle = '#fff'; mc.beginPath(); mc.arc(a, b, 5, 0, 7); mc.fill();
}
$('blobby').onclick = () => { if (bag) bank(bag * .5); saveMe(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'robrun' }), 400); };
let AC; function chime() { try { AC = AC || new AudioContext(); [660, 990].forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.08, AC.currentTime + i * .08); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + i * .08 + .3); o.connect(g).connect(AC.destination); o.start(AC.currentTime + i * .08); o.stop(AC.currentTime + i * .08 + .3); }); } catch {} }
function siren() { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.setValueAtTime(700, AC.currentTime); for (let i = 0; i < 6; i++) o.frequency.setValueAtTime(i % 2 ? 950 : 700, AC.currentTime + i * .25); g.gain.value = .03; o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + 1.5); } catch {} }

// ===================== DÖNGÜ =====================
const gfx = makeGfx(renderer, scene, camera, { env: .45, bloom: [.2, .4, .95], grade: { sat: 1.12, con: 1.08 } });
const clock = new THREE.Clock(); let sendT = 0, hudT = 0, hostT = 0;
if (!ME.role) chooseRole(); else spawnAt(ME.role === 'polis' ? 'polis' : 'motel');
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  input.update();
  if (jailT > 0) { jailT -= dt; $('jail').style.display = 'flex'; $('jail').innerHTML = `🔒 HAPİSTESİN<br>${Math.ceil(jailT)}`; } else $('jail').style.display = 'none';
  if (stunT > 0) { stunT -= dt; input.move.x = input.move.y = 0; }
  if (input.took('key_KeyF') && jailT <= 0 && !input.blocked) tryCar();
  if (car) drive(dt); else { ctrl.speed = 6 * (ME.gad.ayakkabi ? 1.25 : 1); const sp = jailT > 0 ? 0 : ctrl.update(dt, pl); pl.animate(dt, sp, input.keys.has('KeyE')); }
  if (!input.blocked && jailT <= 0) (ME.role === 'polis' ? copTick : robberTick)(dt);
  // aranma
  heliOn = ME.role === 'hirsiz' && wanted >= 3 && jailT <= 0; heli.visible = heliOn || heli.position.y < 60 && heli.visible;
  if (heli.visible) { const tp = car ? car.m.position : pl.position, ty = heliOn ? 26 : 90; heli.position.x += (tp.x - 6 - heli.position.x) * Math.min(1, dt * .8); heli.position.z += (tp.z - 6 - heli.position.z) * Math.min(1, dt * .8); heli.position.y += (ty - heli.position.y) * Math.min(1, dt * .5); heli.rotation.y = Math.atan2(tp.x - heli.position.x, tp.z - heli.position.z); heli.userData.rot.rotation.y += dt * 25; heli.userData.sl.target.position.set(tp.x - heli.position.x, -heli.position.y, tp.z - heli.position.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -heli.rotation.y); if (heli.position.y > 85) heli.visible = false; }
  if (ME.role === 'hirsiz' && wanted > 0) { const close = heliOn || cops.some(c => Math.hypot(c.x - pl.position.x, c.z - pl.position.z) < 45); wantT = close ? 0 : wantT + dt; if (wantT > 25) { wanted = Math.max(0, wanted - 1); wantT = 0; toast(wanted ? 'Polisler izini kaybediyor…' : '✔ İzini kaybettirdin'); } }
  sendT -= dt; if (sendT <= 0) { sendT = 1 / 12; const p = car ? car.m.position : pl.position; send({ t: 'p', id: room.id, n: P.name, c: P.color, ro: ME.role, b: bag, x: +p.x.toFixed(2), y: 0, z: +p.z.toFixed(2), r: +(car ? car.m.rotation.y : pl.rotation.y).toFixed(2), a: 0, car: !!car }); if (ME.role === 'hirsiz') { const h = { t: 'heat', id: room.id, x: p.x, z: p.z, w: wanted }; if (room.isHost) heat[room.id] = { ...h, t: performance.now() }; else send(h); } }
  if (room.isHost) { simCops(dt); hostT -= dt; if (hostT <= 0) { hostT = .15; send({ t: 'cops', c: cops.map(c => ({ id: c.id, x: +c.x.toFixed(1), z: +c.z.toFixed(1), yaw: +c.yaw.toFixed(2), stun: c.stun })) }); } }
  syncCops(); remotes.tick(dt);
  sun.position.set(pl.position.x + 30, 60, pl.position.z + 20); sun.target.position.copy(pl.position);
  hudT -= dt; if (hudT <= 0) { hudT = .2; hud(); }
  gfx.render();
}
setTimeout(() => $('flash').classList.remove('on'), 300);
loop();
window.DBG = { ME, pl, get bag() { return bag; }, set bag(v) { bag = v; }, raise, get cops() { return cops; }, lootSpots, places };

// ===================== %100 LİSTESİ =====================
const soy = t => ((ME.soy || {})[t] || 0) > 0;
setupKit({ game: 'robrun', ad: 'Hırsız Polis', P, pos: { top: '300px' }, amac: 'Hırsızsan dükkânları soy, parayı motele ya da şehir çıkışına taşı. Polissen hırsızları yakala.',
  ipuclari: ['E basılı tut: soy. Evlerde alarm kutusu var, önce onu kapat.', 'Yıldızların çoksa polislerden uzak dur, 3 yıldızda helikopter gelir.', 'Parayı motele bırak ya da harita kenarındaki çıkışa koş (x1.5).', 'Kara pazardan alet al: maymuncuk, kırıcı, spor ayakkabı…', 'Yanındaki hırsızın çantasını G ile KAP, Y ile ganimeti PAYLAŞ, H ile en zengin hırsızı polise İHBAR et.'],
  ctx: () => `rol ${ME.role} · çanta ${bag} · banka ${Math.round(ME.bank)} · yıldız ${wanted}`,
  goals: [
    { id: 'kafe', ad: 'Kafeyi soy', ok: () => soy('kafe') }, { id: 'market', ad: 'Marketi soy', ok: () => soy('market') }, { id: 'benzin', ad: 'Benzinliği soy', ok: () => soy('benzinlik') },
    { id: 'ev', ad: 'Bir villayı soy', ok: () => soy('villa') }, { id: 'kuyum', ad: 'Kuyumcuyu soy', ok: () => soy('kuyumcu') }, { id: 'banka', ad: 'BANKAYI soy', ok: () => soy('banka') },
    { id: 'b1k', ad: 'Bankada $1.000 biriktir', ok: () => ME.bank >= 1000 }, { id: 'b10k', ad: 'Bankada $10.000 biriktir', ok: () => ME.bank >= 10000 }, { id: 'b50k', ad: 'Bankada $50.000 biriktir', ok: () => ME.bank >= 50000 },
    { id: 'y5', ad: '5 yıldızla aranan ol', ok: () => wanted >= 5 }, { id: 'kilik', ad: 'İzini kaybettir', ok: () => ME.role === 'hirsiz' && wanted === 0 && (ME.soy && Object.keys(ME.soy).length > 0) && ME.bank > 0 },
    { id: 'gad1', ad: 'Kara pazardan alet al', ok: () => Object.keys(ME.gad).length >= 1 }, { id: 'gadAll', ad: 'Bütün aletleri al', ok: () => GADGETS.every(g => ME.gad[g.id]) },
    { id: 'hapis', ad: 'Yakalan (olur böyle şeyler)', ok: () => (ME.yakalandi || 0) > 0 }, { id: 'polis', ad: 'Polis olarak oyna', ok: () => ME.role === 'polis' },
    { id: 'lv5', ad: 'Seviye 5', ok: () => lvl() >= 5 }, { id: 'kap', ad: 'Arkadaşının çantasını kap', ok: () => (ME.kapti || 0) > 0 }, { id: 'paylas', ad: 'Ganimeti paylaş', ok: () => !!ME.paylasti }, { id: 'ihbar', ad: 'Birini ihbar et', ok: () => !!ME.ihbar },
  ] });
