// Hazır 3D modeller (Kenney CC0 paketleri, /assets klasörü). Önbellekli yükleyici + otomatik ölçekleme.
// place(parent, 'car/police', { pos:[x,y,z], rotY, h:1.6 | len:4.2 | w:2 | s:1, color:0xff0000 }) → hemen bir Group döner, model gelince içine eklenir.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const BASE = new URL('../assets/', import.meta.url).href;
const loader = new GLTFLoader();
const cache = new Map();
export function load(name) {
  if (!cache.has(name)) cache.set(name, new Promise((res, rej) => loader.load(BASE + name + '.glb', g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material.side = THREE.FrontSide; } });
    g.scene.userData.anims = g.animations; res(g.scene);
  }, undefined, e => { console.warn('model yok', name, e?.message); rej(e); })));
  return cache.get(name);
}
export const preload = names => Promise.allSettled(names.map(load));

// Boyuta göre ölçekle: h = yükseklik, len = en uzun yatay kenar, w = genişlik (x), s = doğrudan ölçek
export function fit(obj, o = {}) {
  const b = new THREE.Box3().setFromObject(obj), sz = b.getSize(new THREE.Vector3());
  let k = o.s ?? 1;
  if (o.h) k = o.h / Math.max(sz.y, 1e-4); else if (o.len) k = o.len / Math.max(sz.x, sz.z, 1e-4); else if (o.w) k = o.w / Math.max(sz.x, 1e-4);
  obj.scale.multiplyScalar(k);
  if (o.ground !== false) { const b2 = new THREE.Box3().setFromObject(obj); obj.position.y -= b2.min.y; }
  if (o.center) { const b2 = new THREE.Box3().setFromObject(obj), c = b2.getCenter(new THREE.Vector3()); obj.position.x -= c.x; obj.position.z -= c.z; }
  return obj;
}
// İskeletli modeli sabit (bağ pozu) modele çevir: ölçek sorunlarını önler, daha hızlıdır
function bake(src) { const out = new THREE.Group(); src.updateMatrixWorld(true); src.traverse(o => { if (o.isMesh) { const m = new THREE.Mesh(o.geometry, o.material); m.castShadow = m.receiveShadow = true; if (!o.isSkinnedMesh) o.matrixWorld.decompose(m.position, m.quaternion, m.scale); else m.rotation.x = -Math.PI / 2; out.add(m); } }); return out; }
export function place(parent, name, o = {}) {
  const g = new THREE.Group(); if (o.pos) g.position.set(...o.pos); if (o.rotY) g.rotation.y = o.rotY; parent.add(g);
  load(name).then(src => { const m = o.static ? bake(src) : skClone(src); m.traverse(x => { if (x.isSkinnedMesh) x.frustumCulled = false; }); fit(m, o); if (o.color) m.traverse(x => { if (x.isMesh) { x.material = x.material.clone(); x.material.color.multiply(new THREE.Color(o.color)); } }); if (o.noShadow) m.traverse(x => { if (x.isMesh) x.castShadow = false; }); g.add(m); g.userData.ready = true; o.onLoad?.(m, g); }).catch(() => o.fallback && g.add(o.fallback()));
  return g;
}
// Çok sayıda aynı model için (ağaç, kaya): tek seferde birleştirilmiş InstancedMesh'ler
export async function scatter(parent, name, list, o = {}) {
  let src; try { src = await load(name); } catch { return; }
  const tmp = src.clone(true); fit(tmp, o); tmp.updateMatrixWorld(true);
  tmp.traverse(m => {
    if (!m.isMesh) return;
    const im = new THREE.InstancedMesh(m.geometry, m.material, list.length); im.castShadow = !o.noShadow; im.receiveShadow = true;
    const base = m.matrixWorld.clone(), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach((p, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p[3] ?? 0); M.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3().setScalar(p[4] ?? 1)); im.setMatrixAt(i, M.clone().multiply(base)); });
    parent.add(im);
  });
}
