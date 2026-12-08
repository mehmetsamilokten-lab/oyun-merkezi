import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Input } from '../../shared/input.js?v=0912-0117';
import { makeAvatar } from '../../shared/avatar.js?v=0912-0117';
import { createRoom, Remotes, params, qs } from '../../shared/net.js?v=0912-0117';
import { setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';
import { Particles } from '../../shared/fx.js?v=0912-0117';

// ===================== DENGE =====================
const PER_M3 = 1000, PRICE = .02;           // 1 m³ = 1000 saman, saman başı $
const TOOLS = [
  { id: 'el', ad: 'Eller', r: .35, dig: .012, fiyat: 0 },
  { id: 'oyuncak', ad: 'Oyuncak Kürek', r: .45, dig: .025, fiyat: 3 },
  { id: 'kurek', ad: 'Kürek', r: .6, dig: .07, fiyat: 25 },
  { id: 'buyuk', ad: 'Büyük Kürek', r: .85, dig: .16, fiyat: 140 },
  { id: 'dirgen', ad: 'Altın Dirgen', r: 1.1, dig: .35, fiyat: 900 },
  { id: 'kepce', ad: 'Ekskavatör Kepçesi', r: 2.3, dig: .9, fiyat: 6000, reach: 7 },
];
const CARRY = [{ ad: 'Kucak', cap: 1 }, { ad: 'Daha Büyük Eller', cap: 2, fiyat: 1 }, { ad: 'Kova', cap: 40, fiyat: 8 }, { ad: 'Büyük Kova', cap: 150, fiyat: 60 }, { ad: 'El Arabası', cap: 600, fiyat: 300 }, { ad: 'Saman Sepeti', cap: 2500, fiyat: 1500 }, { ad: 'Kamyon Kasası', cap: 12000, fiyat: 9000 }];
const ITEMS = { saman: { ad: 'Saman', fiyat: PRICE }, balya: { ad: 'Balya', fiyat: PRICE * 100 * 1.8 }, sarili: { ad: 'Sarılı Balya', fiyat: PRICE * 100 * 3.2 }, briket: { ad: 'Eko Briket', fiyat: PRICE * 50 * 3 }, hamur: { ad: 'Hamur Levhası', fiyat: PRICE * 80 * 5 }, kagit: { ad: 'Kağıt Rulosu', fiyat: PRICE * 80 * 9 } };
const BUILD = [
  { id: 'bant', ad: 'Konveyör Bandı', fiyat: 1, acik: 'Metre başı $1. Ucu satış kutusuna değerse otomatik satar.' },
  { id: 'jen', ad: 'Saman Jeneratörü', fiyat: 60, guc: -4, r: 1.1, acik: '+4 elektrik.' },
  { id: 'kol', ad: 'Küçük Kol', fiyat: 120, guc: 1, r: .8, reach: 4, hiz: 1, acik: '4 m içindeki samanı kazıp önüne bırakır. 1 elektrik.' },
  { id: 'kolb', ad: 'Dev Kol', fiyat: 1400, guc: 3, r: 1.4, reach: 9, hiz: 4, acik: '9 m erişim, 4 kat kazı. 3 elektrik.' },
  { id: 'balya', ad: 'Balya Makinesi', fiyat: 250, guc: 2, r: 1.3, giren: 'saman', miktar: 100, cikan: 'balya', sure: 6, acik: '100 saman → 1 balya (x1.8 değer).' },
  { id: 'sarma', ad: 'Sarma Makinesi', fiyat: 700, guc: 2, r: 1.3, giren: 'balya', miktar: 1, cikan: 'sarili', sure: 5, acik: 'Balya → Sarılı Balya.' },
  { id: 'briket', ad: 'Eko Briket Makinesi', fiyat: 1800, guc: 3, r: 1.3, giren: 'saman', miktar: 50, cikan: 'briket', sure: 5, acik: '50 saman → eko briket (x3).' },
  { id: 'hamur', ad: 'Hamur Makinesi', fiyat: 6000, guc: 4, r: 1.5, giren: 'saman', miktar: 80, cikan: 'hamur', sure: 8, acik: '80 saman → hamur levhası (x5).' },
  { id: 'kagit', ad: 'Kağıt Rulo Makinesi', fiyat: 15000, guc: 5, r: 1.5, giren: 'hamur', miktar: 1, cikan: 'kagit', sure: 8, acik: 'Hamur → kağıt rulosu.' },
  { id: 'tarayici', ad: 'Saman Tarayıcı', fiyat: 400, guc: 1, r: 1, acik: 'Kolların bulduğu iğneler kaybolmaz, dolaba gelir.' },
  { id: 'vinc', ad: 'Kule Vinç', fiyat: 12000, guc: 4, r: 2.4, reach: 26, hiz: 8, acik: '26 m erişimli dev vinç: samanlığın tepesinden koca parçalar koparır. 4 elektrik.' },
  { id: 'drone', ad: 'Kazı Dronu', fiyat: 5000, guc: 2, r: .6, acik: 'Dağın tepesine uçup kazar, samanı yanına bırakır.' },
];
const ORDERS = [{ k: 'balya', n: 20, odul: 400 }, { k: 'sarili', n: 18, odul: 1500 }, { k: 'briket', n: 30, odul: 4000 }, { k: 'hamur', n: 25, odul: 12000 }, { k: 'kagit', n: 20, odul: 40000 }];
const NEEDLE_FX = ['Saman %25 daha pahalı', 'Kazma %20 daha hızlı', 'Kollar %25 daha hızlı', 'Taşıma kapasitesi x2', 'Jeneratörler +2 elektrik', 'Altın iğne: her şey x1.5'];

// ===================== KURULUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Çiftçi' + (Math.random() * 99 | 0);
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe3f5, 80, 260);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 800); scene.add(camera);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .25, .4, 1.2)); composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function ctex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const glow = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2), toneMapped: false });

// gökyüzü
scene.add(new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 v; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  void main(){ vec3 c=mix(vec3(.75,.86,.97),vec3(.25,.5,.9),clamp(v.y*1.6,0.,1.)); vec2 p=v.xz/(v.y+.25)*2.; float cl=n(p)*.5+n(p*2.)*.3+n(p*4.)*.2; cl=smoothstep(.55,.8,cl)*smoothstep(.0,.2,v.y); gl_FragColor=vec4(mix(c,vec3(1.),cl),1.);}` })));
scene.add(new THREE.HemisphereLight(0xdceeff, 0x8a6a3a, .9));
const sun = new THREE.DirectionalLight(0xfff3dd, 2.4); sun.position.set(40, 70, 25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 }); sun.position.set(60, 110, 40); sun.shadow.bias = -.0005; scene.add(sun);
// zemin (kum)
const sand = ctex(256, 256, (x, w, h) => { x.fillStyle = '#c9b48a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${90 + hash(i, 1) * 80},${70 + hash(i, 2) * 60},40,${hash(i, 3) * .25})`; x.fillRect(hash(i, 4) * w, hash(i, 5) * h, 2, 2); } }, [60, 60]);
add(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sand, roughness: 1 }));
// sera (kemerler + cam)
const AR = 58;
{ const ribM = new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: .7, roughness: .4 });
  for (let z = -AR; z <= AR; z += 6) { const t = add(new THREE.TorusGeometry(AR, .18, 6, 64, Math.PI), ribM, 0, 0, z); t.castShadow = false; }
  for (let a = .15; a < Math.PI; a += .25) { const b = add(new THREE.CylinderGeometry(.1, .1, AR * 2, 6), ribM, Math.cos(a) * AR, Math.sin(a) * AR, 0); b.rotation.x = Math.PI / 2; b.castShadow = false; }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(AR, AR, AR * 2, 48, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .12, roughness: .1, side: THREE.DoubleSide, depthWrite: false }));
  glass.rotation.set(-Math.PI / 2, 0, 0); scene.add(glass);
  // duvarlar (ahşap)
  const wood = ctex(256, 256, (x, w, h) => { for (let i = 0; i < w; i += 32) { x.fillStyle = i % 64 ? '#6b4a2b' : '#7a5533'; x.fillRect(i, 0, 31, h); } }, [20, 1]);
  for (const s of [-1, 1]) { const w = add(new THREE.BoxGeometry(AR * 2, 3, .3), new THREE.MeshStandardMaterial({ map: wood }), 0, 1.5, s * AR); }
}
// ===================== SAMAN DAĞI (yükseklik alanı) =====================
const G = 176, SZ = 80, CELL = SZ / G;      // 80x80 m alan (orijinaldeki gibi dev samanlık)
const H = new Float32Array((G + 1) * (G + 1));
function initPile() { for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const x = i * CELL - SZ / 2, z = j * CELL - SZ / 2, r = Math.hypot(x, z) / 34; H[j * (G + 1) + i] = r < 1 ? 40 * Math.pow(1 - r, 1.25) * (1 + (hash(i * .3 | 0, j * .3 | 0) - .5) * .04) + (1 - r) * Math.sin(x * .7) * Math.cos(z * .6) * .4 : 0; } }
initPile();
let totalVol = 0; const volNow = () => { let s = 0; for (let k = 0; k < H.length; k++) s += H[k]; return s * CELL * CELL; };
totalVol = volNow(); let curVol = totalVol;
const hayTex = ctex(512, 512, (x, w, h) => { x.fillStyle = '#c99a3a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2200; i++) { const a = hash(i, 1) * w, b = hash(i, 2) * h, l = 10 + hash(i, 3) * 30, an = hash(i, 4) * 6.28; x.strokeStyle = `hsl(${38 + hash(i, 5) * 14},${55 + hash(i, 6) * 30}%,${45 + hash(i, 7) * 30}%)`; x.lineWidth = 1 + hash(i, 8) * 2; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); x.stroke(); } }, [16, 16]);
const pileGeo = new THREE.PlaneGeometry(SZ, SZ, G, G); pileGeo.rotateX(-Math.PI / 2);
const pile = new THREE.Mesh(pileGeo, new THREE.MeshStandardMaterial({ map: hayTex, bumpMap: hayTex, bumpScale: 3, roughness: .95 })); pile.receiveShadow = pile.castShadow = true; scene.add(pile);
function syncPile() { const p = pileGeo.attributes.position; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) p.setY(j * (G + 1) + i, H[j * (G + 1) + i] - .02); p.needsUpdate = true; pileGeo.computeVertexNormals(); }
syncPile();
const pileH = (x, z) => { const fi = (x + SZ / 2) / CELL, fj = (z + SZ / 2) / CELL; if (fi < 0 || fj < 0 || fi >= G || fj >= G) return 0; const i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, a = H[j * (G + 1) + i], b = H[j * (G + 1) + i + 1], c = H[(j + 1) * (G + 1) + i], d = H[(j + 1) * (G + 1) + i + 1]; return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v; };
let pileDirty = false;
function dig(x, z, r, amt) { // amt: metre derinlik; dönüş: m³
  let vol = 0; const i0 = Math.max(0, Math.floor((x - r + SZ / 2) / CELL)), i1 = Math.min(G, Math.ceil((x + r + SZ / 2) / CELL)), j0 = Math.max(0, Math.floor((z - r + SZ / 2) / CELL)), j1 = Math.min(G, Math.ceil((z + r + SZ / 2) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i * CELL - SZ / 2 - x, j * CELL - SZ / 2 - z) / r; if (d > 1) continue; const k = j * (G + 1) + i, take = Math.min(H[k], amt * (1 - d * d)); H[k] -= take; vol += take * CELL * CELL; }
  // komşularla yumuşat (çökme)
  for (let j = Math.max(1, j0 - 1); j <= Math.min(G - 1, j1 + 1); j++) for (let i = Math.max(1, i0 - 1); i <= Math.min(G - 1, i1 + 1); i++) { const k = j * (G + 1) + i, avg = (H[k - 1] + H[k + 1] + H[k - G - 1] + H[k + G + 1]) / 4; if (H[k] - avg > 1.2) { const m = (H[k] - avg - 1.2) * .5; H[k] -= m; for (const o of [k - 1, k + 1, k - G - 1, k + G + 1]) H[o] += m / 4; } }
  curVol -= vol; pileDirty = true; checkNeedles(); return vol;
}
// iğneler (rastgele ama odaya göre sabit)
let nseed = [...('igne' + P.room)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
const nr = () => (nseed = (nseed * 16807) % 2147483647) / 2147483647 + .5 % 1;
const NEEDLES = Array.from({ length: 24 }, (_, i) => { const a = Math.abs(nr()) * 6.283, d = 4 + Math.abs(nr() % 1) * 25, x = Math.cos(a) * d, z = Math.sin(a) * d; return { i, x, z, y: Math.max(.5, pileH(x, z) * (.15 + Math.abs(nr() % 1) * .7)) }; });

// Samanın içine gömülü eşyalar: kazdıkça açığa çıkar, para kazandırır
const TREASURE = [['🪙', 'Eski bozuk para', 15], ['👢', 'Lastik çizme', 5], ['🔑', 'Paslı anahtar', 25], ['⌚', 'Cep saati', 120], ['💍', 'Yüzük', 300], ['🧸', 'Oyuncak ayı', 40], ['📦', 'Hazine sandığı', 800]];
const TREAS = Array.from({ length: 45 }, (_, i) => { const a = Math.abs(nr()) * 6.283, d = 3 + Math.abs(nr() % 1) * 28, x = Math.cos(a) * d, z = Math.sin(a) * d, r = Math.abs(nr() % 1); const k = r < .3 ? 0 : r < .5 ? 1 : r < .65 ? 2 : r < .8 ? 5 : r < .9 ? 3 : r < .97 ? 4 : 6; return { i, k, x, z, y: Math.max(.3, pileH(x, z) * (.1 + Math.abs(nr() % 1) * .8)) }; });

// ===================== DÜKKÂN + SATIŞ =====================
const SELL = new THREE.Vector3(0, 0, 46);
{ const g = new THREE.Group(); g.position.copy(SELL); scene.add(g);
  const red = new THREE.MeshStandardMaterial({ color: 0x9a2a1e, roughness: .7 }), wh = new THREE.MeshStandardMaterial({ color: 0xeeeeee });
  add(new THREE.BoxGeometry(8, 4, 4), red, 0, 2, 3, g); add(new THREE.ConeGeometry(6, 2, 4), new THREE.MeshStandardMaterial({ color: 0x4a3a2a }), 0, 5, 3, g).rotation.y = Math.PI / 4;
  add(new THREE.BoxGeometry(2.2, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x3a6a2a }), 0, .55, -.2, g);
  const lab = add(new THREE.PlaneGeometry(2, .5), new THREE.MeshBasicMaterial({ map: ctex(256, 64, (x, w, h) => { x.fillStyle = '#ffcf4a'; x.fillRect(0, 0, w, h); x.fillStyle = '#222'; x.font = '800 34px system-ui'; x.textAlign = 'center'; x.fillText('SATIŞ', w / 2, 44); }) }), 0, 1.4, -.91, g); lab.rotation.y = Math.PI;
  // iğne dolabı
  const cab = add(new THREE.BoxGeometry(2.6, 1.8, .4), new THREE.MeshStandardMaterial({ color: 0x5a3a22 }), 4.8, 1.2, 1, g);
  for (let i = 0; i < 24; i++) { const s = add(new THREE.BoxGeometry(.3, .32, .05), new THREE.MeshStandardMaterial({ color: 0x222 }), 3.8 + (i % 6) * .4, .65 + Math.floor(i / 6) * .4, .78, g); s.userData.slot = i; }
  // kamyon (siparişler)
  const tr = new THREE.Group(); tr.position.set(-7, 0, 2); g.add(tr);
  add(new THREE.BoxGeometry(2.4, 2, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a5a9a }), 0, 1.4, -2.5, tr); add(new THREE.BoxGeometry(2.6, 2.4, 5), wh, 0, 1.6, 1.4, tr);
  for (const [x, z] of [[-1.2, -2.4], [1.2, -2.4], [-1.2, 2.5], [1.2, 2.5]]) add(new THREE.CylinderGeometry(.45, .45, .3, 16), new THREE.MeshStandardMaterial({ color: 0x111 }), x, .45, z, tr).rotation.z = Math.PI / 2;
}
const cabSlots = []; scene.traverse(o => { if (o.userData.slot !== undefined) cabSlots[o.userData.slot] = o; });

// ===================== DURUM + AĞ =====================
const st = { para: 0, own: {}, needles: [], order: 0, delivered: {}, kazanc: 0 };
let blds = [], items = [], nextId = 1;
const ME = (() => { const d = { tool: 'el', tools: ['el'], carryLv: 0, carry: 0 }; try { return Object.assign(d, JSON.parse(localStorage.getItem('igne-kisi-' + P.room) || '{}')); } catch { return d; } })();
const saveMe = () => { try { localStorage.setItem('igne-kisi-' + P.room, JSON.stringify(ME)); } catch {} };
const nb = i => st.needles.includes(i);
const priceMul = () => (nb(0) ? 1.25 : 1) * (nb(5) ? 1.5 : 1);
const cap = () => CARRY[ME.carryLv].cap * (nb(3) ? 2 : 1);
const tool = () => TOOLS.find(t => t.id === ME.tool) || TOOLS[0];
const BD = Object.fromEntries(BUILD.map(b => [b.id, b]));
let room = null; const isHost = () => !room || room.isHost;
const nid = () => (room?.id?.slice(-4) || 'h') + (nextId++);
const send = m => room?.send(m);
function act(m) { if (isHost()) hostAct(m, room?.id); else send({ t: 'act', ...m }); }
function earn(v) { v *= priceMul(); st.para += v; st.kazanc += v; return v; }
function hostAct(m, from) {
  if (m.a === 'sell') { const v = earn(m.n * PRICE); fx({ f: 'money', v, to: from }); }
  else if (m.a === 'drop') { const it = { id: nid(), k: 'saman', n: m.n, x: m.x, z: m.z, b: null, s: 0 }; items.push(it); attach(it); }
  else if (m.a === 'grab') items = items.filter(i => i.id !== m.id);
  else if (m.a === 'buy') {
    let c = 0; const t = TOOLS.find(t => t.id === m.k);
    if (t) c = t.fiyat; else if (m.k === 'carry') c = CARRY[m.lv]?.fiyat;
    if (c !== undefined && st.para >= c) { st.para -= c; fx({ f: 'got', k: m.k, lv: m.lv, to: from }); }
  }
  else if (m.a === 'build') { const d = BD[m.tip]; const c = m.tip === 'bant' ? Math.ceil(Math.hypot(m.x2 - m.x, m.z2 - m.z)) : d.fiyat; if (st.para < c) return fx({ f: 'toast', s: 'Yetersiz para', to: from }); st.para -= c; blds.push({ id: nid(), tip: m.tip, x: m.x, z: m.z, x2: m.x2, z2: m.z2, rot: m.rot || 0, q: 0, prog: 0 }); send({ t: 'bl', b: blds }); syncB(); }
  else if (m.a === 'rm') { const b = blds.find(b => b.id === m.id); if (b) { st.para += (b.tip === 'bant' ? Math.hypot(b.x2 - b.x, b.z2 - b.z) : BD[b.tip].fiyat) * .5; blds = blds.filter(x => x !== b); send({ t: 'bl', b: blds }); syncB(); } }
  else if (m.a === 'needle') foundNeedle(m.i);
  else if (m.a === 'treasure') { st.found = st.found || []; if (!st.found.includes(m.i)) { st.found.push(m.i); const [ic, ad, v] = TREASURE[TREAS[m.i].k]; st.para += v; st.kazanc += v; fx({ f: 'toast', s: `${ic} Samandan ${ad} çıktı! +$${v}` }); pushS(); } }
  pushS();
}
function foundNeedle(i) { if (nb(i)) return; st.needles.push(i); const bonus = i >= 6 ? 200 * (i - 4) : 0; st.para += bonus; fx({ f: 'toast', s: `🪡 İĞNE BULUNDU! (${st.needles.length}/24) ${NEEDLE_FX[i] || 'Ödül: +$' + bonus}` }); pushS(); }
function fx(m) { const msg = { t: 'fx', ...m }; if (!m.to || !room || m.to === room.id) onFx(msg); if (room && m.to !== room.id) send(msg); }
function onFx(m) { if (m.to && room && m.to !== room.id) return; if (m.f === 'toast') toast(m.s); else if (m.f === 'money') toast(`+$${m.v.toFixed(2)}`); else if (m.f === 'got') { if (m.k === 'carry') ME.carryLv = m.lv; else { ME.tools.push(m.k); ME.tool = m.k; } saveMe(); toast('Satın alındı!'); if (!$('panel').classList.contains('hidden')) shopUI(); setView(); } }
const pushS = () => send({ t: 's', st });
const remotes = new Remotes(scene, m => makeAvatar(m.c, m.n));
room = createRoom('igne-' + P.room, {
  onReady: h => { if (h) load(); toast(h ? 'Saman dağına hoş geldin!' : 'Ekibe katıldın'); },
  onJoin: id => room.sendTo(id, { t: 'snap', H: Array.from(H, v => +v.toFixed(2)), st, blds, items }),
  onLeave: id => { remotes.del(id); send({ t: 'bye', id }); },
  onMessage: (from, m) => {
    if (m.t === 'p') { if (isHost()) room.relay(from, m); remotes.upd(m); return; }
    if (m.t === 'dig') { if (isHost()) room.relay(from, m); for (let i = 0; i < m.d.length; i += 4) dig(m.d[i], m.d[i + 1], m.d[i + 2], m.d[i + 3]); return; }
    if (m.t === 'act') { if (isHost()) hostAct(m, from); return; }
    if (m.t === 'fx') return onFx(m);
    if (m.t === 'bye') return remotes.del(m.id);
    if (isHost()) return;
    if (m.t === 'snap') { H.set(m.H); curVol = volNow(); pileDirty = true; Object.assign(st, m.st); blds = m.blds; items = m.items; syncB(); }
    else if (m.t === 's') Object.assign(st, m.st);
    else if (m.t === 'bl') { blds = m.b; syncB(); }
    else if (m.t === 'it') items = m.i;
    else if (m.t === 'ag') agents = m.a;
  },
});
const SAVE = 'igne3-oda-' + P.room;
function save() { if (!isHost()) return; try { localStorage.setItem(SAVE, JSON.stringify({ H: Array.from(H, v => +v.toFixed(2)), st, blds, items, nextId })); } catch {} }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (!s) return; H.set(s.H); curVol = volNow(); pileDirty = true; Object.assign(st, s.st); blds = s.blds; items = s.items; nextId = s.nextId; syncB(); } catch {} }
addEventListener('beforeunload', () => { save(); saveMe(); });

// ===================== BİNALAR, EŞYALAR, BANTLAR =====================
const bM = new Map(), iM = new Map();
const metal = new THREE.MeshStandardMaterial({ color: 0x7a828c, metalness: .7, roughness: .35 }), yel = new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: 0x2c2f35, roughness: .6 });
const beltTex = ctex(64, 128, (x, w, h) => { x.fillStyle = '#26282c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; for (let y = 0; y < h; y += 64) { x.beginPath(); x.moveTo(14, y + 44); x.lineTo(32, y + 22); x.lineTo(50, y + 44); x.stroke(); } }); beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: .6 });
function bMesh(b) {
  const g = new THREE.Group();
  if (b.tip === 'bant') { const dx = b.x2 - b.x, dz = b.z2 - b.z, L = Math.hypot(dx, dz); g.position.set((b.x + b.x2) / 2, .5, (b.z + b.z2) / 2); g.rotation.y = Math.atan2(dx, dz); add(new THREE.BoxGeometry(.8, .08, L), beltMat, 0, 0, 0, g); for (const s of [-.45, .45]) add(new THREE.BoxGeometry(.08, .18, L), metal, s, .05, 0, g); for (let z = -L / 2; z < L / 2; z += 2) add(new THREE.BoxGeometry(.06, .5, .06), dark, 0, -.25, z, g); return g; }
  g.position.set(b.x, 0, b.z); g.rotation.y = b.rot;
  if (b.tip === 'jen') { add(new THREE.BoxGeometry(1.6, 1.4, 1.2), new THREE.MeshStandardMaterial({ color: 0x3a6a3a }), 0, .7, 0, g); add(new THREE.CylinderGeometry(.15, .15, 1, 8), dark, .5, 1.8, 0, g); g.userData.lamp = add(new THREE.SphereGeometry(.1, 8, 6), glow('#7dff6a'), -.5, 1.5, .4, g); }
  else if (b.tip === 'kol' || b.tip === 'kolb' || b.tip === 'vinc') { const s = b.tip === 'vinc' ? 3.5 : b.tip === 'kolb' ? 2 : 1, L = b.tip === 'vinc' ? 3.6 : b.tip === 'kolb' ? 2 : 1; add(new THREE.CylinderGeometry(.4 * s, .5 * s, .4 * s, 16), dark, 0, .2 * s, 0, g); const arm = new THREE.Group(); arm.position.y = .4 * s; g.add(arm); const a1 = new THREE.Group(); arm.add(a1); add(new THREE.BoxGeometry(.25 * s, 1.6 * s, .25 * s), yel, 0, .8 * s, 0, a1); const a2 = new THREE.Group(); a2.position.y = 1.6 * s; a1.add(a2); add(new THREE.BoxGeometry(.2 * s, .2 * s, 1.6 * s * L), yel, 0, 0, .8 * s * L, a2); add(new THREE.BoxGeometry(.5 * s, .3 * s, .3 * s), metal, 0, -.2 * s, 1.6 * s * L, a2); g.userData.arm = arm; g.userData.a1 = a1; g.userData.a2 = a2; }
  else if (BD[b.tip].cikan) { const col = { balya: 0x3a7a3a, sarma: 0xdddddd, briket: 0x7a5a3a, hamur: 0x3a5a8a, kagit: 0xeeeeee }[b.tip]; add(new THREE.BoxGeometry(2, 1.4, 1.6), new THREE.MeshStandardMaterial({ color: col, roughness: .5 }), 0, .7, 0, g); add(new THREE.BoxGeometry(1, .6, .8), dark, 0, 1.6, -.3, g); add(new THREE.BoxGeometry(.8, .3, .1), yel, 0, .9, .81, g); g.userData.lamp = add(new THREE.SphereGeometry(.09, 8, 6), glow('#ff3030'), .7, 1.5, .8, g); }
  else if (b.tip === 'tarayici') { add(new THREE.BoxGeometry(1.2, 1, 1), metal, 0, .5, 0, g); add(new THREE.BoxGeometry(.9, .1, .1), glow('#3db8ff'), 0, 1.05, 0, g); }
  else if (b.tip === 'drone') { add(new THREE.BoxGeometry(1.2, .2, 1.2), dark, 0, .1, 0, g); const d = new THREE.Group(); scene.add(d); add(new THREE.BoxGeometry(.5, .2, .5), yel, 0, 0, 0, d); for (const [x, z] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) add(new THREE.CylinderGeometry(.22, .22, .03, 12), dark, x, .12, z, d); g.userData.drone = d; }
  return g;
}
function syncB() { for (const [id, m] of bM) if (!blds.find(b => b.id === id)) { scene.remove(m); if (m.userData.drone) scene.remove(m.userData.drone); bM.delete(id); } for (const b of blds) if (!bM.has(b.id)) { const m = bMesh(b); scene.add(m); bM.set(b.id, m); } }
const itemGeo = { saman: new THREE.CylinderGeometry(.25, .3, .3, 10), balya: new THREE.BoxGeometry(.7, .45, .45), sarili: new THREE.CylinderGeometry(.35, .35, .6, 16), briket: new THREE.BoxGeometry(.4, .25, .25), hamur: new THREE.BoxGeometry(.6, .05, .6), kagit: new THREE.CylinderGeometry(.2, .2, .7, 16) };
const itemMat = { saman: new THREE.MeshStandardMaterial({ map: hayTex, color: 0xffeeaa }), balya: new THREE.MeshStandardMaterial({ map: hayTex, color: 0xffe09a }), sarili: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .3 }), briket: new THREE.MeshStandardMaterial({ color: 0x6a4a2a }), hamur: new THREE.MeshStandardMaterial({ color: 0xd8cfb8 }), kagit: new THREE.MeshStandardMaterial({ color: 0xffffff }) };
function syncItems() { const ids = new Set(items.map(i => i.id)); for (const [id, m] of iM) if (!ids.has(id)) { scene.remove(m); iM.delete(id); } for (const it of items) { let m = iM.get(it.id); if (!m || m.userData.k !== it.k) { if (m) scene.remove(m); m = new THREE.Mesh(itemGeo[it.k], itemMat[it.k]); m.castShadow = true; m.userData.k = it.k; if (it.k === 'sarili' || it.k === 'kagit') m.rotation.z = Math.PI / 2; m.position.set(it.x, .3, it.z); scene.add(m); iM.set(it.id, m); } m.position.x += (it.x - m.position.x) * .4; m.position.z += (it.z - m.position.z) * .4; m.position.y = it.b ? .72 : .2; } }
const belts = () => blds.filter(b => b.tip === 'bant');
const blen = b => Math.max(.01, Math.hypot(b.x2 - b.x, b.z2 - b.z));
function attach(it) { for (const b of belts()) { const L = blen(b), ux = (b.x2 - b.x) / L, uz = (b.z2 - b.z) / L, s = (it.x - b.x) * ux + (it.z - b.z) * uz; if (s < -1 || s > L) continue; const q = Math.max(0, s), px = b.x + ux * q, pz = b.z + uz * q; if (Math.hypot(it.x - px, it.z - pz) < 1.2) { it.b = b.id; it.s = q; it.x = px; it.z = pz; return; } } }
const nearSell = (x, z) => Math.hypot(x - SELL.x, z - (SELL.z - .2)) < 2.6;
function sellItem(it) { const v = earn(ITEMS[it.k].fiyat * (it.k === 'saman' ? it.n : 1)); const o = ORDERS[st.order]; if (o && o.k === it.k) { st.delivered[it.k] = (st.delivered[it.k] || 0) + 1; if (st.delivered[it.k] >= o.n) { st.para += o.odul; fx({ f: 'toast', s: `🚚 Sipariş tamam! +$${o.odul}` }); st.order++; st.delivered = {}; } } }
function itemEnd(it) {
  if (nearSell(it.x, it.z)) { sellItem(it); return 'x'; }
  const m = blds.find(b => BD[b.tip]?.giren === it.k && Math.hypot(b.x - it.x, b.z - it.z) < 2.2); if (m && m.q < 400) { m.q += it.k === 'saman' ? it.n : 1; return 'x'; }
  const nb_ = belts().find(b => b.id !== it.b && Math.hypot(b.x - it.x, b.z - it.z) < 1.4); if (nb_) { it.b = nb_.id; it.s = 0; return 'm'; }
  return null;
}
let gT = 0;
function simItems(dt) {
  const dead = new Set(), by = {};
  for (const it of items) if (it.b) (by[it.b] ||= []).push(it);
  for (const id in by) { const b = blds.find(x => x.id === id); if (!b) { by[id].forEach(i => i.b = null); continue; } const L = blen(b), ux = (b.x2 - b.x) / L, uz = (b.z2 - b.z) / L; let lim = 1e9; for (const it of by[id].sort((a, c) => c.s - a.s)) { it.s = Math.max(0, Math.min(it.s + 2.5 * dt, lim - .6, L)); lim = it.s; it.x = b.x + ux * it.s; it.z = b.z + uz * it.s; if (it.s >= L - .01) { const r = itemEnd(it); if (r) { lim = 1e9; if (r === 'x') dead.add(it.id); } } } }
  gT -= dt; if (gT <= 0) { gT = .5; for (const it of items) if (!it.b && !dead.has(it.id)) { if (nearSell(it.x, it.z)) { sellItem(it); dead.add(it.id); } else { const m = blds.find(b => BD[b.tip]?.giren === it.k && Math.hypot(b.x - it.x, b.z - it.z) < 2.2); if (m) { m.q += it.k === 'saman' ? it.n : 1; dead.add(it.id); } else attach(it); } } }
  if (dead.size) items = items.filter(i => !dead.has(i.id));
}
function outItem(b, k, n, x, z) { const r = (BD[b.tip].r || 1) + .9, it = { id: nid(), k, n, x: x ?? b.x + Math.sin(b.rot) * r, z: z ?? b.z + Math.cos(b.rot) * r, b: null, s: 0 }; items.push(it); attach(it); }
const power = () => { let cap = 0, use = 0; for (const b of blds) { const g = BD[b.tip].guc || 0; if (g < 0) cap += -g + (nb(4) ? 2 : 0); else use += g; } return { cap, use }; };
let agents = [], digBuf = [];
function simAgents(dt) {
  const pw = power(), eff = pw.use === 0 ? 1 : Math.min(1, pw.cap / pw.use);
  for (const b of blds) {
    const d = BD[b.tip];
    if (b.tip === 'kol' || b.tip === 'kolb' || b.tip === 'vinc' || b.tip === 'drone') {
      b.t = (b.t || 0) + dt * eff * (nb(2) ? 1.25 : 1); if (b.t < 1.4) continue; b.t = 0;
      const reach = b.tip === 'drone' ? 30 : d.reach; let best = null, bh = .05;
      for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = Math.random() * reach, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, h = pileH(x, z); if (h > bh) { bh = h; best = { x, z }; } }
      if (!best) { b.idle = 1; continue; } b.idle = 0; b.tx = best.x; b.tz = best.z;
      const r = b.tip === 'vinc' ? 2.4 : b.tip === 'kolb' ? 1.1 : b.tip === 'drone' ? 1.4 : .7, amt = b.tip === 'vinc' ? 1.4 : b.tip === 'kolb' ? .5 : b.tip === 'drone' ? .7 : .2, v = dig(best.x, best.z, r, amt); if (b.tip === 'vinc' || b.tip === 'kolb') PFX.burst(best.x, pileH(best.x, best.z) + .3, best.z, 'dust', { color: 0xd8b048, n: 20, sp: 2 }); digBuf.push(+best.x.toFixed(2), +best.z.toFixed(2), r, amt);
      const n = Math.round(v * PER_M3 * (d.hiz || 1) / (d.hiz || 1)); if (n > 0) outItem(b, 'saman', n, b.tip === 'drone' ? b.x + 1.5 : undefined, b.tip === 'drone' ? b.z : undefined);
    } else if (d.cikan) {
      b.on = b.q >= d.miktar && eff > .3; if (!b.on) continue;
      b.prog += dt * eff / d.sure; if (b.prog >= 1) { b.prog = 0; b.q -= d.miktar; outItem(b, d.cikan, 1); }
    }
  }
}
function checkNeedles() { for (const t of TREAS) if (!t.sent && !(st.found || []).includes(t.i) && pileH(t.x, t.z) < t.y - .1) { t.sent = true; act({ a: 'treasure', i: t.i }); }
  for (const n of NEEDLES) if (!nb(n.i) && pileH(n.x, n.z) < n.y - .2 && !n.sent) { n.sent = true; act({ a: 'needle', i: n.i }); } }

// ===================== OYUNCU =====================
const input = new Input(canvas, [{ act: 'mouse', label: 'KAZ', size: 92, right: 24, bottom: 130 }, { act: 'jump', label: 'ZIPLA', size: 66, right: 126, bottom: 28 }, { act: 'key_KeyE', label: 'E', size: 62, right: 24, bottom: 34 }, { act: 'key_KeyQ', label: 'Q', size: 62, right: 126, bottom: 108 }]);
const pl = { p: new THREE.Vector3(0, 0, 42), yaw: 0, pitch: -.1, vy: 0, ground: true };
const groundH = (x, z) => pileH(x, z);
const view = new THREE.Group(); camera.add(view); let viewObj = null;
function setView() { if (viewObj) view.remove(viewObj); const t = tool(), g = new THREE.Group(); const skin = new THREE.MeshStandardMaterial({ color: 0xe0a87a }); add(new THREE.CapsuleGeometry(.05, .25, 4, 8), skin, .28, -.3, -.4, g).rotation.x = 1.3; if (t.id !== 'el') { const s = add(new THREE.CylinderGeometry(.02, .02, .9, 8), new THREE.MeshStandardMaterial({ color: t.id === 'oyuncak' ? 0xff4060 : 0x8a5a2a }), .25, -.3, -.7, g); s.rotation.x = 1.2; add(new THREE.BoxGeometry(.25 * (t.r / .6), .03, .3), t.id === 'dirgen' ? new THREE.MeshStandardMaterial({ color: 0xffd34a, metalness: .9, roughness: .2 }) : metal, .25, -.48, -1.1, g); } viewObj = g; if (t.id === 'kepce') { g.scale.setScalar(.5); g.position.x += .1; } view.add(g); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); $('tool').textContent = t.ad; }
setView();
const aV = new THREE.Vector3(), aD = new THREE.Vector3();
function aim(maxD) { camera.getWorldPosition(aV); camera.getWorldDirection(aD); for (let d = .3; d < maxD; d += .08) { const x = aV.x + aD.x * d, y = aV.y + aD.y * d, z = aV.z + aD.z * d; if (y <= pileH(x, z) + .02 || y <= 0) return { x, z, y, pile: pileH(x, z) > .05 }; } return null; }
function collide(p) { const r = Math.hypot(p.x, p.z); p.x = Math.max(-AR + 1.5, Math.min(AR - 1.5, p.x)); p.z = Math.max(-AR + 1.5, Math.min(AR - 1.5, p.z)); const dx = p.x - SELL.x, dz = p.z - (SELL.z + 3); if (Math.abs(dx) < 4.4 && Math.abs(dz) < 2.4) { if (4.4 - Math.abs(dx) < 2.4 - Math.abs(dz)) p.x = SELL.x + Math.sign(dx) * 4.4; else p.z = SELL.z + 3 + Math.sign(dz) * 2.4; } for (const b of blds) if (b.tip !== 'bant') { const rr = (BD[b.tip].r || 1) + .4, ddx = p.x - b.x, ddz = p.z - b.z, d = Math.hypot(ddx, ddz); if (d < rr && d > 1e-3) { p.x = b.x + ddx / d * rr; p.z = b.z + ddz / d * rr; } } }
let digT = 0, swing = 0;
function play(dt) {
  const l = input.takeLook(); pl.yaw -= l.x * .0028; pl.pitch = Math.max(-1.45, Math.min(1.45, pl.pitch - l.y * .0025));
  const sp = 5 * (input.isHeld('run') ? 1.6 : 1), fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
  const ox = pl.p.x, oz = pl.p.z;
  pl.p.x += (fx * input.move.y - fz * input.move.x) * sp * dt; pl.p.z += (fz * input.move.y + fx * input.move.x) * sp * dt; collide(pl.p);
  const g = groundH(pl.p.x, pl.p.z); if (g - pl.p.y > .7 && pl.ground) { pl.p.x = ox; pl.p.z = oz; } // dik yamaçtan çıkamaz
  if (pl.ground && input.took('jump')) { pl.vy = 6; pl.ground = false; }
  pl.vy -= 18 * dt; pl.p.y += pl.vy * dt; const g2 = groundH(pl.p.x, pl.p.z); if (pl.p.y <= g2) { pl.p.y = g2; pl.vy = 0; pl.ground = true; }
  camera.position.set(pl.p.x, pl.p.y + 1.65, pl.p.z); camera.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
  // kazma
  const t = tool(), full = ME.carry >= cap();
  if (input.held.mouse && !input.blocked && !buildSel && !removeMode) {
    swing += dt * 12; digT -= dt;
    if (full) hint('Kucağın dolu! E: satış kutusuna sat · Q: yere bırak');
    else if (digT <= 0) { digT = .18; const h = aim(t.reach || 3.6); if (h?.pile) { const v = dig(h.x, h.z, t.r, t.dig * (nb(1) ? 1.2 : 1)); myDig.push(+h.x.toFixed(2), +h.z.toFixed(2), t.r, +(t.dig * (nb(1) ? 1.2 : 1)).toFixed(3)); const n = Math.max(1, Math.round(v * PER_M3)); ME.carry = Math.min(cap(), ME.carry + n); hay(h.x, h.y, h.z); PFX.burst(h.x, h.y + .2, h.z, 'dust', { color: 0xd8b048, n: t.r > 1 ? 30 : 10, sp: 1 + t.r }); } }
  } else swing = 0;
  if (viewObj) { viewObj.rotation.x = Math.sin(swing) * .35; viewObj.position.y = Math.sin(swing) * .05; }
  // etkileşim
  let txt = '';
  const nearS = Math.hypot(pl.p.x - SELL.x, pl.p.z - SELL.z) < 4;
  if (nearS) txt = ME.carry > 0 ? `E · ${ME.carry} samanı sat ($${(ME.carry * PRICE * priceMul()).toFixed(2)})` : 'T · Dükkân';
  const near = items.find(i => !i.b && i.k === 'saman' && Math.hypot(i.x - pl.p.x, i.z - pl.p.z) < 1.5);
  if (!txt && near) txt = `E · ${near.n} saman al`;
  if (!(input.held.mouse && full)) hint(txt);
  if (input.took('key_KeyE')) { if (nearS && ME.carry > 0) { act({ a: 'sell', n: ME.carry }); ME.carry = 0; chime(); } else if (nearS) shop(); else if (near && ME.carry + near.n <= cap()) { ME.carry += near.n; act({ a: 'grab', id: near.id }); items = items.filter(i => i !== near); } }
  if (input.took('key_KeyQ') && ME.carry > 0) { act({ a: 'drop', n: ME.carry, x: pl.p.x + fx * 1.2, z: pl.p.z + fz * 1.2 }); ME.carry = 0; }
}
// saman parçacıkları
const PN = 300, pp = new Float32Array(PN * 3), pv = new Float32Array(PN * 3), pl_ = new Float32Array(PN); let pi = 0;
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
const parts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .06, color: 0xe8c060 })); parts.frustumCulled = false; scene.add(parts);
function hay(x, y, z) { for (let k = 0; k < 4; k++) { const i = pi++ % PN; pp.set([x, y, z], i * 3); pv.set([(Math.random() - .5) * 2, 1 + Math.random() * 2, (Math.random() - .5) * 2], i * 3); pl_[i] = 1; } }
function tickParts(dt) { for (let i = 0; i < PN; i++) { if (pl_[i] <= 0) { pp[i * 3 + 1] = -99; continue; } pl_[i] -= dt; pv[i * 3 + 1] -= 6 * dt; for (let a = 0; a < 3; a++) pp[i * 3 + a] += pv[i * 3 + a] * dt; } pg.attributes.position.needsUpdate = true; }

// ===================== İNŞA =====================
let buildSel = null, beltStart = null, ghost = null, removeMode = false, gRot = 0, rmb = false;
canvas.addEventListener('mousedown', e => { if (e.button === 2) rmb = true; if (e.button === 0 && (input.locked || touch)) input.pressed.click = true; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
const gMat = new THREE.MeshBasicMaterial({ color: 0x3db8ff, transparent: true, opacity: .45, depthWrite: false });
function setGhost(m) { if (ghost) scene.remove(ghost); ghost = m; if (m) { m.traverse(o => { if (o.isMesh) { o.material = gMat; o.castShadow = false; } }); scene.add(m); } }
function buildTick() {
  $('buildbar').classList.toggle('hidden', !buildSel && !removeMode);
  if (removeMode) { $('buildbar').innerHTML = '<b style="color:#ff6060">KALDIR</b> · yapıya bak, sol tık · X: çık'; if (input.took('click')) { const h = aim(14); if (h) { const b = blds.map(b => [b, b.tip === 'bant' ? Math.hypot((b.x + b.x2) / 2 - h.x, (b.z + b.z2) / 2 - h.z) : Math.hypot(b.x - h.x, b.z - h.z)]).sort((a, c) => a[1] - c[1])[0]; if (b && b[1] < 3) act({ a: 'rm', id: b[0].id }); } } return; }
  if (!buildSel) return;
  const h = aim(16); $('buildbar').innerHTML = `<b>${BD[buildSel].ad}</b> · sol tık: ${buildSel === 'bant' ? (beltStart ? 'bitir' : 'başla') : 'kur'} · R: döndür · sağ tık: iptal`;
  if (input.took('key_KeyR')) gRot += Math.PI / 4;
  if (h) { const gx = Math.round(h.x * 2) / 2, gz = Math.round(h.z * 2) / 2;
    if (buildSel === 'bant') { if (beltStart) { setGhost(bMesh({ tip: 'bant', x: beltStart.x, z: beltStart.z, x2: gx, z2: gz })); $('buildbar').innerHTML += ` · $${Math.ceil(Math.hypot(gx - beltStart.x, gz - beltStart.z))}`; if (input.took('click')) { act({ a: 'build', tip: 'bant', x: beltStart.x, z: beltStart.z, x2: gx, z2: gz }); beltStart = { x: gx, z: gz }; } } else if (input.took('click')) beltStart = { x: gx, z: gz }; }
    else { if (!ghost) setGhost(bMesh({ tip: buildSel, x: 0, z: 0, rot: 0 })); ghost.position.set(gx, 0, gz); ghost.rotation.y = gRot; if (input.took('click')) act({ a: 'build', tip: buildSel, x: gx, z: gz, rot: gRot }); } }
  if (rmb) { buildSel = null; beltStart = null; setGhost(null); }
}

// ===================== PANELLER =====================
let tab = 'alet';
function openP(html) { $('pbody').innerHTML = html; $('panel').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); }
function closeP() { $('panel').classList.add('hidden'); input.blocked = false; if (!touch) canvas.requestPointerLock?.(); }
$('panel').addEventListener('click', e => { if (e.target.id === 'panel') closeP(); });
function shop() { tab = tab === 'insa' ? 'alet' : tab; shopUI(); }
function shopUI() {
  const tabs = `<div class="tabs"><button data-t="alet" class="${tab === 'alet' ? 'on' : ''}">Aletler</button><button data-t="tasima" class="${tab === 'tasima' ? 'on' : ''}">Taşıma</button><button data-t="insa" class="${tab === 'insa' ? 'on' : ''}">İnşa planları</button><button id="pc">✕</button></div>`;
  let g = '';
  if (tab === 'alet') g = TOOLS.map(t => `<div class="it"><h4>${t.ad}</h4><p>Kazı ${(t.dig * 1000).toFixed(0)} · genişlik ${(t.r * 2).toFixed(1)} m</p>${ME.tools.includes(t.id) ? `<button data-eq="${t.id}" ${ME.tool === t.id ? 'disabled' : ''}>${ME.tool === t.id ? 'Elinde' : 'Kullan'}</button>` : `<button data-buy="${t.id}" ${st.para < t.fiyat ? 'disabled' : ''}>$${t.fiyat}</button>`}</div>`).join('');
  else if (tab === 'tasima') g = CARRY.map((c, i) => `<div class="it"><h4>${c.ad}</h4><p>${c.cap} saman taşır</p><button data-cl="${i}" ${i !== ME.carryLv + 1 || st.para < (c.fiyat || 0) ? 'disabled' : ''}>${i <= ME.carryLv ? 'Sahipsin' : '$' + c.fiyat}</button></div>`).join('');
  else g = BUILD.map(b => `<div class="it"><h4>${b.ad}</h4><p>${b.acik}${b.guc > 0 ? ` (⚡${b.guc})` : ''}</p><button data-b="${b.id}" ${st.para < b.fiyat ? 'disabled' : ''}>$${b.fiyat}${b.id === 'bant' ? '/m' : ''}</button></div>`).join('');
  openP(`<h2>🏪 DÜKKÂN · $${st.para.toFixed(2)}</h2>${tabs}<div class="grid">${g}</div>`);
  const B = $('pbody');
  B.querySelectorAll('[data-t]').forEach(e => e.onclick = () => { tab = e.dataset.t; shopUI(); }); $('pc').onclick = closeP;
  B.querySelectorAll('[data-buy]').forEach(e => e.onclick = () => act({ a: 'buy', k: e.dataset.buy }));
  B.querySelectorAll('[data-eq]').forEach(e => e.onclick = () => { ME.tool = e.dataset.eq; saveMe(); setView(); shopUI(); });
  B.querySelectorAll('[data-cl]').forEach(e => e.onclick = () => act({ a: 'buy', k: 'carry', lv: +e.dataset.cl }));
  B.querySelectorAll('[data-b]').forEach(e => e.onclick = () => { buildSel = e.dataset.b; beltStart = null; removeMode = false; setGhost(null); gRot = 0; closeP(); });
}
$('bshop').onclick = shop; $('bbuild').onclick = () => { tab = 'insa'; shopUI(); };
$('blobby').onclick = () => { save(); saveMe(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'igne' }), 400); };
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); }
let lh = ''; function hint(s) { if (s === lh) return; lh = s; $('prompt').textContent = s; $('prompt').classList.toggle('on', !!s); }
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + ' milyon' : Math.round(n).toLocaleString('tr-TR');
function hud() {
  $('money').textContent = st.para.toFixed(2); $('left').textContent = fmt(Math.max(0, curVol) * PER_M3);
  $('carry').textContent = ME.carry; $('cap').textContent = cap(); $('cbar').style.width = ME.carry / cap() * 100 + '%';
  $('needles').innerHTML = `🪡 ${st.needles.length}/24`;
  const pw = power(); $('pow').textContent = `${pw.use}/${pw.cap}`;
  const o = ORDERS[st.order]; $('order').innerHTML = o ? `🚚 <b>Sipariş</b>: ${o.n} ${ITEMS[o.k].ad} · ${st.delivered[o.k] || 0}/${o.n}<br><small>Ödül $${o.odul} · satış kutusuna ulaştır</small>` : '🚚 Tüm siparişler tamam!';
  $('room').textContent = `Oda ${P.room} · ${remotes.size + 1} kişi`;
  cabSlots.forEach((s, i) => s && s.material.color.setHex(nb(i) ? 0xffd34a : 0x222222));
  const d = ME.tool && NEEDLES.filter(n => !nb(n.i)).map(n => Math.hypot(n.x - pl.p.x, n.z - pl.p.z))[0];
  $('det').textContent = ME.tools.length >= 4 && d !== undefined ? `📡 ${d < 4 ? 'BİİİP!' : d < 10 ? 'bip bip' : 'bip…'}` : '';
  detD = ME.tools.length >= 4 ? Math.min(...NEEDLES.filter(n => !nb(n.i)).map(n => Math.hypot(n.x - pl.p.x, n.y - pl.p.y, n.z - pl.p.z)), 99) : 99;
  if (curVol / totalVol < .002 && !st.bitti) { st.bitti = true; toast('🎉 SAMANLIK BİTTİ! Bütün iğneler bulundu mu?'); }
}
// Dedektör sesi: iğneye yaklaştıkça hızlanır (Kürek ve üstü aletlerde)
let detD = 99, detT = 0; setInterval(() => { if (detD > 25 || !AC) return; detT += .1; const gap = .15 + detD / 25 * 1.6; if (detT >= gap) { detT = 0; const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = detD < 4 ? 1400 : 950; g.gain.setValueAtTime(.04, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .06); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .07); } }, 100);
let AC = null; addEventListener('pointerdown', () => { if (!AC) try { AC = new AudioContext(); } catch {} });
function chime() { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.1, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .3); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .3); }

// ===================== DÖNGÜ =====================
let myDig = [], sendT = 0, hostT = 0, uiT = 0, pileT = 0, saveT = 8;
const PFX = new Particles(scene);
const gfx = makeGfx(renderer, scene, camera, { composer, env: .3, grade: { sat: 1.1, warm: .03 } });
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  input.update(); if (touch && input.took('mouse')) input.pressed.click = true;
  if (!input.blocked) { if (input.took('key_KeyT')) shop(); if (input.took('key_KeyB')) { tab = 'insa'; shopUI(); } if (input.took('key_KeyX')) { removeMode = !removeMode; buildSel = null; setGhost(null); } for (let i = 1; i <= 5; i++) if (input.took('key_Digit' + i) && ME.tools.includes(TOOLS[i - 1].id)) { ME.tool = TOOLS[i - 1].id; setView(); } }
  play(dt); buildTick(); input.took('click'); rmb = false;
  if (isHost()) { simItems(dt); simAgents(dt); hostT -= dt; if (hostT <= 0) { hostT = .2; send({ t: 'it', i: items.map(i => ({ ...i, x: +i.x.toFixed(2), z: +i.z.toFixed(2) })) }); send({ t: 'ag', a: blds.filter(b => b.tx !== undefined || b.on !== undefined).map(b => [b.id, b.tx, b.tz, b.on ? 1 : 0]) }); pushS(); if (digBuf.length) { send({ t: 'dig', d: digBuf }); digBuf = []; } } saveT -= dt; if (saveT <= 0) { saveT = 8; save(); } }
  sendT -= dt; if (sendT <= 0 && room) { sendT = 1 / 12; send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +pl.p.x.toFixed(2), y: +pl.p.y.toFixed(2), z: +pl.p.z.toFixed(2), r: +(pl.yaw + Math.PI).toFixed(2), a: input.held.mouse ? 1 : 0 }); if (myDig.length) { send({ t: 'dig', d: myDig }); myDig = []; } }
  pileT -= dt; if (pileDirty && pileT <= 0) { pileT = .12; syncPile(); pileDirty = false; }
  syncItems(); remotes.tick(dt); tickParts(dt);
  beltTex.offset.y -= dt * 1.25;
  const ag = new Map((isHost() ? blds.map(b => [b.id, b.tx, b.tz, b.on ? 1 : 0]) : agents).map(a => [a[0], a]));
  for (const [id, m] of bM) { const a = ag.get(id); if (!a) continue; if (m.userData.arm && a[1] !== undefined) { const ang = Math.atan2(a[1] - m.position.x, a[2] - m.position.z) - m.rotation.y; m.userData.arm.rotation.y += (ang - m.userData.arm.rotation.y) * .1; const t = performance.now() / 300; m.userData.a1.rotation.x = .3 + Math.sin(t) * .25; m.userData.a2.rotation.x = .6 + Math.sin(t + 1) * .3; } if (m.userData.drone && a[1] !== undefined) { const d = m.userData.drone; d.position.lerp({ x: a[1], y: pileH(a[1], a[2]) + 2.5 + Math.sin(performance.now() / 300) * .3, z: a[2] }, .03); } if (m.userData.lamp) m.userData.lamp.material.color.setHex(a[3] ? 0x7dff6a : 0xff3030).multiplyScalar(2); }
  uiT -= dt; if (uiT <= 0) { uiT = .25; hud(); }
  gfx.render();
}
setTimeout(() => $('flash').classList.remove('on'), 300);
loop();
window.DBG = { st, ME, pl, act, get blds() { return blds; }, get items() { return items; }, dig, NEEDLES, curVol: () => curVol };

// ===================== %100 LİSTESİ =====================
const hasB = (t, n = 1) => blds.filter(b => b.tip === t).length >= n;
setupKit({ game: 'igne', ad: 'Samanlıkta İğne', P, amac: 'Dev samanlığı kazıp samanı satın, makinelerle işleyin ve içinde saklı 24 iğneyi bulun.',
  ipuclari: ['Sol tık basılı: kaz. Taşıyabildiğin kadar saman alırsın, satış kutusuna götür.', 'Dükkândan daha iyi alet ve taşıma kabı al.', 'B: inşa. Jeneratör, kol, bant ve makinelerle samanı otomatik işle.', 'Kürekle dedektör bip sesi verir: hızlandıkça iğneye yaklaşıyorsun.'],
  ctx: () => `$${Math.round(st.para)} · iğne ${st.needles.length}/24 · sipariş ${st.order} · alet ${ME.tool}`,
  goals: [
    { id: 'ilk', ad: 'İlk samanı sat', ok: () => st.kazanc > 0 }, { id: 'kurek', ad: 'Kürek al', ok: () => ME.tools.includes('kurek') }, { id: 'dirgen', ad: 'Altın dirgen', ok: () => ME.tools.includes('dirgen') },
    { id: 'kova', ad: 'Kova ile taşı', ok: () => ME.carryLv >= 2 }, { id: 'sepet', ad: 'Saman sepeti', ok: () => ME.carryLv >= 5 },
    { id: 'jen', ad: 'Jeneratör kur', ok: () => hasB('jen') }, { id: 'kol', ad: 'Kazıcı kol kur', ok: () => hasB('kol') || hasB('kolb') }, { id: 'bant', ad: 'Bantla otomatik sat', ok: () => hasB('bant') },
    { id: 'balya', ad: 'Balya makinesi', ok: () => hasB('balya') }, { id: 'kagit', ad: 'Kağıt rulo makinesi', ok: () => hasB('kagit') }, { id: 'drone', ad: 'Kazı dronu', ok: () => hasB('drone') },
    { id: 'n1', ad: 'İlk iğneyi bul', ok: () => st.needles.length >= 1 }, { id: 'n3', ad: '3 iğne', ok: () => st.needles.length >= 3 }, { id: 'n6', ad: '6 iğne', ok: () => st.needles.length >= 6 }, { id: 'n12', ad: '12 iğne', ok: () => st.needles.length >= 12 }, { id: 'n24', ad: 'BÜTÜN 24 İĞNE', ok: () => st.needles.length >= 24 }, { id: 'kepce', ad: 'Ekskavatör kepçesi', ok: () => ME.tools.includes('kepce') }, { id: 'vinc', ad: 'Kule vinç kur', ok: () => hasB('vinc') },
    { id: 'esya5', ad: '5 gömülü eşya çıkar', ok: () => (st.found || []).length >= 5 }, { id: 'sandik', ad: 'Hazine sandığını bul', ok: () => (st.found || []).some(i => TREAS[i].k === 6) }, { id: 'esya30', ad: 'Bütün gömülü eşyalar', ok: () => (st.found || []).length >= TREAS.length },
    { id: 'sip1', ad: 'İlk kamyon siparişi', ok: () => st.order >= 1 }, { id: 'sipAll', ad: 'Bütün siparişler', ok: () => st.order >= ORDERS.length },
    { id: 'bitti', ad: 'Samanlık bitti', ok: () => !!st.bitti },
  ] });
