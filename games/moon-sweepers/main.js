import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Input, TPController } from '../../shared/input.js';
import { makeAvatar, nameTag } from '../../shared/avatar.js';
import { createRoom, Remotes, params, qs } from '../../shared/net.js';

// ================= AYARLAR (dengeyi buradan değiştir) =================
const S = 160, N = 512, PX = N / S;           // dünya boyu, toz dokusu çözünürlüğü
const PAY = 0.03;                              // temizlenen piksel başına para
const BASE_R = 9;                              // üs alanı (baştan temiz)
const TOOLS = [
  { ad: 'Diş Fırçası', ic: '🪥', r: 0.45, reach: 0.8, fiyat: 0 },
  { ad: 'El Fırçası', ic: '🧹', r: 1.0, reach: 1.0, fiyat: 60 },
  { ad: 'Süpürge', ic: '🧹', r: 1.8, reach: 1.6, fiyat: 450 },
  { ad: 'Elektrikli Süpürge', ic: '🌀', r: 2.8, reach: 1.8, fiyat: 1800 },
  { ad: 'Ay Aracı', ic: '🚙', r: 4.6, reach: 2.6, fiyat: 9000, arac: true },
];
const cost = {
  hiz: l => Math.round(90 * 1.9 ** l), deger: l => Math.round(200 * 2.25 ** l), robot: n => Math.round(700 * 1.85 ** n),
};
const MAX = { hiz: 10, deger: 15, robot: 12 };
// =====================================================================

const P = params(); if (!P.name) P.name = 'Astronot' + (Math.random() * 99 | 0);
const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer:coarse)').matches;

// ---------- Renderer ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000004);
{ const pm = new THREE.PMREMGenerator(renderer); import('three/addons/environments/RoomEnvironment.js').then(m => { scene.environment = pm.fromScene(new m.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }); }
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 3000);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.5, 0.9));
composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
const glow = (c, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

// ---------- Gürültü + arazi ----------
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const CR = []; for (let i = 0; i < 26; i++) { const r = 3 + rnd() * 9, a = rnd() * 6.28, d = 16 + rnd() * 60; CR.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r, d: r * 0.22 }); }
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function heightAt(x, z) {
  let h = vnoise(x * 0.025, z * 0.025) * 2.4 + vnoise(x * 0.08, z * 0.08) * 0.5 + vnoise(x * 0.3, z * 0.3) * 0.08;
  for (const c of CR) {
    const d = Math.hypot(x - c.x, z - c.z) / c.r;
    if (d < 1.8) h += (d < 1 ? (d * d - 1) * c.d : 0) + c.d * 0.45 * Math.exp(-(((d - 1) / 0.28) ** 2));
  }
  const r0 = Math.hypot(x, z); h *= ss(BASE_R - 2, BASE_R + 8, r0);
  const e = Math.max(Math.abs(x), Math.abs(z)) - S / 2;
  if (e > 0) h += e * 0.12 + vnoise(x * 0.012, z * 0.012) * Math.min(e, 120) * 0.35;
  return h;
}

// ---------- Toz verisi (her istemcide aynı) ----------
const dirt = new Uint8Array(N * N).fill(255);
let total = 0;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const wx = (x + 0.5) / PX - S / 2, wz = (y + 0.5) / PX - S / 2;
  if (Math.hypot(wx, wz) < BASE_R) dirt[y * N + x] = 0; else total += 255;
}
const dustTex = new THREE.DataTexture(dirt, N, N, THREE.RedFormat, THREE.UnsignedByteType);
dustTex.magFilter = THREE.LinearFilter; dustTex.minFilter = THREE.LinearFilter; dustTex.needsUpdate = true;
let remain = total, texDirty = false;
function brush(wx, wz, r) {
  const cx = (wx + S / 2) * PX, cy = (wz + S / 2) * PX, R = Math.max(1.1, r * PX), Ri = R * 0.55;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(N - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(N - 1, Math.ceil(cy + R));
  let rem = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > R) continue;
    const f = d < Ri ? 1 : 1 - (d - Ri) / (R - Ri), i = y * N + x, tgt = Math.max(255 * (1 - f) | 0, dirt[i] - 110);
    if (dirt[i] > tgt) { rem += dirt[i] - tgt; dirt[i] = tgt; }
  }
  if (rem) { texDirty = true; remain -= rem; }
  return rem;
}
function rle(a) { const o = []; let i = 0; while (i < a.length) { const v = a[i]; let n = 1; while (i + n < a.length && a[i + n] === v && n < 65535) n++; o.push(v, n >> 8, n & 255); i += n; } return new Uint8Array(o); }
function unrle(b) { let j = 0; for (let i = 0; i < b.length; i += 3) { const v = b[i], n = (b[i + 1] << 8) | b[i + 2]; dirt.fill(v, j, j + n); j += n; } recount(); texDirty = true; }
function recount() { let s = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const wx = (x + 0.5) / PX - S / 2, wz = (y + 0.5) / PX - S / 2; if (Math.hypot(wx, wz) >= BASE_R) s += dirt[y * N + x]; } remain = s; }
const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const asU8 = d => d instanceof Uint8Array ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);

// ---------- Gökyüzü ----------
{
  const n = 4000, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - u * u); p.set([r * Math.cos(a) * 1500, Math.abs(u) * 1500 * (u > -0.1 ? 1 : 0.2), r * Math.sin(a) * 1500], i * 3); const b = 0.5 + rnd() * 0.5; c.set([b, b, b * (0.9 + rnd() * 0.2)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, toneMapped: false })));
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const earthTex = canvasTex(1024, 512, (x, w, h) => {
  x.fillStyle = '#1b4fa8'; x.fillRect(0, 0, w, h); const im = x.getImageData(0, 0, w, h), d = im.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const lat = Math.abs(j / h - 0.5) * 2, n = vnoise(i * 0.012, j * 0.012) + vnoise(i * 0.04, j * 0.04) * 0.4, k = (j * w + i) * 4;
    if (lat > 0.85) { d[k] = d[k + 1] = d[k + 2] = 240; continue; }
    if (n > 0.18) { const t = n > 0.45; d[k] = t ? 150 : 60 + lat * 60; d[k + 1] = t ? 120 : 130; d[k + 2] = t ? 80 : 60; }
    else { d[k] = 20; d[k + 1] = 70 + n * 40; d[k + 2] = 160 + n * 60; }
    const cl = vnoise(i * 0.02 + 50, j * 0.05); if (cl > 0.35) { const a = Math.min(1, (cl - 0.35) * 3); d[k] += (250 - d[k]) * a; d[k + 1] += (250 - d[k + 1]) * a; d[k + 2] += (255 - d[k + 2]) * a; }
  }
  x.putImageData(im, 0, 0);
});
const earth = add(new THREE.SphereGeometry(70, 64, 32), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.7, emissive: 0x0a1630 }), -600, 330, -900);
earth.castShadow = earth.receiveShadow = false;
add(new THREE.SphereGeometry(73, 64, 32), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.18, side: THREE.BackSide, blending: THREE.AdditiveBlending }), -600, 330, -900).castShadow = false;
const sunDir = new THREE.Vector3(0.6, 0.55, 0.35).normalize();
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.15, '#fff8e0'); g.addColorStop(0.4, 'rgba(255,230,180,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
sunSprite.position.copy(sunDir).multiplyScalar(1400); sunSprite.scale.setScalar(260); scene.add(sunSprite);

// ---------- Işık ----------
scene.add(new THREE.HemisphereLight(0x8aa0ff, 0x2a2622, 0.35));
const sun = new THREE.DirectionalLight(0xfff6ea, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 160 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- Arazi ----------
const regolith = canvasTex(512, 512, (x, w, h) => {
  const im = x.createImageData(w, h), d = im.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const n = vnoise(i * 0.05, j * 0.05) * 0.5 + vnoise(i * 0.2, j * 0.2) * 0.3 + (hash(i, j) - 0.5) * 0.5, v = 150 + n * 55, k = (j * w + i) * 4;
    d[k] = v; d[k + 1] = v; d[k + 2] = v * 1.02; d[k + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  for (let c = 0; c < 70; c++) { const cx = hash(c, 1) * w, cy = hash(c, 2) * h, r = 2 + hash(c, 3) * 14; const g = x.createRadialGradient(cx, cy, r * 0.3, cx, cy, r); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(0.8, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
});
regolith.wrapS = regolith.wrapT = THREE.RepeatWrapping; regolith.repeat.set(26, 26); regolith.anisotropy = 8;
function terrainGeo(size, seg, cx = 0) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); return g;
}
const terMat = new THREE.MeshStandardMaterial({ map: regolith, bumpMap: regolith, bumpScale: 1.5, roughness: 0.95, metalness: 0 });
terMat.onBeforeCompile = sh => {
  sh.uniforms.dustMap = { value: dustTex };
  sh.vertexShader = 'varying vec2 vDU;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vDU = (modelMatrix*vec4(transformed,1.)).xz/${S}.0+0.5;`);
  sh.fragmentShader = 'uniform sampler2D dustMap; varying vec2 vDU;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      float dm = texture2D(dustMap, vDU).r; float lum = diffuseColor.r;
      vec3 dustC = vec3(.34,.31,.28)*(.7+lum*.6);
      vec3 cleanC = vec3(.93,.94,.97)*(.85+lum*.25);
      diffuseColor.rgb = mix(cleanC, dustC, dm);`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(0.32, 0.97, dm);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.05,.06,.08)*(1.-dm);`);
};
const ter = add(terrainGeo(S, 256), terMat); ter.castShadow = false;
const outMat = new THREE.MeshStandardMaterial({ map: regolith, color: 0x6a645c, roughness: 1 });
outMat.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader = 'varying vec3 vWP;\n' + sh.fragmentShader.replace('void main() {', `void main() { if(abs(vWP.x)<${S / 2 - 0.3} && abs(vWP.z)<${S / 2 - 0.3}) discard;`);
};
const outer = add(terrainGeo(1400, 180), outMat); outer.castShadow = false; outer.position.y = -0.03;
// sınır işaretleri
for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
  const px = x * (S / 2 - 1), pz = z * (S / 2 - 1), y = heightAt(px, pz);
  add(new THREE.CylinderGeometry(0.12, 0.12, 4, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd }), px, y + 2, pz);
  add(new THREE.SphereGeometry(0.3, 12, 8), glow('#ff5040', 3), px, y + 4.2, pz);
}
// kayalar
{
  const rg = new THREE.DodecahedronGeometry(1, 1); const pp = rg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const k = 0.75 + hash(pp.getX(i) * 9, pp.getY(i) * 7 + pp.getZ(i)) * 0.5; pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k * 0.7, pp.getZ(i) * k); }
  rg.computeVertexNormals();
  const im = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: 0x8a847c, roughness: 0.95, flatShading: true }), 220); im.castShadow = im.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 220; i++) {
    let x, z; do { x = (rnd() - 0.5) * 600; z = (rnd() - 0.5) * 600; } while (Math.abs(x) < S / 2 + 4 && Math.abs(z) < S / 2 + 4);
    const s = 0.6 + rnd() ** 3 * 7; q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3));
    m.compose(new THREE.Vector3(x, heightAt(x, z) + s * 0.2, z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m);
  }
  scene.add(im);
}

// ---------- Ay üssü ----------
const white = new THREE.MeshStandardMaterial({ color: 0xeef0f4, roughness: 0.45, metalness: 0.1 });
const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: 0.3, metalness: 0.8 });
const gold = new THREE.MeshStandardMaterial({ color: 0xd9a63a, roughness: 0.25, metalness: 1 });
{
  const pad = add(new THREE.CylinderGeometry(BASE_R - 0.5, BASE_R, 0.25, 64), new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.6 }), 0, 0.1, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; add(new THREE.SphereGeometry(0.12, 8, 6), glow(i % 2 ? '#7fd4ff' : '#ffffff', 3), Math.cos(a) * (BASE_R - 0.8), 0.3, Math.sin(a) * (BASE_R - 0.8)); }
  const dome = add(new THREE.SphereGeometry(3.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white, -2.5, 0.2, -3.5);
  add(new THREE.TorusGeometry(3.6, 0.15, 8, 48), metal, -2.5, 0.25, -3.5).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(1.6, 2.2, 1.4), white, -2.5, 1.2, -0.2);
  add(new THREE.PlaneGeometry(1.0, 1.8), glow('#ffcf7a', 1.6), -2.5, 1.1, 0.51);
  const mod = add(new THREE.CylinderGeometry(1.5, 1.5, 5, 24), white, 3.2, 1.6, -4); mod.rotation.z = Math.PI / 2;
  for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(0.4, 0.3, 0.1), glow('#9fe6ff', 2), 3.2 + i * 1.4, 2.2, -2.5);
  // güneş paneli
  for (const [x, z] of [[6.5, 2.5], [6.5, -1]]) {
    add(new THREE.CylinderGeometry(0.08, 0.08, 2, 8), metal, x, 1.2, z);
    const pn = add(new THREE.BoxGeometry(3, 0.06, 1.8), new THREE.MeshStandardMaterial({ color: 0x1a2c6e, roughness: 0.2, metalness: 0.7 }), x, 2.2, z); pn.rotation.z = 0.5;
  }
  // anten
  add(new THREE.CylinderGeometry(0.1, 0.12, 4, 8), metal, -6.5, 2.2, -1);
  const dish = add(new THREE.SphereGeometry(1.2, 24, 8, 0, Math.PI * 2, 0, 1.0), white, -6.5, 4.3, -1); dish.rotation.x = -0.8; dish.material = dish.material.clone(); dish.material.side = THREE.DoubleSide;
  add(new THREE.SphereGeometry(0.12, 8, 6), glow('#ff5040', 3), -6.5, 4.4, -1);
  // iniş modülü
  const lg = new THREE.Group(); lg.position.set(4.5, 0.2, 4.5); scene.add(lg);
  add(new THREE.CylinderGeometry(1.3, 1.5, 1.4, 8), gold, 0, 1.7, 0, lg); add(new THREE.CylinderGeometry(0.9, 1.2, 1.0, 8), white, 0, 2.9, 0, lg);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, l = add(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), metal, Math.cos(a) * 1.5, 0.9, Math.sin(a) * 1.5, lg); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12), metal, Math.cos(a) * 2, 0.03, Math.sin(a) * 2, lg); }
  // bayrak
  add(new THREE.CylinderGeometry(0.04, 0.04, 3, 6), metal, 0.5, 1.6, -7);
  add(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTex(256, 160, (x, w, h) => { x.fillStyle = '#2a3cff'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '800 34px system-ui'; x.textAlign = 'center'; x.fillText('AY', w / 2, 62); x.fillText('SÜPÜRÜCÜLERİ', w / 2, 110); x.fillText('🧹', w / 2, 150); }) }), 1.32, 2.6, -7);
}
// mağaza terminali
const SHOP_POS = new THREE.Vector3(2.5, 0, 2.5);
{
  const g = new THREE.Group(); g.position.copy(SHOP_POS); g.rotation.y = -0.8; scene.add(g);
  add(new THREE.BoxGeometry(1.2, 1.6, 0.6), white, 0, 0.9, 0, g);
  const sc = add(new THREE.PlaneGeometry(1.0, 0.7), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(256, 180, (x, w, h) => { x.fillStyle = '#0b1a3a'; x.fillRect(0, 0, w, h); x.fillStyle = '#7fd4ff'; x.font = '800 44px system-ui'; x.textAlign = 'center'; x.fillText('🛒', w / 2, 80); x.font = '800 34px system-ui'; x.fillText('MAĞAZA', w / 2, 140); }) }), 0, 1.35, 0.31, g); sc.castShadow = false;
  const tag = nameTag('🛒 Mağaza', '#ffe08a'); tag.position.set(0, 2.5, 0); g.add(tag);
}

// ---------- Aletler ----------
function toolMesh(i) {
  const g = new THREE.Group();
  if (i === 0) { add(new THREE.BoxGeometry(0.05, 0.42, 0.06), new THREE.MeshStandardMaterial({ color: 0x3db8ff, roughness: .3 }), 0, -0.15, 0.05, g); add(new THREE.BoxGeometry(0.06, 0.1, 0.08), white, 0, -0.38, 0.1, g); }
  else if (i === 1) { add(new THREE.BoxGeometry(0.06, 0.4, 0.06), new THREE.MeshStandardMaterial({ color: 0xb5651d }), 0, -0.15, 0, g); add(new THREE.BoxGeometry(0.35, 0.2, 0.12), new THREE.MeshStandardMaterial({ color: 0xe8c06a, roughness: 1 }), 0, -0.45, 0, g); }
  else if (i === 2) { const s = add(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 8), new THREE.MeshStandardMaterial({ color: 0xb5651d }), 0, -0.5, 0.4, g); s.rotation.x = 0.6; add(new THREE.BoxGeometry(0.8, 0.25, 0.25), new THREE.MeshStandardMaterial({ color: 0xe8c06a, roughness: 1 }), 0, -1.25, 0.95, g); }
  else if (i === 3) { const s = add(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), metal, 0, -0.5, 0.35, g); s.rotation.x = 0.6; add(new THREE.BoxGeometry(0.9, 0.12, 0.35), new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: .4 }), 0, -1.15, 0.85, g); add(new THREE.BoxGeometry(0.85, 0.03, 0.05), glow('#7fd4ff', 3), 0, -1.2, 1.03, g); }
  return g;
}
function roverMesh() {
  const g = new THREE.Group();
  add(new THREE.BoxGeometry(2.2, 0.35, 3.2), white, 0, 0.75, 0, g);
  add(new THREE.BoxGeometry(2.0, 0.12, 1.0), gold, 0, 0.98, -1.0, g);
  add(new THREE.BoxGeometry(0.7, 0.5, 0.7), new THREE.MeshStandardMaterial({ color: 0x333a48 }), 0, 1.15, 0.2, g);
  add(new THREE.BoxGeometry(2.6, 0.3, 0.5), new THREE.MeshStandardMaterial({ color: 0xff5a1f }), 0, 0.35, 2.0, g);
  add(new THREE.BoxGeometry(2.5, 0.04, 0.1), glow('#7fd4ff', 3), 0, 0.25, 2.27, g);
  const wheels = [];
  for (const [x, z] of [[-1.25, 1.1], [1.25, 1.1], [-1.25, -1.1], [1.25, -1.1]]) { const w = add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: .9 }), x, 0.5, z, g); w.rotation.z = Math.PI / 2; wheels.push(w); }
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), metal, -0.9, 1.6, -1.4, g); add(new THREE.SphereGeometry(0.1, 8, 6), glow('#ff5040', 3), -0.9, 2.3, -1.4, g);
  g.wheels = wheels; return g;
}
function makeAstro(color, name) {
  const root = new THREE.Group(), av = makeAvatar(color, name, { helmet: true }); root.add(av);
  let cur = -1, tool = null, rover = null;
  root.setTool = i => {
    if (i === cur) return; cur = i;
    if (tool) av.hand.remove(tool); if (rover) { root.remove(rover); rover = null; }
    av.position.y = 0;
    if (TOOLS[i]?.arac) { rover = roverMesh(); root.add(rover); av.position.set(0, 0.75, 0.2); tool = null; }
    else { tool = toolMesh(i); av.hand.add(tool); av.position.set(0, 0, 0); }
  };
  root.animate = (dt, sp, acting, m) => {
    if (m && m.tl !== undefined) root.setTool(m.tl);
    av.animate(dt, rover ? 0 : sp, acting && !rover);
    if (rover) { rover.wheels.forEach(w => w.rotation.x += sp * dt * 2); av.parts.legL.rotation.x = av.parts.legR.rotation.x = -1.4; }
  };
  root.setTool(0); return root;
}

// ---------- Robotlar ----------
const botMeshes = [];
function botMesh() {
  const g = new THREE.Group();
  add(new THREE.CylinderGeometry(0.55, 0.6, 0.28, 24), white, 0, 0.2, 0, g);
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16), metal, 0, 0.38, 0, g);
  add(new THREE.SphereGeometry(0.08, 8, 6), glow('#7dff6a', 3), 0, 0.45, 0.2, g);
  const ring = add(new THREE.TorusGeometry(0.58, 0.03, 6, 32), glow('#7fd4ff', 2.5), 0, 0.18, 0, g); ring.rotation.x = Math.PI / 2;
  scene.add(g); return g;
}
let bots = []; // host: {x,z,tx,tz,r}
function syncBotMeshes(n) { while (botMeshes.length < n) botMeshes.push(botMesh()); while (botMeshes.length > n) scene.remove(botMeshes.pop()); }

// ---------- Toz parçacıkları ----------
const PN = 400, pPos = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN);
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const dustPts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.22, color: 0x9a948c, transparent: true, opacity: 0.85, depthWrite: false, map: canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }) }));
dustPts.frustumCulled = false; scene.add(dustPts); let pIdx = 0;
function puff(x, z, n = 2, s = 1) { for (let k = 0; k < n; k++) { const i = pIdx++ % PN; pPos.set([x + (Math.random() - .5) * s, heightAt(x, z) + 0.1, z + (Math.random() - .5) * s], i * 3); pVel.set([(Math.random() - .5) * 1.5, 0.6 + Math.random() * 1.4, (Math.random() - .5) * 1.5], i * 3); pLife[i] = 1; } }
function tickPuffs(dt) { for (let i = 0; i < PN; i++) { if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; continue; } pLife[i] -= dt * 0.9; pVel[i * 3 + 1] -= 1.6 * dt; for (let a = 0; a < 3; a++) pPos[i * 3 + a] += pVel[i * 3 + a] * dt; } pGeo.attributes.position.needsUpdate = true; }

// ---------- Oyun durumu ----------
const st = { para: 0, alet: 0, hiz: 0, deger: 0, robot: 0, ay: 0, prog: 0 };
const mult = () => (1 + st.deger * 0.4) * 2 ** st.ay;
let myTool = 0, auto = false;
const SAVE = 'ay-kayit-' + P.room;
function save() { if (!room?.isHost) return; try { localStorage.setItem(SAVE, JSON.stringify({ st, d: toB64(rle(dirt)), bots })); } catch {} }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (!s) return; Object.assign(st, s.st); unrle(fromB64(s.d)); bots = s.bots || []; myTool = st.alet; } catch (e) { console.warn(e); } }
function earn(rem) { if (rem) st.para += rem / 255 * PAY * mult(); }
function buy(k) {
  let c;
  if (k === 'alet') { if (st.alet >= TOOLS.length - 1) return; c = TOOLS[st.alet + 1].fiyat; if (st.para < c) return; st.para -= c; st.alet++; }
  else if (k === 'yeniay') { if (st.prog < 0.95) return; st.ay++; dirt.fill(255); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot((x + .5) / PX - S / 2, (y + .5) / PX - S / 2) < BASE_R) dirt[y * N + x] = 0; recount(); texDirty = true; room.send({ t: 'snap', d: rle(dirt).buffer, st }); }
  else { if (st[k] >= MAX[k]) return; c = cost[k](st[k]); if (st.para < c) return; st.para -= c; st[k]++; if (k === 'robot') bots.push({ x: (Math.random() - .5) * 10, z: BASE_R + 1, tx: 0, tz: 0 }); }
  pushState(); save();
}
function pushState() { st.prog = 1 - remain / total; room?.send({ t: 's', st }); refreshUI(); }

// ---------- Oyuncu ----------
const input = new Input(canvas, [
  { act: 'action', label: 'TEMİZLE', size: 96, right: 26, bottom: 120 },
  { act: 'jump', label: 'ZIPLA', size: 72, right: 132, bottom: 30 },
]);
const me = makeAstro(P.color, ''); scene.add(me);
me.position.set(0, 0, BASE_R + 2); me.rotation.y = Math.PI;
const SOLID = [[-2.5, -3.5, 4.0], [1.8, -4, 1.9], [4.6, -4, 1.9], [4.5, 4.5, 2.3], [6.5, 2.5, 1.7], [6.5, -1, 1.7], [-6.5, -1, 0.6], [2.5, 2.5, 0.9], [-2.5, -0.2, 1.2]];
const clampW = p => {
  p.x = Math.max(-S / 2 + 1, Math.min(S / 2 - 1, p.x)); p.z = Math.max(-S / 2 + 1, Math.min(S / 2 - 1, p.z));
  const pr = TOOLS[myTool].arac ? 1.4 : 0.5;
  for (const [x, z, r] of SOLID) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = r + pr; if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } }
};
const ctrl = new TPController(camera, input, { heightAt: (x, z) => Math.max(heightAt(x, z), Math.hypot(x, z) < BASE_R ? 0.22 : -99), speed: 5.5, gravity: -7, jumpV: 5, collide: clampW, dist: 6.5, camH: 1.8 });

// ---------- Ağ ----------
const remotes = new Remotes(scene, m => makeAstro(m.c, m.n));
let room = null, gotState = false;
room = createRoom('ay-' + P.room, {
  onReady: host => { if (host && !gotState) { load(); gotState = true; } refreshUI(); if (host) toast(room.count > 1 ? 'Oda sahibi oldun' : 'Ay üssüne hoş geldin!'); },
  onStatus: s => toast(s),
  onJoin: id => room.sendTo(id, { t: 'snap', d: rle(dirt).buffer, st }),
  onLeave: id => { remotes.del(id); room.send({ t: 'bye', id }); },
  onHostLost: () => toast('Oda sahibi ayrıldı, devralınıyor…'),
  onMessage: (from, m) => {
    if (m.t === 'p') { if (room.isHost) room.relay(from, m); remotes.upd(m); }
    else if (m.t === 'st') {
      if (room.isHost) { room.relay(from, m); for (let i = 0; i < m.p.length; i += 2) earn(brush(m.p[i], m.p[i + 1], m.r)); }
      else for (let i = 0; i < m.p.length; i += 2) brush(m.p[i], m.p[i + 1], m.r);
      for (let i = 0; i < m.p.length; i += 6) puff(m.p[i], m.p[i + 1], 1, m.r);
    }
    else if (m.t === 'buy' && room.isHost) buy(m.k);
    else if (m.t === 's' && !room.isHost) { Object.assign(st, m.st); refreshUI(); }
    else if (m.t === 'snap' && !room.isHost) { unrle(asU8(m.d)); Object.assign(st, m.st); gotState = true; myTool = Math.min(myTool, st.alet) || st.alet; refreshUI(); }
    else if (m.t === 'b' && !room.isHost) { syncBotMeshes(m.d.length / 3); for (let i = 0; i < botMeshes.length; i++) { const b = botMeshes[i]; b.tx = m.d[i * 3]; b.tz = m.d[i * 3 + 1]; b.ty = m.d[i * 3 + 2]; } }
    else if (m.t === 'bye') remotes.del(m.id);
  },
});

// ---------- UI ----------
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'B' : Math.floor(n).toLocaleString('tr-TR');
let toastT = 0; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }
let lastAlet = 0;
function refreshUI() {
  if (st.alet > lastAlet) { myTool = st.alet; lastAlet = st.alet; if (gotState) toast(TOOLS[myTool].ic + ' ' + TOOLS[myTool].ad + ' açıldı!'); }
  me.setTool(Math.min(myTool, st.alet));
  $('money').textContent = fmt(st.para); $('money2').textContent = fmt(st.para);
  const pr = room?.isHost ? 1 - remain / total : st.prog;
  $('pct').textContent = '%' + (pr * 100).toFixed(pr < 0.1 ? 3 : 1); $('bar').style.width = (pr * 100) + '%';
  $('toolname').textContent = TOOLS[myTool].ic + ' ' + TOOLS[myTool].ad; $('mult').textContent = `Kazanç x${mult().toFixed(1)} · ${st.ay + 1}. Ay`;
  const tb = $('tools'); if (tb.childElementCount !== st.alet + 1) { tb.innerHTML = ''; for (let i = 0; i <= st.alet; i++) { const b = document.createElement('button'); b.innerHTML = `<b>${TOOLS[i].ic}</b>${i + 1}`; b.onclick = () => selTool(i); tb.appendChild(b); } }
  [...tb.children].forEach((b, i) => b.classList.toggle('on', i === myTool));
  $('netb').innerHTML = `Oda: <b>${P.room}</b> · ${remotes.size + 1} astronot<br><small>${room?.isHost ? 'oda sahibi' : 'bağlı'} · 🤖 ${st.robot}</small>`;
  if (!$('shop').classList.contains('hidden')) renderShop();
}
function selTool(i) { if (i <= st.alet) { myTool = i; me.setTool(i); refreshUI(); } }
function item(t, d, c, k, own) { return `<div class="item ${own ? 'own' : ''}"><h3>${t}</h3><p>${d}</p><button data-k="${k}" ${own || c === null || st.para < c ? 'disabled' : ''}>${own ? 'Alındı ✓' : c === null ? 'Maks.' : '🪙 ' + fmt(c)}</button></div>`; }
function renderShop() {
  const nx = TOOLS[st.alet + 1];
  let h = nx ? item(nx.ic + ' ' + nx.ad, `Temizleme alanı x${(nx.r / TOOLS[st.alet].r).toFixed(1)}${nx.arac ? ' · çok hızlı araç' : ''} (ekipçe açılır)`, nx.fiyat, 'alet') : item('🚙 Tüm aletler', 'Hepsini açtınız!', null, 'alet', true);
  h += item(`⚡ Hız Sv.${st.hiz}`, 'Herkes %10 daha hızlı', st.hiz < MAX.hiz ? cost.hiz(st.hiz) : null, 'hiz');
  h += item(`💎 Değer Sv.${st.deger}`, 'Temizlenen tozdan +%40 para', st.deger < MAX.deger ? cost.deger(st.deger) : null, 'deger');
  h += item(`🤖 Süpürge Robotu (${st.robot})`, 'Kendi kendine en tozlu yerleri temizler', st.robot < MAX.robot ? cost.robot(st.robot) : null, 'robot');
  const pr = room?.isHost ? 1 - remain / total : st.prog;
  h += `<div class="item"><h3>🌕 Yeni Ay</h3><p>Ay %95 temizlenince: yeni tozlu ay, kazanç x2 (aletler kalır). Şu an %${(pr * 100).toFixed(1)}</p><button data-k="yeniay" ${pr < 0.95 ? 'disabled' : ''}>Yeni Aya Geç</button></div>`;
  $('items').innerHTML = h;
  $('items').querySelectorAll('button[data-k]').forEach(b => b.onclick = () => { chime(); room?.isHost ? buy(b.dataset.k) : room?.send({ t: 'buy', k: b.dataset.k }); });
}
function openShop(o) { $('shop').classList.toggle('hidden', !o); input.blocked = o; if (o) { document.exitPointerLock?.(); renderShop(); } }
$('bshop').onclick = () => openShop(true); $('bclose').onclick = () => openShop(false);
$('shop').addEventListener('click', e => e.target.id === 'shop' && openShop(false));
$('bauto').onclick = () => { auto = !auto; $('bauto').textContent = '✨ Oto: ' + (auto ? 'Açık' : 'Kapalı'); };
$('blobby').onclick = () => { save(); room?.send({ t: 'bye', id: room.id }); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'moon' }), 500); };
addEventListener('beforeunload', save);
addEventListener('keydown', e => { if (e.code >= 'Digit1' && e.code <= 'Digit5') selTool(+e.code.slice(5) - 1); if (e.code === 'KeyB') openShop($('shop').classList.contains('hidden')); if (e.code === 'KeyQ') $('bauto').click(); });
setTimeout(() => $('flash').classList.remove('on'), 300);
if (!touch) toast('Ekrana tıkla · WASD yürü · Sol tık/E temizle · 1-5 alet · B mağaza · Q oto');

// ---------- Ses ----------
let AC = null, scrubG = null;
function initAudio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8;
  scrubG = AC.createGain(); scrubG.gain.value = 0; s.connect(f).connect(scrubG).connect(AC.destination); s.start();
}
addEventListener('pointerdown', initAudio); addEventListener('keydown', initAudio);
function chime() { if (!AC) return; [880, 1320].forEach((fr, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = fr; g.gain.setValueAtTime(0.12, AC.currentTime + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + i * 0.08 + 0.4); o.connect(g).connect(AC.destination); o.start(AC.currentTime + i * 0.08); o.stop(AC.currentTime + i * 0.08 + 0.5); }); }

// ---------- Döngü ----------
const clock = new THREE.Clock();
let strokeT = 0, sendT = 0, batch = [], batchT = 0, stT = 0, botT = 0, botSendT = 0, saveT = 0, uiT = 0, botBatch = [];
const fwd = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  input.update();
  const t = TOOLS[myTool];
  ctrl.speed = 5.5 * (1 + st.hiz * 0.1) * (t.arac ? 2.3 : 1); ctrl.dist = t.arac ? 9 : 6.5;
  const sp = ctrl.update(dt, me);
  const acting = (input.isHeld('action') || auto) && !input.blocked;
  me.animate(dt, sp, acting);
  // temizlik
  if (acting) {
    strokeT -= dt;
    if (strokeT <= 0) {
      strokeT = 1 / 25;
      fwd.set(Math.sin(me.rotation.y), 0, Math.cos(me.rotation.y));
      const j = sp < 0.5 ? t.r * 0.6 : 0;
      const x = me.position.x + fwd.x * t.reach + (Math.random() - .5) * j, z = me.position.z + fwd.z * t.reach + (Math.random() - .5) * j;
      const rem = brush(x, z, t.r); if (room?.isHost) earn(rem);
      batch.push(+x.toFixed(2), +z.toFixed(2));
      if (rem > 0 && Math.random() < 0.6) puff(x, z, 2, t.r);
    }
  }
  if (scrubG) scrubG.gain.value += ((acting ? 0.07 : 0) - scrubG.gain.value) * Math.min(1, dt * 10);
  batchT -= dt; if (batchT <= 0 && batch.length) { batchT = 0.1; room?.send({ t: 'st', r: t.r, p: batch }); batch = []; }
  // robotlar (sadece host simüle eder)
  if (room?.isHost) {
    syncBotMeshes(bots.length); botT -= dt; const doPaint = botT <= 0; if (doPaint) botT = 1 / 12;
    bots.forEach((b, i) => {
      if (!b.tx || Math.hypot(b.tx - b.x, b.tz - b.z) < 1 || Math.random() < 0.002) {
        let best = -1; for (let k = 0; k < 24; k++) { const x = (Math.random() - .5) * (S - 6), z = (Math.random() - .5) * (S - 6), dd = dirt[Math.floor((z + S / 2) * PX) * N + Math.floor((x + S / 2) * PX)] - Math.hypot(x - b.x, z - b.z) * 2; if (dd > best) { best = dd; b.tx = x; b.tz = z; } }
      }
      const dx = b.tx - b.x, dz = b.tz - b.z, l = Math.hypot(dx, dz) || 1, v = 2.6 * (1 + st.hiz * 0.1);
      b.x += dx / l * v * dt; b.z += dz / l * v * dt; b.ty = Math.atan2(dx, dz);
      if (doPaint) { const r = 1.1 + st.alet * 0.25; earn(brush(b.x, b.z, r)); botBatch.push(+b.x.toFixed(2), +b.z.toFixed(2)); }
      const m = botMeshes[i]; m.position.set(b.x, heightAt(b.x, b.z), b.z); m.rotation.y = b.ty;
    });
    botSendT -= dt;
    if (botSendT <= 0) { botSendT = 0.15; if (botBatch.length) { room.send({ t: 'st', r: 1.1 + st.alet * 0.25, p: botBatch }); botBatch = []; } if (bots.length) room.send({ t: 'b', d: bots.flatMap(b => [+b.x.toFixed(2), +b.z.toFixed(2), +b.ty.toFixed(2)]) }); }
    stT -= dt; if (stT <= 0) { stT = 0.33; pushState(); }
    saveT -= dt; if (saveT <= 0) { saveT = 8; save(); }
  } else botMeshes.forEach(m => { if (m.tx === undefined) return; m.position.x += (m.tx - m.position.x) * Math.min(1, dt * 6); m.position.z += (m.tz - m.position.z) * Math.min(1, dt * 6); m.position.y = heightAt(m.position.x, m.position.z); m.rotation.y = m.ty; });
  if (texDirty) { dustTex.needsUpdate = true; texDirty = false; }
  // ağ: konum
  sendT -= dt; if (room && sendT <= 0) { sendT = 1 / 12; room.send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +me.position.x.toFixed(2), y: +me.position.y.toFixed(2), z: +me.position.z.toFixed(2), r: +me.rotation.y.toFixed(2), a: acting ? 1 : 0, tl: myTool }); }
  remotes.tick(dt); tickPuffs(dt);
  // mağaza yakınlığı
  const nearShop = me.position.distanceTo(SHOP_POS) < 3;
  $('hint').textContent = touch ? '🛒 Mağaza için butona dokun' : '🛒 B: Mağaza'; $('hint').classList.toggle('on', nearShop);
  uiT -= dt; if (uiT <= 0) { uiT = 0.25; refreshUI(); }
  sun.position.copy(me.position).addScaledVector(sunDir, 60); sun.target.position.copy(me.position);
  earth.rotation.y += dt * 0.01;
  composer.render();
}
refreshUI(); loop();
window.DBG = { me, st, ctrl, get room() { return room; } };
