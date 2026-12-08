import * as THREE from 'three';
import { WORLD, FLAGS } from './data.js?v=0912-0117';
const { S, N, SECTOR, DENS, BASE_R, ST_R } = WORLD;
export const PX = N / S;

// ---------- yardımcılar ----------
let seed = 11; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const glow = (c, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
export function add(g, m, x = 0, y = 0, z = 0, p) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }

// ---------- istasyonlar ----------
export const STATIONS = [
  { id: 'kuzey', ad: 'Kuzey Üssü (Ana)', x: 0, z: 0, r: BASE_R, ana: true },
  { id: 'guney', ad: 'Güney İstasyonu', x: 0, z: 200, r: ST_R },
  { id: 'dogu', ad: 'Doğu İstasyonu', x: 200, z: 0, r: ST_R },
  { id: 'bati', ad: 'Batı İstasyonu', x: -200, z: 0, r: ST_R },
  { id: 'kd', ad: 'Krater İstasyonu', x: 170, z: -170, r: ST_R },
  { id: 'gb', ad: 'Vadi İstasyonu', x: -170, z: 170, r: ST_R },
];
const CR = []; for (let i = 0; i < 46; i++) { const r = 3 + rnd() ** 1.5 * 14, a = rnd() * 6.28, d = 20 + rnd() * 100; CR.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r, d: r * 0.2 }); }
export function heightAt(x, z) {
  let h = vnoise(x * 0.02, z * 0.02) * 3 + vnoise(x * 0.07, z * 0.07) * 0.6 + vnoise(x * 0.25, z * 0.25) * 0.08;
  for (const c of CR) { const d = Math.hypot(x - c.x, z - c.z) / c.r; if (d < 1.8) h += (d < 1 ? (d * d - 1) * c.d : 0) + c.d * 0.45 * Math.exp(-(((d - 1) / 0.28) ** 2)); }
  for (const s of STATIONS) { const d = Math.hypot(x - s.x, z - s.z); h = THREE.MathUtils.lerp(0, h, ss(s.r - 1, s.r + 10, d)); }
  const e = Math.max(Math.abs(x), Math.abs(z)) - S / 2;
  if (e > 0) h += e * 0.12 + vnoise(x * 0.01, z * 0.01) * Math.min(e, 150) * 0.4;
  return h;
}

// ---------- toz + sektörler ----------
export const dirt = new Uint8Array(N * N);
export const SEC = S / SECTOR, secRemain = new Float32Array(SEC * SEC), secTotal = new Float32Array(SEC * SEC);
export const stat = { total: 0, remain: 0, secClean: 0, secCount: 0 };
const inClean = (wx, wz) => STATIONS.some(s => Math.hypot(wx - s.x, wz - s.z) < s.r);
export function resetDirt() {
  secRemain.fill(0); secTotal.fill(0); stat.total = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = (x + 0.5) / PX - S / 2, wz = (y + 0.5) / PX - S / 2, i = y * N + x;
    if (inClean(wx, wz)) { dirt[i] = 0; continue; }
    const v = 215 + (vnoise(wx * 0.3, wz * 0.3) * 0.5 + 0.5) * 40 | 0; dirt[i] = v;
    const s = secOf(x, y); secTotal[s] += v; stat.total += v;
  }
  recount();
}
const secOf = (px, py) => Math.floor(py / (SECTOR * PX)) * SEC + Math.floor(px / (SECTOR * PX));
export function recount() {
  secRemain.fill(0); let r = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = dirt[y * N + x]; if (v) { secRemain[secOf(x, y)] += v; r += v; } }
  stat.remain = r; secCountUpd();
}
function secCountUpd() { let c = 0, n = 0; for (let i = 0; i < secTotal.length; i++) if (secTotal[i] > 0) { n++; if (secRemain[i] < secTotal[i] * 0.02) c++; } stat.secClean = c; stat.secCount = n; }
export const dustTex = new THREE.DataTexture(dirt, N, N, THREE.RedFormat, THREE.UnsignedByteType);
dustTex.magFilter = dustTex.minFilter = THREE.LinearFilter;
export let texDirty = { v: true };
// temizle → kaldırılan toz (kg)
export function brush(wx, wz, r, power = 110) {
  const cx = (wx + S / 2) * PX, cy = (wz + S / 2) * PX, R = Math.max(1.2, r * PX), Ri = R * 0.6;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(N - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(N - 1, Math.ceil(cy + R));
  let rem = 0, before = stat.secClean;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * N + x, o = dirt[i]; if (!o) continue;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > R) continue;
    const f = d < Ri ? 1 : 1 - (d - Ri) / (R - Ri), tgt = Math.max(255 * (1 - f) | 0, o - power);
    if (o > tgt) { const k = o - tgt; rem += k; dirt[i] = tgt; secRemain[secOf(x, y)] -= k; }
  }
  if (rem) { texDirty.v = true; stat.remain -= rem; secCountUpd(); }
  return { kg: rem / 255 / (PX * PX) * DENS, newSec: stat.secClean - before };
}
// Meteor çarpması: bölgeye yeniden toz serper
export function spill(wx, wz, r) {
  const cx = (wx + S / 2) * PX, cy = (wz + S / 2) * PX, R = r * PX;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(N - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(N - 1, Math.ceil(cy + R));
  let add = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + .5 - cx, y + .5 - cy) / R; if (d > 1) continue;
    const i = y * N + x, tgt = Math.round(255 * (d < .25 ? .35 : Math.min(1, (1 - d) * 1.6))); if (dirt[i] >= tgt) continue;
    const k = tgt - dirt[i]; dirt[i] = tgt; add += k; const s = secOf(x, y); secRemain[s] += k; if (secRemain[s] > secTotal[s]) secTotal[s] = secRemain[s];
  }
  if (add) { texDirty.v = true; stat.remain += add; if (stat.remain > stat.total) stat.total = stat.remain; secCountUpd(); }
}
export const dirtAt = (wx, wz) => { const x = Math.floor((wx + S / 2) * PX), y = Math.floor((wz + S / 2) * PX); return x < 0 || y < 0 || x >= N || y >= N ? 0 : dirt[y * N + x]; };
export const secCenter = i => ({ x: (i % SEC + 0.5) * SECTOR - S / 2, z: (Math.floor(i / SEC) + 0.5) * SECTOR - S / 2 });
export const secIndex = (wx, wz) => Math.floor((wz + S / 2) / SECTOR) * SEC + Math.floor((wx + S / 2) / SECTOR);
export const secDirty = i => secTotal[i] > 0 && secRemain[i] >= secTotal[i] * 0.02;
// RLE
export function rle(a) { const o = []; let i = 0; while (i < a.length) { const v = a[i]; let n = 1; while (i + n < a.length && a[i + n] === v && n < 65535) n++; o.push(v, n >> 8, n & 255); i += n; } return new Uint8Array(o); }
export function unrle(b) { let j = 0; for (let i = 0; i + 2 < b.length; i += 3) { const n = (b[i + 1] << 8) | b[i + 2]; dirt.fill(b[i], j, j + n); j += n; } recount(); texDirty.v = true; }

// ---------- sahne ----------
export function buildWorld(scene) {
  const W = {};
  // yıldızlar
  { const n = 5000, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - u * u); p.set([r * Math.cos(a) * 1800, u * 1800, r * Math.sin(a) * 1800], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, color: 0xffffff, toneMapped: false }))); }
  // Dünya
  const earthTex = canvasTex(1024, 512, (x, w, h) => { const im = x.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const lat = Math.abs(j / h - .5) * 2, n = vnoise(i * .012, j * .012) + vnoise(i * .04, j * .04) * .4, k = (j * w + i) * 4; let c = n > .18 ? (n > .45 ? [150, 125, 85] : [60 + lat * 60, 130, 60]) : [20, 70 + n * 40, 165 + n * 60]; if (lat > .86) c = [240, 240, 245]; const cl = vnoise(i * .02 + 50, j * .05); if (cl > .35) { const a = Math.min(1, (cl - .35) * 3); c = c.map(v => v + (250 - v) * a); } d.set([...c, 255], k); }
    x.putImageData(im, 0, 0); });
  W.earth = new THREE.Mesh(new THREE.SphereGeometry(80, 64, 32), new THREE.MeshStandardMaterial({ map: earthTex, roughness: .7, emissive: 0x0a1630, emissiveIntensity: .6 })); W.earth.position.set(-650, 420, -1000); scene.add(W.earth);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(84, 48, 24), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: .2, side: THREE.BackSide, blending: THREE.AdditiveBlending })); atm.position.copy(W.earth.position); scene.add(atm);
  W.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.15, '#fff6e0'); g.addColorStop(.4, 'rgba(255,230,180,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  W.sunSprite.scale.setScalar(300); scene.add(W.sunSprite);
  // ışıklar
  W.hemi = new THREE.HemisphereLight(0x8aa0ff, 0x2a2622, .3); scene.add(W.hemi);
  W.sun = new THREE.DirectionalLight(0xfff6ea, 3); W.sun.castShadow = true; W.sun.shadow.mapSize.set(2048, 2048);
  Object.assign(W.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 }); W.sun.shadow.bias = -.0004; W.sun.shadow.normalBias = .05;
  scene.add(W.sun, W.sun.target);
  W.earthLight = new THREE.DirectionalLight(0x6f8fff, .25); W.earthLight.position.copy(W.earth.position); scene.add(W.earthLight);

  // arazi
  const regolith = canvasTex(512, 512, (x, w, h) => { const im = x.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = vnoise(i * .05, j * .05) * .5 + vnoise(i * .2, j * .2) * .3 + (hash(i, j) - .5) * .6, v = 160 + n * 60, k = (j * w + i) * 4; d.set([v, v, v * 1.02, 255], k); }
    x.putImageData(im, 0, 0);
    for (let c = 0; c < 260; c++) { const cx = hash(c, 1) * w, cy = hash(c, 2) * h, r = 1 + hash(c, 3) * 4; x.fillStyle = `rgba(40,40,45,${.3 + hash(c, 4) * .4})`; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(cx - r * .3, cy - r * .3, r * .5, 0, 7); x.fill(); }
  });
  regolith.wrapS = regolith.wrapT = THREE.RepeatWrapping; regolith.repeat.set(S / 4, S / 4); regolith.anisotropy = 8;
  const geo = s => { const g = new THREE.PlaneGeometry(s.size, s.size, s.seg, s.seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g; };
  const terMat = new THREE.MeshStandardMaterial({ map: regolith, bumpMap: regolith, bumpScale: 2, roughness: .95 });
  terMat.onBeforeCompile = sh => {
    sh.uniforms.dustMap = { value: dustTex };
    sh.vertexShader = 'varying vec2 vDU; varying vec2 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vec4 dW=modelMatrix*vec4(transformed,1.); vW=dW.xz; vDU=dW.xz/${S}.0+0.5;`);
    sh.fragmentShader = `uniform sampler2D dustMap; varying vec2 vDU; varying vec2 vW;
      vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float crack(vec2 p){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float dm = smoothstep(0.02, 0.75, texture2D(dustMap, vDU).r); float lum = diffuseColor.r;
        float ck = crack(vW*0.45), ck2 = crack(vW*1.7+7.);
        vec3 ground = vec3(.20,.215,.25)*(.75+lum*.5);
        ground *= mix(.35,1.,smoothstep(.0,.06,ck)) * mix(.7,1.,smoothstep(.0,.05,ck2));
        vec3 dust = vec3(.80,.80,.82)*(.55+lum*.6);
        diffuseColor.rgb = mix(ground, dust, dm);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.55,.98,dm);');
  };
  W.ter = new THREE.Mesh(geo({ size: S, seg: 480 }), terMat); W.ter.receiveShadow = true; scene.add(W.ter);
  const outMat = new THREE.MeshStandardMaterial({ map: regolith, color: 0xb8b8bc, roughness: 1 });
  outMat.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;'); sh.fragmentShader = 'varying vec3 vWP;\n' + sh.fragmentShader.replace('void main() {', `void main() { if(abs(vWP.x)<${S / 2 - .3}&&abs(vWP.z)<${S / 2 - .3}) discard;`); };
  const outer = new THREE.Mesh(geo({ size: 2600, seg: 220 }), outMat); outer.position.y = -.04; outer.receiveShadow = true; scene.add(outer);

  // kayalar (dış bölge)
  { const rg = new THREE.DodecahedronGeometry(1, 1), pp = rg.attributes.position; for (let i = 0; i < pp.count; i++) { const k = .75 + hash(pp.getX(i) * 9, pp.getY(i) * 7 + pp.getZ(i)) * .5; pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k * .7, pp.getZ(i) * k); } rg.computeVertexNormals();
    const im = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: 0x9a968f, roughness: .95, flatShading: true }), 260); im.castShadow = im.receiveShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 260; i++) { let x, z; do { x = (rnd() - .5) * 1300; z = (rnd() - .5) * 1300; } while (Math.abs(x) < S / 2 + 4 && Math.abs(z) < S / 2 + 4); const s = .6 + rnd() ** 3 * 8; q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3)); m.compose(new THREE.Vector3(x, heightAt(x, z) + s * .2, z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m); }
    scene.add(im); }

  // ---------- malzemeler ----------
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: .45 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: .4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: .5, metalness: .4 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: .3, metalness: .8 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1a4f9a, roughness: .1, metalness: .6, emissive: 0x0a2a60, emissiveIntensity: .8 });
  W.mats = { white, orange, dark, metal, winMat };
  W.colliders = []; // {x,z,hx,hz} kutu ya da {x,z,r}
  W.terminals = []; // {x,z,tip,ad,st}
  W.lights = [];
  const box = (w, h, d, m, x, y, z, p = scene, col = true) => { const o = add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p); if (col && p === scene) W.colliders.push({ x, z, hx: w / 2, hz: d / 2 }); return o; };
  const label = (txt, w, h, col = '#ff7a1a', bg = '#16181f') => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(512, Math.round(512 * h / w), (x, cw, ch) => { x.fillStyle = bg; x.fillRect(0, 0, cw, ch); x.fillStyle = col; x.fillRect(0, ch - 10, cw, 10); x.fillStyle = '#fff'; x.font = `800 ${ch * .42}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, cw / 2, ch * .48, cw - 20); }) }));

  // ---------- ANA ÜS (Luna binası) ----------
  {
    const g = new THREE.Group(); g.position.set(0, 0, -6); scene.add(g);
    const Wd = 18, D = 11, H = 7;
    // zemin
    const fl = add(new THREE.BoxGeometry(Wd, .2, D), new THREE.MeshStandardMaterial({ color: 0xdedfe2, roughness: .35 }), 0, .1, 0, g);
    // duvarlar (önde kapı boşluğu 5m)
    const wall = (w, x, z, rot = 0) => { const o = add(new THREE.BoxGeometry(w, H, .4), white, x, H / 2, z, g); o.rotation.y = rot; return o; };
    wall(Wd, 0, -D / 2); wall(D, -Wd / 2, 0, Math.PI / 2); wall(D, Wd / 2, 0, Math.PI / 2);
    wall((Wd - 6) / 2, -(Wd / 4 + 1.5), D / 2); wall((Wd - 6) / 2, (Wd / 4 + 1.5), D / 2);
    add(new THREE.BoxGeometry(6, H - 4.2, .4), white, 0, 4.2 + (H - 4.2) / 2, D / 2, g);
    W.colliders.push({ x: 0, z: -6 - D / 2, hx: Wd / 2, hz: .3 }, { x: -Wd / 2, z: -6, hx: .3, hz: D / 2 }, { x: Wd / 2, z: -6, hx: .3, hz: D / 2 }, { x: -(Wd / 4 + 1.5), z: -6 + D / 2, hx: (Wd - 6) / 4, hz: .3 }, { x: (Wd / 4 + 1.5), z: -6 + D / 2, hx: (Wd - 6) / 4, hz: .3 });
    add(new THREE.BoxGeometry(Wd + .6, .5, D + .6), white, 0, H + .25, 0, g);
    add(new THREE.BoxGeometry(Wd + .7, .35, D + .7), orange, 0, H - .3, 0, g);
    add(new THREE.BoxGeometry(Wd + .62, .25, D + .62), orange, 0, .9, 0, g);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { add(new THREE.BoxGeometry(1.1, 3.2, .1), winMat, sx * (4.6 + i * 1.5), 3.8, D / 2 + .22, g); }
    // kapı çerçevesi
    add(new THREE.BoxGeometry(6.4, .3, .6), orange, 0, 4.25, D / 2, g);
    const sign = label('LUNA · KUZEY ÜSSÜ', 6, 1.1); sign.position.set(0, 5.6, D / 2 + .23); g.add(sign);
    // tavan + iç ışık
    add(new THREE.BoxGeometry(Wd, .15, D), new THREE.MeshStandardMaterial({ color: 0xe8e8e8 }), 0, H - .1, 0, g);
    for (const x of [-5, 0, 5]) { add(new THREE.BoxGeometry(2.5, .08, .4), glow('#ffffff', 1.4), x, H - .2, 0, g); }
    const il = new THREE.PointLight(0xfff2e0, 30, 18, 1.5); il.position.set(0, 5.5, 0); g.add(il);
    // dolaplar
    for (let i = 0; i < 6; i++) { add(new THREE.BoxGeometry(.9, 2.2, .6), new THREE.MeshStandardMaterial({ color: 0xdadcde, roughness: .5 }), -7.8 + i * .95, 1.1, -D / 2 + .5, g); add(new THREE.BoxGeometry(.05, 1.6, .05), metal, -7.5 + i * .95, 1.2, -D / 2 + .82, g); }
    // terminaller
    const term = (x, z, rot, tip, ad, renk) => {
      const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = rot; g.add(t);
      add(new THREE.BoxGeometry(2.6, 2.6, .5), white, 0, 1.4, 0, t);
      add(new THREE.BoxGeometry(2.2, 1.4, .05), new THREE.MeshBasicMaterial({ color: 0x0f1218 }), 0, 1.7, .27, t);
      const lb = label(ad, 2.2, .45, renk); lb.position.set(0, 2.95, .27); t.add(lb);
      const scr = label(tip === 'teslim' ? 'KAPSÜL TESLİM · E' : 'E · AÇ', 2.0, .5, renk, '#0f1218'); scr.position.set(0, 1.7, .3); t.add(scr);
      t.updateWorldMatrix(true, false); const wp = new THREE.Vector3(); t.localToWorld(wp.set(0, 0, 1.2));
      W.terminals.push({ x: wp.x, z: wp.z, tip, ad });
      W.colliders.push({ x: g.position.x + x, z: g.position.z + z, r: 1.1 });
      return t;
    };
    term(-Wd / 2 + .6, -1.5, Math.PI / 2, 'malzeme', 'MALZEME DUVARI', '#ff7a1a');
    term(Wd / 2 - .6, -1.5, -Math.PI / 2, 'yukseltme', 'YÜKSELTMELER', '#3db8ff');
    term(0, -D / 2 + .6, 0, 'harita', 'AY HARİTASI', '#ffb000');
    // kapsül teslim makinesi (dışarıda, kapının yanında)
    const dep = new THREE.Group(); dep.position.set(4.5, 0, D / 2 + 2.2); g.add(dep);
    add(new THREE.CylinderGeometry(.9, 1, 2.4, 24), white, 0, 1.2, 0, dep);
    add(new THREE.CylinderGeometry(.95, .95, .3, 24), orange, 0, 2.0, 0, dep);
    add(new THREE.CylinderGeometry(.5, .5, 1.2, 16), glow('#ffb000', 1.2), 0, 1.0, .6, dep).scale.z = .3;
    const dl = label('TESLİM', 1.6, .4); dl.position.set(0, 2.7, 0); dl.rotation.y = 0; dep.add(dl);
    W.deposits = [{ x: 4.5, z: -6 + D / 2 + 2.2, ad: 'Kuzey Üssü' }];
    W.colliders.push({ x: 4.5, z: -6 + D / 2 + 2.2, r: 1.0 });
    W.terminals.push({ x: 4.5, z: -6 + D / 2 + 3.6, tip: 'teslim', ad: 'Kapsül Teslim' });
    // ışınlanma pedi
    const tp = add(new THREE.CylinderGeometry(1.4, 1.5, .2, 32), dark, -5, .1, -6 + D / 2 + 3, scene);
    add(new THREE.TorusGeometry(1.3, .06, 8, 48), glow('#3db8ff', 3), -5, .22, -6 + D / 2 + 3, scene).rotation.x = Math.PI / 2;
    W.terminals.push({ x: -5, z: -6 + D / 2 + 3, tip: 'isinlan', ad: 'Işınlanma' });
    const ol = new THREE.PointLight(0xffd9a8, 0, 25, 1.5); ol.position.set(0, 6, 3); scene.add(ol); W.lights.push(ol);
    // güneş panelleri + anten (dekor)
    for (const [x, z] of [[-12, -14], [-8, -14], [8, -14], [12, -14]]) { add(new THREE.CylinderGeometry(.08, .08, 2, 8), metal, x, 1, z, scene); const pn = add(new THREE.BoxGeometry(3, .06, 1.8), new THREE.MeshStandardMaterial({ color: 0x1a2c6e, roughness: .2, metalness: .7 }), x, 2.1, z, scene); pn.rotation.x = -.5; }
    add(new THREE.CylinderGeometry(.1, .12, 6, 8), metal, 12, 3, 3, scene); const dish = add(new THREE.SphereGeometry(1.4, 24, 8, 0, 7, 0, 1), new THREE.MeshStandardMaterial({ color: 0xf2f2f0, side: THREE.DoubleSide }), 12, 6.3, 3, scene); dish.rotation.x = -.8;
    W.colliders.push({ x: 12, z: 3, r: .4 });
    // iniş modülü
    const lg = new THREE.Group(); lg.position.set(-10, 0, 7); scene.add(lg);
    add(new THREE.CylinderGeometry(1.3, 1.5, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xd9a63a, roughness: .25, metalness: 1 }), 0, 1.7, 0, lg); add(new THREE.CylinderGeometry(.9, 1.2, 1, 8), white, 0, 2.9, 0, lg);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; const l = add(new THREE.CylinderGeometry(.06, .06, 2.2, 6), metal, Math.cos(a) * 1.5, .9, Math.sin(a) * 1.5, lg); l.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
    W.colliders.push({ x: -10, z: 7, r: 2 });
  }
  // ---------- dış istasyonlar ----------
  for (const s of STATIONS.filter(s => !s.ana)) {
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.lookAt(0, 0, 0); scene.add(g); g.updateMatrixWorld(true);
    add(new THREE.CylinderGeometry(s.r - .5, s.r, .2, 48), new THREE.MeshStandardMaterial({ color: 0xc8cace, roughness: .6 }), 0, .1, 0, g);
    add(new THREE.SphereGeometry(3, 32, 16, 0, 7, 0, Math.PI / 2), white, 0, .2, -3, g);
    add(new THREE.TorusGeometry(3, .2, 8, 48), orange, 0, .3, -3, g).rotation.x = Math.PI / 2;
    const lb = label(s.ad.toUpperCase(), 4, .7); lb.position.set(0, 3.6, -3 + 1.7); g.add(lb);
    const wp = v => { const o = new THREE.Vector3(...v); g.localToWorld(o); return o; };
    const d = wp([3, 0, 1]); add(new THREE.CylinderGeometry(.9, 1, 2.4, 24), white, 3, 1.2, 1, g); add(new THREE.CylinderGeometry(.95, .95, .3, 24), orange, 3, 2, 1, g);
    W.deposits.push({ x: d.x, z: d.z, ad: s.ad }); W.colliders.push({ x: d.x, z: d.z, r: 1 });
    const dt = wp([3, 0, 2.4]); W.terminals.push({ x: dt.x, z: dt.z, tip: 'teslim', ad: 'Kapsül Teslim' });
    const t = wp([-3, 0, 1]); add(new THREE.CylinderGeometry(1.4, 1.5, .2, 32), dark, -3, .1, 1, g); add(new THREE.TorusGeometry(1.3, .06, 8, 48), glow('#3db8ff', 3), -3, .22, 1, g).rotation.x = Math.PI / 2;
    W.terminals.push({ x: t.x, z: t.z, tip: 'isinlan', ad: 'Işınlanma' });
    W.colliders.push({ x: wp([0, 0, -3]).x, z: wp([0, 0, -3]).z, r: 3.1 });
    const l = new THREE.PointLight(0xffd9a8, 0, 18, 1.5); l.position.copy(wp([0, 5, 2])); scene.add(l); W.lights.push(l);
    s.spawn = wp([0, 0, 4]);
  }
  STATIONS[0].spawn = new THREE.Vector3(0, 0, 4);

  // ---------- bayraklar ----------
  W.flags = [];
  const flagTex = ad => canvasTex(192, 128, (x, w, h) => {
    const band = (cols, vert) => cols.forEach((c, i) => { x.fillStyle = c; vert ? x.fillRect(i * w / cols.length, 0, w / cols.length + 1, h) : x.fillRect(0, i * h / cols.length, w, h / cols.length + 1); });
    const crescent = (bg, fg, cx) => { x.fillStyle = fg; x.beginPath(); x.arc(cx, h / 2, 30, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(cx + 8, h / 2, 24, 0, 7); x.fill(); x.fillStyle = fg; star(cx + 38, h / 2, 12); };
    const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .4 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); };
    switch (ad) {
      case 'Türkiye': band(['#e30a17']); crescent('#e30a17', '#fff', 70); break;
      case 'KKTC': band(['#fff']); x.fillStyle = '#e30a17'; x.fillRect(0, 14, w, 12); x.fillRect(0, h - 26, w, 12); crescent('#fff', '#e30a17', 70); break;
      case 'Japonya': band(['#fff']); x.fillStyle = '#bc002d'; x.beginPath(); x.arc(w / 2, h / 2, 36, 0, 7); x.fill(); break;
      case 'Almanya': band(['#000', '#dd0000', '#ffce00']); break;
      case 'Fransa': band(['#0055a4', '#fff', '#ef4135'], 1); break;
      case 'İtalya': band(['#009246', '#fff', '#ce2b37'], 1); break;
      case 'Ukrayna': band(['#0057b7', '#ffd700']); break;
      case 'Polonya': band(['#fff', '#dc143c']); break;
      case 'Hollanda': band(['#ae1c28', '#fff', '#21468b']); break;
      case 'Endonezya': band(['#ce1126', '#fff']); break;
      case 'Avusturya': band(['#ed2939', '#fff', '#ed2939']); break;
      case 'Nijerya': band(['#008751', '#fff', '#008751'], 1); break;
    }
  });
  FLAGS.forEach((ad, i) => {
    const a = i / FLAGS.length * 6.283 + rnd() * .4, d = 30 + rnd() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
    add(new THREE.CylinderGeometry(.04, .04, 2.6, 6), metal, 0, 1.3, 0, g);
    const f = add(new THREE.PlaneGeometry(1.2, .8), new THREE.MeshStandardMaterial({ map: flagTex(ad), side: THREE.DoubleSide, roughness: .8 }), .62, 2.15, 0, g);
    W.flags.push({ i, ad, x, z, g });
  });

  // ---------- gece/gündüz ----------
  W.sunDir = new THREE.Vector3();
  W.dayLight = 1;
  W.updateSky = (t, focus) => { // t: 0..1 gün
    const a = t * Math.PI * 2;
    W.sunDir.set(Math.cos(a) * .85, Math.sin(a), .4).normalize();
    const up = THREE.MathUtils.smoothstep(W.sunDir.y, -.08, .15); W.dayLight = up;
    W.sun.intensity = 2.6 * up; W.hemi.intensity = .03 + .25 * up; W.earthLight.intensity = .12 + .1 * (1 - up);
    W.sun.position.copy(focus).addScaledVector(W.sunDir, 80); W.sun.target.position.copy(focus);
    W.sunSprite.position.copy(W.sunDir).multiplyScalar(1500); W.sunSprite.visible = W.sunDir.y > -.1;
    for (const l of W.lights) l.intensity = (1 - up) * 35;
    W.earth.rotation.y += .0002;
  };
  return W;
}
export const ss01 = ss;
