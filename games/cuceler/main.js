import * as THREE from 'three';
import { Input } from '../../shared/input.js?v=0912-0117';
import { makeAvatar } from '../../shared/avatar.js?v=0912-0117';
import { createRoom, Remotes, params, qs } from '../../shared/net.js?v=0912-0117';
import { setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';
import { Particles } from '../../shared/fx.js?v=0912-0117';
import { place as placeModel, scatter } from '../../shared/models.js?v=0912-0117';

// ===================== DÜNYA VERİSİ =====================
const ISL = [
  { ad: 'Başlangıç Adası', x: 0, z: 30, r: 22, h: 4, tip: 'baslangic' },
  { ad: 'Maymun Adası', x: 120, z: 160, r: 30, h: 7, tip: 'maymun' },
  { ad: 'Arı Adası', x: -150, z: 120, r: 26, h: 6, tip: 'ari' },
  { ad: 'Tüccar Adası', x: 40, z: -150, r: 22, h: 4, tip: 'tuccar' },
  { ad: 'Mantar Adası', x: -170, z: -120, r: 28, h: 8, tip: 'mantar' },
  { ad: 'Hazine Adası', x: 260, z: -260, r: 32, h: 10, tip: 'hazine' },
];
const ITEMS = { tahta: { ad: 'Tahta', ic: '🪵' }, gulle: { ad: 'Gülle', ic: '⚫' }, muz: { ad: 'Muz', ic: '🍌', yemek: 15 }, pmuz: { ad: 'Kızarmış Muz', ic: '🍌🔥', yemek: 45 }, bal: { ad: 'Bal', ic: '🍯', yemek: 25, fiyat: 40 }, mantar: { ad: 'Mantar', ic: '🍄', fiyat: 30 }, altin: { ad: 'Altın Kesesi', ic: '💰', fiyat: 60 }, sandik: { ad: 'Hazine Sandığı', ic: '🧰', fiyat: 400, agir: true }, dev: { ad: 'Dev Hazine', ic: '👑', fiyat: 5000, agir: true } };
const UPG = [{ id: 'motor', ad: 'Güçlü Motor', acik: 'Gemi %40 hızlı', f: 300 }, { id: 'govde', ad: 'Kalın Gövde', acik: 'Su yarı hızla dolar', f: 400 }, { id: 'top', ad: 'Ağır Top', acik: 'Top 2 kat hasar', f: 500 }, { id: 'pusula', ad: 'Altın Pusula', acik: 'Haritada Hazine Adası görünür', f: 250 }, { id: 'tamir', ad: 'Tamir Takımı', acik: 'Delikler 2 kat hızlı kapanır', f: 200 }];
const DECK = 1.6, HL = 7, HW = 2.4; // güverte yüksekliği, yarı boy, yarı en
const ST = { wheel: [0, -4.6], motor: [0, -6.3], anchor: [0, 6.2], stove: [-1.7, -1.2], cannon: [1.7, 3.6], crate: [1.7, -3.2], ladder: [0, -7] };

// ===================== KURULUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Cüce' + (Math.random() * 99 | 0);
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa8d8f0, 90, 420);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .05, 1500); scene.add(camera);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); };
function ctex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, vertexShader: 'varying vec3 v; void main(){v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v; void main(){ float y=max(v.y,0.); vec3 c=mix(vec3(.75,.9,1.),vec3(.25,.55,.95),pow(y,.6)); c+=vec3(1.,.9,.6)*pow(max(dot(v,normalize(vec3(.4,.5,.3))),0.),60.)*.8; gl_FragColor=vec4(c,1.);}' })); scene.add(sky);
const hemi = new THREE.HemisphereLight(0xdff2ff, 0x3a6a8a, 1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 200 }); scene.add(sun, sun.target);
// deniz
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { amp: { value: 1 }, t: { value: 0 } }]), fog: true,
  vertexShader: `uniform float t; uniform float amp;
varying float vH; varying vec3 vW;
#include <fog_pars_vertex>
void main(){ vec3 p=position; vec4 w=modelMatrix*vec4(p,1.); float h=(sin(w.x*.08+t*1.1)*.35+sin(w.z*.11+t*.8)*.3+sin((w.x+w.z)*.21+t*1.7)*.12)*amp; p.y+=h; vH=h/amp; vW=w.xyz; vec4 mvPosition=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: `uniform float amp; varying float vH; varying vec3 vW;
#include <fog_pars_fragment>
void main(){ vec3 c=mix(vec3(.04,.32,.55),vec3(.15,.62,.78),smoothstep(-.5,.6,vH)); c+=vec3(.9)*smoothstep(.5,.75,vH); float f=fract(sin(dot(floor(vW.xz*1.3),vec2(12.9,78.2)))*43758.)*smoothstep(.2,.7,vH); c+=vec3(f*.15); c*=1.-(amp-1.)*.2; gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` }));
const seaU = sea.material.uniforms;
scene.add(sea);
// adalar
const islandH = (x, z) => { let h = -3; for (const s of ISL) { const d = Math.hypot(x - s.x, z - s.z) / s.r; if (d < 1.15) h = Math.max(h, (1 - d * d) * s.h + (hash(Math.round(x), Math.round(z)) - .5) * .1 - .4); } return h; };
const islOf = (x, z) => ISL.find(s => Math.hypot(x - s.x, z - s.z) < s.r * 1.1);
for (const s of ISL) {
  const g = new THREE.CircleGeometry(s.r * 1.15, 64, 0); g.rotateX(-Math.PI / 2); const p = g.attributes.position, col = [];
  // daha çok tepe noktası için
  const geo = new THREE.PlaneGeometry(s.r * 2.3, s.r * 2.3, 60, 60).rotateX(-Math.PI / 2), pp = geo.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i) + s.x, z = pp.getZ(i) + s.z, h = islandH(x, z); pp.setY(i, Math.max(h, -3)); const c = h < .6 ? [.93, .85, .6] : s.tip === 'mantar' ? [.45, .35, .55] : [.35, .65, .3]; col.push(...c); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = add(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), s.x, 0, s.z);
  { const P1 = [], P2 = [], RK = [], GR = []; for (let k = 0; k < s.r / 1.6; k++) { const a = hash(k, s.x) * 6.28, d = hash(s.z, k) * s.r * .78, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = islandH(x, z); if (y < .4) { if (y > -.6) RK.push([x, y - .2, z, a, .8 + hash(k, 3) * .8]); continue; } (k % 2 ? P1 : P2).push([x, y - .1, z, a * 3, .8 + hash(k, 7) * .5]); if (k % 3 === 0) GR.push([x + 2, islandH(x + 2, z) - .05, z + 1, a, 1]); }
    scatter(scene, 'pirate/palm-straight', P1, { h: 6.5 }); scatter(scene, 'pirate/palm-bend', P2, { h: 6 }); scatter(scene, 'pirate/rocks-sand-a', RK, { len: 3 }); scatter(scene, 'pirate/grass-plant', GR, { h: 1, noShadow: true });
    const ang = Math.atan2(-s.z, -s.x), dx = s.x + Math.cos(ang) * (s.r * .95), dz = s.z + Math.sin(ang) * (s.r * .95); placeModel(scene, 'pirate/structure-platform-dock', { pos: [dx, -.6, dz], rotY: -ang + Math.PI / 2, len: 7 }); }
  const sign = add(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ map: ctex(512, 100, (x, w, h) => { x.fillStyle = '#6a3a1a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffe9b0'; x.font = '900 56px system-ui'; x.textAlign = 'center'; x.fillText(s.ad, w / 2, 70); }), side: THREE.DoubleSide }), s.x, islandH(s.x, s.z) + 7, s.z);
  s.sign = sign;
  if (s.tip === 'tuccar') placeModel(scene, 'pirate/structure', { pos: [s.x - 8, islandH(s.x - 8, s.z + 4), s.z + 4], len: 6 });
  if (s.tip === 'hazine') { placeModel(scene, 'pirate/tower-complete-large', { pos: [s.x + 10, islandH(s.x + 10, s.z - 6), s.z - 6], h: 14 }); placeModel(scene, 'pirate/chest', { pos: [s.x, islandH(s.x, s.z), s.z + 2.5], len: 2.2 }); placeModel(scene, 'pirate/ship-wreck', { pos: [s.x - s.r - 6, -1.5, s.z + 6], rotY: .6, len: 16 }); }
  if (s.tip === 'tuccar') { add(new THREE.BoxGeometry(6, 3, 4), new THREE.MeshStandardMaterial({ color: 0xa86a3a }), s.x, islandH(s.x, s.z) + 1.5, s.z - 3); add(new THREE.ConeGeometry(4.6, 2, 4), new THREE.MeshStandardMaterial({ color: 0xc83a2a }), s.x, islandH(s.x, s.z) + 4, s.z - 3).rotation.y = Math.PI / 4; }
  if (s.tip === 'maymun') { const go = new THREE.Group(); go.position.set(s.x + 6, islandH(s.x + 6, s.z), s.z); scene.add(go); add(new THREE.SphereGeometry(1.4, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3a2a22 }), 0, 1.6, 0, go); add(new THREE.SphereGeometry(.7, 12, 10), new THREE.MeshStandardMaterial({ color: 0x2a1e18 }), 0, 3.1, .3, go); add(new THREE.SphereGeometry(.4, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a5a }), 0, 3, .85, go); s.goril = go; }
  if (s.tip === 'ari') { const hv = add(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd9a020 }), s.x - 4, islandH(s.x - 4, s.z) + 4.5, s.z); hv.scale.y = 1.3; s.kovan = hv; }
  if (s.tip === 'mantar') for (let k = 0; k < 6; k++) { const a = k, x = s.x + Math.cos(a) * 12, z = s.z + Math.sin(a) * 12, y = islandH(x, z); add(new THREE.CylinderGeometry(.3, .4, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0xf2efe0 }), x, y + .8, z); add(new THREE.SphereGeometry(1.2, 12, 8, 0, 7, 0, 1.5), new THREE.MeshStandardMaterial({ color: 0xc83a6a }), x, y + 1.6, z); const gas = add(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x8aff6a, transparent: true, opacity: .15, depthWrite: false }), x, y + 1.5, z); gas.castShadow = false; (s.gas ||= []).push({ x, z }); }
}
// ===================== GEMİ =====================
const wood = ctex(256, 256, (x, w, h) => { for (let i = 0; i < h; i += 16) { x.fillStyle = `hsl(28,${40 + hash(i, 1) * 15}%,${30 + hash(i, 2) * 10}%)`; x.fillRect(0, i, w, 15); x.fillStyle = '#2a1a0e'; x.fillRect(0, i + 15, w, 1); } }, [1, 3]);
const woodM = new THREE.MeshStandardMaterial({ map: wood, roughness: .8 }), darkW = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: .8 }), metal = new THREE.MeshStandardMaterial({ color: 0x6a6e74, metalness: .7, roughness: .35 });
function shipMesh(enemy) {
  const g = new THREE.Group();
  if (enemy) { placeModel(g, 'pirate/ship-pirate-large', { pos: [0, -1.4, 0], len: 15 }); return g; }
  const hullShape = new THREE.Shape(); hullShape.moveTo(-HW - .2, 0); hullShape.lineTo(HW + .2, 0); hullShape.lineTo(HW - .6, -1.8); hullShape.lineTo(-HW + .6, -1.8); hullShape.closePath();
  const hull = add(new THREE.ExtrudeGeometry(hullShape, { depth: HL * 2, bevelEnabled: false }), enemy ? new THREE.MeshStandardMaterial({ color: 0x2a2a30 }) : darkW, 0, DECK, -HL, g);
  add(new THREE.ConeGeometry(HW + .2, 3.4, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), enemy ? new THREE.MeshStandardMaterial({ color: 0x2a2a30 }) : darkW, 0, DECK - .9, HL + 1.6, g).scale.set(1, .55, 1);
  add(new THREE.BoxGeometry(HW * 2, .15, HL * 2), woodM, 0, DECK, 0, g);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(.15, .7, HL * 2), darkW, s * HW, DECK + .35, 0, g);
  add(new THREE.BoxGeometry(HW * 2, .7, .15), darkW, 0, DECK + .35, -HL, g);
  const mast0 = add(new THREE.CylinderGeometry(.18, .22, 9, 10), darkW, 0, DECK + 4.5, 1, g); if (!enemy) { placeModel(g, 'pirate/mast-ropes', { pos: [0, DECK, 1], h: 10, onLoad: () => mast0.visible = false }); placeModel(g, 'pirate/flag-pirate-high-pennant', { pos: [0, DECK + 9.6, 1], h: 2.2 }); for (const [bx, bz] of [[-1.7, 5.2], [1.6, 5.4], [-1.8, -6.2]]) placeModel(g, 'pirate/barrel', { pos: [bx, DECK, bz], h: .9 }); }
  if (enemy) { add(new THREE.PlaneGeometry(4, 4.5), new THREE.MeshStandardMaterial({ color: 0x111111, side: THREE.DoubleSide }), 0, DECK + 5, 1.3, g); add(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: ctex(64, 64, x => { x.font = '52px system-ui'; x.fillText('☠', 4, 52); }), transparent: true, side: THREE.DoubleSide }), 0, DECK + 5.4, 1.32, g); return g; }
  // istasyonlar
  const wh = new THREE.Group(); wh.position.set(ST.wheel[0], DECK + 1.2, ST.wheel[1]); g.add(wh); add(new THREE.TorusGeometry(.55, .06, 8, 20), darkW, 0, 0, 0, wh); for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(.05, 1.3, .05), darkW, 0, 0, 0, wh).rotation.z = i * Math.PI / 4; add(new THREE.BoxGeometry(.3, 1.2, .3), darkW, 0, -.7, -.15, wh); g.userData.wheel = wh;
  add(new THREE.BoxGeometry(1.4, 1, 1), metal, ST.motor[0], DECK + .5, ST.motor[1], g); add(new THREE.CylinderGeometry(.12, .12, 1.4), metal, .45, DECK + 1.4, ST.motor[1] - .2, g); g.userData.mlamp = add(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }), -.4, DECK + 1.05, ST.motor[1] + .5, g);
  add(new THREE.CylinderGeometry(.35, .35, .8, 14).rotateZ(Math.PI / 2), metal, ST.anchor[0], DECK + .5, ST.anchor[1], g); g.userData.alamp = add(new THREE.CylinderGeometry(.22, .22, .12, 14), new THREE.MeshBasicMaterial({ color: 0xff3030 }), ST.anchor[0] + .7, DECK + .5, ST.anchor[1], g);
  add(new THREE.BoxGeometry(1, .9, 1), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: .5 }), ST.stove[0], DECK + .45, ST.stove[1], g); g.userData.fire = add(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a1a }), ST.stove[0], DECK + 1, ST.stove[1], g);
  const can = add(new THREE.CylinderGeometry(.22, .3, 1.6, 12).rotateZ(Math.PI / 2), metal, ST.cannon[0] + .2, DECK + .7, ST.cannon[1], g); if (!enemy) placeModel(g, 'pirate/cannon', { pos: [ST.cannon[0] + .3, DECK, ST.cannon[1]], rotY: Math.PI / 2, len: 2, onLoad: () => can.visible = false });
  const cr0 = add(new THREE.BoxGeometry(1, .8, .9), woodM, ST.crate[0], DECK + .4, ST.crate[1], g); if (!enemy) placeModel(g, 'pirate/crate', { pos: [ST.crate[0], DECK, ST.crate[1]], h: .9, onLoad: () => cr0.visible = false });
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.8, .08, .1), darkW, 0, DECK - .2 - i * .45, -HL - .05, g);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - .1, HL * 2 - .1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a8ad0, transparent: true, opacity: .6 })); wl.position.y = DECK - .3; g.add(wl); g.userData.waterL = wl;
  return g;
}
const shipG = shipMesh(); scene.add(shipG);
const holeMeshes = [];
// ===================== DURUM =====================
const SH = { x: 0, z: -2, yaw: Math.PI, sp: 0, steer: 0, throttle: 0, motor: false, anchor: true, water: 0, holes: [], hp: 1 };
const st = { gold: 0, upg: {}, items: [], enemies: [], eg: [], won: false, storm: 0 };
let nextId = 1;
const me = { onShip: true, L: new THREE.Vector3(.9, DECK, -2.6), W: new THREE.Vector3(), yaw: 0, pitch: -.1, vy: 0, hp: 100, food: 100, held: null, ground: true, down: 0 };
const input = new Input(canvas, [{ act: 'mouse', label: 'VUR', size: 80, right: 24, bottom: 120 }, { act: 'key_KeyE', label: 'E', size: 66, right: 116, bottom: 30 }, { act: 'jump', label: 'ZIPLA', size: 62, right: 24, bottom: 30 }, { act: 'key_KeyG', label: 'BIRAK', size: 56, right: 116, bottom: 106 }]);
let room = null; const isHost = () => !room || room.isHost; const send = m => room?.send(m);
function act(m) { if (isHost()) hostAct(m, room?.id); else send({ t: 'act', ...m }); }
const nid = () => (room?.id?.slice(-4) || 'h') + nextId++;

// ===================== EŞYA =====================
const itemMeshes = new Map();
function itemMesh(k) { const g = new THREE.Group(); const c = { tahta: [0x9a6a3a, [1, .12, .3]], gulle: [0x222222, 'ball'], muz: [0xffd34a, [.18, .18, .5]], pmuz: [0x9a5a1a, [.2, .2, .5]], bal: [0xd9a020, [.35, .4, .35]], mantar: [0xc83a6a, [.4, .3, .4]], altin: [0xffd34a, [.4, .4, .4]], sandik: [0x7a4a22, [1.1, .8, .8]], dev: [0xffd34a, [1.4, 1.1, 1]] }[k]; const m = c[1] === 'ball' ? new THREE.SphereGeometry(.25, 12, 10) : new THREE.BoxGeometry(...c[1]); add(m, new THREE.MeshStandardMaterial({ color: c[0], metalness: k === 'altin' || k === 'dev' ? .8 : 0, roughness: .5 }), 0, .2, 0, g); if (k === 'sandik' || k === 'dev') add(new THREE.BoxGeometry(c[1][0] + .05, .12, c[1][2] + .05), new THREE.MeshStandardMaterial({ color: 0xffd34a, metalness: .8 }), 0, .45, 0, g); return g; }
function itemWorld(it) { if (it.mode === 'ship') return shipG.localToWorld(new THREE.Vector3(it.x, DECK + .1, it.z)); if (it.mode === 'water') return new THREE.Vector3(it.x, Math.sin(performance.now() / 600 + it.x) * .2, it.z); return new THREE.Vector3(it.x, islandH(it.x, it.z) + .1, it.z); }
function syncItems() { const ids = new Set(st.items.filter(i => i.mode !== 'held').map(i => i.id)); for (const [id, m] of itemMeshes) if (!ids.has(id)) { scene.remove(m); itemMeshes.delete(id); } for (const it of st.items) { if (it.mode === 'held') continue; let m = itemMeshes.get(it.id); if (!m) { m = itemMesh(it.k); scene.add(m); itemMeshes.set(it.id, m); } m.position.copy(itemWorld(it)); if (it.mode === 'ship') m.rotation.y = SH.yaw; } }
function spawnLoot() {
  const add_ = (k, x, z, mode = 'world') => st.items.push({ id: nid(), k, x, z, mode });
  for (const s of ISL) {
    const ring = (n, r, k) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + hash(i, s.x), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; add_(k, x, z); } };
    if (s.tip === 'baslangic') { ring(4, 8, 'tahta'); ring(3, 10, 'gulle'); ring(3, 6, 'muz'); }
    if (s.tip === 'maymun') { ring(8, 10, 'muz'); ring(2, 14, 'sandik'); ring(3, 16, 'altin'); }
    if (s.tip === 'ari') { ring(4, 8, 'bal'); ring(2, 12, 'sandik'); ring(4, 14, 'tahta'); }
    if (s.tip === 'mantar') { ring(6, 10, 'mantar'); ring(3, 14, 'sandik'); ring(4, 6, 'gulle'); }
    if (s.tip === 'tuccar') { ring(4, 12, 'tahta'); ring(4, 12, 'gulle'); }
    if (s.tip === 'hazine') { add_('dev', s.x, s.z); ring(5, 12, 'altin'); ring(3, 16, 'sandik'); }
  }
  for (let i = 0; i < 3; i++) add_('tahta', -1.2 + i * .4, 5, 'ship'); add_('muz', -1, 2, 'ship'); add_('muz', -1.3, 2.3, 'ship');
}

// ===================== HOST =====================
function hostAct(m, from) {
  const it = st.items.find(i => i.id === m.id);
  if (m.a === 'pick' && it && it.mode !== 'held') { it.mode = 'held'; it.by = from; send({ t: 'got', id: it.id, to: from }); if (!room || from === room.id) gotItem(it); }
  else if (m.a === 'spawn') { const n = { id: nid(), k: m.k, mode: 'held', by: from }; st.items.push(n); send({ t: 'got', id: n.id, to: from }); if (!room || from === room.id) gotItem(n); }
  else if (m.a === 'drop' && it) Object.assign(it, { mode: m.mode, x: m.x, z: m.z, by: null });
  else if (m.a === 'use' && it) st.items = st.items.filter(i => i !== it);
  else if (m.a === 'cook' && it) { st.items = st.items.filter(i => i !== it); SH.cook = { t: 8 }; }
  else if (m.a === 'sell' && it) { st.gold += ITEMS[it.k].fiyat || 0; st.items = st.items.filter(i => i !== it); fx({ f: 'toast', s: `+${ITEMS[it.k].fiyat} altın` }); if (it.k === 'dev') { st.won = true; fx({ f: 'win' }); } }
  else if (m.a === 'ctl') { if (m.k === 'motor') SH.motor = !SH.motor; if (m.k === 'anchor') SH.anchor = !SH.anchor; if (m.k === 'steer') SH.steer = m.v; if (m.k === 'thr') SH.throttle = Math.max(-.3, Math.min(1, m.v)); }
  else if (m.a === 'gold') st.gold += m.v;
  else if (m.a === 'repair') { SH.holes = SH.holes.filter(h => h.id !== m.hid); st.tamir = (st.tamir || 0) + 1; }
  else if (m.a === 'fire') fireCannon();
  else if (m.a === 'hit') { const e = st.eg.find(e => e.id === m.id); if (e) { e.hp--; e.kx = m.kx; e.kz = m.kz; if (e.hp <= 0) { st.eg = st.eg.filter(x => x !== e); st.kovdu = (st.kovdu || 0) + 1; } } }
  else if (m.a === 'buy') { const u = UPG.find(u => u.id === m.k); if (u && !st.upg[u.id] && st.gold >= u.f) { st.gold -= u.f; st.upg[u.id] = 1; fx({ f: 'toast', s: u.ad + ' alındı!' }); } }
}
function fx(m) { const msg = { t: 'fx', ...m }; onFx(msg); send(msg); }
function onFx(m) { if (m.to && room && m.to !== room.id) return; if (m.f === 'bolt') boltFx = 1; if (m.f === 'toast') toast(m.s); if (m.f === 'hurt') hurt(m.d); if (m.f === 'win') win(); if (m.f === 'splash') splash(m.x, m.z); if (m.f === 'sink') { toast('🌊 GEMİ BATTI! Başlangıç adasına sürüklendiniz…'); me.onShip = true; me.L.set(0, DECK, 0); } }
let enemyT = 70, cannonCD = 0;
// ----- FIRTINA: dalgalar büyür, yıldırım gemiyi delebilir, rüzgâr gemiyi sürükler -----
let stormT = 200 + Math.random() * 100, stormOn = 0, boltT = 6;
function simStorm(dt) {
  stormT -= dt;
  if (stormT <= 0 && !stormOn) { stormOn = 60 + Math.random() * 40; stormT = 260 + Math.random() * 160; fx({ f: 'toast', s: '⛈ FIRTINA geliyor! Delikleri kapatmaya hazır olun, çapayı atmak iyi olabilir.' }); }
  if (stormOn > 0) stormOn -= dt;
  st.storm += ((stormOn > 0 ? 1 : 0) - st.storm) * Math.min(1, dt * .25);
  if (st.storm > .6) { boltT -= dt; if (boltT <= 0) { boltT = 5 + Math.random() * 7; const hit = Math.random() < .35; fx({ f: 'bolt', hit }); if (hit) { addHole(); fx({ f: 'toast', s: '⚡ Yıldırım gemiye düştü! Yeni delik!' }); } } }
  if (st.storm > .3 && !SH.anchor) { SH.x += Math.cos(SH.yaw) * st.storm * 1.2 * dt; SH.z -= Math.sin(SH.yaw) * st.storm * 1.2 * dt; }
}
function simHost(dt) {
  simStorm(dt);
  // gemi
  const maxSp = 9 * (st.upg.motor ? 1.4 : 1);
  const target = SH.motor && !SH.anchor ? SH.throttle * maxSp : 0;
  SH.sp += (target - SH.sp) * Math.min(1, dt * (SH.anchor ? 1.5 : .35));
  SH.yaw -= SH.steer * dt * .45 * Math.min(1, Math.abs(SH.sp) / 3 + .1);
  const nx = SH.x + Math.sin(SH.yaw) * SH.sp * dt, nz = SH.z + Math.cos(SH.yaw) * SH.sp * dt;
  const bow = [nx + Math.sin(SH.yaw) * HL, nz + Math.cos(SH.yaw) * HL];
  if (islandH(...bow) > -.8 || islandH(nx, nz) > -.8) { SH.sp *= -.2; if (Math.abs(SH.sp) > .5) { addHole(); fx({ f: 'toast', s: '💥 Karaya oturduk! Gövde delindi.' }); } } else { SH.x = nx; SH.z = nz; }
  // su
  SH.water = Math.min(1, Math.max(0, SH.water + dt * (SH.holes.length * .012 * (st.upg.govde ? .5 : 1) - (SH.holes.length ? 0 : .02))));
  if (SH.water >= 1) { SH.water = 0; SH.holes = []; SH.x = 0; SH.z = -2; SH.yaw = Math.PI; SH.sp = 0; SH.anchor = true; SH.motor = false; st.items = st.items.filter(i => i.mode !== 'ship'); fx({ f: 'sink' }); }
  if (SH.cook) { if (SH.motor) SH.cook.t -= dt; if (SH.cook.t <= 0) { SH.cook = null; st.items.push({ id: nid(), k: 'pmuz', x: ST.stove[0] + .7, z: ST.stove[1], mode: 'ship' }); fx({ f: 'toast', s: '🔥 Muz pişti!' }); } }
  // düşman gemileri
  enemyT -= dt; const away = !islOf(SH.x, SH.z) && Math.hypot(SH.x, SH.z - 30) > 60;
  if (enemyT <= 0 && away && st.enemies.length < 2) { enemyT = 90 + Math.random() * 60; const a = Math.random() * 6.28; st.enemies.push({ id: nid(), x: SH.x + Math.cos(a) * 80, z: SH.z + Math.sin(a) * 80, yaw: 0, hp: 3, cd: 5, board: 0 }); fx({ f: 'toast', s: '☠ Korsan gemisi yaklaşıyor! Topa gülle koy!' }); }
  for (const e of st.enemies) {
    const dx = SH.x - e.x, dz = SH.z - e.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz) + (d < 22 ? Math.PI / 2 : 0); let dd = want - e.yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); e.yaw += Math.max(-dt * .6, Math.min(dt * .6, dd));
    const sp = d > 20 ? 8 : 4; e.x += Math.sin(e.yaw) * sp * dt; e.z += Math.cos(e.yaw) * sp * dt;
    e.cd -= dt; if (d < 35 && e.cd <= 0) { e.cd = 7; if (Math.random() < .6) { addHole(); fx({ f: 'toast', s: '🎯 Zıpkın isabet etti! Delik var, tamir et!' }); } else fx({ f: 'splash', x: SH.x + (Math.random() - .5) * 10, z: SH.z + (Math.random() - .5) * 10 }); }
    if (d < 14 && e.board < 2 && Math.random() < dt * .15) { e.board++; st.eg.push({ id: nid(), x: (Math.random() - .5) * 3, z: HL - 1, hp: 3, cd: 1 }); fx({ f: 'toast', s: '🪓 Korsan cüce gemiye çıktı!' }); }
  }
  // gemideki düşman cüceler (gemi koordinatı)
  const crew = [...(room ? [...remotes.map.values()].filter(r => r.m.on).map(r => ({ id: r.m.id, x: r.m.lx, z: r.m.lz })) : []), ...(me.onShip ? [{ id: room?.id, x: me.L.x, z: me.L.z }] : [])];
  for (const g of st.eg) {
    if (g.kx) { g.x += g.kx * dt * 4; g.z += g.kz * dt * 4; g.kx *= .9; g.kz *= .9; if (Math.abs(g.kx) < .05) g.kx = 0; }
    if (Math.abs(g.x) > HW + .3 || Math.abs(g.z) > HL + .3) { g.hp = 0; fx({ f: 'splash', x: SH.x, z: SH.z }); continue; }
    const t = crew.sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]; if (!t) continue;
    const dx = t.x - g.x, dz = t.z - g.z, d = Math.hypot(dx, dz); if (d > 1.1) { g.x += dx / d * 2.4 * dt; g.z += dz / d * 2.4 * dt; } g.yaw = Math.atan2(dx, dz);
    g.cd -= dt; if (d < 1.4 && g.cd <= 0) { g.cd = 1.2; fx({ f: 'hurt', d: 12, to: t.id }); }
  }
  st.eg = st.eg.filter(g => g.hp > 0);
  st.batik = (st.batik || 0) + st.enemies.filter(e => e.hp <= 0).length; st.enemies = st.enemies.filter(e => e.hp > 0);
}
function addHole() { SH.holes.push({ id: nid(), x: (Math.random() - .5) * (HW * 1.6), z: (Math.random() - .5) * (HL * 1.6) }); }
function fireCannon() { { const cp = new THREE.Vector3(...ST.cannon.length ? [ST.cannon[0], DECK + 1, ST.cannon[1]] : [0, 0, 0]); shipG.localToWorld(cp); PFX.burst(cp.x, cp.y, cp.z, 'smoke', { n: 30, sp: 2.5 }); PFX.burst(cp.x, cp.y, cp.z, 'spark', { n: 20 }); } const side = new THREE.Vector3(Math.cos(SH.yaw), 0, -Math.sin(SH.yaw)); const p = new THREE.Vector3(SH.x, 0, SH.z).add(new THREE.Vector3(Math.sin(SH.yaw), 0, Math.cos(SH.yaw)).multiplyScalar(ST.cannon[1])); let hit = null; for (const e of st.enemies) { const to = new THREE.Vector3(e.x - p.x, 0, e.z - p.z), along = to.dot(side), perp = to.clone().sub(side.clone().multiplyScalar(along)).length(); if (along > 0 && along < 70 && perp < 6) hit = e; } fx({ f: 'shot' }); if (hit) { hit.hp -= st.upg.top ? 2 : 1; fx({ f: 'toast', s: hit.hp <= 0 ? '💥 Korsan gemisi battı! Ganimet suda yüzüyor.' : '💥 İsabet!' }); if (hit.hp <= 0) { st.items.push({ id: nid(), k: 'sandik', x: hit.x, z: hit.z, mode: 'water' }, { id: nid(), k: 'altin', x: hit.x + 2, z: hit.z, mode: 'water' }); } } else fx({ f: 'splash', x: p.x + side.x * 40, z: p.z + side.z * 40 }); }

// ===================== AĞ =====================
const remotes = new Remotes(scene, m => { const a = makeAvatar(m.c, m.n); addHat(a, 0xd02a2a); return a; });
function addHat(a, col) { add(new THREE.ConeGeometry(.36, .9, 14), new THREE.MeshStandardMaterial({ color: col }), 0, 2.15, 0, a); add(new THREE.SphereGeometry(.34, 12, 8, 0, 7, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2f2f2 }), 0, 1.25, .12, a).scale.set(1, 1.3, .8); }
room = createRoom('cuce-' + P.room, {
  onReady: h => { if (h) { load(); if (!st.items.length) spawnLoot(); } toast(h ? 'Kaptan sensin! Motoru çalıştır, çapayı kaldır.' : 'Mürettebata katıldın!'); },
  onJoin: id => room.sendTo(id, { t: 'snap', st, SH }),
  onLeave: id => { remotes.del(id); st.items.filter(i => i.by === id).forEach(i => { i.mode = 'ship'; i.x = 0; i.z = 0; }); },
  onMessage: (from, m) => {
    if (m.t === 'p') { if (isHost()) room.relay(from, m); remotes.upd(m); return; }
    if (m.t === 'act') { if (isHost()) hostAct(m, from); return; }
    if (m.t === 'fx') return onFx(m);
    if (m.t === 'got' && m.to === room.id) { const it = st.items.find(i => i.id === m.id); if (it) gotItem(it); return; }
    if (isHost()) return;
    if (m.t === 'snap' || m.t === 's') { Object.assign(st, m.st); Object.assign(SH, m.SH); }
  },
});
const SAVE = 'cuce-' + P.room;
function save() { if (!isHost()) return; try { localStorage.setItem(SAVE, JSON.stringify({ st: { ...st, enemies: [], eg: [] }, SH: { ...SH, sp: 0, holes: [], water: 0 } })); } catch {} }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s) { Object.assign(st, s.st); Object.assign(SH, s.SH); st.items.forEach(i => { if (i.mode === 'held') { i.mode = 'ship'; i.x = 0; i.z = 0; } }); } } catch {} }
addEventListener('beforeunload', save);

// ===================== OYUNCU =====================
const view = new THREE.Group(); camera.add(view);
const handM = new THREE.MeshStandardMaterial({ color: 0xf0c09a });
const paddle = new THREE.Group(); view.add(paddle); add(new THREE.CylinderGeometry(.03, .03, .8, 8), darkW, .35, -.35, -.5, paddle).rotation.x = 1.2; add(new THREE.BoxGeometry(.18, .04, .32), darkW, .35, -.18, -.85, paddle);
let heldMesh = null;
function gotItem(it) { me.held = it; if (heldMesh) view.remove(heldMesh); heldMesh = itemMesh(it.k); heldMesh.position.set(-.05, -.45, -.8); heldMesh.traverse(o => o.castShadow = false); view.add(heldMesh); $('held').textContent = `${ITEMS[it.k].ic} ${ITEMS[it.k].ad}` + (ITEMS[it.k].yemek ? ' (E: ye)' : '') + ' · G: bırak'; paddle.visible = false; }
function dropHeld(throwIt) {
  const it = me.held; if (!it) return; const w = camPos(), f = fwd(); const p = w.clone().addScaledVector(f, throwIt ? 4 : 1.2);
  let mode = 'world', x = p.x, z = p.z;
  if (me.onShip) { const l = shipG.worldToLocal(p.clone()); if (Math.abs(l.x) < HW && Math.abs(l.z) < HL) { mode = 'ship'; x = l.x; z = l.z; } else if (islandH(p.x, p.z) < 0) mode = 'water'; }
  else if (islandH(p.x, p.z) < 0) mode = 'water';
  act({ a: 'drop', id: it.id, mode, x, z }); clearHeld();
}
function clearHeld() { me.held = null; if (heldMesh) view.remove(heldMesh); heldMesh = null; $('held').textContent = '✋ Boş'; paddle.visible = true; }
const camPos = () => camera.getWorldPosition(new THREE.Vector3());
const fwd = () => camera.getWorldDirection(new THREE.Vector3());
function hurt(d) { me.hp -= d; flashRed(); if (me.hp <= 0) { me.hp = 100; me.food = 60; if (me.held) dropHeld(); me.onShip = true; me.L.set(0, DECK, -2); toast('😵 Bayıldın… gemide uyandın.'); } }
function flashRed() { document.body.style.boxShadow = 'inset 0 0 120px rgba(255,0,0,.6)'; setTimeout(() => document.body.style.boxShadow = '', 200); }
function win() { modal(`<div class="card"><h2>👑 DEV HAZİNE!</h2><p>Hazine Adası'nın dev sandığını Tüccar'a sattınız. Cüce korsan efsanesi oldunuz!</p><button id="mx">Denizlere devam</button></div>`); $('mx').onclick = closeM; }
let swingT = 0, atWheel = false;
function play(dt) {
  const l = input.takeLook(); me.yaw -= l.x * .0028; me.pitch = Math.max(-1.4, Math.min(1.4, me.pitch - l.y * .0025));
  if (atWheel) { const s = input.move.x; if (Math.abs(s - SH.steer) > .05) act({ a: 'ctl', k: 'steer', v: s }); if (input.move.y) act({ a: 'ctl', k: 'thr', v: SH.throttle + input.move.y * dt * .6 }); shipG.userData.wheel.rotation.z = -SH.steer * 1.5; if (input.took('key_KeyE')) { atWheel = false; act({ a: 'ctl', k: 'steer', v: 0 }); } }
  const sp = (me.held && ITEMS[me.held.k].agir ? 2.6 : 4.6) * (input.isHeld('run') ? 1.5 : 1), mv = atWheel ? { x: 0, y: 0 } : input.move;
  const fx_ = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), dx = (fx_ * mv.y - fz * mv.x) * sp * dt, dz = (fz * mv.y + fx_ * mv.x) * sp * dt;
  if (me.onShip) {
    const c = Math.cos(-SH.yaw), s = Math.sin(-SH.yaw), ldx = dx * c - dz * s, ldz = dx * s + dz * c; // dünya → gemi
    me.L.x += ldx; me.L.z += ldz;
    if (me.ground && input.took('jump')) { me.vy = 5.5; me.ground = false; }
    me.vy -= 15 * dt; me.L.y += me.vy * dt; if (me.L.y <= DECK) { me.L.y = DECK; me.vy = 0; me.ground = true; }
    const out = Math.abs(me.L.x) > HW - .3 || Math.abs(me.L.z) > HL - .3;
    if (out && me.L.y < DECK + .5) { me.L.x = Math.max(-HW + .3, Math.min(HW - .3, me.L.x)); me.L.z = Math.max(-HL + .3, Math.min(HL - .3, me.L.z)); }
    else if (out) { me.onShip = false; me.W.copy(shipG.localToWorld(me.L.clone())); toast(islandH(me.W.x, me.W.z) > 0 ? 'Adaya indin' : 'Denize atladın! Merdivenden (gemi kıçı) E ile çık'); }
    for (const [k, p] of Object.entries(ST)) if (k !== 'ladder') { const ddx = me.L.x - p[0], ddz = me.L.z - p[1], d = Math.hypot(ddx, ddz); if (d < .7 && d > 1e-3) { me.L.x = p[0] + ddx / d * .7; me.L.z = p[1] + ddz / d * .7; } }
    const w = shipG.localToWorld(me.L.clone()); camera.position.set(w.x, w.y + 1.2, w.z);
  } else {
    me.W.x += dx; me.W.z += dz; const g = islandH(me.W.x, me.W.z), swim = g < -.3;
    if (me.ground && input.took('jump') && !swim) { me.vy = 5.5; me.ground = false; }
    me.vy -= 15 * dt; me.W.y += me.vy * dt; const floor = swim ? -.9 : g; if (me.W.y <= floor) { me.W.y = floor; me.vy = 0; me.ground = true; }
    camera.position.set(me.W.x, me.W.y + 1.2 + (swim ? Math.sin(performance.now() / 500) * .1 : 0), me.W.z);
    const lad = shipG.localToWorld(new THREE.Vector3(ST.ladder[0], 0, ST.ladder[1] - .5)); if (Math.hypot(me.W.x - lad.x, me.W.z - lad.z) < 3.5) { hint('E · Gemiye tırman'); if (input.took('key_KeyE')) { me.onShip = true; me.L.set(0, DECK, -HL + 1); return; } }
    // ada tehlikeleri
    const isl = islOf(me.W.x, me.W.z);
    if (isl?.gas) for (const g2 of isl.gas) if (Math.hypot(me.W.x - g2.x, me.W.z - g2.z) < 3) { me.hp -= dt * 8; if (Math.random() < .02) toast('☠ Zehirli gaz!'); }
    if (isl?.tip === 'ari' && Math.hypot(me.W.x - (isl.x - 4), me.W.z - isl.z) < 9 && me.held?.k === 'bal') { me.hp -= dt * 5; if (Math.random() < .02) toast('🐝 Arılar balı geri istiyor!'); }
    if (isl?.tip === 'maymun' && Math.hypot(me.W.x - (isl.x + 6), me.W.z - isl.z) < 4 && !isl.calm) { if (me.held?.k === 'muz') { act({ a: 'use', id: me.held.id }); clearHeld(); isl.calm = true; toast('🦍 Goril muzu yedi ve uyudu.'); } else { me.W.x -= 3; hurt(15); toast('🦍 Goril seni fırlattı! Ona muz getir.'); } }
    if (isl?.tip === 'tuccar' && Math.hypot(me.W.x - isl.x, me.W.z - (isl.z - 3)) < 5) { hint(me.held && ITEMS[me.held.k].fiyat ? `E · ${ITEMS[me.held.k].ad} sat (${ITEMS[me.held.k].fiyat} altın)` : 'E · Tüccar dükkânı'); if (input.took('key_KeyE')) { if (me.held && ITEMS[me.held.k].fiyat) { act({ a: 'sell', id: me.held.id }); clearHeld(); } else shop(); } return; }
  }
  // açlık
  me.food = Math.max(0, me.food - dt * .5); if (me.food <= 0) me.hp -= dt * 2; if (me.hp <= 0) hurt(0);
  // vuruş
  swingT = Math.max(0, swingT - dt); paddle.rotation.x = swingT > 0 ? -Math.sin(swingT * 10) * .8 : 0;
  if (input.took('mouse_click') && !input.blocked) { if (me.held) dropHeld(true); else { swingT = .3; if (me.onShip) { const lf = shipG.worldToLocal(camPos().add(fwd().multiplyScalar(1.4))); const g = st.eg.find(e => Math.hypot(e.x - lf.x, e.z - lf.z) < 1.3); if (g) { const d = new THREE.Vector2(g.x - me.L.x, g.z - me.L.z).normalize(); act({ a: 'hit', id: g.id, kx: d.x, kz: d.y }); swoosh(); } } else hitCrab(); } }
  if (input.took('key_KeyG') && me.held) dropHeld(false);
  interact();
}
function interact() {
  if (atWheel) { hint(`A/D: dümen · W/S: gaz %${Math.round(SH.throttle * 100)} · E: bırak`); return; }
  let txt = '';
  if (me.onShip) {
    const near = (k, r = 1.3) => Math.hypot(me.L.x - ST[k][0], me.L.z - ST[k][1]) < r;
    const hole = SH.holes.find(h => Math.hypot(h.x - me.L.x, h.z - me.L.z) < 1.3);
    if (hole) { txt = me.held?.k === 'tahta' ? 'E basılı tut: deliği yamala' : 'Delik! Tahta getir (sandıktan al)'; if (me.held?.k === 'tahta' && (input.keys.has('KeyE') || input.held.key_KeyE)) { hole.rep = (hole.rep || 0) + 1 / 60 * (st.upg.tamir ? 2 : 1); if (hole.rep > 1.5) { act({ a: 'repair', hid: hole.id }); act({ a: 'use', id: me.held.id }); clearHeld(); toast('🔨 Delik kapandı'); } } }
    else if (near('wheel')) { txt = 'E · Dümene geç'; if (input.took('key_KeyE')) atWheel = true; }
    else if (near('motor')) { txt = `E · Motoru ${SH.motor ? 'kapat' : 'çalıştır'}`; if (input.took('key_KeyE')) act({ a: 'ctl', k: 'motor' }); }
    else if (near('anchor')) { txt = `E · Çapayı ${SH.anchor ? 'kaldır' : 'indir'}`; if (input.took('key_KeyE')) act({ a: 'ctl', k: 'anchor' }); }
    else if (near('stove')) { txt = me.held?.k === 'muz' ? `E · Muzu ocağa koy${SH.motor ? '' : ' (ateş için motor çalışmalı!)'}` : SH.cook ? `Pişiyor… ${Math.ceil(SH.cook.t)}` : 'Ocak (muz koy)'; if (input.took('key_KeyE') && me.held?.k === 'muz') { act({ a: 'cook', id: me.held.id }); clearHeld(); } }
    else if (near('cannon')) { txt = me.held?.k === 'gulle' ? 'E · Gülleyi topa koy ve ateşle!' : 'Top (gülle getir)'; if (input.took('key_KeyE') && me.held?.k === 'gulle') { act({ a: 'use', id: me.held.id }); clearHeld(); act({ a: 'fire' }); boom(); } }
    else if (near('crate')) { txt = 'E · Sandıktan tahta al'; if (input.took('key_KeyE') && !me.held) act({ a: 'spawn', k: 'tahta' }); }
  }
  if (!txt) { const cp = camPos(), f = fwd(); let best = null, bd = 2.2; for (const it of st.items) { if (it.mode === 'held') continue; const p = itemWorld(it), d = p.distanceTo(cp.clone().addScaledVector(f, 1)); if (d < bd) { bd = d; best = it; } } if (best && !me.held) { txt = `E · ${ITEMS[best.k].ic} ${ITEMS[best.k].ad} al`; if (input.took('key_KeyE')) act({ a: 'pick', id: best.id }); } else if (me.held && ITEMS[me.held.k].yemek) { txt = `E · ${ITEMS[me.held.k].ad} ye`; if (input.took('key_KeyE')) { me.food = Math.min(100, me.food + ITEMS[me.held.k].yemek); me.hp = Math.min(100, me.hp + 10); act({ a: 'use', id: me.held.id }); clearHeld(); toast('Ham ham!'); } } }
  hint(txt);
}

// ===================== GÖRSELLER =====================
const enemyMeshes = new Map(), egMeshes = new Map();
function syncWorld(dt) {
  const rk = 1 + st.storm * 4; shipG.position.set(SH.x, Math.sin(performance.now() / 900) * .15 * rk, SH.z); shipG.rotation.set(Math.sin(performance.now() / 1300) * .03 * rk, SH.yaw, Math.sin(performance.now() / 1100) * .04 * rk);
  shipG.userData.waterL.position.y = DECK - 1.6 + SH.water * 1.7; shipG.userData.waterL.visible = SH.water > .02;
  shipG.userData.mlamp.material.color.setHex(SH.motor ? 0x30ff60 : 0xff3030); shipG.userData.alamp.material.color.setHex(SH.anchor ? 0x30ff60 : 0xff3030); shipG.userData.fire.visible = !!SH.cook && SH.motor; if (!atWheel) shipG.userData.wheel.rotation.z = -SH.steer * 1.5;
  while (holeMeshes.length < SH.holes.length) { const h = add(new THREE.CircleGeometry(.35, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a1a2a }), 0, DECK + .08, 0, shipG); holeMeshes.push(h); }
  holeMeshes.forEach((h, i) => { const o = SH.holes[i]; h.visible = !!o; if (o) h.position.set(o.x, DECK + .08 + Math.sin(performance.now() / 150 + i) * .02, o.z); });
  for (const [id, m] of enemyMeshes) if (!st.enemies.find(e => e.id === id)) { scene.remove(m); enemyMeshes.delete(id); }
  for (const e of st.enemies) { let m = enemyMeshes.get(e.id); if (!m) { m = shipMesh(true); scene.add(m); enemyMeshes.set(e.id, m); } m.position.set(e.x, Math.sin(performance.now() / 800) * .2, e.z); m.rotation.y = e.yaw; }
  for (const [id, m] of egMeshes) if (!st.eg.find(e => e.id === id)) { shipG.remove(m); egMeshes.delete(id); }
  for (const g of st.eg) { let m = egMeshes.get(g.id); if (!m) { m = makeAvatar('#333333', '☠ Korsan'); addHat(m, 0x111111); m.scale.setScalar(.85); shipG.add(m); egMeshes.set(g.id, m); } m.position.lerp(new THREE.Vector3(g.x, DECK, g.z), .3); m.rotation.y = g.yaw || 0; m.animate(dt, 2, true); }
  for (const s of ISL) s.sign.lookAt(camera.position);
}
const splashes = [];
function splash(x, z) { PFX.burst(x, .5, z, 'splash', { n: 40 }); const m = add(new THREE.CylinderGeometry(.5, 1.5, 4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), x, 1, z); splashes.push({ m, t: 0 }); }
function boom() { tone(80, .4, 'sawtooth', .2); }
function swoosh() { tone(300, .1, 'triangle', .1); }

// ----- ADA CANAVARLARI: dev yengeçler (her oyuncu kendi adasındakileri görür) -----
const crabs = [], crabSpawned = new Set();
function crabMesh() { const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xc8401a, roughness: .6 }); const b = new THREE.Mesh(new THREE.SphereGeometry(.7, 14, 10), red); b.scale.set(1.3, .55, 1); b.position.y = .55; b.castShadow = true; g.add(b); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), red); c.scale.set(1, .6, 1.4); c.position.set(s * .9, .6, .55); g.add(c); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .7), red); l.position.set(s * .8, .25, -.3 + k * .3); l.rotation.z = s * .9; g.add(l); } const e = new THREE.Mesh(new THREE.SphereGeometry(.08), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(s * .2, .95, .5); g.add(e); } scene.add(g); return g; }
function crabTick(dt) {
  if (!me.onShip) { const isl = islOf(me.W.x, me.W.z); if (isl && islandH(me.W.x, me.W.z) > 0 && !crabSpawned.has(isl.ad)) { crabSpawned.add(isl.ad); const n = isl.tip === 'hazine' ? 4 : 2; for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, d = isl.r * .4; const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d; crabs.push({ m: crabMesh(), x, z, hp: isl.tip === 'hazine' ? 5 : 3, cd: 0, isl }); } toast('🦀 Adada dev yengeçler var! Tıklayarak vur.'); } }
  for (const c of crabs) { if (c.hp <= 0) continue; const dx = me.W.x - c.x, dz = me.W.z - c.z, d = Math.hypot(dx, dz); c.cd -= dt; if (!me.onShip && d < 16 && islandH(c.x + dx / d * .1, c.z + dz / d * .1) > -.2) { c.x += dx / d * 2.6 * dt; c.z += dz / d * 2.6 * dt; } if (!me.onShip && d < 1.4 && c.cd <= 0) { c.cd = 1.1; hurt(9); } c.m.position.set(c.x, Math.max(-.5, islandH(c.x, c.z)), c.z); c.m.rotation.y = Math.atan2(dx, dz); c.m.children[1].rotation.x = c.m.children[2].rotation.x = Math.sin(performance.now() / 120) * .4; }
}
function hitCrab() { const f = camPos().add(fwd().multiplyScalar(1.4)); const c = crabs.find(c => c.hp > 0 && Math.hypot(c.x - f.x, c.z - f.z) < 1.7); if (!c) return; c.hp--; swoosh(); const d = new THREE.Vector2(c.x - me.W.x, c.z - me.W.z).normalize(); c.x += d.x * 1.5; c.z += d.y * 1.5; PFX.burst(c.x, 1, c.z, 'chips', { color: 0xc8401a, n: 8 }); if (c.hp <= 0) { scene.remove(c.m); const v = c.isl.tip === 'hazine' ? 40 : 15; act({ a: 'gold', v }); ME_yengec++; toast(`🦀 Yengeç yenildi! +${v} altın`); } }
let ME_yengec = 0;

// ----- fırtına görselleri -----
let boltFx = 0; const fogC0 = new THREE.Color(0xa8d8f0), fogC1 = new THREE.Color(0x3a4450);
const RN = 1200, rainPos = new Float32Array(RN * 3); for (let i = 0; i < RN; i++) rainPos.set([(Math.random() - .5) * 40, Math.random() * 25, (Math.random() - .5) * 40], i * 3);
const rain = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rainPos, 3)), new THREE.PointsMaterial({ color: 0xbcd0e0, size: .08, transparent: true, opacity: 0, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
function stormVis(dt) {
  const s = st.storm; seaU.amp.value = 1 + s * 2.2;
  scene.fog.color.copy(fogC0).lerp(fogC1, s); scene.fog.far = 420 - s * 300; scene.fog.near = 90 - s * 70; sky.visible = s < .5; scene.background = scene.fog.color;
  boltFx = Math.max(0, boltFx - dt * 3); hemi.intensity = 1 - s * .55 + boltFx * 3; sun.intensity = 2.2 * (1 - s * .8) + boltFx * 4;
  if (boltFx > .95) { thunder(); }
  rain.material.opacity = s * .7; rain.visible = s > .02;
  if (rain.visible) { rain.position.set(camera.position.x, camera.position.y - 8, camera.position.z); for (let i = 0; i < RN; i++) { rainPos[i * 3 + 1] -= dt * 22; rainPos[i * 3] -= dt * 4; if (rainPos[i * 3 + 1] < 0) { rainPos[i * 3 + 1] = 25; rainPos[i * 3] = (Math.random() - .5) * 40; } } rain.geometry.attributes.position.needsUpdate = true; }
}
function thunder() { try { const A = window.__thAC = window.__thAC || new AudioContext(), n = A.createBufferSource(), b = A.createBuffer(1, A.sampleRate * 1.5, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 4); n.buffer = b; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; const g = A.createGain(); g.gain.value = .5; n.connect(f).connect(g).connect(A.destination); n.start(); } catch {} }

// ===================== UI =====================
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); }
let lh = ''; function hint(s) { if (s === lh) return; lh = s; $('prompt').textContent = s; $('prompt').classList.toggle('on', !!s); }
function modal(h) { $('mbody').innerHTML = h; $('modal').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); }
function closeM() { $('modal').classList.add('hidden'); input.blocked = false; if (!touch) canvas.requestPointerLock?.(); }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeM(); });
function shop() { modal(`<div class="card"><h2>⚓ TÜCCAR</h2><p>Altın: <b>${st.gold}</b> · Ganimeti elinde getir, E ile sat.</p>${UPG.map(u => `<div class="shopit"><span><b>${u.ad}</b><small>${u.acik}</small></span><button data-u="${u.id}" ${st.upg[u.id] || st.gold < u.f ? 'disabled' : ''}>${st.upg[u.id] ? 'Var' : u.f + ' 💰'}</button></div>`).join('')}<button id="mx" style="margin-top:12px;width:100%">Kapat</button></div>`); $('mbody').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { act({ a: 'buy', k: b.dataset.u }); setTimeout(shop, 150); }); $('mx').onclick = closeM; }
function showMap() {
  const c = document.createElement('canvas'); c.width = c.height = 560; c.id = 'mapc'; const x = c.getContext('2d');
  x.fillStyle = '#e8d6a8'; x.fillRect(0, 0, 560, 560); for (let i = 0; i < 800; i++) { x.fillStyle = `rgba(120,80,40,${hash(i, 1) * .08})`; x.fillRect(hash(i, 2) * 560, hash(i, 3) * 560, 4, 4); }
  const m = (wx, wz) => [280 + wx * .9, 280 + wz * .9];
  for (const s of ISL) { if (s.tip === 'hazine' && !st.upg.pusula) { const [a, b] = m(s.x, s.z); x.fillStyle = '#a02020'; x.font = '900 34px serif'; x.fillText('?', a - 8, b + 10); continue; } const [a, b] = m(s.x, s.z); x.fillStyle = '#7a9a5a'; x.beginPath(); x.arc(a, b, s.r * .9, 0, 7); x.fill(); x.strokeStyle = '#5a3a1a'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#3a2412'; x.font = '700 14px serif'; x.textAlign = 'center'; x.fillText(s.ad, a, b - s.r * .9 - 6); if (s.tip === 'hazine') { x.fillStyle = '#c02020'; x.font = '900 28px serif'; x.fillText('✕', a, b + 10); } }
  const [a, b] = m(SH.x, SH.z); x.save(); x.translate(a, b); x.rotate(-SH.yaw); x.fillStyle = '#6a2a0a'; x.beginPath(); x.moveTo(0, 10); x.lineTo(-5, -7); x.lineTo(5, -7); x.fill(); x.restore();
  for (const e of st.enemies) { const [p, q] = m(e.x, e.z); x.fillStyle = '#111'; x.fillText('☠', p, q); }
  modal(''); $('mbody').append(c); c.onclick = closeM;
}
$('bmap').onclick = showMap;
$('blobby').onclick = () => { save(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'cuceler' }), 400); };
function hud() {
  $('gold').textContent = st.gold; $('room').textContent = ` · Oda ${P.room} · ${remotes.size + 1} cüce`;
  $('hp').firstChild.style.width = me.hp + '%'; $('food').firstChild.style.width = me.food + '%'; $('water').firstChild.style.width = SH.water * 100 + '%';
  $('ship').innerHTML = `⚙ Motor: <b>${SH.motor ? 'AÇIK' : 'kapalı'}</b> · ⚓ Çapa: <b>${SH.anchor ? 'aşağıda' : 'yukarıda'}</b> · 💨 Gaz %${Math.round(SH.throttle * 100)} · 🕳 ${SH.holes.length} delik`;
}
let AC; function tone(f, d, type = 'sine', v = .1) { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d); } catch {} }
canvas.addEventListener('mousedown', e => { if (e.button === 0 && (input.locked || touch)) input.pressed.mouse_click = true; });

// ===================== DÖNGÜ =====================
const PFX = new Particles(scene);
const gfx = makeGfx(renderer, scene, camera, { env: .35, bloom: [.25, .4, .95], grade: { sat: 1.18, warm: .03 } });
const clock = new THREE.Clock(); let sendT = 0, hostT = 0, hudT = 0, saveT = 10;
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  input.update(); if (touch && input.took('mouse')) input.pressed.mouse_click = true;
  if (input.took('key_KeyM')) showMap();
  if (!input.blocked) play(dt); else input.takeLook();
  input.took('mouse_click');
  camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
  if (isHost()) { simHost(dt); hostT -= dt; if (hostT <= 0) { hostT = .15; send({ t: 's', st, SH }); } saveT -= dt; if (saveT <= 0) { saveT = 10; save(); } }
  sendT -= dt; if (sendT <= 0 && room) { sendT = 1 / 12; const w = camPos(); send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +w.x.toFixed(2), y: +(w.y - 1.2).toFixed(2), z: +w.z.toFixed(2), r: +(me.yaw + Math.PI).toFixed(2), a: swingT > 0 ? 1 : 0, on: me.onShip, lx: +me.L.x.toFixed(2), lz: +me.L.z.toFixed(2) }); }
  syncWorld(dt); syncItems(); remotes.tick(dt);
  for (const s of splashes) { s.t += dt; s.m.scale.y = 1 + s.t * 2; s.m.material.opacity = Math.max(0, .8 - s.t); if (s.t > 1) scene.remove(s.m); }
  stormVis(dt); crabTick(dt);
  seaU.t.value += dt; sea.position.x = Math.round(camera.position.x / 20) * 20; sea.position.z = Math.round(camera.position.z / 20) * 20;
  sun.position.set(camera.position.x + 30, 60, camera.position.z + 20); sun.target.position.copy(camera.position);
  hudT -= dt; if (hudT <= 0) { hudT = .2; hud(); }
  gfx.render();
}
setTimeout(() => $('flash').classList.remove('on'), 300);
loop();
window.DBG = { storm: () => { stormT = 0; },  SH, st, me, act, get room() { return room; } };

// ===================== %100 LİSTESİ =====================
const nearIsl = t => ISL.some(s => (t ? s.tip === t : true) && Math.hypot(SH.x - s.x, SH.z - s.z) < s.r + 25);
setupKit({ game: 'cuceler', ad: 'Korsan Cüceler', P, amac: 'Gemiyi birlikte yönetin, adaları gezin, korsanları batırın ve Hazine Adası’ndaki dev hazineyi alın.',
  ipuclari: ['Dümen, motor ve çapa ayrı yerlerde: biri sürerken biri motoru, biri delikleri idare etsin.', 'Sandıktan tahta al, deliğin üstünde E ile kapat.', 'Muzu ocakta pişir (motor çalışmalı), aç kalma.', 'M: harita. Tüccardan yükseltme al.'],
  ctx: () => `altın ${st.gold} · delik ${SH.holes.length} · su %${Math.round(SH.water * 100)} · fırtına ${st.storm.toFixed(1)}`,
  goals: [
    { id: 'yelken', ad: 'Çapayı kaldır ve yola çık', ok: () => !SH.anchor && Math.abs(SH.sp) > 2 },
    { id: 'tamir', ad: 'İlk deliği tamir et', ok: () => (st.tamir || 0) > 0 },
    { id: 'ada1', ad: 'Bir adaya ulaş', ok: () => ISL.filter(s => s.tip !== 'hazine').some(s => Math.hypot(SH.x - s.x, SH.z - s.z) < s.r + 25 && Math.hypot(s.x, s.z) > 60) },
    { id: 'altin100', ad: '100 altın kazan', ok: () => st.gold >= 100 },
    { id: 'altin1k', ad: '1000 altın kazan', ok: () => st.gold >= 1000 },
    { id: 'upg1', ad: 'İlk yükseltmeyi al', ok: () => Object.keys(st.upg).length >= 1 },
    { id: 'upgAll', ad: 'Bütün yükseltmeleri al', ok: () => UPG.every(u => st.upg[u.id]) },
    { id: 'kovdu', ad: 'Gemiye çıkan korsanı kov', ok: () => (st.kovdu || 0) >= 1 },
    { id: 'batir1', ad: 'Bir korsan gemisi batır', ok: () => (st.batik || 0) >= 1 },
    { id: 'batir5', ad: '5 korsan gemisi batır', ok: () => (st.batik || 0) >= 5 },
    { id: 'firtina', ad: 'Fırtınaya yakalan', ok: () => st.storm > .8 },
    { id: 'pusula', ad: 'Altın Pusulayı al', ok: () => !!st.upg.pusula },
    { id: 'hazine', ad: 'Hazine Adası’na ulaş', ok: () => nearIsl('hazine') },
    { id: 'yengec', ad: 'Dev yengeç yen', ok: () => ME_yengec > 0 }, { id: 'yengec5', ad: '5 dev yengeç yen', ok: () => ME_yengec >= 5 },
    { id: 'kazan', ad: 'Dev hazineyi al', ok: () => !!st.won },
  ] });
