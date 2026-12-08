import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

// Animasyonlu insan modeli (Quaternius Universal Animation Library, CC0). Bir kez yüklenir, her avatar kopyalar.
let CHAR = null;
const charP = new Promise(res => new GLTFLoader().load(new URL('../assets/char/insan.glb', import.meta.url).href, g => { CHAR = g; res(g); }, undefined, () => res(null)));
function upgrade(g, color, helmet) {
  charP.then(src => {
    if (!src) return;
    const m = skClone(src.scene), h = 1.78; m.scale.setScalar(1.75 / h); // model metre ölçeğinde (~1.78 m)
    const tint = new THREE.Color(color);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material = o.material.clone(); if (o.material.name === 'M_Main') { o.material.color.copy(helmet ? new THREE.Color(0xeeeef2) : tint); o.material.roughness = .5; } else { o.material.color.copy(helmet ? tint : tint.clone().multiplyScalar(.35)); } } });
    g.children.forEach(c => { if (c.isMesh || (c.isGroup && c !== g.hand?.parent)) c.visible = false; });
    for (const p of Object.values(g.parts)) p.visible = false;
    g.add(m); g.model = m;
    const bones = {}; m.traverse(o => { if (o.isBone) bones[o.name] = o; });
    if (bones.hand_r && g.hand) { const hp = new THREE.Group(); bones.hand_r.add(hp); hp.scale.setScalar(h / 1.75); hp.add(g.hand); g.hand.position.set(0, .05, 0); }
    if (helmet && bones.head) { const gl = new THREE.Mesh(new THREE.SphereGeometry(.2 * h / 1.75, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, transparent: true, opacity: .25, roughness: 0, clearcoat: 1 })); gl.position.y = .1 * h / 1.75; bones.head.add(gl); }
    const mixer = new THREE.AnimationMixer(m), acts = {};
    for (const c of src.animations) acts[c.name] = mixer.clipAction(c);
    let cur = null; const play = (n, f = .25) => { const a = acts[n] || acts.Idle_Loop; if (!a || a === cur) return; a.reset().setEffectiveWeight(1).fadeIn(f).play(); if (cur) cur.fadeOut(f); cur = a; };
    for (const n of ['Jump_Start', 'Jump_Land', 'Interact', 'PickUp_Table', 'Punch_Jab', 'Hit_Chest', 'Roll', 'Death01']) if (acts[n]) { acts[n].setLoop(THREE.LoopOnce); acts[n].clampWhenFinished = true; }
    play('Idle_Loop', 0);
    g.play = n => play(n);
    let once = 0;
    g.animate = (dt, speed = 0, acting, msg) => {
      const want = msg?.anim || g.anim;
      if (once > 0) once -= dt;
      else if (want) play(want);
      else if (acting) { play('Interact', .15); once = .6; }
      else play(speed < .3 ? 'Idle_Loop' : speed < 3.2 ? 'Walk_Loop' : speed < 6.5 ? 'Jog_Fwd_Loop' : 'Sprint_Loop');
      const k = speed < .3 ? 1 : speed < 3.2 ? speed / 1.6 : speed < 6.5 ? speed / 4 : speed / 7; if (cur) cur.timeScale = Math.max(.6, Math.min(1.6, k));
      mixer.update(dt);
    };
  });
}

export function nameTag(text, color = '#fff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const x = c.getContext('2d'); x.font = '700 56px system-ui,sans-serif';
  const w = Math.min(500, x.measureText(text).width + 60);
  x.fillStyle = 'rgba(10,14,30,.62)'; x.beginPath(); x.roundRect((512 - w) / 2, 14, w, 84, 42); x.fill();
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 58);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, transparent: true }));
  s.scale.set(2.2, 0.48, 1); s.renderOrder = 10; return s;
}

// Sevimli "fasulye" karakter; helmet=true → astronot
export function makeAvatar(color = '#ff7a3d', name = '', { helmet = false } = {}) {
  const g = new THREE.Group();
  const main = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 });
  const suit = helmet ? new THREE.MeshStandardMaterial({ color: 0xeeeef2, roughness: 0.6 }) : main;
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.15, metalness: 0.6 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xe8fbff });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };

  const body = add(new THREE.CapsuleGeometry(0.42, 0.5, 8, 18), suit, 0, 1.08, 0);
  if (helmet) { add(new THREE.CapsuleGeometry(0.43, 0.12, 6, 16), main, 0, 0.95, 0).scale.set(1.01, 0.55, 1.01); }
  // yüz camı
  const visor = add(new THREE.SphereGeometry(0.3, 24, 16, Math.PI / 2 - 1.2, 2.4, 0.9, 1.25), dark, 0, 1.36, 0.17);
  visor.scale.set(1.15, 0.8, 1);
  add(new THREE.CapsuleGeometry(0.035, 0.07, 4, 8), glow, -0.11, 1.4, 0.46);
  add(new THREE.CapsuleGeometry(0.035, 0.07, 4, 8), glow, 0.11, 1.4, 0.46);
  if (helmet) {
    add(new THREE.BoxGeometry(0.62, 0.62, 0.3), new THREE.MeshStandardMaterial({ color: 0xd9d9e0, roughness: .5 }), 0, 1.15, -0.45);
    const gl = add(new THREE.SphereGeometry(0.62, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.18, roughness: 0, metalness: 0, clearcoat: 1 }), 0, 1.38, 0.02);
    gl.castShadow = false;
  }
  const limb = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  const mkPivot = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); return p; };
  const legL = mkPivot(-0.19, 0.6), legR = mkPivot(0.19, 0.6);
  add(limb(0.14, 0.28), suit, 0, -0.3, 0, legL); add(limb(0.14, 0.28), suit, 0, -0.3, 0, legR);
  const armL = mkPivot(-0.5, 1.22), armR = mkPivot(0.5, 1.22);
  add(limb(0.11, 0.34), suit, 0, -0.26, 0, armL); add(limb(0.11, 0.34), suit, 0, -0.26, 0, armR);
  const hand = new THREE.Group(); hand.position.set(0, -0.55, 0.05); armR.add(hand);
  armL.rotation.z = 0.12; armR.rotation.z = -0.12;

  let tag = null;
  if (name) { tag = nameTag(name); tag.position.y = 2.55 + (helmet ? 0.15 : 0); g.add(tag); }
  let ph = 0;
  g.hand = hand; g.body = body; g.parts = { legL, legR, armL, armR };
  g.animate = (dt, speed, acting) => {
    ph += dt * (4 + speed * 1.6);
    const s = Math.min(1, speed / 5), sw = Math.sin(ph) * 0.9 * s;
    legL.rotation.x = sw; legR.rotation.x = -sw; armL.rotation.x = -sw * 0.8;
    if (acting) { armR.rotation.x = -1.0 + Math.sin(performance.now() / 70) * 0.35; }
    else armR.rotation.x = sw * 0.8;
    body.position.y = 1.08 + Math.abs(Math.sin(ph)) * 0.06 * s + Math.sin(performance.now() / 600) * 0.015;
  };
  upgrade(g, color, helmet);
  return g;
}
