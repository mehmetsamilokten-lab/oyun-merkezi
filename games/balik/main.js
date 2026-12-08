import * as THREE from 'three';
import { Input } from '../../shared/input.js?v=0912-0117';
import { makeAvatar } from '../../shared/avatar.js?v=0912-0117';
import { createRoom, Remotes, params, qs } from '../../shared/net.js?v=0912-0117';
import { toast, hint, tone, chime, setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';
import { Particles } from '../../shared/fx.js?v=0912-0117';
import { place as placeModel, scatter } from '../../shared/models.js?v=0912-0117';

// ===================== İÇERİK =====================
const FISH = [
  { id: 'hamsi', ad: 'Hamsi', ic: '🐟', kg: [.1, .4], fiyat: 18, nadir: 30 },
  { id: 'uskumru', ad: 'Uskumru', ic: '🐟', kg: [.4, 1.4], fiyat: 14, nadir: 26 },
  { id: 'levrek', ad: 'Levrek', ic: '🐠', kg: [1, 4], fiyat: 20, nadir: 18 },
  { id: 'lufer', ad: 'Lüfer', ic: '🐠', kg: [1, 5], fiyat: 24, nadir: 12 },
  { id: 'gunes', ad: 'Güneş Balığı', ic: '🐡', kg: [20, 60], fiyat: 9, nadir: 5, zor: 1.6 },
  { id: 'kilic', ad: 'Kılıç Balığı', ic: '🗡️', kg: [30, 90], fiyat: 14, nadir: 3, zor: 1.9 },
  { id: 'kopek', ad: 'Köpekbalığı', ic: '🦈', kg: [80, 220], fiyat: 9, nadir: 1.4, zor: 2.3 },
  { id: 'altin', ad: 'Altın Balık', ic: '✨', kg: [2, 6], fiyat: 400, nadir: 0, gizli: 6, zor: 2.2 },
  { id: 'ay', ad: 'Ay Balığı', ic: '🌙', kg: [40, 120], fiyat: 40, nadir: 0, gizli: 3, zor: 2.5 },
];
const BOSSES = [{ id: 'ton', ad: 'DEV TON BALIĞI', hp: 40, ic: '🐋', kg: 420, fiyat: 20 }, { id: 'kalamar', ad: 'KRAL KALAMAR', hp: 90, ic: '🦑', kg: 900, fiyat: 25 }, { id: 'balina', ad: 'DEV MUTANT BALİNA', hp: 260, ic: '🐳', kg: 4200, fiyat: 30, efsane: true }];
const SHOP = [
  { id: 'karbon', ad: 'Karbon Olta', acik: 'Balık daha çabuk vurur, makara kolay', f: 600, tip: 'olta', lv: 1 },
  { id: 'pro', ad: 'Profesyonel Olta', acik: 'Büyük balıklar, kolay makara', f: 3000, tip: 'olta', lv: 2 },
  { id: 'efsane', ad: 'Efsane Olta', acik: 'Her şeyi tutar', f: 15000, tip: 'olta', lv: 3 },
  { id: 'karides', ad: 'Karides Yemi (10)', acik: 'Nadir balık şansı x2', f: 200, tip: 'yem', n: 10 },
  { id: 'patron', ad: 'Patron Yemi', acik: 'İskeleden atınca boss çağırır!', f: 2500, tip: 'patron' },
  { id: 'efsane', ad: 'Efsane Yem', acik: 'Gizli adada keşfedilir. İskeleden atınca DEV MUTANT BALİNA gelir (final!)', f: 8000, tip: 'efsane' },
  { id: 'zipkin', ad: 'Zıpkın Tüfeği', acik: 'Uçan balık, martı ve boss avlar', f: 1500, tip: 'zipkin' },
  { id: 'dinamit', ad: 'Dinamit (3)', acik: 'Suya at: balıklar havaya uçar, bossa büyük hasar', f: 900, tip: 'dinamit', n: 3 },
  { id: 'buzluk', ad: 'Büyük Buzluk', acik: 'Envanter 6 → 10 balık', f: 1200, tip: 'buzluk' },
];

// ===================== KURULUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Balıkçı' + (Math.random() * 99 | 0);
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xbcd8e8, 80, 380);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .05, 1500); scene.add(camera);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); };
const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8, flatShading: true });
function ctex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, vertexShader: 'varying vec3 v; void main(){v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v; void main(){ float y=max(v.y,0.); vec3 c=mix(vec3(.85,.9,.95),vec3(.35,.6,.9),pow(y,.5)); gl_FragColor=vec4(c,1.);}' })));
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x4a6a5a, 1.1));
const sun = new THREE.DirectionalLight(0xfff0d8, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 220 }); scene.add(sun, sun.target);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 140, 140).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 } }]), fog: true,
  vertexShader: `uniform float t;
varying float vH;
#include <fog_pars_vertex>
void main(){ vec3 p=position; vec4 w=modelMatrix*vec4(p,1.); float h=sin(w.x*.07+t)*.25+sin(w.z*.09+t*.7)*.2+sin((w.x-w.z)*.2+t*1.6)*.08; p.y+=h; vH=h; vec4 mvPosition=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: `varying float vH;
#include <fog_pars_fragment>
void main(){ vec3 c=mix(vec3(.05,.3,.45),vec3(.2,.6,.7),smoothstep(-.4,.4,vH)); c+=vec3(.8)*smoothstep(.36,.5,vH); gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` })); scene.add(sea);
// ana ada (tepe + deniz feneri) ve gizli ada
const groundTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 150 + Math.random() * 105 | 0; x.fillStyle = `rgb(${v},${v},${v})`; const a = Math.random() * 256, b = Math.random() * 256; x.fillRect(a, b, 1 + Math.random() * 2, 2 + Math.random() * 5); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const ISL = [{ x: 0, z: 0, r: 42, h: 14, ad: 'Fener Adası' }, { x: 320, z: -260, r: 30, h: 6, gizli: true, ad: 'Gizli Ada', f: 5000 },
  { x: -300, z: 200, r: 34, h: 8, ad: 'Mercan Adası', f: 300, bias: { levrek: 3, lufer: 3, altin: .4 } },
  { x: 300, z: 300, r: 28, h: 5, ad: 'Fırtına Kayalığı', f: 1200, bias: { kilic: 4, kopek: 4, gunes: 2 } },
  { x: -340, z: -280, r: 38, h: 16, ad: 'Volkan Adası', f: 2500, bias: { ay: 1.2, kopek: 3, gunes: 3 } }];
const dock = i => ({ x: ISL[i].x - ISL[i].r * .62, z: ISL[i].z });
const groundH = (x, z) => { let h = -4; for (const s of ISL) { const d = Math.hypot(x - s.x, z - s.z) / s.r; if (d < 1.1) h = Math.max(h, s.h * Math.max(0, 1 - d * d) ** .8 - .8); } if (x > -3 && x < 3 && z > 30 && z < 72) h = Math.max(h, 1.2); return h; };
for (const s of ISL) { const geo = new THREE.PlaneGeometry(s.r * 2.3, s.r * 2.3, 70, 70).rotateX(-Math.PI / 2), pp = geo.attributes.position, col = []; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i) + s.x, z = pp.getZ(i) + s.z, h = groundH(x, z); pp.setY(i, h); col.push(...(h < 1 ? [.9, .84, .62] : h > 9 ? [.55, .55, .55] : [.4, .66, .32])); } geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); add(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, map: groundTex, bumpMap: groundTex, bumpScale: 1.2 }), s.x, 0, s.z); }
// iskele
const plank = M(0x8a5a32);
add(new THREE.BoxGeometry(6, .3, 42), plank, 0, 1.05, 51); for (let z = 32; z < 72; z += 4) for (const x of [-2.8, 2.8]) add(new THREE.CylinderGeometry(.18, .18, 4), M(0x5a3a22), x, -.8, z);
// deniz feneri
const lh = new THREE.Group(); lh.position.set(-6, groundH(-6, -6), -6); scene.add(lh);
for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(2.2 - i * .2, 2.4 - i * .2, 3, 16), M(i % 2 ? 0xd83a3a : 0xf2f2f2), 0, 1.5 + i * 3, 0, lh);
add(new THREE.CylinderGeometry(1.4, 1.4, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0xffeeaa, emissive: 0xffdd66, emissiveIntensity: 1 }), 0, 16, 0, lh);
add(new THREE.ConeGeometry(1.8, 1.6, 12), M(0x333333), 0, 17.6, 0, lh);
// binalar
function hut(x, z, w, d, col, roof, label, rot = 0) { const g = new THREE.Group(); g.position.set(x, groundH(x, z), z); g.rotation.y = rot; scene.add(g); add(new THREE.BoxGeometry(w, 3.2, d), M(col), 0, 1.6, 0, g); add(new THREE.ConeGeometry(Math.max(w, d) * .78, 2, 4), M(roof), 0, 4.2, 0, g).rotation.y = Math.PI / 4; const s = add(new THREE.PlaneGeometry(w * .8, .8), new THREE.MeshBasicMaterial({ map: ctex(400, 80, (c, W, H) => { c.fillStyle = '#2a1a0a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffe9b0'; c.font = '900 46px system-ui'; c.textAlign = 'center'; c.fillText(label, W / 2, 58); }) }), 0, 2.8, d / 2 + .02, g); return g; }
const PL = { shop: [14, 18], market: [-14, 20], grill: [6, 26], kumar: [16, -6], kaptan: [4, 66] };
hut(PL.shop[0], PL.shop[1] - 3, 6, 4, 0xa8784a, 0x3a6a8a, 'OLTA DÜKKÂNI');
hut(PL.market[0], PL.market[1] - 3, 6, 4, 0xe0c080, 0xc83a3a, 'BALIK PAZARI');
hut(PL.kumar[0], PL.kumar[1] - 4, 8, 6, 0x6a2a4a, 0x2a1a2a, 'ŞANS EVİ');
const grill = new THREE.Group(); grill.position.set(PL.grill[0], groundH(...PL.grill), PL.grill[1]); scene.add(grill); add(new THREE.CylinderGeometry(.8, .6, 1, 12), M(0x222222), 0, .6, 0, grill); const coals = add(new THREE.CylinderGeometry(.7, .7, .05, 12), new THREE.MeshBasicMaterial({ color: 0xff5a1a }), 0, 1.1, 0, grill);
// kaptan NPC
const cap = makeAvatar('#2a3a6a', '⚓ Kaptan'); cap.position.set(PL.kaptan[0], 1.2, PL.kaptan[1]); scene.add(cap); add(new THREE.CylinderGeometry(.4, .45, .3, 12), M(0x111111), 0, 1.95, 0, cap);
const boat = new THREE.Group(); boat.position.set(6, 0, 68); scene.add(boat); placeModel(boat, 'pirate/ship-small', { pos: [0, -.9, 0], len: 9 });
for (let i = 1; i < ISL.length; i++) { const d = dock(i); placeModel(scene, 'pirate/ship-small', { pos: [d.x - 5, -.9, d.z], rotY: Math.PI / 2, len: 9 }); placeModel(scene, 'pirate/structure-platform-dock', { pos: [d.x - .5, -.7, d.z], len: 6 }); }
const colliders = [[PL.shop[0], PL.shop[1] - 3, 3.2, 2.2], [PL.market[0], PL.market[1] - 3, 3.2, 2.2], [PL.kumar[0], PL.kumar[1] - 4, 4.2, 3.2], [-6, -6, 2.4, 2.4]];
// ağaçlar, kayalar, çalılar (Kenney Nature Kit) – her adada farklı karakter
for (const [n, s] of ISL.entries()) {
  const T1 = [], T2 = [], RK = [], BU = [], FL = []; const K = Math.round(s.r * 1.1);
  for (let i = 0; i < K; i++) { const a = hash(i, 1 + n) * 6.28, d = (.15 + hash(i, 2 + n) * .8) * s.r, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (n === 0 && Math.abs(x) < 7 && z > 18) continue; if (Object.values(PL).some(p => Math.hypot(p[0] - x, p[1] - z) < 7)) continue; const y = groundH(x, z);
    if (y < .9) { if (y > -1) RK.push([x, y - .15, z, a, .8 + hash(i, 5) * 1.2]); continue; }
    if (i % 4 === 3) { BU.push([x, y - .05, z, a, 1]); continue; } if (i % 5 === 4) { FL.push([x, y - .02, z, a, 1]); continue; }
    (i % 2 ? T1 : T2).push([x, y - .1, z, a, .85 + hash(i, 6) * .4]); colliders.push([x, z, .45, .45]); }
  const tropical = n >= 2, tA = n === 4 ? 'nature/tree_palmDetailedTall' : tropical ? 'nature/tree_palmTall' : 'nature/tree_pineTallA', tB = n === 4 ? 'nature/tree_palmBend' : tropical ? 'nature/tree_palm' : 'nature/tree_default';
  scatter(scene, tA, T1, { h: 7.5 }); scatter(scene, tB, T2, { h: 6 }); scatter(scene, n === 4 ? 'nature/rock_tallA' : 'nature/stone_largeA', RK, { len: 2.4 }); scatter(scene, 'nature/plant_bush', BU, { h: 1.1 }); scatter(scene, 'nature/flower_redA', FL, { h: .6, noShadow: true });
}
placeModel(scene, 'nature/campfire_logs', { pos: [PL.grill[0] + 2.2, groundH(PL.grill[0] + 2.2, PL.grill[1]), PL.grill[1]], len: 1.4 });
placeModel(scene, 'nature/tent_detailedOpen', { pos: [PL.grill[0] - 5, groundH(PL.grill[0] - 5, PL.grill[1] + 3), PL.grill[1] + 3], rotY: .5, len: 4 });
placeModel(scene, 'nature/canoe', { pos: [-4.5, .1, 60], rotY: .2, len: 4 });
for (let z = 34; z < 72; z += 8) placeModel(scene, 'pirate/barrel', { pos: [2.4, 1.2, z + 2], h: .9 });

// ===================== DURUM =====================
const st = { para: 0, boss: null, birds: [], flyers: [], kazanc: 0 };
const ME = (() => { const d = { olta: 0, inv: [], yem: 0, patron: 0, zipkin: false, dinamit: 0, buzluk: false, sel: 0, tok: 100 }; try { return Object.assign(d, JSON.parse(localStorage.getItem('balik-' + P.room + '-' + P.name) || '{}')); } catch { return d; } })();
const saveMe = () => { try { localStorage.setItem('balik-' + P.room + '-' + P.name, JSON.stringify(ME)); } catch {} };
const invCap = () => ME.buzluk ? 10 : 6;
const pl = { p: new THREE.Vector3(0, 0, 40), yaw: 0, pitch: -.1, vy: 0, ground: true, ada: 0, get gizli() { return this.ada === 1; } };
const input = new Input(canvas, [{ act: 'mouse', label: 'OLTA', size: 86, right: 24, bottom: 120 }, { act: 'key_KeyE', label: 'E', size: 64, right: 116, bottom: 30 }, { act: 'jump', label: 'ZIPLA', size: 60, right: 24, bottom: 30 }, { act: 'key_KeyQ', label: 'SEÇ', size: 56, right: 116, bottom: 106 }]);
let room = null; const isHost = () => !room || room.isHost; const send = m => room?.send(m);
function act(m) { if (isHost()) hostAct(m, room?.id); else send({ t: 'act', ...m }); }
function hostAct(m, from) {
  if (m.a === 'earn') { st.para += m.v; st.kazanc += m.v; }
  else if (m.a === 'spend') { if (st.para >= m.v) { st.para -= m.v; send({ t: 'ok', to: from, k: m.k }); if (!room || from === room.id) okBuy(m.k); } else fx({ f: 'toast', s: 'Para yetmiyor', to: from }); }
  else if (m.a === 'boss' && !st.boss) { const b = BOSSES[m.i]; st.boss = { ...b, hpMax: b.hp, x: 0, z: 90, t: 0 }; fx({ f: 'toast', s: `⚠ ${b.ad} geliyor! Zıpkın ve dinamit hazırla!` }); }
  else if (m.a === 'hitboss' && st.boss) { st.boss.hp -= m.d; if (st.boss.hp <= 0) { const b = st.boss; st.boss = null; st.yenik = st.yenik || {}; st.yenik[b.id] = 1; if (b.efsane) fx({ f: 'final', by: m.byn }); fx({ f: 'bossdown', b, to: m.by }); fx({ f: 'toast', s: `🏆 ${b.ad} yenildi! Ganimet ${m.byn}'da.` }); } }
  else if (m.a === 'hitbird') { const b = st.birds.find(b => b.id === m.id); if (b) { st.marti = (st.marti || 0) + 1; st.birds = st.birds.filter(x => x !== b); fx({ f: 'toast', s: '🦅 Dev martı vuruldu! +300$' }); st.para += 300; } }
  else if (m.a === 'hitfly') { const f = st.flyers.find(f => f.id === m.id); if (f) { st.flyers = st.flyers.filter(x => x !== f); fx({ f: 'gotfly', to: m.by }); } }
}
function fx(m) { const msg = { t: 'fx', ...m }; onFx(msg); send(msg); }
function onFx(m) { if (m.to && room && m.to !== room.id) return; if (m.f === 'toast') toast(m.s); if (m.f === 'final') finalScreen(m.by); if (m.f === 'wave' && pl.p.z > 30) { pl.p.z = Math.max(30, pl.p.z - 6); pl.vy = 4; toast('🌊 Balina dev bir dalga yolladı!'); tone(90, .6, 'sawtooth', .2); } if (m.f === 'bossdown') giveFish({ id: m.b.id, ad: m.b.ad, ic: m.b.ic, kg: m.b.kg, fiyat: m.b.fiyat, boss: true }); if (m.f === 'gotfly') giveFish(makeFish(FISH[3 + (Math.random() * 2 | 0)])); if (m.f === 'steal' && ME.inv.length) { const i = ME.inv.findIndex(f => f); if (i >= 0) { toast(`🦅 Martı ${ME.inv[i].ad}'ını çaldı!`); ME.inv.splice(i, 1); invUI(); } } }
const remotes = new Remotes(scene, m => makeAvatar(m.c, m.n));
room = createRoom('balik-' + P.room, {
  onReady: h => { if (h) { try { Object.assign(st, JSON.parse(localStorage.getItem('balik-oda-' + P.room) || '{}'), { boss: null, birds: [], flyers: [] }); } catch {} } toast(h ? 'İskeleye git, oltanı at!' : 'Balıkçı ekibine katıldın'); },
  onJoin: id => room.sendTo(id, { t: 's', st }), onLeave: id => remotes.del(id),
  onMessage: (from, m) => {
    if (m.t === 'p') { if (isHost()) room.relay(from, m); remotes.upd(m); return; }
    if (m.t === 'act') { if (isHost()) hostAct(m, from); return; }
    if (m.t === 'fx') return onFx(m);
    if (m.t === 'ok' && m.to === room.id) return okBuy(m.k);
    if (!isHost() && m.t === 's') Object.assign(st, m.st);
  },
});

// ===================== BALIK =====================
function makeFish(F) { const kg = +(F.kg[0] + (F.kg[1] - F.kg[0]) * Math.random() ** 2 * (1 + ME.olta * .15)).toFixed(2); return { id: F.id, ad: F.ad, ic: F.ic, kg, fiyat: F.fiyat }; }
const fishValue = f => f.kg * f.fiyat * (f.pisti === 'ok' ? 1.6 : f.pisti === 'yanik' ? .3 : 1) * (f.t360 ? 1.5 : 1);
function giveFish(f) { if (ME.inv.length >= invCap()) return toast('Buzluk dolu! Önce sat.'), false; ME.tur = ME.tur || {}; ME.tur[f.id] = 1; ME.enb = Math.max(ME.enb || 0, f.kg); ME.inv.push(f); ME.sel = ME.inv.length - 1 + 3; invUI(); saveMe(); return true; }
function pickFish(ada) { const gizli = ada === 1, bias = ISL[ada]?.bias || {}; const pool = FISH.filter(f => gizli ? f.gizli || f.nadir < 10 : !f.gizli || bias[f.id]); const w = f => (gizli ? (f.gizli || 1) : (f.nadir || 1) * (bias[f.id] || 1)) * (f.nadir < 6 ? (ME.yem > 0 ? 2 : 1) * (1 + ME.olta * .4) : 1); let r = Math.random() * pool.reduce((s, f) => s + w(f), 0); for (const f of pool) { r -= w(f); if (r <= 0) return f; } return pool[0]; }

// ===================== OLTA =====================
const view = new THREE.Group(); camera.add(view);
const rod = new THREE.Group(); view.add(rod); rod.scale.setScalar(.6); rod.position.set(.12, -.02, -.1); add(new THREE.CylinderGeometry(.015, .03, 1.6, 6), M(0x5a3a1a), .32, -.2, -.7, rod).rotation.x = 1.0; add(new THREE.CylinderGeometry(.05, .05, .08, 10), M(0x888888), .32, -.45, -.42, rod).rotation.z = Math.PI / 2;
const harp = new THREE.Group(); view.add(harp); add(new THREE.BoxGeometry(.08, .1, .9), M(0x333a44), .3, -.3, -.6, harp); add(new THREE.ConeGeometry(.04, .2, 6).rotateX(-Math.PI / 2), M(0xcccccc), .3, -.28, -1.1, harp);
const heldFish = new THREE.Group(); view.add(heldFish);
const bobber = add(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff3030 }), 0, -50, 0); bobber.castShadow = false;
const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff })); scene.add(line); line.frustumCulled = false;
let fishing = { st: 'idle', charge: 0, t: 0, fish: null, reel: { zone: .4, zv: 0, f: .5, fv: 0, prog: .3 } };
const camPos = () => camera.getWorldPosition(new THREE.Vector3()), fwd = () => camera.getWorldDirection(new THREE.Vector3());
function rodTip() { return camPos().add(fwd().multiplyScalar(1.4)).add(new THREE.Vector3(0, .4, 0)); }
function fishTick(dt) {
  const F = fishing, sel = ME.sel;
  if (sel !== 0) { if (F.st !== 'idle') resetFish(); return; }
  const held = input.held.mouse && !input.blocked;
  if (F.st === 'idle') { if (held) { F.charge = Math.min(1, F.charge + dt * .8); hint(`Güç %${(F.charge * 100) | 0} · bırakınca atar`); } else if (F.charge > 0) { const p = camPos(), f = fwd(); f.y = 0; f.normalize(); const d = 6 + F.charge * 22; const bx = p.x + f.x * d, bz = p.z + f.z * d; if (groundH(bx, bz) > -.3) { toast('Suya atmalısın'); F.charge = 0; return; } bobber.position.set(bx, .1, bz); F.st = 'wait'; F.t = 3 + Math.random() * 8 / (1 + ME.olta * .5); F.charge = 0; tone(500, .1); } }
  else if (F.st === 'wait') { F.t -= dt; bobber.position.y = Math.sin(performance.now() / 400) * .05 + .05; hint('Bekle… (tık: geri çek)'); if (input.took('mouse_click')) return resetFish(); if (F.t <= 0) { F.st = 'bite'; F.t = 1.1; tone(900, .15, 'square'); } }
  else if (F.st === 'bite') { bobber.position.y = -.2 + Math.sin(performance.now() / 60) * .1; hint('❗ VURDU! TIKLA!'); F.t -= dt; if (input.took('mouse_click')) { const pf = pickFish(pl.ada); F.fish = pf; F.st = 'reel'; F.reel = { zone: .35, zv: 0, f: .5, fv: 0, prog: .25, hard: (pf.zor || 1) / (1 + ME.olta * .35) }; $('reel').style.display = 'block'; if (ME.yem > 0) ME.yem--; } else if (F.t <= 0) { toast('Kaçtı…'); resetFish(); } }
  else if (F.st === 'reel') {
    const R = F.reel, zh = .28 / Math.sqrt(R.hard);
    R.zv += (held ? 2.6 : -2.2) * dt; R.zv *= .94; R.zone = Math.max(0, Math.min(1 - zh, R.zone + R.zv * dt)); if (R.zone <= 0 || R.zone >= 1 - zh) R.zv *= -.3;
    if (Math.random() < dt * 1.5 * R.hard) R.fv = (Math.random() - .5) * 2.2 * R.hard; R.f = Math.max(.02, Math.min(.95, R.f + R.fv * dt));
    const inZone = R.f >= R.zone && R.f <= R.zone + zh; R.prog += (inZone ? (ME.tok <= 0 ? .16 : .32) : -.22 * R.hard) * dt;
    const el = $('reel'); el.querySelector('.zone').style.cssText = `bottom:${R.zone * 100}%;height:${zh * 100}%`; el.querySelector('.fish').style.bottom = R.f * 100 + '%'; el.querySelector('.prog').style.height = Math.max(0, R.prog) * 100 + '%'; el.querySelector('.fish').textContent = F.fish.ic;
    bobber.position.y = -.1 + Math.sin(performance.now() / 80) * .15; hint('Basılı tut: yeşili balığın üstünde tut');
    if (R.prog >= 1) { PFX.burst(bobber.position.x, .3, bobber.position.z, 'splash', { n: 45, up: 6 }); const fish = makeFish(F.fish); if (giveFish(fish)) { toast(`${fish.ic} ${fish.ad} · ${fish.kg} kg! Hemen 360 dön!`); trickWin = { t: 2.6, start: pl.yaw, acc: 0, last: pl.yaw }; chime(); } resetFish(); }
    else if (R.prog <= 0) { toast('Misina koptu, balık kaçtı!'); resetFish(); }
  }
  const tip = rodTip(); line.geometry.setFromPoints([tip, F.st === 'idle' ? tip : bobber.position]); line.visible = F.st !== 'idle';
}
function resetFish() { fishing.st = 'idle'; fishing.charge = 0; bobber.position.y = -50; $('reel').style.display = 'none'; line.visible = false; }
// 360 numarası
let trickWin = null;
function trickTick(dt) { if (!trickWin) return; trickWin.t -= dt; let d = pl.yaw - trickWin.last; trickWin.acc += Math.abs(d); trickWin.last = pl.yaw; if (trickWin.acc >= Math.PI * 2 - .2) { const f = ME.inv[ME.inv.length - 1]; if (f) f.t360 = true; ME.t360 = (ME.t360 || 0) + 1; const e = $('trick'); e.style.opacity = 1; setTimeout(() => e.style.opacity = 0, 900); tone(1200, .3, 'triangle', .15); toast('🌀 360! Balığın değeri x1.5'); trickWin = null; invUI(); saveMe(); } else if (trickWin.t <= 0) trickWin = null; }

// ===================== ZIPKIN + DİNAMİT =====================
const shots = [];
function harpoonTick() {
  if (ME.sel !== 1 || !ME.zipkin) return;
  hint('Tık: zıpkın at (uçan balık, martı, boss)');
  if (!input.took('mouse_click')) return;
  const p = camPos(), f = fwd(); tone(250, .1, 'sawtooth'); const m = add(new THREE.CylinderGeometry(.03, .03, 1.2, 6).rotateX(Math.PI / 2), M(0xcccccc), p.x, p.y, p.z); m.lookAt(p.clone().add(f)); shots.push({ m, v: f.clone().multiplyScalar(60), t: 0 });
}
function dynamiteTick() {
  if (ME.sel !== 2 || ME.dinamit <= 0) return; hint(`Tık: dinamit at (${ME.dinamit})`);
  if (!input.took('mouse_click')) return; ME.dinamit--; saveMe(); invUI();
  const p = camPos(), f = fwd(); const m = add(new THREE.CylinderGeometry(.08, .08, .4, 8), M(0xd02020), p.x, p.y, p.z); shots.push({ m, v: f.clone().multiplyScalar(18).add(new THREE.Vector3(0, 6, 0)), t: 0, dyn: true });
}
function shotsTick(dt) {
  for (const s of shots) {
    s.t += dt; if (s.dyn) s.v.y -= 15 * dt; s.m.position.addScaledVector(s.v, dt);
    const p = s.m.position;
    if (!s.dyn) { for (const b of st.birds) if (p.distanceTo(new THREE.Vector3(b.x, b.y, b.z)) < 2.2) { act({ a: 'hitbird', id: b.id }); s.t = 99; } for (const fl of st.flyers) if (p.distanceTo(new THREE.Vector3(fl.x, fl.y, fl.z)) < 1.6) { act({ a: 'hitfly', id: fl.id, by: room?.id }); s.t = 99; } if (st.boss && p.distanceTo(new THREE.Vector3(st.boss.x, 0, st.boss.z)) < 6) { act({ a: 'hitboss', d: 2, by: room?.id, byn: P.name }); s.t = 99; splash(p.x, p.z); } }
    if (s.dyn && p.y <= 0) { s.t = 99; boom(p); }
  }
  for (const s of shots) if (s.t > 3) scene.remove(s.m); for (let i = shots.length - 1; i >= 0; i--) if (shots[i].t > 3) shots.splice(i, 1);
}
function boom(p) { tone(60, .6, 'sawtooth', .25); for (let i = 0; i < 4; i++) splash(p.x + (Math.random() - .5) * 3, p.z + (Math.random() - .5) * 3); if (groundH(p.x, p.z) > -.3) return; if (st.boss && p.distanceTo(new THREE.Vector3(st.boss.x, 0, st.boss.z)) < 10) act({ a: 'hitboss', d: 12, by: room?.id, byn: P.name }); else { const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) giveFish(makeFish(pickFish(pl.ada))); toast(`💥 ${n} balık havaya uçtu!`); } }
const splashes = []; function splash(x, z) { PFX.burst(x, .3, z, 'splash', { n: 30 }); const m = add(new THREE.CylinderGeometry(.4, 1.2, 3, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), x, .8, z); splashes.push({ m, t: 0 }); }

// ===================== HOST OLAYLARI =====================
let flyT = 20, birdT = 90, nid = 1;
function simHost(dt) {
  flyT -= dt; if (flyT <= 0) { flyT = 25 + Math.random() * 20; const a = Math.random() * 3 - 1.5; st.flyers.push({ id: 'f' + nid++, x: Math.sin(a) * 30, y: 0, z: 60 + Math.cos(a) * 15, vx: (Math.random() - .5) * 8, vy: 9, vz: (Math.random() - .5) * 6, t: 0 }); fx({ f: 'toast', s: '🐟 Uçan balık! Zıpkınla vur!' }); }
  for (const f of st.flyers) { f.t += dt; f.vy -= 6 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; } st.flyers = st.flyers.filter(f => f.y > -1);
  birdT -= dt; if (birdT <= 0) { birdT = 120 + Math.random() * 60; st.birds.push({ id: 'b' + nid++, x: -60, y: 18, z: 40, t: 0 }); fx({ f: 'toast', s: '🦅 DEV MARTI! Balıklarını çalacak, zıpkınla vur!' }); }
  for (const b of st.birds) { b.t += dt; b.x = Math.cos(b.t * .4) * 25; b.z = 40 + Math.sin(b.t * .4) * 20; b.y = 12 + Math.sin(b.t) * 3; if (b.t > 12 && !b.stole) { b.stole = true; const ids = [...remotes.map.keys(), room?.id]; fx({ f: 'steal', to: ids[Math.random() * ids.length | 0] }); } } st.birds = st.birds.filter(b => b.t < 25);
  if (st.boss) { const b = st.boss; b.t += dt; if (b.id === 'balina') { b.wv = (b.wv || 8) - dt; if (b.wv <= 0) { b.wv = 7 + Math.random() * 4; fx({ f: 'wave' }); } } b.x = Math.sin(b.t * .3) * 14; b.z = 82 + Math.cos(b.t * .3) * 8; }
}

// ===================== HAREKET + ETKİLEŞİM =====================
function collide(p) { for (const [x, z, hx, hz] of colliders) { const dx = p.x - x, dz = p.z - z, ox = hx + .4 - Math.abs(dx), oz = hz + .4 - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz; } } }
function move(dt) {
  const l = input.takeLook(); pl.yaw -= l.x * .0028; pl.pitch = Math.max(-1.4, Math.min(1.4, pl.pitch - l.y * .0025));
  const reeling = fishing.st === 'reel', sp = reeling ? 0 : 5 * (input.isHeld('run') ? 1.6 : 1), fx_ = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
  const ox = pl.p.x, oz = pl.p.z; pl.p.x += (fx_ * input.move.y - fz * input.move.x) * sp * dt; pl.p.z += (fz * input.move.y + fx_ * input.move.x) * sp * dt; collide(pl.p);
  let g = groundH(pl.p.x, pl.p.z); if (g < -.3) { pl.p.x = ox; pl.p.z = oz; g = groundH(ox, oz); } // denize düşmesin
  if (pl.ground && input.took('jump')) { pl.vy = 5.5; pl.ground = false; } pl.vy -= 15 * dt; pl.p.y += pl.vy * dt; if (pl.p.y <= g) { pl.p.y = g; pl.vy = 0; pl.ground = true; }
  camera.position.set(pl.p.x, pl.p.y + 1.65, pl.p.z); camera.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
}
const near = (k, r = 4) => Math.hypot(pl.p.x - PL[k][0], pl.p.z - PL[k][1]) < r;
const grilling = [];
function interact(dt) {
  let txt = '';
  const fi = ME.sel - 3, f = ME.inv[fi];
  if (near('market')) { txt = ME.inv.length ? `E · Tüm balıkları sat ($${Math.round(ME.inv.reduce((s, f) => s + fishValue(f), 0))})` : 'Balık Pazarı'; if (input.took('key_KeyE') && ME.inv.length) { const v = Math.round(ME.inv.reduce((s, f) => s + fishValue(f), 0)); ME.inv = []; ME.sel = 0; act({ a: 'earn', v }); toast(`+$${v}`); chime(); invUI(); saveMe(); } }
  else if (near('shop')) { txt = 'E · Olta Dükkânı'; if (input.took('key_KeyE')) shop(); }
  else if (near('kumar', 5)) { txt = 'E · Şans Evi (rulet)'; if (input.took('key_KeyE')) roulette(); }
  else if (near('grill', 3)) { txt = f && !f.pisti ? 'E · Balığı ızgaraya koy' : grilling.length ? 'E · Pişeni al' : 'Izgara'; if (input.took('key_KeyE')) { if (f && !f.pisti) { grilling.push({ f, t: 0 }); ME.inv.splice(fi, 1); ME.sel = 0; invUI(); } else if (grilling.length) { const g = grilling.shift(); g.f.pisti = g.t > 14 ? 'yanik' : g.t > 6 ? 'ok' : null; if (g.f.pisti === 'ok') ME.pisti = (ME.pisti || 0) + 1; giveFish(g.f); toast(g.f.pisti === 'ok' ? '🔥 Tam kıvamında! (x1.6)' : g.f.pisti === 'yanik' ? 'Yandı… (x0.3)' : 'Çiğ kaldı'); } } }
  else if (near('kaptan', 3)) { txt = 'E · Kaptan: "Hangi adaya gidiyoruz?"'; if (input.took('key_KeyE')) captain(); }
  else if (f && !txt) { txt = f.pisti === 'ok' ? 'F · Pişmiş balığı ye' : ''; }
  if (pl.ada && Math.hypot(pl.p.x - dock(pl.ada).x, pl.p.z - dock(pl.ada).z) < 5) { txt = `E · Tekneyle Fener Adası’na dön (balıkları orada sat)`; if (input.took('key_KeyE')) { pl.ada = 0; pl.p.set(4, 2, 62); } }
  if (input.took('key_KeyF') && f?.pisti === 'ok') { ME.tok = Math.min(100, ME.tok + 40); ME.inv.splice(fi, 1); ME.sel = 0; invUI(); toast('Ham ham! 🍽'); }
  // patron yemi: iskele ucunda
  if (pl.p.z > 66 && Math.abs(pl.p.x) < 3 && (ME.efsane || 0) > 0 && !st.boss) { txt = 'E · EFSANE YEMİ at (DEV MUTANT BALİNA!)'; if (input.took('key_KeyE')) { ME.efsane--; saveMe(); act({ a: 'boss', i: 2 }); } }
  else if (pl.p.z > 66 && Math.abs(pl.p.x) < 3 && ME.patron > 0 && !st.boss) { txt = 'E · Patron yemini suya at'; if (input.took('key_KeyE')) { ME.patron--; saveMe(); act({ a: 'boss', i: Math.random() < .6 ? 0 : 1 }); } }
  for (const g of grilling) g.t += dt; coals.material.color.setHex(grilling.length ? 0xff3a0a : 0x552211);
  if (txt) hint(txt);
}
function invUI() {
  const slots = [{ ic: '🎣', ad: 'Olta' }, { ic: ME.zipkin ? '🔱' : '·', ad: ME.zipkin ? 'Zıpkın' : '' }, { ic: ME.dinamit ? '🧨' : '·', ad: ME.dinamit ? 'x' + ME.dinamit : '' }, ...ME.inv.map(f => ({ ic: f.ic + (f.pisti === 'ok' ? '🔥' : ''), ad: f.kg + 'kg' + (f.t360 ? ' 🌀' : '') }))];
  $('inv').innerHTML = slots.map((s, i) => `<div class="${ME.sel === i ? 'on' : ''}" data-i="${i}">${s.ic}<small>${s.ad}</small></div>`).join('');
  $('inv').querySelectorAll('[data-i]').forEach(e => e.onclick = () => { ME.sel = +e.dataset.i; invUI(); });
  rod.visible = ME.sel === 0; harp.visible = ME.sel === 1 && ME.zipkin; heldFish.clear(); const f = ME.inv[ME.sel - 3]; if (f) { const g = fishMesh(f); g.position.set(.25, -.45, -.9); g.scale.multiplyScalar(.45); g.rotation.y = 1.2; heldFish.add(g); }
}
const FMOD = { hamsi: 'fish1', uskumru: 'fish1', levrek: 'fish2', lufer: 'fish2', gunes: 'fish3', kilic: 'dolphin', kopek: 'shark', altin: 'fish3', ay: 'manta_ray', ton: 'whale', kalamar: 'manta_ray', balina: 'whale' };
function fishMesh(f) { const g0 = fishMesh0(f); const prims = [...g0.children]; placeModel(g0, 'fish/' + (FMOD[f.id] || 'fish1'), { len: 1.4, static: true, center: true, ground: false, color: f.pisti === 'ok' ? 0x9a6a3a : f.pisti === 'yanik' ? 0x333333 : f.id === 'altin' ? 0xffd34a : undefined, onLoad: (m) => { prims.forEach(p => p.visible = false); m.traverse(o => o.castShadow = false); } }); return g0; }
function fishMesh0(f) { const g = new THREE.Group(), s = Math.min(1.6, .25 + Math.cbrt(f.kg) * .18); const col = f.pisti === 'ok' ? 0x8a4a1a : f.pisti === 'yanik' ? 0x222222 : { gunes: 0xc8c8b8, kilic: 0x3a5a8a, kopek: 0x6a7a8a, altin: 0xffd34a, ay: 0xd8e0ff, ton: 0x2a3a6a, kalamar: 0xc83a6a }[f.id] || 0x8ab0c8; const b = add(new THREE.SphereGeometry(.3, 12, 8), new THREE.MeshStandardMaterial({ color: col, metalness: f.id === 'altin' ? .8 : .2, roughness: .4 }), 0, 0, 0, g); b.scale.set(.6, 1, 2.2); add(new THREE.ConeGeometry(.25, .4, 4).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: col }), 0, 0, -.75, g); g.scale.setScalar(s); g.traverse(o => o.castShadow = false); return g; }
function okBuy(k) { if (k.startsWith('git')) return travel(+k.slice(3)); const s = SHOP.find(s => s.id === k); if (!s) return; if (s.tip === 'olta') ME.olta = s.lv; if (s.tip === 'yem') ME.yem += s.n; if (s.tip === 'patron') ME.patron++; if (s.tip === 'efsane') ME.efsane = (ME.efsane || 0) + 1; if (s.tip === 'zipkin') ME.zipkin = true; if (s.tip === 'dinamit') ME.dinamit += s.n; if (s.tip === 'buzluk') ME.buzluk = true; saveMe(); invUI(); toast(s.ad + ' alındı!'); if (!$('modal').classList.contains('hidden')) shop(); }
function shop() { modal(`<h2>🎣 Olta Dükkânı</h2><p>Takım kasası: <b>$${Math.round(st.para)}</b> · Olta sv.${ME.olta} · Karides ${ME.yem} · Patron yemi ${ME.patron}</p>${SHOP.map(s => `<div class="row"><span><b>${s.ad}</b><small>${s.acik}</small></span><button data-s="${s.id}" ${(s.tip === 'olta' && ME.olta >= s.lv) || (s.tip === 'zipkin' && ME.zipkin) || (s.tip === 'buzluk' && ME.buzluk) || (s.tip === 'efsane' && !ME.gizliGordu) || st.para < s.f ? 'disabled' : ''}>$${s.f}</button></div>`).join('')}<button id="mx" style="width:100%;margin-top:10px">Kapat</button>`); $('mbody').querySelectorAll('[data-s]').forEach(b => b.onclick = () => act({ a: 'spend', v: SHOP.find(s => s.id === b.dataset.s).f, k: b.dataset.s })); $('mx').onclick = closeM; }
const fare = i => i === 1 && ME.gizliGordu ? 500 : ISL[i].f;
function captain() { modal(`<h2>⚓ Kaptan</h2><p>"Her adanın kendi balığı var evlat. Ama balıkları ancak burada satarsın, unutma."</p>${[1, 2, 3, 4].map(i => `<div class="row"><span><b>${ISL[i].ad}</b><small>${{ 1: 'Altın Balık ve Ay Balığı… efsane yemin sırrı', 2: 'Levrek ve lüfer bol, bazen altın parıltı', 3: 'Kılıç balığı ve köpekbalığı yuvası', 4: 'Sıcak sular: Ay Balığı ve dev güneş balıkları' }[i]}</small></span><button data-g="${i}" ${st.para < fare(i) ? 'disabled' : ''}>$${fare(i)}</button></div>`).join('')}<button id="mx" style="width:100%;margin-top:8px">Sonra</button>`); $('mbody').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { act({ a: 'spend', v: fare(+b.dataset.g), k: 'git' + b.dataset.g }); closeM(); }); $('mx').onclick = closeM; }
function travel(i) { pl.ada = i; ME.adalar = { ...(ME.adalar || {}), [i]: 1 }; if (i === 1) ME.gizliGordu = true; saveMe(); const d = dock(i); pl.p.set(d.x + 3, groundH(d.x + 3, d.z) + 1, d.z); pl.yaw = Math.PI / 2; toast(`⛵ ${ISL[i].ad}!` + (i === 1 ? ' Kaptan fısıldıyor: Olta dükkânında artık EFSANE YEM var.' : '')); }
function finalScreen(by) { chime(); setTimeout(chime, 300); modal(`<h2>🏆 EN BÜYÜK BALIK!</h2><p><b>DEV MUTANT BALİNA</b> yakalandı! 4200 kg. Son vuruş: <b>${by}</b>.</p><p>Bu adanın efsanesi artık sizsiniz. Oynamaya devam edebilir, %100 listesini bitirebilirsiniz.</p><button id="mx">Devam</button>`); $('mx').onclick = closeM; }
function roulette() {
  const bet = Math.min(Math.round(st.para), 500);
  modal(`<h2>🎰 Şans Evi</h2><p>Takım kasası: <b>$${Math.round(st.para)}</b> · Bahis: <input id="bet" type="number" value="${bet}" min="1" style="width:110px;display:inline;color:#111;background:#fff"></p><div class="roul"><button id="r" style="background:#c82a2a">KIRMIZI x2</button><button id="k" style="background:#111">SİYAH x2</button><button id="y" style="background:#2a8a3a">YEŞİL x14</button></div><p id="rres"></p><small>Bu bir oyun. Gerçek hayatta kumar insanı batırır.</small><br><button id="mx" style="margin-top:8px">Çık</button>`);
  const play = c => { const b = Math.max(1, Math.floor(+$('bet').value || 0)); if (b > st.para) return $('rres').textContent = 'Kasada o kadar para yok'; const n = Math.random() * 37 | 0, col = n === 0 ? 'y' : n % 2 ? 'r' : 'k'; const win = col === c ? (c === 'y' ? b * 13 : b) : -b; if (win > 0 && c === 'y') ME.yesil = 1; act({ a: 'earn', v: win }); if (isHost()) {} $('rres').innerHTML = `Top <b>${n}</b> (${{ r: 'kırmızı', k: 'siyah', y: 'YEŞİL' }[col]}) · ${win > 0 ? '🎉 +$' + win : '💸 -$' + b}`; tone(win > 0 ? 880 : 200, .3); };
  $('r').onclick = () => play('r'); $('k').onclick = () => play('k'); $('y').onclick = () => play('y'); $('mx').onclick = closeM;
}
function modal(h) { $('mbody').innerHTML = h; $('modal').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); }
function closeM() { $('modal').classList.add('hidden'); input.blocked = false; if (!touch) canvas.requestPointerLock?.(); }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeM(); });
$('blobby').onclick = () => { saveMe(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'balik' }), 400); };
canvas.addEventListener('mousedown', e => { if (e.button === 0 && (input.locked || touch)) input.pressed.mouse_click = true; });

// ===================== GÖRSEL SENKRON =====================
const bossM = new THREE.Group(); scene.add(bossM); const bossBody = add(new THREE.SphereGeometry(3, 16, 12), M(0x2a3a6a), 0, 0, 0, bossM); bossBody.scale.set(1, .8, 2.4); add(new THREE.ConeGeometry(2.4, 3, 4).rotateX(Math.PI / 2), M(0x2a3a6a), 0, 0, -7, bossM); bossM.visible = false;
const bossModels = { ton: placeModel(bossM, 'fish/whale', { len: 17, static: true, center: true, ground: false, pos: [0, 0, -2] }), kalamar: placeModel(bossM, 'fish/manta_ray', { len: 16, static: true, center: true, ground: false }), balina: placeModel(bossM, 'fish/whale', { len: 17, static: true, center: true, ground: false, color: 0x8a5ab0, pos: [0, 0, -2] }) };
for (const b of Object.values(bossModels)) b.visible = false;
const flyM = new Map(), birdM = new Map();
function syncVis(dt) {
  bossM.visible = !!st.boss; $('boss').style.display = st.boss ? 'block' : 'none';
  if (st.boss) { bossM.position.set(st.boss.x, Math.sin(performance.now() / 500) * 1.2 - .5, st.boss.z); bossM.rotation.y = performance.now() / 3000; bossBody.material.color.setHex(st.boss.id === 'kalamar' ? 0xc83a6a : st.boss.id === 'balina' ? 0x5a2a7a : 0x2a3a6a); bossM.scale.setScalar(st.boss.id === 'balina' ? 2.4 : 1); for (const [k, b] of Object.entries(bossModels)) b.visible = k === st.boss.id && b.userData.ready; bossM.children.forEach(c => { if (c.isMesh) c.visible = !bossModels[st.boss.id]?.userData.ready; }); $('bname').textContent = `${st.boss.ic} ${st.boss.ad}`; $('boss').querySelector('i').style.width = st.boss.hp / st.boss.hpMax * 100 + '%'; }
  for (const [id, m] of flyM) if (!st.flyers.find(f => f.id === id)) { scene.remove(m); flyM.delete(id); }
  for (const f of st.flyers) { let m = flyM.get(f.id); if (!m) { m = fishMesh({ id: 'lufer', kg: 3 }); scene.add(m); flyM.set(f.id, m); } m.position.set(f.x, f.y, f.z); m.rotation.y = Math.atan2(f.vx, f.vz); }
  for (const [id, m] of birdM) if (!st.birds.find(b => b.id === id)) { scene.remove(m); birdM.delete(id); }
  for (const b of st.birds) { let m = birdM.get(b.id); if (!m) { m = new THREE.Group(); add(new THREE.SphereGeometry(.8, 10, 8), M(0xf2f2f2), 0, 0, 0, m).scale.set(.8, .7, 1.6); for (const s of [-1, 1]) { const w = add(new THREE.BoxGeometry(3, .1, 1), M(0xdddddd), s * 1.8, 0, 0, m); w.userData.s = s; } add(new THREE.ConeGeometry(.2, .6, 6).rotateX(Math.PI / 2), M(0xffb000), 0, 0, 1.4, m); scene.add(m); birdM.set(b.id, m); } m.position.set(b.x, b.y, b.z); m.rotation.y = b.t * .4 + Math.PI; m.children.forEach(c => { if (c.userData.s) c.rotation.z = Math.sin(performance.now() / 120) * .5 * c.userData.s; }); }
  for (const s of splashes) { s.t += dt; s.m.scale.y = 1 + s.t * 2; s.m.material.opacity = Math.max(0, .8 - s.t); if (s.t > 1) scene.remove(s.m); }
  $('money').textContent = Math.round(st.para); $('room').textContent = `· Oda ${P.room} · ${remotes.size + 1} kişi`; $('hunger').querySelector('i').style.width = ME.tok + '%';
}

// ===================== DÖNGÜ =====================
const PFX = new Particles(scene);
const gfx = makeGfx(renderer, scene, camera, { env: .15, bloom: [.2, .4, .97], grade: { sat: 1.2, con: 1.1, warm: .02 } }); renderer.toneMappingExposure = .85;
const clock = new THREE.Clock(); let sendT = 0, hostT = 0, saveT = 10;
invUI();
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  input.update(); if (touch && input.took('mouse')) input.pressed.mouse_click = true;
  if (!input.blocked) { if (input.took('key_KeyQ')) { ME.sel = (ME.sel + 1) % (3 + ME.inv.length); invUI(); } for (let i = 1; i <= 9; i++) if (input.took('key_Digit' + i)) { ME.sel = Math.min(i - 1, 2 + ME.inv.length); invUI(); } move(dt); hint(''); fishTick(dt); harpoonTick(); dynamiteTick(); interact(dt); trickTick(dt); } else input.takeLook();
  input.took('mouse_click');
  ME.tok = Math.max(0, ME.tok - dt * .35); if (ME.tok <= 0 && Math.random() < dt * .2) toast('🍗 Açsın! Makarayı çekmekte zorlanıyorsun. Izgarada balık pişir, F ile ye.');
  shotsTick(dt);
  if (isHost()) { simHost(dt); hostT -= dt; if (hostT <= 0) { hostT = .15; send({ t: 's', st }); } saveT -= dt; if (saveT <= 0) { saveT = 10; try { localStorage.setItem('balik-oda-' + P.room, JSON.stringify({ para: st.para, kazanc: st.kazanc, yenik: st.yenik, marti: st.marti })); } catch {} } }
  sendT -= dt; if (sendT <= 0 && room) { sendT = 1 / 12; send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +pl.p.x.toFixed(2), y: +pl.p.y.toFixed(2), z: +pl.p.z.toFixed(2), r: +(pl.yaw + Math.PI).toFixed(2), a: 0 }); }
  remotes.tick(dt); syncVis(dt);
  sea.material.uniforms.t.value += dt; sea.position.x = Math.round(camera.position.x / 20) * 20; sea.position.z = Math.round(camera.position.z / 20) * 20;
  sun.position.set(camera.position.x + 30, 60, camera.position.z + 20); sun.target.position.copy(camera.position);
  gfx.render();
}
setTimeout(() => $('flash').classList.remove('on'), 300);
addEventListener('beforeunload', saveMe);
loop();
window.DBG = { st, ME, pl, giveFish, makeFish, FISH, get fishing() { return fishing; }, act };

// ===================== %100 LİSTESİ =====================
const tur = id => !!(ME.tur || {})[id], yen = id => !!(st.yenik || {})[id];
setupKit({ game: 'balik', ad: 'Büyük Balık', P, amac: 'Balık tut, sat, oltanı geliştir; boss balıkları alt et ve adanın efsanesi DEV MUTANT BALİNA’yı yakala.',
  ipuclari: ['Olta seçiliyken basılı tut: güç topla, bırak: at. Şamandıra batınca TIKLA.', 'Makarada basılı tut: yeşil alanı balığın üstünde tut.', 'Balığı tutar tutmaz 360 derece dön: değeri x1.5!', 'Izgarada pişmiş balık x1.6 eder. Kaptan seni gizli adaya götürür.'],
  ctx: () => `$${Math.round(st.para)} · olta ${ME.olta} · buzluk ${ME.inv.length} · boss ${st.boss ? st.boss.id : '-'} · ada ${ISL[pl.ada].ad}`,
  goals: [
    { id: 'ilk', ad: 'İlk balığı tut', ok: () => Object.keys(ME.tur || {}).length > 0 }, { id: 'tur5', ad: '5 farklı tür', ok: () => Object.keys(ME.tur || {}).length >= 5 },
    { id: 'gunes', ad: 'Güneş balığı', ok: () => tur('gunes') }, { id: 'kilic', ad: 'Kılıç balığı', ok: () => tur('kilic') }, { id: 'kopek', ad: 'Köpekbalığı', ok: () => tur('kopek') },
    { id: 't360', ad: '360 numarası', ok: () => (ME.t360 || 0) > 0 }, { id: 'pisir', ad: 'Tam kıvamında pişir', ok: () => (ME.pisti || 0) > 0 }, { id: 'yesil', ad: 'Rulette YEŞİL kazan', ok: () => !!ME.yesil },
    { id: 'olta2', ad: 'Profesyonel olta', ok: () => ME.olta >= 2 }, { id: 'olta3', ad: 'Efsane olta', ok: () => ME.olta >= 3 }, { id: 'zipkin', ad: 'Zıpkın tüfeği', ok: () => ME.zipkin },
    { id: 'marti', ad: 'Dev martıyı vur', ok: () => (st.marti || 0) > 0 }, { id: 'k10k', ad: 'Takım $10.000 kazandı', ok: () => st.kazanc >= 1e4 },
    { id: 'ton', ad: 'Dev Ton Balığı’nı yen', ok: () => yen('ton') }, { id: 'kalamar', ad: 'Kral Kalamar’ı yen', ok: () => yen('kalamar') },
    { id: 'gizli', ad: 'Gizli adaya git', ok: () => !!ME.gizliGordu }, { id: 'adalar', ad: 'Beş adanın hepsini gez', ok: () => Object.keys(ME.adalar || {}).length >= 4 }, { id: 'altin', ad: 'Altın Balık', ok: () => tur('altin') }, { id: 'ay', ad: 'Ay Balığı', ok: () => tur('ay') },
    { id: 'balina', ad: 'DEV MUTANT BALİNA', ok: () => yen('balina') },
  ] });
