// Ortak grafik katmanı: ortam yansıması, yumuşak gölge, bloom, renk düzenleme (kontrast/doygunluk/vinyet), SMAA kenar yumuşatma.
// Tablette otomatik "düşük" kalite (bloom/SMAA kapalı). Elle: localStorage 'ogm-kalite' = 'dusuk' | 'yuksek'.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import * as juice from './juice.js?v=1210-2002';

export function quality() {
  const o = (() => { try { return localStorage.getItem('ogm-kalite'); } catch { return null; } })();
  if (o) return o;
  return matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 ? 'dusuk' : 'yuksek';
}

const Grade = {
  uniforms: { tDiffuse: { value: null }, vig: { value: .35 }, sat: { value: 1.12 }, con: { value: 1.06 }, warm: { value: .02 }, lift: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, sat, con, warm, lift; varying vec2 vUv;
  void main(){ vec4 c=texture2D(tDiffuse,vUv); vec3 x=c.rgb;
    float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(vec3(l),x,sat); x=(x-.5)*con+.5; x+=vec3(warm,warm*.3,-warm); x=x*(1.-lift)+lift;
    vec2 d=vUv-.5; x*=1.-vig*smoothstep(.25,.85,length(d)*1.25);
    gl_FragColor=vec4(clamp(x,0.,1.),c.a); }`,
};

// o.ao: ortam gölgesi (köşe/temas gölgesi) gücü, 0 = kapalı (yalnız yüksek kalitede çalışır)
// o: { composer?: mevcut composer (bloom/output zaten var), bloom?: [güç, yarıçap, eşik] | false, env?: 0..1 ortam yansıması, grade?: {vig,sat,con,warm,lift}, shadow?: haritaBoyutu }
export function makeGfx(renderer, scene, camera, o = {}) {
  const q = quality(), hi = q === 'yuksek';
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, hi ? 1.5 : 1.1));
  if (o.env && !scene.environment) {
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    const tune = () => scene.traverse(m => { const ms = m.material; if (!ms) return; for (const mt of Array.isArray(ms) ? ms : [ms]) if (mt.isMeshStandardMaterial && mt.userData.envSet === undefined) { mt.userData.envSet = 1; mt.envMapIntensity = o.env; mt.needsUpdate = true; } });
    tune(); setInterval(tune, 4000);
  }
  if (o.shadow) scene.traverse(l => { if (l.isLight && l.castShadow) l.shadow.mapSize.set(hi ? o.shadow : o.shadow / 2, hi ? o.shadow : o.shadow / 2); });
  const composer = o.composer || new EffectComposer(renderer);
  if (!o.composer) {
    composer.addPass(new RenderPass(scene, camera));
    if (o.bloom !== false && hi) composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), ...(o.bloom || [.35, .5, .9])));
    composer.addPass(new OutputPass());
  }
  // Ortam gölgesi (GTAO): nesnelerin yere/duvara değdiği yerde yumuşak koyuluk → "gerçek oyun" derinliği
  let ao = null;
  if (hi && o.ao !== 0) {
    try {
      ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
      ao.blendIntensity = o.ao ?? .85;
      ao.updateGtaoMaterial({ radius: o.aoRadius ?? .6, distanceExponent: 1.4, thickness: 1, scale: 1, samples: 12 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 12 });
      composer.insertPass(ao, 1);
    } catch (e) { ao = null; }
  }
  const grade = new ShaderPass(Grade); Object.entries(o.grade || {}).forEach(([k, v]) => grade.uniforms[k].value = v); composer.addPass(grade);
  let smaa = null; if (hi) { smaa = new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()); composer.addPass(smaa); }
  const resize = () => { composer.setSize(innerWidth, innerHeight); ao?.setSize(innerWidth, innerHeight); smaa?.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()); };
  addEventListener('resize', resize); resize();
  juice.bind({ camera });
  // FPS bekçisi: yüksek kalitede kare hızı uzun süre 40'ın altındaysa ortam gölgesini kapat
  let fr = 0, ft = performance.now();
  const watch = () => { fr++; const n = performance.now(); if (n - ft > 4000) { const fps = fr * 1000 / (n - ft); fr = 0; ft = n; if (ao && ao.enabled && fps < 40 && !document.hidden) { ao.enabled = false; console.info('[gfx] düşük FPS, ortam gölgesi kapatıldı', fps.toFixed(0)); } } };
  return { composer, grade, ao, quality: q, render: () => { watch(); juice.apply(camera); composer.render(); juice.restore(camera); } };
}
