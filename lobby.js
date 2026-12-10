import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GAMES } from './games.js?v=1210-2002';
import { Input, TPController } from './shared/input.js?v=1210-2002';
import { makeAvatar } from './shared/avatar.js?v=1210-2002';
import { createRoom, Remotes, params, saveProfile, qs } from './shared/net.js?v=1210-2002';
import { goalPct, sfx } from './shared/kit.js?v=1210-2002';
import { setupFun } from './lobby-fun.js?v=1210-2002';
import { V } from './ver.js?v=1210-2002';
// Sürüm kontrolü: tarayıcı eski dosyaları önbellekte tutuyorsa uyar
{ const b = document.createElement('div'); b.style.cssText = 'position:fixed;left:12px;bottom:8px;z-index:30;font:600 11px system-ui;color:#8a7a5a;opacity:.8'; b.textContent = 'sürüm ' + V; document.body.appendChild(b);
  fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.v !== V) { const u = document.createElement('div'); u.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:99;background:#e0a030;color:#2a1a00;padding:10px 16px;border-radius:12px;font:800 15px system-ui;box-shadow:0 6px 20px #0005;cursor:pointer'; u.textContent = '🔄 Yeni sürüm var! Dokun ve yenile (olmazsa Mac: Cmd+Shift+R)'; u.onclick = () => { const q = new URLSearchParams(location.search); q.set('r', Date.now()); location.href = location.pathname + '?' + q; }; if (!new URLSearchParams(location.search).get('r')) setTimeout(() => u.onclick(), 2500); document.body.appendChild(u); } }).catch(() => {}); }

// ---------- Ölçüler ----------
const R = 22, H = 16, CW = 16, Z0 = -Math.sqrt(R * R - (CW / 2) ** 2);
const SP = 15, PAIRS = Math.ceil(GAMES.length / 2), L = 12 + PAIRS * SP + 6, ZEND = Z0 - L;
const DW = 5.6, DH = 11;
const FR = 4.2; // çeşme yarıçapı

// ---------- Renderer ----------
const canvas = document.getElementById('c');
const touch = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4ecdc);
scene.fog = new THREE.Fog(0xf4ecdc, 60, 170);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.3, 0.4, 1.6);
composer.addPass(bloom); composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

const U = { t: { value: 0 } };
const mesh = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const glowMat = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), toneMapped: false });

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// ---------- Işıklar ----------
scene.add(new THREE.HemisphereLight(0xfff8ec, 0xc9b48c, 0.75));
const sun = new THREE.DirectionalLight(0xfff4e2, 1.3);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 });
sun.shadow.bias = -0.0005; scene.add(sun, sun.target);
const warm = new THREE.PointLight(0xffe2b0, 14, 40, 1.6); warm.position.set(0, 12, 0); scene.add(warm);

// ---------- Zemin ----------
const floorTex = canvasTex(1024, 1024, (x, w) => {
  x.fillStyle = '#e9dcc3'; x.fillRect(0, 0, w, w);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const g = x.createLinearGradient(i * 512, j * 512, i * 512 + 512, j * 512 + 512);
    const dark = (i + j) % 2; g.addColorStop(0, dark ? '#e3d2b0' : '#f2e9d8'); g.addColorStop(1, dark ? '#d6c19a' : '#e8dcc6');
    x.fillStyle = g; x.fillRect(i * 512 + 4, j * 512 + 4, 504, 504);
  }
  for (let k = 0; k < 400; k++) { x.strokeStyle = `rgba(150,120,80,${Math.random() * 0.08})`; x.lineWidth = Math.random() * 2; x.beginPath(); const a = Math.random() * 1024, b = Math.random() * 1024; x.moveTo(a, b); x.bezierCurveTo(a + 60, b + 30, a + 90, b - 40, a + 160, b + 20); x.stroke(); }
  x.strokeStyle = '#c8a25a'; x.lineWidth = 5; x.strokeRect(3, 3, 1018, 1018); x.beginPath(); x.moveTo(512, 0); x.lineTo(512, 1024); x.moveTo(0, 512); x.lineTo(1024, 512); x.stroke();
}, [12, 12]);
const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.2, metalness: 0.05, envMapIntensity: 0.35 });
const FL = R + 4 - ZEND;
const floor = mesh(new THREE.PlaneGeometry(2 * R + 4, FL), floorMat, 0, 0, (R + ZEND) / 2);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
floorTex.repeat.set((2 * R + 4) / 8, FL / 8);
// meydan desen halkaları
for (const [r, c] of [[FR + 3, '#ffcf7a'], [FR + 7, '#ffe6b8'], [R - 3, '#ffcf7a']]) {
  const ring = mesh(new THREE.RingGeometry(r - 0.08, r + 0.08, 96), glowMat(c), 0, 0.02, 0); ring.rotation.x = -Math.PI / 2;
}

// ---------- Duvarlar ----------
const wallTex = canvasTex(512, 1024, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, '#f5ebd8'); g.addColorStop(1, '#e8d9bd'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(20, 80, 472, 760);
  x.strokeStyle = 'rgba(200,162,90,.9)'; x.lineWidth = 6; x.strokeRect(20, 80, 472, 760);
  x.strokeStyle = 'rgba(200,162,90,.35)'; x.lineWidth = 2; x.strokeRect(46, 106, 420, 708);
}, [1, 1]);
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.6, metalness: 0.0, side: THREE.BackSide });
const gapA = Math.asin(CW / 2 / R);
const pw = mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true, Math.PI + gapA, Math.PI * 2 - 2 * gapA), wallMat, 0, H / 2, 0);
wallTex.repeat.set(14, 1);
// kubbe
const domeMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: U,
  vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 vP; uniform float t;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){ vec3 d=normalize(vP); float y=d.y;
    vec3 c=mix(vec3(.97,.92,.82),vec3(1.,.98,.94),y);
    vec2 g=vec2(atan(d.z,d.x)*40.,y*40.); vec2 i=floor(g); float s=h(i); vec2 f=fract(g)-.5;
    float st=step(.985,s)*smoothstep(.25,.0,length(f))*(.6+.4*sin(t*2.+s*50.));
    c+=vec3(1.,.85,.5)*st*.15;
    float rib=smoothstep(.03,.0,abs(fract(atan(d.z,d.x)/6.2832*16.)-.5)-.47);
    float ring=smoothstep(.02,.0,abs(fract(y*5.)-.5)-.47);
    c=mix(c,vec3(.78,.62,.33),(rib+ring)*.8*(1.-y*.4));
    c+=vec3(.25,.2,.1)*smoothstep(.9,1.,y);
    gl_FragColor=vec4(c,1.);}`,
});
mesh(new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), domeMat, 0, H, 0);
// duvar ışık şeritleri
for (const y of [0.12, H - 0.4]) {
  const s = mesh(new THREE.TorusGeometry(R - 0.05, 0.07, 6, 120, Math.PI * 2 - 2 * gapA), glowMat(y < 1 ? '#ffd9a0' : '#fff1d6'), 0, y, 0);
  s.rotation.x = Math.PI / 2; s.rotation.z = -Math.PI / 2 + gapA;
}
// sütunlar
const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.55, roughness: 0.3 });
const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfbf6ec, metalness: 0.0, roughness: 0.3 });
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < gapA + 0.12) continue;
  const x = Math.sin(a) * (R - 1.1), z = Math.cos(a) * (R - 1.1);
  const p = mesh(new THREE.CylinderGeometry(0.7, 0.8, H, 20), pillarMat, x, H / 2, z); p.castShadow = true;
  mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 20), goldMat, x, 0.25, z); mesh(new THREE.CylinderGeometry(1.05, 0.8, 0.7, 20), goldMat, x, H - 0.35, z);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, H - 2, 6), glowMat('#ffd38a'), x - Math.sin(a) * 0.72, H / 2, z - Math.cos(a) * 0.72);
}

// ---------- Çeşme + hologram ----------
const marble = new THREE.MeshStandardMaterial({ color: 0xe9e6f5, roughness: 0.2, metalness: 0.1 });
const basin = mesh(new THREE.LatheGeometry([[FR - 0.4, 0], [FR, 0], [FR + 0.15, 0.7], [FR - 0.1, 0.85], [FR - 0.35, 0.75], [FR - 0.4, 0.3]].map(p => new THREE.Vector2(...p)), 64), marble);
basin.castShadow = true;
mesh(new THREE.CylinderGeometry(0.5, 0.9, 2.2, 24), marble, 0, 1.1, 0);
mesh(new THREE.CylinderGeometry(1.3, 0.4, 0.4, 32), goldMat, 0, 2.3, 0);
const water = mesh(new THREE.CircleGeometry(FR - 0.35, 64), new THREE.ShaderMaterial({
  uniforms: U, transparent: true,
  vertexShader: `varying vec2 vU; void main(){vU=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 vU; uniform float t; void main(){ float r=length(vU);
    float w=sin(r*6.-t*3.)*.5+.5; w*=w; vec3 c=mix(vec3(.05,.35,.7),vec3(.5,.95,1.),w*.6+.1);
    gl_FragColor=vec4(c*1.3,.85);}`,
}), 0, 0.62, 0);
water.rotation.x = -Math.PI / 2;
{ // su fıskiyesi parçacıkları
  const N = 700, g = new THREE.BufferGeometry(), seed = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 seed; uniform float t; varying float vA;
    void main(){ float T=fract(t*.55+seed.x); float a=seed.y*6.2832; float s=1.2+seed.z*2.0; float tt=T*1.5;
      vec3 p=vec3(cos(a)*s*tt, 2.5+6.2*tt-4.6*tt*tt, sin(a)*s*tt); if(p.y<.6) p.y=.6;
      vA=(1.-T)*.9; vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=(70./-mv.z)*(.6+seed.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.6,.9,1.)*1.6, smoothstep(.5,.0,d)*vA);} `,
  }));
  pts.frustumCulled = false; scene.add(pts);
}
const holoTex = canvasTex(2048, 256, (x, w, h) => {
  x.font = '800 150px system-ui,sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#ffcf7a'; x.shadowColor = '#ffa53c'; x.shadowBlur = 30;
  x.fillText('OYUN MERKEZİ  ✦  OYUN MERKEZİ  ✦', 30, h / 2 + 8);
});
const holo = mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.6, 64, 1, true), new THREE.MeshBasicMaterial({ map: holoTex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 7.6, 0);
const rings = [];
for (const [r, y, c] of [[4.3, 6.5, '#ffd38a'], [4.6, 8.7, '#ffffff'], [2.2, 10.3, '#ffb86b']]) { const t = mesh(new THREE.TorusGeometry(r, 0.06, 8, 96), glowMat(c), 0, y, 0); t.rotation.x = Math.PI / 2; rings.push(t); }
const gem = mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshBasicMaterial({ color: 0xffc46b, wireframe: true, toneMapped: false }), 0, 11.6, 0);
mesh(new THREE.CylinderGeometry(0.3, 1.4, 9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 7, 0);

// ---------- Dekor: atari makineleri, banklar, bitkiler, dronlar ----------
function arcade(x, z, c1, c2, label) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.lookAt(0, 0, 0); scene.add(g);
  const body = new THREE.MeshStandardMaterial({ color: new THREE.Color(c2).multiplyScalar(0.5), roughness: 0.4, metalness: 0.3 });
  mesh(new THREE.BoxGeometry(1.6, 1.2, 1.1), body, 0, 0.6, 0, g).castShadow = true;
  mesh(new THREE.BoxGeometry(1.6, 1.6, 0.7), body, 0, 2.0, -0.2, g).castShadow = true;
  const scr = canvasTex(256, 200, (x2, w, h) => { const gg = x2.createLinearGradient(0, 0, 0, h); gg.addColorStop(0, c2); gg.addColorStop(1, '#05051a'); x2.fillStyle = gg; x2.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x2.fillStyle = Math.random() > .5 ? c1 : '#fff'; x2.fillRect(Math.random() * w | 0, Math.random() * h | 0, 6, 6); } x2.font = '900 44px monospace'; x2.fillStyle = '#fff'; x2.textAlign = 'center'; x2.fillText(label, w / 2, h / 2 + 14); });
  const s = mesh(new THREE.PlaneGeometry(1.3, 1.0), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }), 0, 2.0, 0.16, g); s.rotation.x = -0.15;
  mesh(new THREE.BoxGeometry(1.6, 0.4, 0.8), glowMat(c1), 0, 3.0, -0.15, g);
  mesh(new THREE.BoxGeometry(1.5, 0.1, 0.5), new THREE.MeshStandardMaterial({ color: 0x111122 }), 0, 1.25, 0.35, g);
  for (const [bx, bc] of [[-0.4, '#ff4060'], [0.1, '#40ff90'], [0.4, '#40a0ff']]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), glowMat(bc), bx, 1.32, 0.4, g);
}
arcade(-14, 9, '#ff5ab4', '#6a20ff', 'PLAY'); arcade(14, 9, '#5affd0', '#0060ff', '1UP');
arcade(-17, -4, '#ffd84a', '#ff3b1f', 'COIN'); arcade(17, -4, '#a8ff60', '#008a50', 'GO!');
const benchMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6 });
for (const a of [0.5, 2.6, 3.7, 5.8]) {
  const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.5, 0, Math.cos(a) * 9.5); g.rotation.y = a; scene.add(g);
  mesh(new THREE.BoxGeometry(3, 0.15, 0.8), benchMat, 0, 0.55, 0, g).castShadow = true;
  mesh(new THREE.BoxGeometry(3, 0.7, 0.12), benchMat, 0, 1.0, 0.38, g);
  for (const sx of [-1.3, 1.3]) mesh(new THREE.BoxGeometry(0.12, 0.55, 0.7), goldMat, sx, 0.27, 0, g);
}
const leafMat = new THREE.MeshStandardMaterial({ color: 0x2fae66, roughness: 0.7, flatShading: true });
function plant(x, z, s = 1) {
  mesh(new THREE.CylinderGeometry(0.6 * s, 0.45 * s, 0.9 * s, 16), goldMat, x, 0.45 * s, z);
  for (let i = 0; i < 4; i++) { const l = mesh(new THREE.IcosahedronGeometry((0.55 + Math.random() * 0.3) * s, 0), leafMat, x + (Math.random() - .5) * 0.6 * s, (1.2 + i * 0.45) * s, z + (Math.random() - .5) * 0.6 * s); l.castShadow = true; }
}
for (const a of [1.15, 2.0, 4.3, 5.15]) plant(Math.sin(a) * 18.5, Math.cos(a) * 18.5, 1.3);
const drones = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group(); scene.add(g);
  mesh(new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfdfbf6, metalness: .1, roughness: .25 }), 0, 0, 0, g);
  mesh(new THREE.SphereGeometry(0.1, 8, 8), glowMat(['#7fd4ff', '#ff5ab4', '#ffd84a'][i % 3]), 0, -0.2, 0.15, g);
  const rr = mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 24), glowMat('#c38bff'), 0, 0, 0, g); rr.rotation.x = Math.PI / 2;
  drones.push({ g, a: Math.random() * 6, r: 6 + Math.random() * 10, y: 4 + Math.random() * 6, s: 0.1 + Math.random() * 0.15, z: i < 2 ? -1 : 0 });
}

// ---------- Koridor ----------
const cMat = new THREE.MeshStandardMaterial({ map: wallTex.clone(), roughness: 0.6, metalness: 0.0 });
cMat.map.repeat.set(L / 7, 1); cMat.map.needsUpdate = true;
for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(L, H), cMat, s * CW / 2, H / 2, Z0 - L / 2); w.rotation.y = -s * Math.PI / 2; }
mesh(new THREE.PlaneGeometry(CW, H), cMat, 0, H / 2, ZEND);
const vaultMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: U,
  vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 vP; uniform float t;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){ float th=atan(vP.x,vP.z); float up=-cos(th);
    vec3 c=mix(vec3(.95,.9,.8),vec3(1.,.98,.94),up);
    vec2 g=vec2(th*14.,vP.y*.9); vec2 i=floor(g); float s=h(i); vec2 f=fract(g)-.5;
    c-=vec3(.06,.08,.12)*step(.5,fract(th*2.546))*.0; c=mix(c,vec3(.8,.65,.38),smoothstep(.04,.0,abs(fract(vP.y/3.75)-.5)-.46)*.5);
    c+=vec3(.05)*smoothstep(.97,1.,up);
    gl_FragColor=vec4(c,1.);}`,
});
const vault = mesh(new THREE.CylinderGeometry(CW / 2, CW / 2, L, 32, 1, true, Math.PI / 2, Math.PI), vaultMat, 0, H, Z0 - L / 2);
vault.rotation.x = Math.PI / 2;
for (let z = Z0 - 4; z > ZEND; z -= 7.5) { const t = mesh(new THREE.TorusGeometry(CW / 2 - 0.1, 0.12, 8, 48, Math.PI), goldMat, 0, H, z); mesh(new THREE.TorusGeometry(CW / 2 - 0.3, 0.05, 6, 48, Math.PI), glowMat('#ffd38a'), 0, H, z); }
for (const s of [-1, 1]) for (const y of [0.12, H - 0.3]) mesh(new THREE.BoxGeometry(0.1, 0.1, L), glowMat(y < 1 ? '#ffd9a0' : '#fff1d6'), s * (CW / 2 - 0.06), y, Z0 - L / 2);
// halı
const carpet = mesh(new THREE.PlaneGeometry(5, L - 2), new THREE.MeshStandardMaterial({ map: canvasTex(128, 512, (x, w, h) => { x.fillStyle = '#b0413e'; x.fillRect(0, 0, w, h); x.fillStyle = '#f3dfae'; x.fillRect(6, 0, 6, h); x.fillRect(w - 12, 0, 6, h); for (let y = 0; y < h; y += 64) { x.beginPath(); x.moveTo(w / 2, y + 12); x.lineTo(w / 2 + 20, y + 32); x.lineTo(w / 2, y + 52); x.lineTo(w / 2 - 20, y + 32); x.fill(); } }, [1, L / 8]), roughness: 0.9 }), 0, 0.03, Z0 - L / 2 - 1);
carpet.rotation.x = -Math.PI / 2; carpet.receiveShadow = true;
// koridor girişi kemeri + tabela
function archPts(w, h, n = 48) {
  const pts = [], r = w / 2, c = h - r;
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(-r, c * i / 8, 0));
  for (let i = 1; i < n; i++) { const a = Math.PI - Math.PI * i / n; pts.push(new THREE.Vector3(Math.cos(a) * r, c + Math.sin(a) * r, 0)); }
  for (let i = 8; i >= 0; i--) pts.push(new THREE.Vector3(r, c * i / 8, 0));
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
}
function textPlane(lines, w, h, opt = {}) {
  const ratio = w / h, cw = 1024, ch = Math.round(cw / ratio);
  const t = canvasTex(cw, ch, (x) => {
    if (opt.bg) { x.fillStyle = opt.bg; x.beginPath(); x.roundRect(6, 6, cw - 12, ch - 12, ch * 0.18); x.fill(); x.strokeStyle = opt.border || '#c9a54a'; x.lineWidth = 8; x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach(([txt, size, col, y]) => { x.font = `800 ${size * ch}px system-ui,sans-serif`; x.fillStyle = col; x.shadowColor = col; x.shadowBlur = opt.glow ?? 20; x.fillText(txt, cw / 2, y * ch, cw - 40); });
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
}
{
  const a = new THREE.Mesh(new THREE.TubeGeometry(archPts(CW - 0.6, H + 2), 120, 0.45, 12), goldMat); a.position.set(0, 0, Z0 + 0.3); scene.add(a);
  const b = new THREE.Mesh(new THREE.TubeGeometry(archPts(CW - 1.6, H + 1.4), 120, 0.1, 8), glowMat('#ff5ab4')); b.position.set(0, 0, Z0 + 0.3); scene.add(b);
  const sign = textPlane([['OYUNLAR', 0.55, '#8a6420', 0.38], ['▼ kapılara yürü, ışınlan ▼', 0.2, '#b0413e', 0.8]], 9, 2.6, { bg: 'rgba(255,250,240,.95)', glow: 0 });
  sign.position.set(0, H - 1.5, Z0 + 0.7); scene.add(sign);
  const end = textPlane([['YAKINDA', 0.4, '#8a6420', 0.35], ['daha fazla oyun kapısı', 0.2, '#b0413e', 0.72]], 8, 3, { bg: 'rgba(255,250,240,.95)', glow: 0 });
  end.position.set(0, 6, ZEND + 0.1); scene.add(end);
}

// ---------- Kapılar ----------
const portalVS = `varying vec2 vU; void main(){vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const portalFS = `varying vec2 vU; uniform float t,asp,closed; uniform vec3 A,B;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec2 p=vec2(vU.x-.5, vU.y*asp); float cy=asp-.5;
  float top=length(p-vec2(0.,cy)); if(p.y>cy && top>.5) discard;
  float e=min(.5-abs(p.x), p.y>cy ? .5-top : 9.);
  vec3 col;
  if(closed>.5){ float sl=smoothstep(.35,.5,abs(fract(p.y*7.)-.5)); col=mix(vec3(.72,.66,.56),vec3(.86,.81,.72),sl)+A*.03; col+=A*smoothstep(.05,.0,e)*.6; }
  else{
    vec2 d=p-vec2(0.,asp*.48); float r=length(d), a=atan(d.y,d.x);
    float s1=sin(a*5.+r*13.-t*3.2)*.5+.5, s2=sin(-a*3.+r*21.+t*2.1)*.5+.5;
    col=mix(B*.6,A,s1*s2+.15*s1);
    col+=A*smoothstep(1.,.0,r)*.55+vec3(1.)*smoothstep(.35,.0,r)*.5;
    col+=vec3(1.)*smoothstep(.07,.0,e)*1.2;
    vec2 gp=floor(vU*vec2(40.,80.)+vec2(0.,-t*6.)); col+=step(.992,h(gp))*1.5;
  }
  gl_FragColor=vec4(col,1.);}`;
const doors = [];
GAMES.forEach((G, i) => {
  const side = i % 2 === 0 ? -1 : 1, k = Math.floor(i / 2), z = Z0 - 12 - k * SP;
  const g = new THREE.Group(); g.position.set(side * CW / 2, 0, z); g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(g);
  const cA = new THREE.Color(G.renk[0]), cB = new THREE.Color(G.renk[1]);
  // girinti
  mesh(new THREE.BoxGeometry(DW + 3.2, DH + 2.4, 0.3), new THREE.MeshStandardMaterial({ color: 0xe2d3b5, roughness: .5, metalness: 0 }), 0, (DH + 2.4) / 2, 0.05, g);
  const pm = new THREE.ShaderMaterial({ uniforms: { t: U.t, asp: { value: DH / DW }, closed: { value: G.hazir ? 0 : 1 }, A: { value: cA }, B: { value: cB } }, vertexShader: portalVS, fragmentShader: portalFS, toneMapped: false });
  const portal = mesh(new THREE.PlaneGeometry(DW, DH).translate(0, DH / 2, 0), pm, 0, 0.02, 0.25, g);
  const fr = new THREE.Mesh(new THREE.TubeGeometry(archPts(DW + 0.7, DH + 0.35), 120, 0.38, 12), goldMat); fr.position.z = 0.35; g.add(fr);
  const gl = new THREE.Mesh(new THREE.TubeGeometry(archPts(DW + 1.5, DH + 0.75), 120, 0.08, 8), glowMat(G.hazir ? G.renk[0] : '#d8c29a')); gl.position.z = 0.4; g.add(gl);
  for (const sx of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.2, 12), goldMat, sx * (DW / 2 + 1.1), 0.6, 0.7, g); mesh(new THREE.SphereGeometry(0.28, 16, 12), glowMat(G.hazir ? G.renk[0] : '#e8dcc4'), sx * (DW / 2 + 1.1), 1.45, 0.7, g); }
  const step = mesh(new THREE.CylinderGeometry(DW / 2 + 0.8, DW / 2 + 1, 0.18, 48, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xfbf6ec, metalness: 0, roughness: .3 }), 0, 0.09, 0.3, g);
  const pc = goalPct(G.id), sign = textPlane([[G.ad.toUpperCase(), 0.34, '#5a3f12', 0.38], [G.hazir ? G.alt + (pc !== null ? `  ·  🏆 %${pc}` : '') : 'YAKINDA', 0.22, G.hazir ? G.renk[1] : '#a09080', 0.76]], 7, 1.9, { bg: 'rgba(255,250,240,.96)', border: G.hazir ? G.renk[1] : '#c8a25a', glow: 0 });
  sign.position.set(0, DH + 2.0, 0.5); g.add(sign);
  if (!G.hazir) { const yk = textPlane([['YAKINDA', 0.5, '#6b5230', 0.5]], 4, 1, { glow: 0 }); yk.position.set(0, DH * 0.45, 0.3); g.add(yk); }
  else { const l = new THREE.PointLight(cA, 8, 12, 1.8); l.position.set(0, 4, 2.5); g.add(l); }
  const wp = new THREE.Vector3(side * CW / 2, 0, z);
  doors.push({ G, side, z, pos: wp, portal, sign });
});

// ---------- Oyuncu ----------
const P = params();
const input = new Input(canvas, [{ act: 'jump', label: 'ZIPLA', size: 86 }, { act: 'key_KeyE', label: 'E', size: 70, right: 130, bottom: 30 }, { act: 'key_KeyQ', label: 'DRON', size: 56, right: 30, bottom: 130 }, { act: 'key_KeyG', label: 'DANS', size: 56, right: 100, bottom: 130 }]);
input.blocked = true;
let me = null, ctrl = null;
function collide(p) {
  if (p.z > Z0 + 0.6) {
    const r = Math.hypot(p.x, p.z), lim = R - 2.4;
    const inGap = Math.abs(p.x) < CW / 2 - 0.9 && p.z < 0;
    if (r > lim && !inGap) { p.x *= lim / r; p.z *= lim / r; }
    const fr = Math.hypot(p.x, p.z), m = FR + 0.6; if (fr < m) { p.x *= m / fr; p.z *= m / fr; }
  } else { p.x = Math.max(-CW / 2 + 0.9, Math.min(CW / 2 - 0.9, p.x)); p.z = Math.max(ZEND + 1, p.z); }
}
function camCollide(tx, ty, tz, cx, cy, cz) {
  if (cz < Z0 + 1) cx = Math.max(-CW / 2 + 0.5, Math.min(CW / 2 - 0.5, cx));
  else { const r = Math.hypot(cx, cz); if (r > R - 1) { cx *= (R - 1) / r; cz *= (R - 1) / r; } }
  return [cx, Math.min(cy, H + 3), Math.max(cz, ZEND + 0.5)];
}

// ---------- Ağ ----------
let room = null; const remotes = new Remotes(scene, m => makeAvatar(m.c, m.n));
const netEl = document.getElementById('net');
function startNet() {
  room = createRoom('lobi-' + P.room, {
    onReady: host => updNet(),
    onStatus: s => toast(s),
    onMessage: (from, m) => {
      if (room.isHost) room.relay(from, m);
      if (m.t === 'p') remotes.upd(m); else if (m.t === 'bye') remotes.del(m.id); else fun?.onMsg(m);
    },
    onLeave: id => { remotes.del(id); room.send({ t: 'bye', id }); },
    onHostLost: () => toast('Oda sahibi çıktı, yeniden bağlanılıyor…'),
  });
}
function updNet() { netEl.innerHTML = `Oda: <b>${P.room}</b><br>${remotes.size + 1} kişi lobide`; }
setInterval(() => room && updNet(), 1500);

// ---------- Başlangıç ekranı ----------
const COLORS = ['#ff7a3d', '#3db8ff', '#7dff6a', '#ff4fa3', '#ffd84a', '#a46bff', '#ffffff', '#20d6b5'];
const sw = document.getElementById('sw');
COLORS.forEach(c => { const i = document.createElement('i'); i.style.background = c; if (c === P.color) i.className = 'on'; i.onclick = () => { P.color = c; [...sw.children].forEach(e => e.className = ''); i.className = 'on'; }; sw.appendChild(i); });
document.getElementById('iname').value = P.name; document.getElementById('iroom').value = P.room;
document.getElementById('ctrl').textContent = touch ? 'Sol: joystick · Sağ: sürükle bak · ZIPLA' : 'WASD yürü · Fare bak (ekrana tıkla) · Space zıpla · Shift koş · Esc fareyi bırak';
function enter() {
  P.name = (document.getElementById('iname').value.trim() || 'Oyuncu' + (Math.random() * 99 | 0)).slice(0, 14);
  P.room = (document.getElementById('iroom').value.trim() || 'ekip').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'ekip';
  saveProfile(P);
  document.getElementById('start').classList.add('hidden'); document.getElementById('hud').classList.remove('hidden');
  document.getElementById('who').textContent = P.name;
  me = makeAvatar(P.color, ''); me.traverse(o => o.isMesh && (o.castShadow = true)); scene.add(me);
  let yaw = 0;
  const d = doors.find(d => d.G.id === P.from);
  if (d) { me.position.set(d.pos.x - d.side * 3.5, 0, d.z); yaw = d.side < 0 ? -Math.PI / 2 : Math.PI / 2; me.rotation.y = yaw + Math.PI; }
  else { me.position.set(0, 0, 13); me.rotation.y = Math.PI; }
  ctrl = new TPController(camera, input, { collide, camCollide, speed: 7, yaw, dist: 6.5 });
  input.blocked = false; if (!touch) canvas.requestPointerLock?.();
  startNet(); audio(); sfx.scene('lobi');
}
document.getElementById('go').onclick = enter;
for (const id of ['iname', 'iroom']) document.getElementById(id).addEventListener('keydown', e => e.key === 'Enter' && enter());
if (P.from && P.name) enter();

// ---------- Ses ----------
let AC = null;
function audio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch {} }
function whoosh() {
  if (!AC) return; const n = AC.sampleRate * 1.2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(200, AC.currentTime); f.frequency.exponentialRampToValueAtTime(3500, AC.currentTime + 1);
  const g = AC.createGain(); g.gain.value = 0.6; s.connect(f).connect(g).connect(AC.destination); s.start();
  const o = AC.createOscillator(), og = AC.createGain(); o.frequency.setValueAtTime(180, AC.currentTime); o.frequency.exponentialRampToValueAtTime(1400, AC.currentTime + 0.9);
  og.gain.setValueAtTime(0.15, AC.currentTime); og.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + 1); o.connect(og).connect(AC.destination); o.start(); o.stop(AC.currentTime + 1);
}

// ---------- UI yardımcıları ----------
const hintEl = document.getElementById('hint'), toastEl = document.getElementById('toast');
let toastT = 0;
function toast(s) { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); }
let leaving = false;
function teleport(d) {
  if (leaving) return; leaving = true; whoosh(); sfx.duck(.2, 1); input.blocked = true;
  document.getElementById('flash').classList.add('on'); document.exitPointerLock?.();
  room?.send({ t: 'bye', id: room.id });
  setTimeout(() => { location.href = d.G.disari ? d.G.url : d.G.url + qs(P); }, 750);
}
addEventListener('pageshow', e => { if (e.persisted) { leaving = false; input.blocked = false; document.getElementById('flash').classList.remove('on'); } });

// ---------- Döngü ----------
const fun = setupFun({ scene, getMe: () => me, input, toast: s => toast(s), room: () => room, P, FR, audio: () => { audio(); return AC; } });
let droneBusy = false;
const clock = new THREE.Clock(); let sendT = 0, lastHint = '';
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05); U.t.value += dt;
  holo.rotation.y += dt * 0.3; rings.forEach((r, i) => r.rotation.z += dt * (i % 2 ? -0.4 : 0.6)); gem.rotation.y += dt * 0.8; gem.rotation.x += dt * 0.3;
  drones.forEach((d, i) => { if (i === 0 && droneBusy) return; d.a += dt * d.s; const x = Math.sin(d.a) * d.r, z = Math.cos(d.a * 1.3) * d.r * 0.8; d.g.position.set(x, d.y + Math.sin(d.a * 3) * 0.6, z); d.g.rotation.y += dt; });
  if (me && ctrl) {
    input.update();
    const sp = ctrl.update(dt, me); me.animate(dt, sp, false);
    sun.position.set(me.position.x + 8, 30, me.position.z + 6); sun.target.position.copy(me.position);
    let hint = '';
    for (const d of doors) {
      const dz = Math.abs(me.position.z - d.z), near = dz < 6 && Math.sign(me.position.x) === d.side && Math.abs(me.position.x) > 1.5;
      d.sign.scale.setScalar(THREE.MathUtils.lerp(d.sign.scale.x, near ? 1.08 : 1, dt * 6));
      if (!near) continue;
      hint = d.G.hazir ? `➜ Kapıdan geç: ${d.G.ad}` : `${d.G.ad} · YAKINDA`;
      if (d.G.hazir && dz < 2.3 && Math.abs(me.position.x) > CW / 2 - 1.25) teleport(d);
    }
    { const f = fun.tick(dt, drones); droneBusy = f.droneBusy; if (!hint) hint = f.hint; }
    if (hint !== lastHint) { hintEl.textContent = hint; hintEl.classList.toggle('on', !!hint); lastHint = hint; }
    sendT -= dt;
    if (room && sendT <= 0) { sendT = 1 / 12; room.send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +me.position.x.toFixed(2), y: +me.position.y.toFixed(2), z: +me.position.z.toFixed(2), r: +me.rotation.y.toFixed(2), a: 0, anim: me.anim || undefined }); }
  } else {
    const a = U.t.value * 0.08; camera.position.set(Math.sin(a) * 15, 7, Math.cos(a) * 15); camera.lookAt(0, 6, 0);
  }
  remotes.tick(dt);
  composer.render();
}
window.DBG = { get me() { return me; }, get ctrl() { return ctrl; } };
loop();
