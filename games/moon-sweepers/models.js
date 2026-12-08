import * as THREE from 'three';
import { add, glow, canvasTex, heightAt } from './world.js?v=0912-0117';

const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: .45 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: .4 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: .5, metalness: .4 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: .3, metalness: .8 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xb5651d, roughness: .7 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x1a2c6e, roughness: .2, metalness: .7 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: .9 }),
};
export const KIND_COL = { toz: 0xd8d8dc, kum: 0xe8c36a, tugla: 0xb5532e };
const capGeo = new THREE.CapsuleGeometry(.17, .38, 6, 12); capGeo.rotateZ(Math.PI / 2);
const capMat = {}; for (const k in KIND_COL) capMat[k] = new THREE.MeshStandardMaterial({ color: KIND_COL[k], roughness: .4, metalness: .2 });
export function capsuleMesh(k) { const g = new THREE.Group(); const c = add(capGeo, capMat[k] || capMat.toz, 0, .2, 0, g); add(new THREE.CylinderGeometry(.18, .18, .08, 12).rotateZ(Math.PI / 2), M.orange, 0, .2, 0, g); return g; }

// ---------- el aletleri (birinci şahıs görünümü) ----------
export function toolView(t) {
  const g = new THREE.Group(), cm = new THREE.MeshStandardMaterial({ color: t.renk, roughness: .35 });
  if (t.tip === 'firca') {
    add(new THREE.BoxGeometry(.05, .05, .5), cm, 0, 0, -.2, g);
    add(new THREE.BoxGeometry(.06, .07, .12), M.white, 0, -.05, -.46, g);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.055, .04, .02), new THREE.MeshStandardMaterial({ color: 0xffffff }), 0, -.1, -.41 - i * .025, g);
    g.userData.head = new THREE.Vector3(0, -.1, -.46);
  } else if (t.tip === 'supurge') {
    const s = add(new THREE.CylinderGeometry(.025, .025, 1.3, 8), M.wood, 0, -.1, -.45, g); s.rotation.x = 1.1;
    add(new THREE.BoxGeometry(.3, .25, .12), new THREE.MeshStandardMaterial({ color: 0xe8c06a, roughness: 1 }), 0, -.42, -1.0, g);
  } else if (t.tip === 'genis') {
    const s = add(new THREE.CylinderGeometry(.025, .025, 1.4, 8), M.metal, 0, -.1, -.5, g); s.rotation.x = 1.15;
    add(new THREE.BoxGeometry(t.r * 1.1, .12, .16), cm, 0, -.4, -1.1, g);
    add(new THREE.BoxGeometry(t.r * 1.1, .06, .1), M.dark, 0, -.48, -1.1, g);
  } else if (t.tip === 'cekic') {
    const s = add(new THREE.CylinderGeometry(.03, .03, .5, 8), M.dark, 0, 0, -.25, g); s.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(.22, .1, .1), cm, 0, .02, -.48, g);
    add(new THREE.BoxGeometry(.04, .04, .04), glow('#3db8ff', 3), .12, .02, -.48, g);
  }
  return g;
}

// ---------- binalar ----------
const beltTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#2a2d33'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ff7a1a'; x.lineWidth = 6; for (let y = 0; y < h; y += 64) { x.beginPath(); x.moveTo(12, y + 44); x.lineTo(32, y + 20); x.lineTo(52, y + 44); x.stroke(); } x.fillStyle = '#1b1d22'; for (let y = 0; y < h; y += 16) x.fillRect(0, y, w, 3); });
beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
export const beltMats = [];
export function beltY(x, z) { return Math.max(heightAt(x, z), 0.2) + .45; }
export function buildingMesh(b, D) {
  const g = new THREE.Group(); g.userData.b = b;
  if (b.tip === 'bant') {
    const dx = b.x2 - b.x, dz = b.z2 - b.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 2)), yaw = Math.atan2(dx, dz);
    const bm = new THREE.MeshStandardMaterial({ map: beltTex.clone(), roughness: .6 }); bm.map.repeat.set(1, L / 2); bm.map.needsUpdate = true; beltMats.push(bm); g.userData.bm = bm;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, ax = b.x + dx * t0, az = b.z + dz * t0, bx = b.x + dx * t1, bz = b.z + dz * t1;
      const ya = beltY(ax, az), yb = beltY(bx, bz), seg = Math.hypot(bx - ax, bz - az, yb - ya);
      const s = new THREE.Group(); s.position.set((ax + bx) / 2, (ya + yb) / 2, (az + bz) / 2); s.rotation.order = 'YXZ'; s.rotation.y = yaw; s.rotation.x = -Math.atan2(yb - ya, Math.hypot(bx - ax, bz - az)); g.add(s);
      const belt = add(new THREE.BoxGeometry(.7, .06, seg + .02), bm, 0, 0, 0, s);
      belt.material = bm; const uv = belt.geometry.attributes.uv; // band dokusu boyuna
      for (const sx of [-.4, .4]) add(new THREE.BoxGeometry(.08, .14, seg + .02), M.metal, sx, .03, 0, s);
      const leg = add(new THREE.CylinderGeometry(.04, .04, 1, 6), M.dark, 0, -.5, 0, s);
    }
  } else if (b.tip === 'yukleyici') {
    add(new THREE.BoxGeometry(1.2, .9, 1.2), M.white, 0, .45, 0, g);
    add(new THREE.CylinderGeometry(.7, .4, .7, 4, 1, true), M.orange, 0, 1.25, 0, g).rotation.y = Math.PI / 4;
    add(new THREE.BoxGeometry(.4, .1, .4), glow('#ffb000', 2), 0, .95, .62, g);
  } else if (b.tip === 'robot1' || b.tip === 'robot2') {
    const big = b.tip === 'robot2';
    add(new THREE.BoxGeometry(1.4, 1.4, 1.1), M.white, 0, .7, 0, g); add(new THREE.BoxGeometry(1.45, .2, 1.15), big ? M.orange : M.dark, 0, 1.2, 0, g);
    add(new THREE.BoxGeometry(.8, .4, .05), new THREE.MeshBasicMaterial({ color: 0x0f1218 }), 0, .85, .56, g);
    g.userData.lamp = add(new THREE.SphereGeometry(.09, 8, 6), glow('#7dff6a', 3), .5, 1.45, 0, g);
    const ring = add(new THREE.RingGeometry(D.alan - .1, D.alan, 64), new THREE.MeshBasicMaterial({ color: 0x3db8ff, transparent: true, opacity: .25, side: THREE.DoubleSide }), 0, .08, 0, g); ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
    const rb = new THREE.Group(); add(new THREE.CylinderGeometry(.35, .38, .16, 20), M.white, 0, .1, 0, rb); add(new THREE.SphereGeometry(.05, 8, 6), glow('#3db8ff', 3), 0, .2, .2, rb); g.userData.roomba = rb;
  } else if (b.tip === 'gunes') {
    add(new THREE.CylinderGeometry(.08, .08, 1.8, 8), M.metal, 0, .9, 0, g);
    const p = add(new THREE.BoxGeometry(2.4, .06, 1.6), M.panel, 0, 1.9, 0, g); p.rotation.x = -.45;
    for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(.02, .07, 1.6), M.metal, i * .8, 1.9, 0, g).rotation.x = -.45;
  } else if (b.tip === 'basinc') {
    add(new THREE.BoxGeometry(2.2, .3, 2.2), M.dark, 0, .15, 0, g);
    const c = add(new THREE.CylinderGeometry(.8, .8, 1.8, 20), M.metal, 0, 1.2, 0, g); c.rotation.z = Math.PI / 2;
    for (const x of [-.6, 0, .6]) add(new THREE.TorusGeometry(.82, .06, 8, 24), M.orange, x, 1.2, 0, g).rotation.y = Math.PI / 2;
    g.userData.lamp = add(new THREE.BoxGeometry(.5, .12, .05), glow('#ff4040', 2), 0, 2.15, .6, g);
    add(new THREE.BoxGeometry(.5, .5, .5), M.white, 0, .6, 1.2, g); add(new THREE.BoxGeometry(.5, .5, .5), M.white, 0, .6, -1.2, g);
  } else if (b.tip === 'pres') {
    add(new THREE.BoxGeometry(2.6, 1.0, 2.2), M.dark, 0, .5, 0, g);
    for (const x of [-1, 1]) add(new THREE.BoxGeometry(.3, 2.8, .3), M.orange, x * 1.1, 1.4, 0, g);
    add(new THREE.BoxGeometry(2.6, .4, 1.4), M.white, 0, 2.9, 0, g);
    g.userData.piston = add(new THREE.BoxGeometry(1.6, .5, 1.2), M.metal, 0, 2.2, 0, g);
    g.userData.lamp = add(new THREE.BoxGeometry(.5, .12, .05), glow('#ff4040', 2), 0, 3.2, .71, g);
  } else if (b.tip === 'garaj') {
    const h = add(new THREE.CylinderGeometry(3.2, 3.2, 7, 24, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe6e6e6, side: THREE.DoubleSide, roughness: .5 }), 0, 0, 0, g); h.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(6.6, .2, 7.2), M.dark, 0, .1, 0, g);
    add(new THREE.BoxGeometry(6.6, .4, .3), M.orange, 0, 3.0, 3.5, g);
    add(new THREE.BoxGeometry(.8, 1.6, .5), M.white, 3.8, .8, 3, g); add(new THREE.BoxGeometry(.6, .4, .05), glow('#3db8ff', 1.5), 3.8, 1.2, 3.26, g);
  } else if (b.tip === 'yuva') {
    add(new THREE.CylinderGeometry(2.4, 2.6, .4, 8), M.dark, 0, .2, 0, g);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78, l = add(new THREE.BoxGeometry(.3, 3.2, .3), M.metal, Math.cos(a) * 1.9, 1.6, Math.sin(a) * 1.9, g); l.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); }
    add(new THREE.CylinderGeometry(.9, .9, 2.6, 20), new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x2a9fff, emissiveIntensity: 1.2, transparent: true, opacity: .85 }), 0, 1.7, 0, g);
    add(new THREE.CylinderGeometry(1.5, 1.5, .4, 8), M.white, 0, 3.2, 0, g); add(new THREE.TorusGeometry(1.0, .08, 8, 32), glow('#3db8ff', 3), 0, 3.45, 0, g).rotation.x = Math.PI / 2;
  } else if (b.tip === 'jonas') {
    g.add(jonasMesh());
  }
  g.traverse(o => { if (o.isMesh && o.material?.transparent) o.castShadow = false; });
  return g;
}
export function jonasMesh() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = .55;
  add(new THREE.CylinderGeometry(.45, .5, .3, 12), M.dark, 0, 0, 0, body);
  add(new THREE.SphereGeometry(.22, 12, 8, 0, 7, 0, 1.4), M.metal, 0, .15, 0, body);
  add(new THREE.SphereGeometry(.07, 8, 6), glow('#ff3030', 3), 0, .05, .45, body);
  const dish = add(new THREE.SphereGeometry(.25, 12, 6, 0, 7, 0, 1), M.white, 0, .45, -.1, body); dish.rotation.x = -.6;
  const legs = [];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, p = new THREE.Group(); p.position.set(Math.cos(a) * .4, 0, Math.sin(a) * .4); p.rotation.y = -a; body.add(p);
    const u = add(new THREE.BoxGeometry(.5, .07, .07), M.metal, .25, .1, 0, p); u.rotation.z = .5; const d = add(new THREE.BoxGeometry(.07, .6, .07), M.dark, .48, -.2, 0, p); legs.push(p); }
  g.userData.legs = legs; g.userData.body = body; return g;
}
// ---------- araçlar ----------
export function vehicleMesh(v) {
  const g = new THREE.Group(), s = { itmeli: .8, mil: 1, aysup: 1.25, mega: 1.7 }[v.id];
  const b = new THREE.Group(); b.scale.setScalar(s); g.add(b);
  if (v.id === 'itmeli') {
    add(new THREE.BoxGeometry(1.4, 1.5, 1.6), M.white, 0, 1.0, 0, b); add(new THREE.BoxGeometry(1.45, .2, 1.65), M.orange, 0, 1.6, 0, b);
    add(new THREE.BoxGeometry(1.8, .3, .4), M.dark, 0, .3, 1.0, b);
    for (const x of [-.6, .6]) for (const z of [-.5, .5]) add(new THREE.CylinderGeometry(.25, .25, .2, 12), M.rubber, x, .25, z, b).rotation.z = Math.PI / 2;
  } else {
    add(new THREE.BoxGeometry(1.8, .7, 2.8), M.white, 0, .9, 0, b); add(new THREE.BoxGeometry(1.85, .15, 2.85), M.orange, 0, 1.3, 0, b);
    add(new THREE.BoxGeometry(1.2, .9, 1), new THREE.MeshStandardMaterial({ color: 0x1a4f9a, roughness: .1, metalness: .6 }), 0, 1.7, -.3, b);
    add(new THREE.BoxGeometry(2.4, .35, .5), M.dark, 0, .35, 1.7, b); add(new THREE.BoxGeometry(2.3, .05, .1), glow('#ffb000', 2.5), 0, .2, 1.95, b);
    if (v.id === 'mega') { add(new THREE.BoxGeometry(1.4, 1.2, 1.4), M.metal, 0, 1.9, .9, b); for (const x of [-.4, .4]) add(new THREE.ConeGeometry(.25, .5, 4), M.white, x, 2.75, .9, b); add(new THREE.SphereGeometry(.12, 8, 6), glow('#000', 1), 0, 2.2, 1.6, b); }
    for (const x of [-1, 1]) for (const z of [-.9, .9]) add(new THREE.CylinderGeometry(.45, .45, .35, 16), M.rubber, x, .45, z, b).rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(.03, .03, 1.2, 6), M.metal, -.7, 2.2, -1.1, b); add(new THREE.SphereGeometry(.08, 8, 6), glow('#ff4040', 3), -.7, 2.8, -1.1, b);
  }
  return g;
}
export function rocketFx(scene, x, y, z) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(.12, .5, 8), glow('#ffffff', 2)); m.position.set(x, y + .8, z); scene.add(m);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(.05, .2, 2, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false })); tr.position.y = -1.2; m.add(tr);
  let t = 0; const tick = dt => { t += dt; m.position.y += dt * (6 + t * 30); tr.material.opacity = Math.max(0, .7 - t * .25); if (t > 3) { scene.remove(m); return false; } return true; };
  return tick;
}
