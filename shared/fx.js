// Ortak hafif parçacık efektleri: toz, kıvılcım, su sıçraması, kırıntı. Tek çizim çağrısı, kendi döngüsü var.
// Kullanım: const fx = new Particles(scene); fx.burst(x, y, z, 'dust', { color: 0xc9a040, n: 20 });
import * as THREE from 'three';
import { bind } from './juice.js?v=1210-2002';

const PRE = {
  dust: { color: 0xc8b088, n: 18, sp: 1.6, up: 1.2, g: -1.5, life: 1.1, size: .16, add: false },
  spark: { color: 0xffc040, n: 14, sp: 5, up: 2, g: 9, life: .45, size: .08, add: true },
  splash: { color: 0xd8f0ff, n: 26, sp: 2.4, up: 5, g: 12, life: .9, size: .14, add: false },
  chips: { color: 0xe8dcc0, n: 12, sp: 2.2, up: 2.5, g: 9, life: .8, size: .1, add: false },
  smoke: { color: 0x707070, n: 16, sp: .8, up: 1.6, g: -.6, life: 2, size: .45, add: false },
};
const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

class Layer {
  constructor(scene, max, add) {
    this.max = max; this.i = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.l0 = new Float32Array(max); this.g = new Float32Array(max);
    this.pos.fill(-9999);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({ size: .16, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  emit(x, y, z, p, c) {
    for (let k = 0; k < p.n; k++) {
      const i = this.i++ % this.max, a = Math.random() * 6.283, s = p.sp * (.3 + Math.random() * .7);
      this.pos.set([x, y, z], i * 3); this.vel.set([Math.cos(a) * s, p.up * (.4 + Math.random() * .8), Math.sin(a) * s], i * 3);
      const v = .8 + Math.random() * .4; this.col.set([c.r * v, c.g * v, c.b * v], i * 3); this.life[i] = this.l0[i] = p.life * (.6 + Math.random() * .6); this.g[i] = p.g;
    }
  }
  tick(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue; any = true; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.vel[i * 3 + 1] -= this.g[i] * dt; const d = Math.pow(.2, dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.l0[i]; if (f < .3) { this.col[i * 3] *= .9; this.col[i * 3 + 1] *= .9; this.col[i * 3 + 2] *= .9; }
    }
    if (any) { this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true; }
  }
}

export class Particles {
  constructor(scene, max = 900) {
    const low = matchMedia('(pointer:coarse)').matches; this.k = low ? .6 : 1;
    bind({ particles: this });
    this.norm = new Layer(scene, max, false); this.add = new Layer(scene, Math.round(max / 3), true);
    let last = performance.now(); const loop = () => { const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; this.norm.tick(dt); this.add.tick(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  burst(x, y, z, kind = 'dust', o = {}) {
    const p = { ...PRE[kind], ...o }; p.n = Math.max(1, Math.round(p.n * this.k));
    const L = p.add ? this.add : this.norm; L.mat.size = p.size; L.emit(x, y, z, p, new THREE.Color(p.color));
  }
}
