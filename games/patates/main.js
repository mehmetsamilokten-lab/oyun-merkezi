import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createRoom, params, qs } from '../../shared/net.js?v=0912-0117';
import { setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';

// ===================== DENGE =====================
const PILE = 600;                    // ekipçe soyulacak patates
const PAY = 1.2;                     // patates başına temel ödeme (₽)
const LV = l => 4 + l * 3;           // sonraki rütbe için gereken patates
const KNIVES = [
  { id: 'pasli', ad: 'Paslı Bıçak', r: .055, fire: .9, fiyat: 0 },
  { id: 'bicak2', ad: 'Bilenmiş Bıçak', r: .065, fire: .75, fiyat: 12 },
  { id: 'celik', ad: 'Çelik Bıçak', r: .08, fire: .5, fiyat: 45 },
  { id: 'celik2', ad: 'Çelik Bıçak Sv.2', r: .095, fire: .4, fiyat: 90 },
  { id: 'soyacak', ad: 'Soyacak', r: .12, fire: .2, fiyat: 180 },
  { id: 'soyacak2', ad: 'Altın Soyacak', r: .15, fire: .1, fiyat: 380 },
];
const SHOP = [ // diğer satın alımlar
  { id: 'gider', ad: 'Emişli Gider', acik: 'Yere düşen kabuklar kendiliğinden gider. Denetimde temiz çıkarsın.', fiyat: 60 },
  { id: 'makine', ad: 'Kollu Soyma Makinesi', acik: 'Yığından kendi kendine patates soyar (8 sn/patates). En fazla 4.', fiyat: 150, max: 4 },
  { id: 'motor', ad: 'Makine Motoru', acik: 'Makineler 2 kat hızlı, kolu çevirmene gerek yok.', fiyat: 260 },
  { id: 'vinc', ad: 'Çuval Vinci', acik: 'Makinelere patates taşır: +%50 hız.', fiyat: 420 },
  { id: 'otopilot', ad: 'Vinç Otopilotu', acik: 'Tam otomasyon: makineler +%100 hız.', fiyat: 800 },
  { id: 'depo', ad: 'Depo & Çuvallama', acik: 'Her 10 soyulmuş patates çuvala girer, depoya gider: çuval başı +4 ₽ prim.', fiyat: 500 },
  { id: 'supurge', ad: 'Patates Süpürgesi', acik: 'Yığından 120 patatesi bir anda soyar.', fiyat: 1200, tek: false },
  { id: 'palto', ad: 'Kışlık Palto', acik: 'Sıcak tutar. Ellerin daha az titrer.', fiyat: 90 },
];
const SKILLS = [
  { id: 'sabit', ad: 'Sabit El', acik: 'Ellerin titremez, kesik olmaz.', max: 2 },
  { id: 'uc', ad: 'Uç Soyma', acik: 'Patatesin uçları kendiliğinden soyulur.', max: 1 },
  { id: 'seri', ad: 'Seri Bonusu', acik: 'Hızlı soyunca seri çarpanı daha yüksek.', max: 3 },
  { id: 'hafiza', ad: 'Kas Hafızası', acik: 'Space basılı tut: elin kendi kendine soyar.', max: 1 },
  { id: 'goz', ad: 'Keskin Göz', acik: 'Soyulmamış yerler parlar.', max: 1 },
  { id: 'hiz', ad: 'Hızlı Atış', acik: '%85 soyulunca patates kendiliğinden biter.', max: 1 },
];
// ===================== HİKÂYE (oyuna özgü, kurgu) =====================
const STORY = [
  { at: 1, tip: 'bakanlik', baslik: 'GÖREVLENDİRME BELGESİ', metin: 'Yoldaş,\nPatates Dairesi 42 numaralı istasyona atandınız. Kota: yığının tamamı.\nPatatesler soyulacak, suya atılacak. Patatese kan bulaştırmak YASAKTIR. Öksürmek serbesttir.\n\n— Bakanlık' },
  { at: 4, tip: 'not', baslik: 'PATATESİN İÇİNDEN BİR KAĞIT ÇIKTI', metin: '"Dayan yoldaş. Herkes izlenmiyor sanıyor. Kızıl Kar yakında."', secim: [['Notu sakla', { direnis: 1 }], ['Bakanlığa bildir', { sadakat: 1 }]] },
  { at: 7, tip: 'pavel', baslik: 'OĞLUN PAVEL\'DEN MEKTUP', metin: 'Baba,\nOkul için deftere ihtiyacım var. 5 ruble gönderebilir misin?\nÖksürüğün geçti mi?\n— Pavel', secim: [['5 ₽ gönder', { baba: 1, para: -5 }], ['Gönderme', { baba: -1 }]] },
  { at: 12, tip: 'bakanlik', baslik: 'BAKANLIK UYARISI', metin: 'İstasyonunuzun zemini kabuk dolu. Bunu nereden bildiğimizi sormayın. Temizleyin.', ozel: 'kir' },
  { at: 16, tip: 'kasa', baslik: 'YIĞININ ARKASINDA BİR KASA', metin: 'Üstünde not: "Aç bir köy. 10 patates. Kimse bilmeyecek."', secim: [['10 patates gönder (12 ₽)', { koy: 1, para: -12 }], ['Görmezden gel', { sadakat: 1 }]] },
  { at: 22, tip: 'pavel', baslik: 'PAVEL', metin: 'Baba, okulda bir zorba var. Defterimi çalıyor. Ne yapayım?', secim: [['Dik dur oğlum!', { baba: 1, cesaret: 1 }], ['Sabret, öğretmene söyle', { baba: 1 }]] },
  { at: 30, tip: 'not', baslik: 'BİR KAĞIT DAHA', metin: '"Konseye giden salatalıklara bu uyku tozunu kat. Toplantı uzamasın." (Yanında küçük bir şişe var.)', secim: [['Tozu kat', { direnis: 2 }], ['Şişeyi sakla, bir şey yapma', { }], ['Şişeyi bakanlığa ver', { sadakat: 2 }]] },
  { at: 40, tip: 'denetim', baslik: 'DENETİM', metin: 'Bakanlık müfettişi istasyonu denetliyor…', ozel: 'denetim' },
  { at: 52, tip: 'pavel', baslik: 'PAVEL', metin: 'Baba, kış çok soğuk. Bir palto alacak param yok. 20 ruble?', secim: [['20 ₽ gönder', { baba: 2, para: -20 }], ['Şu an olmaz', { baba: -1 }]] },
  { at: 70, tip: 'firtina', baslik: 'KAR FIRTINASI', metin: 'Şalterler attı! Işıklar söndü, makineler durdu. Şalteri kaldırman lazım.', ozel: 'firtina' },
  { at: 95, tip: 'not', baslik: 'KAĞIT', metin: '"Başkentte bir çizgi çekene madalya veriyorlar. Bu kimin savaşı?"', secim: [['Sakla', { direnis: 1 }], ['Yak', { sadakat: 1 }]] },
  { at: 130, tip: 'pavel', baslik: 'PAVEL', metin: 'Baba, ne yaparsan yap onlar için yapma. Benim için de yapma. Kendin için yap.', secim: [['Her şey senin için oğlum', { baba: 1 }]] },
];
const KOLEKSIYON = [['🪙', 'Eski kopek'], ['💍', 'Paslı yüzük'], ['🔑', 'Küçük anahtar'], ['📜', 'Buruşuk not'], ['🎖️', 'Kırık madalya'], ['🧷', 'Çengelli iğne'], ['🦷', 'Süt dişi (?)'], ['🎲', 'Kemik zar'], ['🪆', 'Minik matruşka'], ['🧿', 'Nazar boncuğu'], ['📷', 'Eski fotoğraf'], ['🥔', 'Kalp şeklinde patates']];
const ENDINGS = [
  { id: 'sadik', ad: 'VATANIN SADIK İŞÇİSİ', kos: v => v.sadakat >= v.direnis + 2, metin: 'Hangara dön emri geldi. Kotanı doldurdun, madalyanı aldın. Pavel mektuplarına bir daha cevap vermedi.' },
  { id: 'hasat', ad: 'SON HASAT', kos: v => v.koy >= 1 && v.baba >= 2, metin: 'Anahtarla açılan kapının ardında bir tren vardı. Erzakı aç köye götürdün. Seni idama götürürken Pavel son anda geldi.' },
  { id: 'domuz', ad: 'ÇİFTLİĞİN YENİ SAHİPLERİ', kos: v => v.direnis >= 3, metin: 'Notları yazanların yanına gittin. Eski yönetim devrildi; yerine gelenler ondan da sıkıydı. Adın bir afişte "kahraman" diye geçti.' },
  { id: 'baba', ad: 'BABA', kos: () => true, metin: 'Trene binmedin, hangara dönmedin. Yığının başında oturup Pavel\'e uzun bir mektup yazdın.' },
];

// ===================== KURULUM =====================
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Yoldaş' + (Math.random() * 99 | 0);
$('pname').textContent = P.name.toUpperCase();
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0806); scene.fog = new THREE.Fog(0x0b0806, 8, 18);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, .05, 50);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .5, .5, .85)); composer.addPass(new OutputPass());
const fitCam = () => { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1.2 ? 62 : 48; camera.updateProjectionMatrix(); };
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); fitCam(); }); fitCam();
camera.position.set(0, 1.62, .78); camera.lookAt(0, .92, -.05);
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
function ctex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 8; return t; }
const noise = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); };

// ===================== ODA =====================
const wood = ctex(512, 512, (x, w, h) => { for (let y = 0; y < h; y++) { const v = 70 + Math.sin(y * .09 + Math.sin(y * .013) * 4) * 18 + noise(0, y) * 14; x.fillStyle = `rgb(${v * 1.15},${v * .8},${v * .5})`; x.fillRect(0, y, w, 1); } for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(30,18,8,.25)'; x.beginPath(); x.moveTo(0, noise(i, 1) * h); x.lineTo(w, noise(i, 2) * h); x.stroke(); } }, [2, 1]);
const table = add(new THREE.BoxGeometry(2.4, .08, 1.2), new THREE.MeshStandardMaterial({ map: wood, roughness: .8 }), 0, .86, -.1);
for (const [x, z] of [[-1.1, -.6], [1.1, -.6], [-1.1, .4], [1.1, .4]]) add(new THREE.BoxGeometry(.08, .86, .08), new THREE.MeshStandardMaterial({ color: 0x3a2414 }), x, .43, z);
const boardTex = ctex(256, 256, (x, w, h) => { x.fillStyle = '#b98a55'; x.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { x.strokeStyle = `rgba(90,50,20,${noise(i, 5) * .25})`; x.beginPath(); const a = noise(i, 3) * w, b = noise(i, 4) * h; x.moveTo(a, b); x.lineTo(a + 30, b + (noise(i, 6) - .5) * 6); x.stroke(); } });
const board = add(new THREE.BoxGeometry(.62, .03, .42), new THREE.MeshStandardMaterial({ map: boardTex, roughness: .7 }), 0, .915, 0);
// kova (soyulmamış) ve leğen (soyulmuş)
const bucketMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: .6, roughness: .5 });
const bucket = add(new THREE.CylinderGeometry(.2, .16, .26, 24, 1, true), bucketMat, -.58, 1.03, -.12); bucketMat.side = THREE.DoubleSide;
add(new THREE.CircleGeometry(.16, 24).rotateX(-Math.PI / 2), bucketMat, -.58, .91, -.12);
const basin = add(new THREE.CylinderGeometry(.24, .18, .14, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a95a0, metalness: .5, roughness: .4, side: THREE.DoubleSide }), .6, .97, -.1);
// duvarlar
const wallTex = ctex(512, 512, (x, w, h) => { x.fillStyle = '#4a3b2c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${noise(i, 9) * .12})`; x.fillRect(noise(i, 7) * w, noise(i, 8) * h, 3, 3); } x.fillStyle = '#2d241b'; x.fillRect(0, h * .62, w, h * .38); x.fillStyle = '#6b1d16'; x.fillRect(0, h * .6, w, 10); }, [3, 1]);
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: .95 });
add(new THREE.PlaneGeometry(10, 4), wallMat, 0, 2, -1.4);
const lw = add(new THREE.PlaneGeometry(6, 4), wallMat, -2.4, 2, 1); lw.rotation.y = Math.PI / 2;
const rw = add(new THREE.PlaneGeometry(6, 4), wallMat, 2.4, 2, 1); rw.rotation.y = -Math.PI / 2;
add(new THREE.PlaneGeometry(10, 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1e1812, roughness: 1 }), 0, 0, 1);
// pencere (dışarıda kar + patates dağı)
const winTex = ctex(512, 320, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3b4a63'); g.addColorStop(1, '#a9b6c6'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c9a36a'; x.beginPath(); x.moveTo(40, h); x.quadraticCurveTo(220, 40, 420, h); x.fill(); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${150 + noise(i, 1) * 50},${110 + noise(i, 2) * 40},60,.9)`; const a = 60 + noise(i, 3) * 340, b = h - noise(i, 4) * (h - 80) * Math.sin((a - 40) / 380 * Math.PI); x.beginPath(); x.ellipse(a, b, 8, 6, 0, 0, 7); x.fill(); } x.fillStyle = '#e8eef5'; x.fillRect(0, h - 30, w, 30); });
const win = add(new THREE.PlaneGeometry(1.4, .9), new THREE.MeshBasicMaterial({ map: winTex }), -.9, 1.9, -1.38); win.castShadow = false;
const frameM = new THREE.MeshStandardMaterial({ color: 0x2a1c10 });
for (const [w, h, x, y] of [[1.5, .06, -.9, 2.36], [1.5, .06, -.9, 1.44], [.06, .9, -1.63, 1.9], [.06, .9, -.17, 1.9], [.04, .9, -.9, 1.9]]) add(new THREE.BoxGeometry(w, h, .05), frameM, x, y, -1.37);
// poster
const poster = add(new THREE.PlaneGeometry(.6, .8), new THREE.MeshStandardMaterial({ map: ctex(300, 400, (x, w, h) => { x.fillStyle = '#c8382c'; x.fillRect(0, 0, w, h); x.fillStyle = '#efe6cf'; x.font = '900 46px Courier New'; x.textAlign = 'center'; x.fillText('SOY!', w / 2, 90); x.beginPath(); x.ellipse(w / 2, 210, 70, 90, .3, 0, 7); x.fillStyle = '#d9b25a'; x.fill(); x.fillStyle = '#efe6cf'; x.font = '700 22px Courier New'; x.fillText('HER PATATES', w / 2, 340); x.fillText('BİR ZAFER', w / 2, 370); }), roughness: .9 }), .9, 2.0, -1.39);
// terminal
const term = new THREE.Group(); term.position.set(1.35, .9, -.6); term.rotation.y = -.6; scene.add(term);
add(new THREE.BoxGeometry(.5, .4, .4), new THREE.MeshStandardMaterial({ color: 0x556148, roughness: .6 }), 0, .2, 0, term);
const scr = add(new THREE.PlaneGeometry(.36, .26), new THREE.MeshBasicMaterial({ color: 0x5aff8a }), 0, .23, .201, term); scr.material.map = ctex(180, 130, (x, w, h) => { x.fillStyle = '#062010'; x.fillRect(0, 0, w, h); x.fillStyle = '#5aff8a'; x.font = '700 16px Courier New'; x.fillText('TEDARİK', 10, 30); x.fillText('MÜDÜRLÜĞÜ', 10, 52); x.fillText('> _', 10, 100); });
// lamba
const lamp = new THREE.PointLight(0xffb066, 6, 6, 1.4); lamp.position.set(.1, 2.1, .1); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); scene.add(lamp);
add(new THREE.ConeGeometry(.22, .16, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2e3a2a, side: THREE.DoubleSide, metalness: .4 }), .1, 2.2, .1).castShadow = false;
const bulb = add(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), .1, 2.13, .1);
add(new THREE.CylinderGeometry(.006, .006, 1.8), new THREE.MeshStandardMaterial({ color: 0x111 }), .1, 3.1, .1);
scene.add(new THREE.HemisphereLight(0x6a7da8, 0x2a1a10, .35));
const winLight = new THREE.SpotLight(0x9fb6d8, 3, 6, .7, .8); winLight.position.set(-.9, 2.2, -1.2); winLight.target.position.set(-.3, .9, 0); scene.add(winLight, winLight.target);
// toz zerrecikleri
const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 600 }, (_, i) => [(noise(i, 1) - .5) * 3, noise(i, 2) * 2.5, (noise(i, 3) - .5) * 2][i % 3]), 3)), new THREE.PointsMaterial({ size: .006, color: 0xffd9a0, transparent: true, opacity: .5 }));
scene.add(motes);
// makine yeri
const sacks = []; const sackMat = new THREE.MeshStandardMaterial({ color: 0xa88a5a, roughness: 1 });
function syncSacks() { const n = Math.min(40, st.cuval || 0); while (sacks.length < n) { const k = sacks.length, m = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), sackMat); m.scale.set(1, 1.3, .9); m.position.set(1.9 - (k % 5) * .3, .2 + Math.floor(k / 5) % 4 * .36, .6 + Math.floor(k / 20) * .35); m.castShadow = true; scene.add(m); sacks.push(m); } }
setInterval(syncSacks, 1000);
const machines = [];
function machineMesh(i) {
  const g = new THREE.Group(); g.position.set(-1.9 + 0, 0, -.9 + i * .6); g.rotation.y = Math.PI / 2; scene.add(g);
  add(new THREE.CylinderGeometry(.22, .25, .55, 20), new THREE.MeshStandardMaterial({ color: 0x5f6b55, metalness: .4, roughness: .5 }), 0, .7, 0, g);
  add(new THREE.CylinderGeometry(.24, .2, .15, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x777, metalness: .7, side: THREE.DoubleSide }), 0, 1.05, 0, g);
  for (const x of [-.18, .18]) add(new THREE.BoxGeometry(.05, .45, .05), new THREE.MeshStandardMaterial({ color: 0x222 }), x, .22, 0, g);
  const crank = new THREE.Group(); crank.position.set(.28, .75, 0); g.add(crank);
  add(new THREE.BoxGeometry(.02, .2, .03), new THREE.MeshStandardMaterial({ color: 0x8a1c14 }), 0, .1, 0, crank);
  machines.push({ g, crank });
}

// ===================== PATATES =====================
const SKIN = 512, SKH = 256;
const skinCv = document.createElement('canvas'); skinCv.width = SKIN; skinCv.height = SKH; const sx = skinCv.getContext('2d');
const skinTex = new THREE.CanvasTexture(skinCv); skinTex.colorSpace = THREE.SRGBColorSpace;
const GW = 64, GH = 32; let grid = new Float32Array(GW * GH), gridW = new Float32Array(GW * GH), gridTot = 0;
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const w = Math.sin((j + .5) / GH * Math.PI); gridW[j * GW + i] = w; gridTot += w; }
let potato = null, pot = { peel: 0, waste: 0, t0: 0, seed: 0, done: false };
function drawSkin(seed) {
  const g = sx.createLinearGradient(0, 0, 0, SKH); g.addColorStop(0, '#7a5530'); g.addColorStop(.5, '#9a6c3a'); g.addColorStop(1, '#6e4a28'); sx.fillStyle = g; sx.fillRect(0, 0, SKIN, SKH);
  for (let i = 0; i < 2500; i++) { sx.fillStyle = `rgba(${40 + noise(i, seed) * 60},${25 + noise(seed, i) * 30},10,${.15 + noise(i * 3, seed) * .3})`; sx.fillRect(noise(i, seed + 1) * SKIN, noise(seed + 2, i) * SKH, 2 + noise(i, 4) * 4, 2 + noise(i, 5) * 3); }
  for (let i = 0; i < 12; i++) { const a = noise(i, seed + 7) * SKIN, b = 40 + noise(seed + 8, i) * (SKH - 80); sx.fillStyle = '#3a2410'; sx.beginPath(); sx.ellipse(a, b, 5, 3, 0, 0, 7); sx.fill(); }
  skinTex.needsUpdate = true;
}
const fleshCv = document.createElement('canvas'); fleshCv.width = 64; fleshCv.height = 64; { const f = fleshCv.getContext('2d'); f.fillStyle = '#f2dd9a'; f.fillRect(0, 0, 64, 64); for (let i = 0; i < 300; i++) { f.fillStyle = `rgba(255,250,210,${noise(i, 1) * .5})`; f.fillRect(noise(i, 2) * 64, noise(i, 3) * 64, 2, 2); } }
const fleshPat = sx.createPattern(fleshCv, 'repeat');
function newPotato() {
  if (potato) scene.remove(potato);
  pot = { peel: 0, waste: 0, t0: performance.now(), seed: Math.random() * 100 | 0, done: false, spin: 0 };
  grid.fill(0); drawSkin(pot.seed);
  // gözler (oyulması gereken koyu noktalar) ve ara sıra çürük patates
  pot.eyes = Array.from({ length: 2 + (Math.random() * 3 | 0) }, () => ({ i: Math.random() * GW | 0, j: 6 + (Math.random() * (GH - 12) | 0), hp: 2 }));
  pot.rot = ME.peeled > 6 && Math.random() < .12;
  if (pot.rot) for (let k = 0; k < 7; k++) { const a = Math.random() * SKIN, b = 30 + Math.random() * (SKH - 60), r = 18 + Math.random() * 26; const g = sx.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(20,30,10,.95)'); g.addColorStop(.7, 'rgba(60,70,20,.6)'); g.addColorStop(1, 'rgba(60,70,20,0)'); sx.fillStyle = g; sx.fillRect(a - r, b - r, r * 2, r * 2); }
  const geo = new THREE.SphereGeometry(.1, 64, 40), p = geo.attributes.position, s = pot.seed;
  const ax = .9 + noise(s, 1) * .5, az = .7 + noise(s, 2) * .25;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const n = 1 + (noise(Math.round(v.x * 80) + s, Math.round(v.y * 80 + v.z * 40)) - .5) * .05 + Math.sin(v.x * 30 + s) * Math.cos(v.z * 25) * .04; v.multiplyScalar(n); v.x *= ax * 1.25; v.z *= az; p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  potato = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: skinTex, roughness: .75, bumpMap: skinTex, bumpScale: .6 }));
  potato.castShadow = true; potato.position.set(0, 1.03, .02); potato.rotation.set(.3, Math.random() * 6, Math.PI / 2 * .2);
  scene.add(potato); potato.scale.setScalar(.01); pot.grow = 0;
  if (sk('uc')) { for (let j = 0; j < GH; j++) if (j < 4 || j >= GH - 4) for (let i = 0; i < GW; i++) paintCell(i, j); recalc(); }
}
function drawEyes() {
  for (const e of pot.eyes || []) { const x = (e.i + .5) * SKIN / GW, y = (e.j + .5) * SKH / GH; if (e.hp > 0) { if (grid[e.j * GW + e.i] < 1) continue; sx.fillStyle = e.hp > 1 ? '#3a2208' : '#6a4a20'; sx.beginPath(); sx.ellipse(x, y, 6, 4, 0, 0, 7); sx.fill(); if (sk('goz')) { sx.strokeStyle = '#ff4a2a'; sx.lineWidth = 2; sx.stroke(); } } else { sx.fillStyle = '#e8c878'; sx.beginPath(); sx.ellipse(x, y, 7, 5, 0, 0, 7); sx.fill(); sx.strokeStyle = '#c8a050'; sx.lineWidth = 1.5; sx.stroke(); } }
}
function paintCell(i, j) { const k = j * GW + i; if (grid[k] < 1) { grid[k] = 1; sx.fillStyle = fleshPat; sx.fillRect(i * SKIN / GW, j * SKH / GH, SKIN / GW + 1, SKH / GH + 1); } }
function recalc() { let s = 0; for (let k = 0; k < grid.length; k++) s += grid[k] * gridW[k]; pot.peel = s / gridTot; skinTex.needsUpdate = true; }
function peelAt(uv, r) {
  const wasPeeled = (pot.eyes || []).map(e => grid[e.j * GW + e.i] >= 1);
  const lat = Math.max(.15, Math.sin(uv.y * Math.PI)), ru = r / lat / (2 * Math.PI) * 1.2, rv = r / Math.PI * 1.2;
  let over = 0, fresh = 0;
  const cx = uv.x * SKIN, cy = (1 - uv.y) * SKH, rx = ru * SKIN, ry = rv * SKH;
  sx.save(); sx.fillStyle = fleshPat; sx.beginPath(); sx.ellipse(cx, cy, rx, ry, 0, 0, 7); sx.fill(); sx.restore();
  if (cx - rx < 0) { sx.fillStyle = fleshPat; sx.beginPath(); sx.ellipse(cx + SKIN, cy, rx, ry, 0, 0, 7); sx.fill(); }
  if (cx + rx > SKIN) { sx.fillStyle = fleshPat; sx.beginPath(); sx.ellipse(cx - SKIN, cy, rx, ry, 0, 0, 7); sx.fill(); }
  const gi = uv.x * GW, gj = (1 - uv.y) * GH, gr = ru * GW, gq = rv * GH;
  for (let j = Math.floor(gj - gq); j <= Math.ceil(gj + gq); j++) { if (j < 0 || j >= GH) continue; for (let ii = Math.floor(gi - gr); ii <= Math.ceil(gi + gr); ii++) { const i = (ii + GW) % GW, d = ((ii + .5 - gi) / gr) ** 2 + ((j + .5 - gj) / gq) ** 2; if (d > 1) continue; const k = j * GW + i; if (grid[k] >= 1) over++; else { grid[k] = 1; fresh++; } } }
  (pot.eyes || []).forEach((e, n) => { if (e.hp <= 0 || !wasPeeled[n]) return; let du = Math.abs(e.i + .5 - gi); du = Math.min(du, GW - du); if ((du / gr) ** 2 + ((e.j + .5 - gj) / gq) ** 2 <= 1.3) { e.hp--; if (!e.hp) { beep(900, .04); toast('👁 Göz oyuldu'); ME.gozler = (ME.gozler || 0) + 1; } } });
  drawEyes(); recalc(); return { over, fresh };
}

// ===================== DURUM + AĞ =====================
const st = { para: 0, kalan: PILE, toplam: 0, own: {}, makine: 0, crew: {}, firtina: false };
const ME = (() => { const d = { knife: 'pasli', knives: ['pasli'], lvl: 1, prog: 0, sp: 0, skills: {}, story: 0, vars: { direnis: 0, sadakat: 0, baba: 0, koy: 0, cesaret: 0 }, mail: [], peeled: 0, ending: null }; try { return Object.assign(d, JSON.parse(localStorage.getItem('patates-' + P.room + '-' + P.name) || '{}')); } catch { return d; } })();
const saveMe = () => { try { localStorage.setItem('patates-' + P.room + '-' + P.name, JSON.stringify(ME)); } catch {} };
const sk = id => ME.skills[id] || 0;
const knife = () => KNIVES.find(k => k.id === ME.knife) || KNIVES[0];
let room = null; const isHost = () => !room || room.isHost;
function hostDo(m, from) {
  if (m.a === 'pot') { if (st.kalan <= 0) return; st.kalan--; st.toplam++; st.para += m.v; st.crew[m.n] = (st.crew[m.n] || 0) + 1; if (st.own.depo && st.toplam % 10 === 0) { st.cuval = (st.cuval || 0) + 1; st.para += 4; } }
  else if (m.a === 'spend') { if (st.para >= m.c) { st.para -= m.c; if (m.k) { st.own[m.k] = (st.own[m.k] || 0) + 1; if (m.k === 'makine') st.makine++; if (m.k === 'supurge') { const n = Math.min(120, st.kalan); st.kalan -= n; st.toplam += n; } } room?.send({ t: 'ok', to: m.who, k: m.k, c: m.c }); if (!room || m.who === room.id) ok(m.k); } }
  else if (m.a === 'storm') st.firtina = m.v;
  push();
}
function act(m) { m.who = room?.id; if (isHost()) hostDo(m); else room.send({ t: 'act', ...m }); }
function push() { room?.send({ t: 's', st }); hud(); }
const SAVE = 'patates-oda-' + P.room;
try { Object.assign(st, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch {}
room = createRoom('patates-' + P.room, {
  onReady: h => { hud(); toast(h ? 'İstasyon 42. Hoş geldin yoldaş.' : 'Ekip istasyonuna katıldın'); },
  onJoin: id => room.sendTo(id, { t: 's', st }),
  onMessage: (from, m) => {
    if (m.t === 'act' && isHost()) hostDo(m, from);
    else if (m.t === 's' && !isHost()) { Object.assign(st, m.st); hud(); }
    else if (m.t === 'ok' && m.to === room.id) ok(m.k);
  },
});
function ok(k) { if (!k) return; const kn = KNIVES.find(x => x.id === k); if (kn) { ME.knives.push(k); ME.knife = k; toast(kn.ad + ' alındı!'); } else toast(SHOP.find(s => s.id === k)?.ad + ' alındı!'); saveMe(); if (!$('modal').classList.contains('hidden') && mode === 'shop') shopUI(); chime(); }

// ===================== GİRİŞ (soyma) =====================
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = false, last = null, lastXY = null, holdAuto = false;
const knifeG = new THREE.Group(); scene.add(knifeG);
add(new THREE.BoxGeometry(.012, .005, .09), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: .9, roughness: .25 }), 0, 0, -.045, knifeG);
add(new THREE.BoxGeometry(.018, .016, .08), new THREE.MeshStandardMaterial({ color: 0x5a3a1a }), 0, 0, .04, knifeG);
function setMouse(e) { const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); }
let peeling = false;
canvas.addEventListener('pointerdown', e => { if (modalOpen()) return; down = true; setMouse(e); lastXY = [e.clientX, e.clientY]; ray.setFromCamera(mouse, camera); const h = potato && ray.intersectObject(potato)[0]; peeling = !!h; last = null; audio(); if (!h) clickScene(); });
addEventListener('pointerup', () => { down = false; last = null; });
canvas.addEventListener('pointermove', e => { setMouse(e); if (!down || modalOpen()) return; const dx = e.clientX - lastXY[0], dy = e.clientY - lastXY[1]; lastXY = [e.clientX, e.clientY]; if (!peeling && potato) { potato.rotation.y += dx * .012; potato.rotation.x += dy * .012; } });
const keys = new Set(); addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); if (!sk('hafiza')) finish(); } audio(); }); addEventListener('keyup', e => keys.delete(e.code));
let tremble = 0, cuts = [];
function stroke(dt) {
  if (!potato || pot.done || pot.grow < 1) return;
  const tr = (st.own.palto ? .6 : 1) * [1, .45, 0][Math.min(2, sk('sabit'))];
  tremble += dt * 18;
  const j = tr * .012; const m = mouse.clone(); m.x += Math.sin(tremble) * j + (Math.random() - .5) * j; m.y += Math.cos(tremble * 1.3) * j;
  ray.setFromCamera(m, camera); const hit = ray.intersectObject(potato)[0];
  // bıçak görünümü
  const tgt = hit ? hit.point.clone() : ray.ray.at(.75, new THREE.Vector3());
  knifeG.position.lerp(tgt.add(new THREE.Vector3(.02, .02, .03)), .5); knifeG.rotation.set(-.5, .4, Math.sin(tremble) * tr * .1);
  const auto = sk('hafiza') && keys.has('Space');
  if (!((down && peeling) || auto) || !hit) { last = null; return; }
  let uv = hit.uv;
  if (auto) { pot.au = (pot.au || 0) + dt; uv = new THREE.Vector2((pot.au * .7) % 1, .5 + Math.sin(pot.au * 3.1) * .4); potato.rotation.y += dt * 2; }
  const k = knife(), r = k.r * (auto ? .8 : 1), res = peelAt(uv, r);
  if (!auto && last && Math.abs(last.x - uv.x) < .3) { const steps = 3; for (let s = 1; s < steps; s++) peelAt(new THREE.Vector2(last.x + (uv.x - last.x) * s / steps, last.y + (uv.y - last.y) * s / steps), r); }
  last = uv.clone();
  pot.waste += res.over * .0012 * k.fire;
  if (res.fresh > 0 && Math.random() < .5) peelChip(hit.point);
  scrape(res.fresh > 0);
  if (tr > .3 && Math.random() < .0025 * tr) cutFinger();
  if (sk('hiz') && pot.peel >= .85) finish();
}
// kabuk parçaları
const chips = []; let floorChips = 0;
const chipGeo = new THREE.PlaneGeometry(.025, .012), chipMat = new THREE.MeshStandardMaterial({ color: 0x8a5e32, side: THREE.DoubleSide, roughness: .8 });
function peelChip(p) { const m = new THREE.Mesh(chipGeo, chipMat); m.position.copy(p); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); scene.add(m); chips.push({ m, v: new THREE.Vector3((Math.random() - .5) * .6, .4 + Math.random() * .4, (Math.random() - .3) * .5), t: 0 }); if (chips.length > 400) scene.remove(chips.shift().m); }
function tickChips(dt) { for (const c of chips) { if (c.rest) continue; c.v.y -= 4 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += dt * 6; const onTable = Math.abs(c.m.position.x) < 1.2 && c.m.position.z > -.7 && c.m.position.z < .5; const fy = onTable ? .905 : .005; if (c.m.position.y <= fy) { c.m.position.y = fy; c.rest = true; c.m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); if (!onTable) floorChips++; } } }
function sweep() { for (const c of chips) scene.remove(c.m); chips.length = 0; floorChips = 0; toast('Ortalık temizlendi'); }
// kesik + kan
const bloodMat = new THREE.MeshBasicMaterial({ color: 0x7a0a0a, transparent: true, opacity: .9 });
function cutFinger() { const m = new THREE.Mesh(new THREE.CircleGeometry(.012 + Math.random() * .01, 12).rotateX(-Math.PI / 2), bloodMat); m.position.set((Math.random() - .5) * .45, .932, (Math.random() - .5) * .3); scene.add(m); cuts.push(m); toast('Ah! Elini kestin. Kanı sil (üstüne tıkla) — patatese bulaşmasın!'); beep(180, .2); }
function clickScene() { ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(cuts)[0]; if (h) { scene.remove(h.object); cuts = cuts.filter(c => c !== h.object); toast('Kan temizlendi'); return; } const t = ray.intersectObject(term, true)[0]; if (t) openShop(); }

// ===================== BİTİR =====================
let streak = 0, lastFinish = 0;
function trash() {
  if (!potato || pot.done || pot.grow < 1) return;
  pot.done = true; const p = potato; potato = null; scene.remove(p);
  if (pot.rot) { act({ a: 'pot', v: .4, n: P.name }); toast('🗑 Çürük patates ayıklandı (+0.40 ₽)'); ME.curuk = (ME.curuk || 0) + 1; beep(400, .08); }
  else toast('🗑 Sağlam bir patatesi çöpe attın… Pavel bunu görmesin.');
  setTimeout(newPotato, 400);
}
function finish() {
  if (!potato || pot.done) return;
  if (pot.peel < (sk('hiz') ? .85 : .9)) return toast(`Daha soyulmadı (%${(pot.peel * 100) | 0}) — en az %90`);
  pot.done = true;
  const secs = (performance.now() - pot.t0) / 1000;
  streak = performance.now() - lastFinish < 40000 ? streak + 1 : 0; lastFinish = performance.now();
  const q = Math.max(.3, 1 - pot.waste), bloody = cuts.length > 0 ? .5 : 1;
  const eyesLeft = (pot.eyes || []).filter(e => e.hp > 0).length, eyeQ = Math.max(.2, 1 - eyesLeft * .2);
  if (pot.rot) { toast('🤢 Çürük patatesi soydun! Kimse almaz. (Çürükleri 🗑 ile at)'); pot.done = true; const p = potato; pot.fly = { p, t: 0, from: p.position.clone() }; potato = null; setTimeout(newPotato, 500); return; }
  if (eyesLeft) toast(`👁 ${eyesLeft} göz oyulmadan kaldı: ödeme -%${eyesLeft * 20}. Soyulmuş yerdeki gözün üstünden tekrar geç.`);
  const v = eyeQ * PAY * q * bloody * (1 + Math.min(streak, 10) * .05 * (1 + sk('seri'))) * (secs < 20 ? 1.15 : 1);
  act({ a: 'pot', v, n: P.name });
  ME.peeled++; ME.prog++;
  if (Math.random() < .06) { ME.kol = ME.kol || []; const left = KOLEKSIYON.map((k, i) => i).filter(i => !ME.kol.includes(i)); if (left.length) { const k = left[Math.random() * left.length | 0]; ME.kol.push(k); setTimeout(() => toast(`${KOLEKSIYON[k][0]} Patatesin içinden ${KOLEKSIYON[k][1]} çıktı! Koleksiyon ${ME.kol.length}/${KOLEKSIYON.length}`), 600); } }
  if (ME.prog >= LV(ME.lvl)) { ME.prog = 0; ME.lvl++; ME.sp++; toast(`RÜTBE ${ME.lvl}! Yetenek puanı kazandın ⭐`); chime(); }
  if (bloody < 1) toast('Patatese kan bulaştı! Ödeme yarıya düştü.');
  // fırlat
  const p = potato; pot.fly = { p, t: 0, from: p.position.clone() };
  potato = null; saveMe(); story();
  setTimeout(newPotato, 500);
  moneyPop(v); hud();
}
let flies = [];
function tickFly(dt) { if (pot.fly) { flies.push(pot.fly); pot.fly = null; } for (const f of flies) { f.t += dt * 2; const a = Math.min(1, f.t); f.p.position.set(f.from.x + (.6 - f.from.x) * a, f.from.y + Math.sin(a * Math.PI) * .25 - a * .05, f.from.z + (-.1 - f.from.z) * a); if (a >= 1 && !f.gone) { f.gone = true; setTimeout(() => scene.remove(f.p), 1500); beep(520, .05); } } flies = flies.filter(f => f.t < 3); }

// ===================== HİKÂYE =====================
let mode = null; const modalOpen = () => !$('modal').classList.contains('hidden');
function modal(html) { $('mbody').innerHTML = html; $('modal').classList.remove('hidden'); }
function closeModal() { $('modal').classList.add('hidden'); mode = null; }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function story() { while (ME.story < STORY.length && ME.peeled >= STORY[ME.story].at) { ME.mail.push(ME.story); ME.story++; $('mailbtn').classList.add('new'); toast('✉ Yeni posta!'); } saveMe(); }
function openMail() { if ((ME.kol || []).length) setTimeout(() => { const el = $('mbody'); if (el) el.insertAdjacentHTML('beforeend', `<hr><b>Koleksiyon ${ME.kol.length}/${KOLEKSIYON.length}</b><div style="font-size:22px;letter-spacing:4px">${KOLEKSIYON.map((k, i) => ME.kol.includes(i) ? k[0] : '▫️').join('')}</div>`); }, 0);
  $('mailbtn').classList.remove('new');
  const i = ME.mail.shift(); if (i === undefined) { modal('<h2>POSTA</h2><p>Yeni posta yok. Soymaya devam, yoldaş.</p><div class="ch"><button id="x">Tamam</button></div>'); $('x').onclick = closeModal; return; }
  const s = STORY[i]; mode = 'mail';
  modal(`<div class="stamp">${s.tip === 'pavel' ? 'ÖZEL' : s.tip === 'not' ? 'GİZLİ' : 'RESMİ'}</div><h2>${s.baslik}</h2><p>${s.metin}</p><div class="ch">${(s.secim || [['Tamam', {}]]).map((c, k) => `<button data-k="${k}">${c[0]}</button>`).join('')}</div>`);
  $('mbody').querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const eff = (s.secim || [['', {}]])[+b.dataset.k][1];
    for (const k in eff) { if (k === 'para') act({ a: 'spend', c: -eff[k] }); else ME.vars[k] = (ME.vars[k] || 0) + eff[k]; }
    if (s.ozel === 'kir') toast(floorChips > 10 ? 'Yer gerçekten kirli. Süpür!' : 'Zemin temiz görünüyor…');
    if (s.ozel === 'denetim') { const dirty = floorChips > 15 && !st.own.gider, blood = cuts.length > 0; toast(dirty || blood ? 'Müfettiş ceza yazdı: 15 ₽' : 'Müfettiş memnun ayrıldı.'); if (dirty || blood) act({ a: 'spend', c: 15 }); else ME.vars.sadakat++; }
    if (s.ozel === 'firtina') { act({ a: 'storm', v: true }); }
    saveMe(); closeModal(); if (ME.mail.length) $('mailbtn').classList.add('new');
  });
}
function ending() {
  if (ME.ending) return; const e = ENDINGS.find(e => e.kos(ME.vars)); ME.ending = e.id; saveMe();
  modal(`<div class="stamp">SON</div><h2>Gökten bir anahtar düştü…</h2><p>Yığın bitti. Patatesin içinden çıkan anahtar avludaki kapıyı açtı.\n\n<b>${e.ad}</b>\n${e.metin}</p><div class="ch"><button id="x">Kapat</button></div>`); $('x').onclick = closeModal;
}

// ===================== TERMİNAL + YETENEK =====================
let shopTab = 'bicak';
function openShop() { mode = 'shop'; shopUI(); }
function shopUI() {
  const kn = KNIVES.map(k => `<div class="it"><div><b>${k.ad}</b><small>Genişlik ${(k.r * 100).toFixed(0)} · fire ${(k.fire * 100) | 0}%</small></div>${ME.knives.includes(k.id) ? `<button data-eq="${k.id}" ${ME.knife === k.id ? 'disabled' : ''}>${ME.knife === k.id ? 'Elde' : 'Kullan'}</button>` : `<button data-buy="${k.id}" data-c="${k.fiyat}" ${st.para < k.fiyat ? 'disabled' : ''}>${k.fiyat} ₽</button>`}</div>`).join('');
  const ot = SHOP.map(s => { const n = st.own[s.id] || 0, done = s.max ? n >= s.max : (s.tek !== false && n > 0); return `<div class="it"><div><b>${s.ad}${s.max ? ` (${n}/${s.max})` : ''}</b><small>${s.acik}</small></div><button data-buy="${s.id}" data-c="${s.fiyat}" ${done || st.para < s.fiyat ? 'disabled' : ''}>${done ? 'Alındı' : s.fiyat + ' ₽'}</button></div>`; }).join('');
  modal(`<div class="shop"><div class="stamp">TERMİNAL</div><h2>TEDARİK MÜDÜRLÜĞÜ</h2><p>Ekip kasası: <b>${st.para.toFixed(2)} ₽</b></p><div class="tabs"><button data-t="bicak" class="${shopTab === 'bicak' ? 'on' : ''}">Bıçaklar (kişisel)</button><button data-t="diger" class="${shopTab === 'diger' ? 'on' : ''}">Donanım (ortak)</button></div>${shopTab === 'bicak' ? kn : ot}<div class="ch"><button id="x">Kapat</button></div></div>`);
  $('mbody').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { shopTab = b.dataset.t; shopUI(); });
  $('mbody').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => act({ a: 'spend', c: +b.dataset.c, k: b.dataset.buy }));
  $('mbody').querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { ME.knife = b.dataset.eq; saveMe(); shopUI(); });
  $('x').onclick = closeModal;
}
function skillUI() {
  mode = 'skill';
  modal(`<h2>YETENEKLER</h2><p>Puan: <b>${ME.sp}</b> · Rütbe atladıkça puan kazanırsın.</p><div class="shop">${SKILLS.map(s => `<div class="it"><div><b>${s.ad} ${sk(s.id)}/${s.max}</b><small>${s.acik}</small></div><button data-s="${s.id}" ${ME.sp < 1 || sk(s.id) >= s.max ? 'disabled' : ''}>${sk(s.id) >= s.max ? 'Tamam' : 'Öğren'}</button></div>`).join('')}</div><div class="ch"><button id="x">Kapat</button></div>`);
  $('mbody').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { ME.skills[b.dataset.s] = sk(b.dataset.s) + 1; ME.sp--; saveMe(); skillUI(); chime(); });
  $('x').onclick = closeModal;
}
$('shopbtn').onclick = openShop; $('skillbtn').onclick = skillUI; $('mailbtn').onclick = openMail; $('donebtn').onclick = finish; $('trashbtn').onclick = trash; addEventListener('keydown', e => { if (e.code === 'KeyR' && !modalOpen()) trash(); });
$('sweepbtn').onclick = sweep;
$('blobby').onclick = () => { saveMe(); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'patates' }), 450); };

// ===================== UI =====================
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }
function moneyPop(v) { toast(`+${v.toFixed(2)} ₽${streak > 1 ? ' · seri x' + streak : ''}`); }
function hud() {
  $('money').textContent = st.para.toFixed(2); $('pile').textContent = st.kalan;
  $('lvl').textContent = ME.lvl; $('lvlp').textContent = `${ME.prog}/${LV(ME.lvl)}`; $('lvlbar').style.width = ME.prog / LV(ME.lvl) * 100 + '%';
  $('sp').textContent = ME.sp ? `⭐ ${ME.sp} yetenek puanı` : ''; $('skillbtn').classList.toggle('hot', ME.sp > 0);
  $('crew').innerHTML = '<b>YOLDAŞLAR</b><br>' + Object.entries(st.crew).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}: ${c}`).join('<br>') + `<br><small>Makine: ${st.makine}${st.firtina ? ' · ⚡ ELEKTRİK YOK' : ''}</small>`;
  $('sweepbtn').style.display = st.own.gider ? 'none' : '';
}
// ===================== SES =====================
let AC = null, scrapeG = null;
function audio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); const n = AC.sampleRate, b = AC.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000; scrapeG = AC.createGain(); scrapeG.gain.value = 0; s.connect(f).connect(scrapeG).connect(AC.destination); s.start(); } catch {} }
let scrT = 0; function scrape(on) { if (on) scrT = .08; }
function beep(f, d) { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.12, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d); }
function chime() { beep(660, .2); setTimeout(() => beep(990, .25), 90); }

// ===================== DÖNGÜ =====================
const gfx = makeGfx(renderer, scene, camera, { composer, env: .35, grade: { vig: .55, sat: 1.05, warm: .04 } });
const clock = new THREE.Clock(); let mT = 0, sT = 0, saveT = 5, flick = 0;
newPotato(); hud(); story();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .05);
  if (potato && pot.grow < 1) { pot.grow = Math.min(1, pot.grow + dt * 4); potato.scale.setScalar(pot.grow); }
  if (potato && !modalOpen()) { const r = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0), u = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0); potato.rotation.y += r * dt * 2.5; potato.rotation.x += u * dt * 2.5; stroke(dt); }
  const pp = potato ? pot.peel : 1;
  $('pbar').style.width = pp * 100 + '%'; $('ptxt').textContent = potato ? `Soyuldu %${(pp * 100) | 0} · fire %${(pot.waste * 100) | 0}` : 'Sıradaki patates…';
  $('donebtn').classList.toggle('hot', pp >= .9);
  tickChips(dt); tickFly(dt);
  if (st.own.gider && chips.length) { for (const c of chips) if (c.rest) { c.m.position.y -= dt * .1; if (c.m.position.y < -.05) { scene.remove(c.m); c.dead = true; } } for (let i = chips.length - 1; i >= 0; i--) if (chips[i].dead) chips.splice(i, 1); floorChips = 0; }
  if (scrapeG) { scrT -= dt; scrapeG.gain.value += ((scrT > 0 ? .05 : 0) - scrapeG.gain.value) * .3; }
  // makineler
  while (machines.length < st.makine) machineMesh(machines.length);
  const powered = !st.firtina, mSpeed = (st.own.motor ? 2 : 1) * (st.own.vinc ? 1.5 : 1) * (st.own.otopilot ? 2 : 1);
  for (const m of machines) m.crank.rotation.x += powered ? dt * 3 * mSpeed : 0;
  if (isHost() && powered && st.makine && st.kalan > 0) { mT += dt * st.makine * mSpeed; while (mT >= 8 && st.kalan > 0) { mT -= 8; st.kalan--; st.toplam++; st.para += PAY * .7; } }
  // fırtına: ışık titrer
  if (st.firtina) { flick += dt; lamp.intensity = Math.random() < .1 ? 2 : .4; bulb.material.color.setHex(0x553322); } else { lamp.intensity = 6; bulb.material.color.setHex(0xffd9a0); }
  if (isHost()) { sT -= dt; if (sT <= 0) { sT = .5; push(); } saveT -= dt; if (saveT <= 0) { saveT = 5; try { localStorage.setItem(SAVE, JSON.stringify(st)); } catch {} } }
  if (st.kalan <= 0 && !ME.ending && !modalOpen()) ending();
  motes.rotation.y += dt * .01; camera.position.x = Math.sin(performance.now() / 4000) * .01;
  gfx.render();
}
// fırtına şalteri: lambaya tıkla
canvas.addEventListener('dblclick', () => { if (st.firtina) { act({ a: 'storm', v: false }); toast('Şalter kaldırıldı! Işıklar geldi.'); } });
addEventListener('keydown', e => { if (e.code === 'KeyT' && st.firtina) { act({ a: 'storm', v: false }); toast('Şalter kaldırıldı!'); } });
setInterval(() => { if (st.firtina) toast('⚡ Elektrik yok! Şalteri kaldırmak için ekrana çift tıkla (ya da T)'); }, 6000);
setTimeout(() => $('flash').classList.remove('on'), 300);
if (!localStorage.getItem('patates-ilk')) { localStorage.setItem('patates-ilk', 1); }
loop();
window.DBG = { st, ME, finish, get pot() { return pot; }, peelAt, recalc, act };

// ===================== %100 LİSTESİ =====================
setupKit({ game: 'patates', ad: 'Patates Lütfen', P, pos: { right: 'auto', left: '14px', top: '84px' }, amac: 'Yığındaki patatesleri birlikte soyun. Para kazanın, daha iyi bıçak ve makineler alın, mektupları okuyup kendi sonunuzu seçin.',
  ipuclari: ['Patatesin üstünde sürükle: soy. Boşlukta sürükle ya da A/D: çevir.', 'Koyu gözleri, soyulmuş yerin üstünden bir kez daha geçerek oy.', 'Çürük patatesi soyma, 🗑 ile at.', 'Elini kesersen kanı üstüne tıklayıp sil.'],
  ctx: () => `₽${st.para.toFixed(1)} · kalan ${st.kalan} · rütbe ${ME.lvl} · bıçak ${ME.knife}`,
  goals: [
    { id: 'ilk', ad: 'İlk patatesi soy', ok: () => ME.peeled >= 1 }, { id: 'p50', ad: '50 patates soy', ok: () => ME.peeled >= 50 }, { id: 'p200', ad: '200 patates soy', ok: () => ME.peeled >= 200 },
    { id: 'goz', ad: '10 göz oy', ok: () => (ME.gozler || 0) >= 10 }, { id: 'curuk', ad: '5 çürük patates ayıkla', ok: () => (ME.curuk || 0) >= 5 },
    { id: 'bicak', ad: 'Yeni bıçak al', ok: () => ME.knives.length >= 2 }, { id: 'soyacak', ad: 'Soyacağa geç', ok: () => ME.knives.some(k => k.startsWith('soyacak')) },
    { id: 'makine', ad: 'İlk makine çalışıyor', ok: () => st.makine >= 1 }, { id: 'makine3', ad: '3 makine', ok: () => st.makine >= 3 },
    { id: 'r5', ad: 'Rütbe 5', ok: () => ME.lvl >= 5 }, { id: 'r10', ad: 'Rütbe 10', ok: () => ME.lvl >= 10 }, { id: 'yetenek', ad: 'Bir yetenek aç', ok: () => Object.keys(ME.skills).length >= 1 },
    { id: 'mektup', ad: 'İlk mektubu oku', ok: () => ME.mail.length >= 1 }, { id: 'mektuplar', ad: 'Bütün mektuplar geldi', ok: () => ME.story >= STORY.length },
    { id: 'yarim', ad: 'Yığının yarısı bitti', ok: () => st.kalan <= PILE / 2 }, { id: 'son', ad: 'Bir son gör', ok: () => !!ME.ending }, { id: 'depo', ad: 'Depo & Çuvallama kur', ok: () => !!st.own.depo }, { id: 'cuval10', ad: '10 çuval doldur', ok: () => (st.cuval || 0) >= 10 }, { id: 'kol', ad: 'Koleksiyonu tamamla (12 eşya)', ok: () => (ME.kol || []).length >= KOLEKSIYON.length },
  ] });
