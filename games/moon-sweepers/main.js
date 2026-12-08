import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Input } from '../../shared/input.js?v=0912-0117';
import { makeAvatar } from '../../shared/avatar.js?v=0912-0117';
import { createRoom, Remotes, params, qs } from '../../shared/net.js?v=0912-0117';
import { WORLD, PRICE, TOOLS, UPG, BUILD, VEH, FLAGS, SOZLESME } from './data.js?v=0912-0117';
import * as Wd from './world.js?v=0912-0117';
import { capsuleMesh, toolView, buildingMesh, beltMats, beltY, vehicleMesh, rocketFx } from './models.js?v=0912-0117';
import { setupKit } from '../../shared/kit.js?v=0912-0117';
import { makeGfx } from '../../shared/gfx.js?v=0912-0117';
import { place as placeModel, scatter } from '../../shared/models.js?v=0912-0117';
const { heightAt, brush, dirt, stat, STATIONS, dustTex, texDirty } = Wd;
const S = WORLD.S;
const BD = Object.fromEntries(BUILD.map(b => [b.id, b])), VD = Object.fromEntries(VEH.map(v => [v.id, v]));
const $ = id => document.getElementById(id);
const P = params(); if (!P.name) P.name = 'Astronot' + (Math.random() * 99 | 0);
const touch = matchMedia('(pointer:coarse)').matches;

// ================= RENDERER =================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .72;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000003);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 4000); scene.add(camera);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .3, .4, 1.15)); composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
Wd.resetDirt();
const W = Wd.buildWorld(scene);
const flash = new THREE.SpotLight(0xfff4e0, 0, 30, .55, .5, 1.2); camera.add(flash); flash.position.set(0, -.1, 0); flash.target.position.set(0, -.3, -5); camera.add(flash.target);

// ================= DURUM =================
const st = { para: 0, kazanc: 0, upg: {}, gun: .18, ay: 0, bayrak: [], final: false, rocks: [] };
UPG.forEach(u => st.upg[u.id] = 0);
let blds = [], caps = [], vehs = [], agents = [];
let nextId = 1; const nid = () => (room?.id?.slice(-4) || 'h') + '-' + (nextId++);
const ME = (() => { const d = { tools: ['dis'], sel: 'dis', load: 0, sozlesme: false }; try { return Object.assign(d, JSON.parse(localStorage.getItem('ay-kisi-' + P.room) || '{}')); } catch { return d; } })();
const saveMe = () => { try { localStorage.setItem('ay-kisi-' + P.room, JSON.stringify(ME)); } catch {} };
const tool = () => TOOLS.find(t => t.id === ME.sel) || TOOLS[0];
const mult = () => (1 + st.upg.pazar * .1) * 2 ** st.ay;
const capOf = t => t.cap * (1 + st.upg.hazne * .3);
const widthOf = r => r * (1 + st.upg.baslik * .15);
const powerOf = () => 110 + st.upg.hizli * 30;

// ================= OYUNCU =================
const input = new Input(canvas, [
  { act: 'mouse', label: 'TEMİZLE', size: 92, right: 24, bottom: 130 },
  { act: 'jump', label: 'ZIPLA', size: 66, right: 126, bottom: 28 },
  { act: 'key_KeyE', label: 'E', size: 62, right: 24, bottom: 34 },
  { act: 'key_KeyQ', label: 'Q<br><small>kapsül</small>', size: 62, right: 126, bottom: 108 },
]);
let spin = 0, spinYaw = 0;
const pl = { p: new THREE.Vector3(0, 0, 6), yaw: 0, pitch: -.15, vy: 0, vel: new THREE.Vector2(), ground: true, veh: null };
let rmb = false; canvas.addEventListener('mousedown', e => { if (e.button === 2) rmb = true; if (e.button === 0 && (input.locked || touch)) input.pressed.mouse_click = true; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
const view = new THREE.Group(); camera.add(view); let viewTool = null;
function setViewTool() { if (viewTool) view.remove(viewTool); viewTool = toolView(tool()); viewTool.scale.setScalar(.75); viewTool.rotation.y = .35; viewTool.position.set(.32, -.32, -.35); view.add(viewTool); viewTool.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 5; } }); }
function groundAt(x, z) {
  let h = heightAt(x, z);
  if (Math.abs(x) < 9 && Math.abs(z + 6) < 5.5) h = Math.max(h, .2);
  for (const s of STATIONS) if (Math.hypot(x - s.x, z - s.z) < s.r - .3) h = Math.max(h, .2);
  return h;
}
function collide(p, r) {
  p.x = Math.max(-S / 2 + 1, Math.min(S / 2 - 1, p.x)); p.z = Math.max(-S / 2 + 1, Math.min(S / 2 - 1, p.z));
  for (const c of W.colliders) {
    if (c.r !== undefined) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } }
    else { const dx = p.x - c.x, dz = p.z - c.z, ox = c.hx + r - Math.abs(dx), oz = c.hz + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz; } }
  }
  for (const b of blds) { if (b.tip === 'bant' || b.tip === 'jonas') continue; const rr = BD[b.tip].r; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), m = rr + r; if (d < m && d > 1e-4) { p.x = b.x + dx / d * m; p.z = b.z + dz / d * m; } }
}

// ================= SAHNE NESNELERİ =================
const bMeshes = new Map(), cMeshes = new Map(), vMeshes = new Map();
function syncBuildings() {
  for (const [id, m] of bMeshes) if (!blds.find(b => b.id === id)) { scene.remove(m); if (m.userData.roomba) scene.remove(m.userData.roomba); bMeshes.delete(id); }
  for (const b of blds) if (!bMeshes.has(b.id)) {
    const m = buildingMesh(b, BD[b.tip]); if (b.tip !== 'bant') { m.position.set(b.x, groundAt(b.x, b.z), b.z); m.rotation.y = b.rot || 0; }
    if (m.userData.roomba) scene.add(m.userData.roomba);
    scene.add(m); bMeshes.set(b.id, m);
  }
}
function syncCaps() {
  const ids = new Set(caps.map(c => c.id));
  for (const [id, m] of cMeshes) if (!ids.has(id)) { scene.remove(m); cMeshes.delete(id); }
  for (const c of caps) { let m = cMeshes.get(c.id); if (!m || m.userData.k !== c.k) { if (m) scene.remove(m); m = capsuleMesh(c.k); m.userData.k = c.k; m.position.set(c.x, groundAt(c.x, c.z), c.z); scene.add(m); cMeshes.set(c.id, m); }
    const b = c.b && blds.find(x => x.id === c.b); const y = b ? beltY(c.x, c.z) - .17 : groundAt(c.x, c.z); m.position.lerp({ x: c.x, y, z: c.z }, .5); if (b) m.rotation.y = Math.atan2(b.x2 - b.x, b.z2 - b.z) + Math.PI / 2; }
}
function syncVehs() {
  for (const [id, m] of vMeshes) if (!vehs.find(v => v.id === id)) { scene.remove(m); vMeshes.delete(id); }
  for (const v of vehs) { let m = vMeshes.get(v.id); if (!m) { m = vehicleMesh(VD[v.tip]); m.position.set(v.x, groundAt(v.x, v.z), v.z); scene.add(m); vMeshes.set(v.id, m); }
    const mine = pl.veh === v.id, k = mine ? 1 : .3, tx = m.position.x + (v.x - m.position.x) * k, tz = m.position.z + (v.z - m.position.z) * k;
    m.position.set(tx, groundAt(tx, tz), tz); let d = v.yaw - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * k; }
}

// ================= AĞ =================
const remotes = new Remotes(scene, m => { const a = makeAvatar(m.c, m.n, { helmet: true }); const an = a.animate; a.animate = (dt, sp, ac, mm) => { a.visible = !mm.vh; an(dt, sp, ac); }; return a; });
let room = null, ready = false, gotSnap = false;
const isHost = () => !room || room.isHost;
function send(m) { room?.send(m); }
function act(m) { if (isHost()) hostAct(m, room?.id); else send({ t: 'act', ...m }); }
const strip = b => ({ id: b.id, tip: b.tip, x: b.x, z: b.z, rot: b.rot, x2: b.x2, z2: b.z2, owner: b.owner });
function snapshot() { return { t: 'snap', d: Wd.rle(dirt).buffer, st, blds: blds.map(strip), caps, vehs }; }
room = createRoom('ay2-' + P.room, {
  onReady: host => { ready = true; if (host && !gotSnap) { load(); gotSnap = true; } if (!ME.sozlesme) showContract(); refreshHUD(); toast(host ? 'Ay üssüne hoş geldin!' : 'Ekibe katıldın!'); },
  onStatus: s => toast(s),
  onJoin: id => room.sendTo(id, snapshot()),
  onLeave: id => { remotes.del(id); send({ t: 'bye', id }); for (const v of vehs) if (v.drv === id) v.drv = null; },
  onHostLost: () => toast('Oda sahibi ayrıldı, devralınıyor…'),
  onMessage: (from, m) => {
    if (m.t === 'p') { if (isHost()) { room.relay(from, m); if (m.vh) { const v = vehs.find(v => v.id === m.vh); if (v) { v.x = m.vx; v.z = m.vz; v.yaw = m.vy; v.drv = m.id; } } } remotes.upd(m); return; }
    if (m.t === 'st') { if (isHost()) room.relay(from, m); for (let i = 0; i < m.p.length; i += 2) brush(m.p[i], m.p[i + 1], m.r, m.w || 110); return; }
    if (m.t === 'act') { if (isHost()) hostAct(m, from); return; }
    if (m.t === 'bye') return remotes.del(m.id);
    if (isHost()) return;
    if (m.t === 's') { Object.assign(st, m.st); }
    else if (m.t === 'snap') { const d = m.d; Wd.unrle(d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength)); Object.assign(st, m.st); blds = m.blds; caps = m.caps; vehs = m.vehs; gotSnap = true; syncBuildings(); }
    else if (m.t === 'bl') { blds = m.blds; syncBuildings(); }
    else if (m.t === 'cp') caps = m.c;
    else if (m.t === 'vs') { const mine = vehs.find(v => v.id === pl.veh); vehs = m.v.map(nv => nv.id === pl.veh && mine ? Object.assign(mine, { load: mine.load }) : nv); }
    else if (m.t === 'ag') agents = m.a;
    else if (m.t === 'got' && m.to === room.id) gotItem(m.k);
    else if (m.t === 'fx') fx(m);
  },
});

// ================= HOST İŞLEMLERİ =================
function spend(c) { if (st.para < c) return false; st.para -= c; return true; }
function earn(kg, k = 'toz') { const v = kg * PRICE[k] * mult(); st.para += v; st.kazanc += v; return v; }
function bcastB() { send({ t: 'bl', blds: blds.map(strip) }); syncBuildings(); }
function hostAct(m, from) {
  const a = m.a;
  if (a === 'sell') { const v = earn(m.kg, m.k); sendFx({ f: 'money', v, to: from }); }
  else if (a === 'cap') { const c = { id: nid(), k: m.k || 'toz', kg: m.kg, b: null, s: 0, x: m.x, z: m.z }; caps.push(c); attachCap(c); }
  else if (a === 'grab') { caps = caps.filter(c => c.id !== m.id); }
  else if (a === 'buy') {
    const tl = TOOLS.find(t => t.id === m.k); if (tl) { if (spend(tl.fiyat)) sendGot(m.k, from); else sendFx({ f: 'toast', s: 'Yetersiz para', to: from }); return pushState(); }
    const u = UPG.find(u => u.id === m.k); if (u && st.upg[u.id] < u.max && spend(Math.round(u.fiyat(st.upg[u.id])))) { st.upg[u.id]++; sendFx({ f: 'toast', s: u.ad + ' yükseltildi!' }); }
    const v = VD[m.k]; if (v) { const g = blds.find(b => b.tip === 'garaj' && b.id === m.g) || blds.find(b => b.tip === 'garaj'); if (g && spend(v.fiyat)) { const r = g.rot || 0; vehs.push({ id: nid(), tip: v.id, x: g.x + Math.sin(r) * 7, z: g.z + Math.cos(r) * 7, yaw: r, load: 0, owner: from }); sendFx({ f: 'toast', s: v.ad + ' garajın önünde hazır!' }); } }
    pushState();
  }
  else if (a === 'build') {
    const d = BD[m.tip]; if (!d) return;
    if (d.yuvaGerek && !blds.some(b => b.tip === 'yuva')) return sendFx({ f: 'toast', s: 'Önce J.O.N.A.S. Yuvası kur!', to: from });
    const c = m.tip === 'bant' ? Math.ceil(Math.hypot(m.x2 - m.x, m.z2 - m.z) * d.fiyat) : d.fiyat;
    if (!spend(c)) return sendFx({ f: 'toast', s: 'Yetersiz para (' + c + ' $)', to: from });
    const b = { id: nid(), tip: m.tip, x: m.x, z: m.z, rot: m.rot || 0, x2: m.x2, z2: m.z2, owner: from, q: [], prog: 0, box: 0 };
    if (m.tip === 'jonas') Object.assign(b, { jx: m.x, jz: m.z, sec: -1, kg: 0, yaw: 0 });
    if (m.tip.startsWith('robot')) Object.assign(b, { rx: m.x, rz: m.z, ra: 0, rr: 1.6 });
    blds.push(b); bcastB(); pushState();
  }
  else if (a === 'rm') { const b = blds.find(b => b.id === m.id); if (b) { const d = BD[b.tip]; st.para += (b.tip === 'bant' ? Math.ceil(Math.hypot(b.x2 - b.x, b.z2 - b.z) * d.fiyat) : d.fiyat) * .5; blds = blds.filter(x => x !== b); caps.forEach(c => { if (c.b === b.id) c.b = null; }); bcastB(); pushState(); } }
  else if (a === 'takla') { const v = 3 * mult(); st.para += v; st.kazanc += v; sendFx({ f: 'money', v, to: from }); }
  else if (a === 'satranc') { if (!(st.satranc || []).includes(m.i)) { st.satranc = [...(st.satranc || []), m.i]; const v = 150 * mult(); st.para += v; st.kazanc += v; sendFx({ f: 'money', v, to: from }); sendFx({ f: 'toast', s: `♟ Satranç bulmacası çözüldü! (${st.satranc.length}/3)` }); pushState(); } }
  else if (a === 'rock') { const r = st.rocks.find(r => r.id === m.id); if (r) { st.rocks = st.rocks.filter(x => x !== r); const v = 25 * mult(); st.para += v; st.kazanc += v; sendFx({ f: 'money', v, to: from }); sendFx({ f: 'toast', s: '☄️ Meteor parçası satıldı!', to: from }); pushState(); } }
  else if (a === 'flag') { if (!st.bayrak.includes(m.i)) { st.bayrak.push(m.i); st.para += 100; sendFx({ f: 'toast', s: `🏳️ ${FLAGS[m.i]} bayrağı bulundu! +100$ (${st.bayrak.length}/${FLAGS.length})` }); pushState(); } }
  else if (a === 'vunload') { const v = vehs.find(v => v.id === m.id); if (v) v.load = 0; const val = earn(m.kg); sendFx({ f: 'money', v: val, to: from }); }
  else if (a === 'yeniay') { if (!st.final) return; st.ay++; st.final = false; Wd.resetDirt(); for (const b of blds) if (b.tip === 'jonas') b.sec = -1; send(snapshot()); pushState(); }
}
function sendGot(k, to) { if (!room || to === room.id) gotItem(k); else send({ t: 'got', k, to }); }
function sendFx(m) { const msg = { t: 'fx', ...m }; if (!m.to || !room || m.to === room.id) fx(msg); if (!room || m.to !== room.id) send(msg); }
function pushState() { send({ t: 's', st }); }
function gotItem(k) { if (!ME.tools.includes(k)) ME.tools.push(k); ME.sel = k; saveMe(); setViewTool(); chime(); toast(TOOLS.find(t => t.id === k).ad + ' alındı!'); if (panelTip) renderPanel(); }
function fx(m) { if (m.to && room && m.to !== room.id) return; if (m.f === 'toast') toast(m.s); else if (m.f === 'money') moneyPop(m.v); else if (m.f === 'rocket') rockets.push(rocketFx(scene, m.x, groundAt(m.x, m.z), m.z)); else if (m.f === 'final') showFinal(); else if (m.f === 'meteor') for (const [x, z, r] of m.l) falling.push({ x, z, r, t: 0, mesh: null }); }

// ---------- kapsül + bant simülasyonu (host) ----------
const beltLen = b => Math.max(.01, Math.hypot(b.x2 - b.x, b.z2 - b.z));
function attachCap(c) {
  for (const b of blds) if (b.tip === 'bant') { const L = beltLen(b), ux = (b.x2 - b.x) / L, uz = (b.z2 - b.z) / L, s = (c.x - b.x) * ux + (c.z - b.z) * uz; if (s < -1 || s > L) continue; const q = Math.max(0, s), px = b.x + ux * q, pz = b.z + uz * q; if (Math.hypot(c.x - px, c.z - pz) < 1.2) { c.b = b.id; c.s = q; c.x = px; c.z = pz; return true; } }
  return false;
}
const nearDeposit = (x, z, r = 2.8) => W.deposits.some(d => Math.hypot(d.x - x, d.z - z) < r);
const machineAt = (x, z, k) => blds.find(b => (b.tip === 'basinc' || b.tip === 'pres') && BD[b.tip].giren === k && Math.hypot(b.x - x, b.z - z) < BD[b.tip].r + 1.5);
function capEnd(c) {
  if (nearDeposit(c.x, c.z)) { earn(c.kg, c.k); return 'x'; }
  const m = machineAt(c.x, c.z, c.k); if (m && m.q.length < 12) { m.q.push(c.kg); return 'x'; }
  for (const b of blds) if (b.tip === 'bant' && b.id !== c.b && Math.hypot(b.x - c.x, b.z - c.z) < 1.4) { c.b = b.id; c.s = 0; c.x = b.x; c.z = b.z; return 'm'; }
  return null;
}
let capT = 0;
function simCaps(dt) {
  const byBelt = {}, dead = new Set();
  for (const c of caps) if (c.b) (byBelt[c.b] ||= []).push(c);
  for (const id in byBelt) {
    const b = blds.find(x => x.id === id); if (!b) { byBelt[id].forEach(c => c.b = null); continue; }
    const L = beltLen(b), ux = (b.x2 - b.x) / L, uz = (b.z2 - b.z) / L, arr = byBelt[id].sort((a, c) => c.s - a.s);
    let lim = Infinity;
    for (const c of arr) {
      c.s = Math.max(0, Math.min(c.s + 2.4 * dt, lim - .55, L)); c.x = b.x + ux * c.s; c.z = b.z + uz * c.s; lim = c.s;
      if (c.s >= L - .01) { const r = capEnd(c); if (r) { lim = Infinity; if (r === 'x') dead.add(c.id); } }
    }
  }
  capT -= dt;
  if (capT <= 0) { capT = .5; for (const c of caps) if (!c.b && !dead.has(c.id)) { const m = machineAt(c.x, c.z, c.k); if (nearDeposit(c.x, c.z)) { earn(c.kg, c.k); dead.add(c.id); } else if (m && m.q.length < 12) { m.q.push(c.kg); dead.add(c.id); } else attachCap(c); } }
  if (dead.size) caps = caps.filter(c => !dead.has(c.id));
}
function outCap(b, k, kg) { const d = BD[b.tip].r + .8, c = { id: nid(), k, kg, b: null, s: 0, x: b.x + Math.sin(b.rot) * d, z: b.z + Math.cos(b.rot) * d }; caps.push(c); attachCap(c); }
// ---------- makineler, robotlar, JONAS (host) ----------
const rockets = [];
const powerAt = b => W.dayLight < .5 ? 0 : blds.filter(p => p.tip === 'gunes' && Math.hypot(p.x - b.x, p.z - b.z) < 10).length;
let strokeBuf = [], strokeR = 1;
function hostBrush(x, z, r) { const res = brush(x, z, r, 120); strokeBuf.push(+x.toFixed(2), +z.toFixed(2)); strokeR = r; return res.kg; }
const robotSpeed = () => 1 + st.upg.robot * .2;
function simAgents(dt) {
  const hasYuva = blds.some(b => b.tip === 'yuva');
  const claimed = new Set(blds.filter(b => b.tip === 'jonas' && b.sec >= 0).map(b => b.sec));
  for (const b of blds) {
    const d = BD[b.tip];
    if (b.tip === 'basinc' || b.tip === 'pres') {
      b.on = b.q.length > 0 && powerAt(b) >= d.guc;
      if (b.on) { b.prog += dt / d.sure; if (b.prog >= 1) { b.prog = 0; outCap(b, d.cikan, b.q.shift()); } }
    } else if (b.tip === 'robot1' || b.tip === 'robot2') {
      b.full = caps.filter(c => !c.b && Math.hypot(c.x - b.x, c.z - b.z) < 3).length >= 6; if (b.full) continue;
      b.ra += dt * robotSpeed() * d.hiz * 1.6 / Math.max(1, b.rr); b.rr += dt * robotSpeed() * d.hiz * .1; if (b.rr > d.alan) b.rr = 1.6;
      b.rx = b.x + Math.cos(b.ra) * b.rr; b.rz = b.z + Math.sin(b.ra) * b.rr;
      b.acc = (b.acc || 0) + dt; if (b.acc > .1) { b.acc = 0; b.box += hostBrush(b.rx, b.rz, .55 + d.hiz * .15); }
      if (b.box >= 4) { outCap(b, 'toz', b.box); b.box = 0; }
    } else if (b.tip === 'jonas' && hasYuva) {
      if (b.sec < 0 || !Wd.secDirty(b.sec)) {
        if (b.sec >= 0) claimed.delete(b.sec);
        let best = -1, bd = 1e9;
        for (let i = 0; i < Wd.SEC * Wd.SEC; i++) { if (!Wd.secDirty(i) || claimed.has(i)) continue; const c = Wd.secCenter(i), dd = Math.hypot(c.x - b.jx, c.z - b.jz); if (dd < bd) { bd = dd; best = i; } }
        b.sec = best; b.lane = 0; if (best >= 0) claimed.add(best);
      }
      if (b.sec < 0) continue;
      const c = Wd.secCenter(b.sec), half = WORLD.SECTOR / 2, rows = Math.round(WORLD.SECTOR / 1.6), lane = b.lane || 0;
      const tz = c.z - half + .8 + (lane % rows) * 1.6, tx = (lane % 2 ? c.x - half + .6 : c.x + half - .6);
      const dx = tx - b.jx, dz = tz - b.jz, l = Math.hypot(dx, dz), sp = 3 * robotSpeed();
      if (l < .4) b.lane = (lane + 1) % (rows * 2); else { b.jx += dx / l * Math.min(l, sp * dt); b.jz += dz / l * Math.min(l, sp * dt); b.yaw = Math.atan2(dx, dz); }
      b.acc = (b.acc || 0) + dt; if (b.acc > .1) { b.acc = 0; if (Math.abs(b.jx - c.x) < half + .6 && Math.abs(b.jz - c.z) < half + .6) b.kg += hostBrush(b.jx, b.jz, 1.0); }
      if (b.kg >= 15) { earn(b.kg); sendFx({ f: 'rocket', x: b.jx, z: b.jz }); b.kg = 0; }
    }
  }
}

// ================= KAYIT =================
const SAVE = 'ay3-kayit-' + P.room;
const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function save() { if (!isHost() || !ready) return; try { localStorage.setItem(SAVE, JSON.stringify({ st, d: toB64(Wd.rle(dirt)), blds, caps, vehs: vehs.map(v => ({ ...v, drv: null })), nextId })); } catch (e) { console.warn('kayıt', e); } }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (!s) return; Object.assign(st, s.st); Wd.unrle(fromB64(s.d)); blds = s.blds || []; caps = s.caps || []; vehs = s.vehs || []; nextId = s.nextId || 1; syncBuildings(); } catch (e) { console.warn(e); } }
addEventListener('beforeunload', () => { save(); saveMe(); });

// ================= İNŞA =================
let buildSel = null, beltStart = null, ghost = null, removeMode = false, ghostRot = 0;
const aimV = new THREE.Vector3(), aimDir = new THREE.Vector3();
function aimGround(maxD) { camera.getWorldPosition(aimV); camera.getWorldDirection(aimDir); for (let d = .3; d < maxD; d += .1) { const x = aimV.x + aimDir.x * d, y = aimV.y + aimDir.y * d, z = aimV.z + aimDir.z * d; if (y <= groundAt(x, z)) return { x, z, d }; } return null; }
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x3db8ff, transparent: true, opacity: .45, depthWrite: false });
function ghostify(g) { g.traverse(o => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } }); return g; }
function setGhost() { if (ghost) { scene.remove(ghost); ghost = null; } if (buildSel && buildSel !== 'bant') { ghost = ghostify(buildingMesh({ tip: buildSel, x: 0, z: 0, rot: 0 }, BD[buildSel])); scene.add(ghost); } }
const segDist = (p, b) => { const L = beltLen(b), ux = (b.x2 - b.x) / L, uz = (b.z2 - b.z) / L, s = Math.max(0, Math.min(L, (p.x - b.x) * ux + (p.z - b.z) * uz)); return Math.hypot(p.x - b.x - ux * s, p.z - b.z - uz * s); };
function buildTick() {
  const hammer = tool().tip === 'cekic' && !pl.veh;
  $('buildbar').classList.toggle('hidden', !hammer);
  if (!hammer) { if (ghost) { scene.remove(ghost); ghost = null; } buildSel = null; beltStart = null; removeMode = false; return; }
  let bar = removeMode ? '<b style="color:#ff5a5a">KALDIR</b> · yapıya bak + sol tık (%50 iade) · X: çık' : buildSel ? `<b>${BD[buildSel].ad}</b> · Sol tık: ${buildSel === 'bant' ? (beltStart ? 'bitir' : 'başlangıç') : 'kur'} · R: döndür · Sağ tık: iptal` : 'İnşa Aleti · <b>B</b>: inşa menüsü · <b>X</b>: kaldır';
  const hit = aimGround(16);
  if (removeMode) { if (input.took('mouse_click') && hit) { const b = blds.filter(b => b.tip === 'bant' ? segDist(hit, b) < 1 : Math.hypot((b.jx ?? b.x) - hit.x, (b.jz ?? b.z) - hit.z) < BD[b.tip].r + 1).sort((a, c) => Math.hypot(a.x - hit.x, a.z - hit.z) - Math.hypot(c.x - hit.x, c.z - hit.z))[0]; if (b) act({ a: 'rm', id: b.id }); } $('buildbar').innerHTML = bar; return; }
  if (buildSel && hit) {
    if (input.took('key_KeyR')) ghostRot += Math.PI / 4;
    const gx = Math.round(hit.x * 2) / 2, gz = Math.round(hit.z * 2) / 2;
    if (buildSel === 'bant') {
      if (beltStart) {
        let L = Math.hypot(gx - beltStart.x, gz - beltStart.z), ex = gx, ez = gz; if (L > 40) { ex = beltStart.x + (gx - beltStart.x) * 40 / L; ez = beltStart.z + (gz - beltStart.z) * 40 / L; L = 40; }
        if (ghost) scene.remove(ghost); ghost = ghostify(buildingMesh({ tip: 'bant', x: beltStart.x, z: beltStart.z, x2: ex, z2: ez }, BD.bant)); scene.add(ghost);
        bar += ` · ${L.toFixed(1)} m = ${Math.ceil(L * BD.bant.fiyat)} $`;
        if (input.took('mouse_click') && L > .8) { act({ a: 'build', tip: 'bant', x: beltStart.x, z: beltStart.z, x2: +ex.toFixed(2), z2: +ez.toFixed(2) }); beltStart = { x: ex, z: ez }; }
      } else if (input.took('mouse_click')) beltStart = { x: gx, z: gz };
    } else if (ghost) {
      ghost.position.set(gx, groundAt(gx, gz), gz); ghost.rotation.y = ghostRot;
      if (input.took('mouse_click')) act({ a: 'build', tip: buildSel, x: gx, z: gz, rot: ghostRot });
    }
  }
  if (rmb && (buildSel || beltStart)) { buildSel = null; beltStart = null; setGhost(); }
  $('buildbar').innerHTML = bar;
}

// ================= ARAÇ =================
const vc = { sp: 0, acc: 0 };
function driveTick(dt) {
  const v = vehs.find(v => v.id === pl.veh); if (!v) { pl.veh = null; view.visible = true; return; }
  const D = VD[v.tip], maxSp = D.hiz * (1 + st.upg.motor * .15), cap = D.cap * (1 + st.upg.depo * .3);
  const l = input.takeLook(); pl.yaw -= l.x * .003; pl.pitch = Math.max(-.6, Math.min(.5, pl.pitch + l.y * .0025));
  const th = input.move.y; vc.sp += ((th * maxSp) - vc.sp) * Math.min(1, dt * (th ? 1.6 : 2.5));
  v.yaw -= input.move.x * dt * 1.7 * Math.min(1, Math.abs(vc.sp) / 2 + .3) * (vc.sp < -.1 ? -1 : 1);
  const p = new THREE.Vector3(v.x + Math.sin(v.yaw) * vc.sp * dt, 0, v.z + Math.cos(v.yaw) * vc.sp * dt);
  collide(p, D.r * .8 + .6); v.x = p.x; v.z = p.z;
  if (Math.abs(vc.sp) > .3 && (v.load || 0) < cap) { vc.acc += dt; if (vc.acc > .05) { vc.acc = 0; const fx = v.x + Math.sin(v.yaw) * (D.r + .9), fz = v.z + Math.cos(v.yaw) * (D.r + .9), r = widthOf(D.r), res = brush(fx, fz, r, 255); v.load = Math.min(cap, (v.load || 0) + res.kg); strokes.push(+fx.toFixed(2), +fz.toFixed(2)); strokeW = r; strokePow = 255; if (res.kg > 0) puff(fx, fz, 3, r); if (res.newSec > 0) secToast(); } }
  const cd = 6 + D.r * 2.4, ch = 2.6 + D.r;
  const cx = v.x - Math.sin(v.yaw + pl.yaw) * cd, cz = v.z - Math.cos(v.yaw + pl.yaw) * cd;
  camera.position.lerp({ x: cx, y: Math.max(groundAt(cx, cz) + 1, groundAt(v.x, v.z) + ch + pl.pitch * 5), z: cz }, Math.min(1, dt * 8));
  camera.lookAt(v.x, groundAt(v.x, v.z) + 1.5, v.z);
  pl.p.set(v.x, groundAt(v.x, v.z), v.z);
  $('cap-name').textContent = D.ad; setCap(v.load || 0, cap);
  const nearU = nearDeposit(v.x, v.z, D.r + 7) || blds.some(b => b.tip === 'garaj' && Math.hypot(b.x - v.x, b.z - v.z) < 10);
  hint((v.load || 0) >= cap ? 'DEPO DOLU · teslim noktası ya da garajda Q' : nearU && v.load > 0 ? 'Q · Yükü boşalt (' + v.load.toFixed(0) + ' kg)' : 'E · in');
  if (input.took('key_KeyQ')) { if (nearU && v.load > 0) { act({ a: 'vunload', id: v.id, kg: v.load }); v.load = 0; } else toast('Araç yükü teslim noktasında ya da garajda boşaltılır'); }
  if (input.took('key_KeyE')) { pl.veh = null; v.drv = null; pl.p.set(v.x + Math.cos(v.yaw) * (D.r + 1.6), 0, v.z - Math.sin(v.yaw) * (D.r + 1.6)); pl.yaw = v.yaw + Math.PI; pl.pitch = -.1; view.visible = true; }
}

// ================= ETKİLEŞİM =================
function interactTick() {
  const p = pl.p; let best = null, bd = 2.6;
  for (const t of W.terminals) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = { t: 'term', o: t }; } }
  for (const v of vehs) { const d = Math.hypot(v.x - p.x, v.z - p.z); if (!v.drv && d < VD[v.tip].r * 1.7 + 2.4) { best = { t: 'veh', o: v }; bd = 0; } }
  for (const b of blds) { const d = Math.hypot(b.x - p.x, b.z - p.z); if ((b.tip === 'garaj' && d < 5.5) || (b.tip === 'yukleyici' && d < 2.4)) best = { t: 'bld', o: b }; }
  for (const f of W.flags) if (!st.bayrak.includes(f.i) && Math.hypot(f.x - p.x, f.z - p.z) < 2.5) best = { t: 'flag', o: f };
  for (const r of st.rocks) if (Math.hypot(r.x - p.x, r.z - p.z) < 2.2) best = { t: 'rock', o: r };
  if (Math.hypot(CHESS.x - p.x, CHESS.z - p.z) < 1.8) best = { t: 'chess' };
  if (!best) for (const c of caps) if (!c.b && Math.hypot(c.x - p.x, c.z - p.z) < 1.5) { best = { t: 'cap', o: c }; break; }
  const names = { malzeme: 'Malzeme Duvarı', yukseltme: 'Yükseltmeler', harita: 'Ay Haritası', teslim: 'Yükünü teslim et (' + ME.load.toFixed(2) + ' kg)', isinlan: 'Işınlanma' };
  let txt = '';
  if (best?.t === 'term') txt = 'E · ' + names[best.o.tip];
  else if (best?.t === 'veh') txt = 'E · ' + VD[best.o.tip].ad + ' sür';
  else if (best?.t === 'bld') txt = best.o.tip === 'garaj' ? 'E · Garaj (araç satın al)' : 'E · Yükünü kapsülle, banda koy';
  else if (best?.t === 'chess') txt = 'E · Satranç bulmacası (' + (st.satranc || []).length + '/3)';
  else if (best?.t === 'rock') txt = 'E · Meteor parçasını al (+' + fmt(25 * mult()) + ' $)';
  else if (best?.t === 'flag') txt = 'E · Bayrağı al: ' + best.o.ad;
  else if (best?.t === 'cap') txt = 'E · Kapsülü al (' + best.o.kg.toFixed(1) + ' kg ' + best.o.k + ')';
  if (!(input.held.mouse && ME.load >= capOf(tool()) - 1e-4)) hint(txt);
  if (!input.took('key_KeyE') || !best) return;
  if (best.t === 'term') { if (best.o.tip === 'teslim') sellLoad(); else openPanel(best.o.tip); }
  else if (best.t === 'veh') { pl.veh = best.o.id; best.o.drv = room?.id; vc.sp = 0; pl.yaw = 0; pl.pitch = 0; view.visible = false; toast('W/S gaz-fren · A/D dön · hareket ederken temizler · Q boşalt · E in'); }
  else if (best.t === 'bld') { if (best.o.tip === 'garaj') openPanel('garaj', best.o); else if (ME.load > 0) { const b = best.o; act({ a: 'cap', x: b.x + Math.sin(b.rot) * 1.5, z: b.z + Math.cos(b.rot) * 1.5, kg: ME.load }); ME.load = 0; chime(); } else toast('Aletin boş'); }
  else if (best.t === 'flag') act({ a: 'flag', i: best.o.i });
  else if (best.t === 'rock') { act({ a: 'rock', id: best.o.id }); ME.meteor = 1; saveMe(); }
  else if (best.t === 'chess') chess();
  else if (best.t === 'cap') { const c = best.o; if (c.k === 'toz' && capOf(tool()) - ME.load >= c.kg) { ME.load += c.kg; act({ a: 'grab', id: c.id }); caps = caps.filter(x => x !== c); } else toast(c.k !== 'toz' ? 'İşlenmiş ürün: banda ya da teslim noktasına götür' : 'Aletinde yer yok'); }
}
function sellLoad() { if (ME.load <= .001) return toast('Teslim edecek tozun yok'); act({ a: 'sell', kg: ME.load, k: 'toz' }); ME.load = 0; saveMe(); }

// ================= TEMİZLİK (yaya) =================
let strokes = [], strokeW = .3, strokePow = 110, strokeT = 0, bob = 0;
function cleanTick(dt) {
  const t = tool(); if (t.tip === 'cekic') { $('cap-name').textContent = t.ad; setCap(ME.load, Math.max(.5, ME.load)); return; }
  const cap = capOf(t), full = ME.load >= cap - 1e-4;
  setCap(ME.load, cap); $('cap-name').textContent = t.ad;
  const acting = input.held.mouse && !input.blocked;
  if (acting && full) hint('ALET DOLU · Q: kapsül paketle · ya da teslim et');
  if (viewTool) { const k = acting && !full ? Math.sin(performance.now() / 55) : 0; viewTool.position.set(.32 + k * .05, -.32 + Math.abs(k) * .02 + Math.sin(bob) * .012, -.35 - k * .07); viewTool.rotation.x = acting ? -.3 : 0; }
  if (!acting || full) return;
  strokeT -= dt; if (strokeT > 0) return; strokeT = 1 / t.rate;
  const hit = aimGround(4.5); if (!hit) return;
  const r = widthOf(t.r), res = brush(hit.x + (Math.random() - .5) * r * .4, hit.z + (Math.random() - .5) * r * .4, r, powerOf());
  if (res.kg > 0) { ME.load = Math.min(cap, ME.load + res.kg); puff(hit.x, hit.z, 2, r); }
  if (res.newSec > 0) secToast();
  strokes.push(+hit.x.toFixed(2), +hit.z.toFixed(2)); strokeW = r; strokePow = powerOf();
}
function secToast() { toast(`✓ Sektör temizlendi! (${stat.secClean}/${stat.secCount})`); }
function packCapsule() { if (ME.load < .05) return toast('Aletin boş'); act({ a: 'cap', x: pl.p.x - Math.sin(pl.yaw) * 1.1, z: pl.p.z - Math.cos(pl.yaw) * 1.1, kg: ME.load }); ME.load = 0; chime(); saveMe(); }

// ================= TOZ PARÇACIKLARI =================
const PN = 500, pPos = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN); let pIdx = 0;
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .08, color: 0xd8d8dc, transparent: true, opacity: .9, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
function puff(x, z, n, s) { for (let k = 0; k < n; k++) { const i = pIdx++ % PN; pPos.set([x + (Math.random() - .5) * s, groundAt(x, z) + .05, z + (Math.random() - .5) * s], i * 3); pVel.set([(Math.random() - .5) * 1.2, .4 + Math.random() * 1.2, (Math.random() - .5) * 1.2], i * 3); pLife[i] = 1; } }
function tickPuffs(dt) { for (let i = 0; i < PN; i++) { if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; continue; } pLife[i] -= dt * .8; pVel[i * 3 + 1] -= 1.62 * dt; for (let a = 0; a < 3; a++) pPos[i * 3 + a] += pVel[i * 3 + a] * dt; } pGeo.attributes.position.needsUpdate = true; }

// ================= HAZIR MODELLER (Kenney Space Kit) =================
for (const s of STATIONS) {
  const R0 = s.r + 4, gy = (x, z) => groundAt(x, z) - .05;
  const P = [[R0, 0, 'space/hangar_roundGlass', { len: 9 }], [-R0, 4, 'space/satelliteDish_large', { h: 7 }], [0, R0 + 2, 'space/hangar_largeA', { len: 12 }], [-R0 + 2, -R0 + 2, 'space/machine_generatorLarge', { h: 3.5 }], [R0 - 2, R0, 'space/rocket_baseA', { h: 3 }]];
  for (const [dx, dz, n, o] of P) { const x = s.x + dx, z = s.z + dz; placeModel(scene, n, { pos: [x, gy(x, z), z], rotY: Math.atan2(-dx, -dz), ...o }); }
}
{ const C = [], RK = [], CR = []; for (let i = 0; i < 90; i++) { const x = (Wd.rnd() - .5) * S * .95, z = (Wd.rnd() - .5) * S * .95; if (STATIONS.some(s => Math.hypot(x - s.x, z - s.z) < s.r + 10)) continue; const y = groundAt(x, z); if (i % 3 === 0) C.push([x, y - .05, z, Wd.rnd() * 6, 2 + Wd.rnd() * 3]); else if (i % 3 === 1) RK.push([x, y - .1, z, Wd.rnd() * 6, .6 + Wd.rnd()]); else CR.push([x, y - .1, z, Wd.rnd() * 6, .6 + Wd.rnd() * .8]); }
  scatter(scene, 'space/craterLarge', C, { len: 6, noShadow: true }); scatter(scene, 'space/rock_largeA', RK, { len: 2.2 }); scatter(scene, 'space/rock_crystals', CR, { len: 1.6 }); }

// ================= SATRANÇ MASASI (üste) =================
const CHESS = { x: -5, z: 9 };
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#2a2a30' : '#e8e4da'; x.fillRect(i * 32, j * 32, 32, 32); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); g.position.set(CHESS.x, groundAt(CHESS.x, CHESS.z), CHESS.z); scene.add(g);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, .75, 10), new THREE.MeshStandardMaterial({ color: 0x555a60, metalness: .6 })); leg.position.y = .37; g.add(leg);
  const top = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .9), [0, 0, 1, 0, 0, 0].map(k => k ? new THREE.MeshStandardMaterial({ map: t }) : new THREE.MeshStandardMaterial({ color: 0x3a3a40 }))); top.position.y = .78; top.castShadow = true; g.add(top);
  for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .045, .12, 8), new THREE.MeshStandardMaterial({ color: k % 2 ? 0x222222 : 0xf2f2f2 })); p.position.set((k % 3 - 1) * .22, .87, (k < 3 ? -1 : 1) * .25); g.add(p); } }
const PUZ = [
  { q: 'Beyaz: Şah g1, Kale a1 · Siyah: Şah g8, piyonlar f7 g7 h7. Beyaz oynar, tek hamlede MAT.', o: ['Kale a8', 'Şah f2', 'Kale a7'], ok: 0 },
  { q: '1.e4 e5 2.Fc4 Ac6 3.Vh5 Af6?? Beyaz oynar, tek hamlede MAT.', o: ['Vezir e5’i alır', 'Vezir f7’yi alır', 'Fil f7’yi alır'], ok: 1 },
  { q: 'Beyaz: Şah f6, Vezir a7 · Siyah: Şah f8. Beyaz oynar, tek hamlede MAT.', o: ['Vezir c5', 'Şah e6', 'Vezir f7'], ok: 2 },
];
function chess() {
  const left = PUZ.map((p, i) => i).filter(i => !(st.satranc || []).includes(i)); if (!left.length) return toast('♟ Bütün satranç bulmacaları çözüldü. JONAS seninle oynamak istemiyor artık.');
  const i = left[0], P0 = PUZ[i], d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font:16px system-ui';
  d.innerHTML = `<div style="background:#16181f;color:#fff;border:2px solid #ff7a1a;border-radius:12px;padding:18px;max-width:440px"><h3 style="margin:0 0 8px;color:#ff7a1a">♟ Satranç Bulmacası ${i + 1}/3</h3><p>${P0.q}</p>${P0.o.map((o, k) => `<button data-k="${k}" style="display:block;width:100%;margin:6px 0;padding:10px;background:#2a2d38;color:#fff;border:1px solid #ff7a1a55;border-radius:8px;font-weight:700">${o}</button>`).join('')}<button id="cx" style="margin-top:6px;background:none;color:#aaa;border:0">Kapat</button></div>`;
  document.body.appendChild(d); input.blocked = true; document.exitPointerLock?.();
  const close = () => { d.remove(); input.blocked = false; if (!touch) canvas.requestPointerLock?.(); };
  d.querySelector('#cx').onclick = close; d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (+b.dataset.k === P0.ok) { act({ a: 'satranc', i }); close(); } else { b.style.background = '#7a2020'; b.textContent += ' ✗'; } });
}

// ================= METEOR YAĞMURU =================
// Host belirli aralıklarla temizlenmiş bölgelere meteor düşürür: toz geri gelir, değerli parçalar kalır.
const falling = [], rockMeshes = new Map();
let meteorT = 240 + Math.random() * 120, meteorWarned = false;
function simMeteor(dt) {
  meteorT -= dt;
  if (!meteorWarned && meteorT < 20) { meteorWarned = true; sendFx({ f: 'toast', s: '☄️ UYARI: 20 saniye içinde meteor yağmuru! Robotların temizlediği yerler tozlanabilir.' }); }
  if (meteorT > 0) return;
  meteorT = 300 + Math.random() * 180; meteorWarned = false;
  const clean = []; for (let i = 0; i < Wd.secRemain.length; i++) if (Wd.secTotal[i] > 0 && !Wd.secDirty(i)) clean.push(i);
  const n = 3 + (Math.random() * 4 | 0), l = [];
  for (let k = 0; k < n; k++) { const c = clean.length ? Wd.secCenter(clean[Math.random() * clean.length | 0]) : { x: (Math.random() - .5) * S * .8, z: (Math.random() - .5) * S * .8 }; const x = c.x + (Math.random() - .5) * 12, z = c.z + (Math.random() - .5) * 12; if (Math.hypot(x, z) < WORLD.BASE_R + 4) continue; l.push([+x.toFixed(1), +z.toFixed(1), +(2.5 + Math.random() * 3).toFixed(1)]); st.rocks.push({ id: nid(), x: +x.toFixed(1), z: +z.toFixed(1) }); }
  if (l.length) { sendFx({ f: 'meteor', l }); pushState(); }
}
const meteorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(3), toneMapped: false });
const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a2a24, emissive: 0xff5a10, emissiveIntensity: .8, roughness: .9, flatShading: true });
function tickMeteors(dt) {
  for (const f of falling) {
    if (!f.mesh) { f.mesh = new THREE.Mesh(new THREE.SphereGeometry(.6, 8, 6), meteorMat); scene.add(f.mesh); }
    f.t += dt; const k = Math.min(1, f.t / 1.6), gy = groundAt(f.x, f.z);
    f.mesh.position.set(f.x - 40 * (1 - k), gy + 90 * (1 - k), f.z - 25 * (1 - k));
    if (k >= 1) { scene.remove(f.mesh); f.done = true; Wd.spill(f.x, f.z, f.r); puff(f.x, f.z, 60, f.r * 1.4); const d = Math.hypot(pl.p.x - f.x, pl.p.z - f.z); if (d < 60) { shakeT = Math.max(shakeT, .5 * (1 - d / 60)); boomSnd(); } }
  }
  for (let i = falling.length - 1; i >= 0; i--) if (falling[i].done) falling.splice(i, 1);
  for (const [id, me] of rockMeshes) if (!st.rocks.find(r => r.id === id)) { scene.remove(me); rockMeshes.delete(id); }
  for (const r of st.rocks) if (!rockMeshes.has(r.id)) { const me = new THREE.Mesh(new THREE.DodecahedronGeometry(.45, 0), rockMat); me.position.set(r.x, groundAt(r.x, r.z) + .3, r.z); me.castShadow = true; scene.add(me); rockMeshes.set(r.id, me); placeModel(me, 'space/meteor_detailed', { pos: [0, -.35, 0], len: 1.3, onLoad: m => { me.material = new THREE.MeshBasicMaterial({ visible: false }); m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff5a10); o.material.emissiveIntensity = .6; } }); } }); }
  rockMat.emissiveIntensity = .5 + Math.sin(performance.now() / 300) * .35;
}
let shakeT = 0;
function boomSnd() { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, AC.currentTime); o.frequency.exponentialRampToValueAtTime(30, AC.currentTime + .8); g.gain.setValueAtTime(.25, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .9); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .9); }

// ================= ARAYÜZ =================
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(2);
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); }
let lastHint = ''; function hint(s) { if (s === lastHint) return; lastHint = s; $('prompt').textContent = s; $('prompt').classList.toggle('on', !!s); }
function setCap(v, c) { $('cap-val').textContent = v.toFixed(2); $('cap-max').textContent = '/ ' + c.toFixed(1) + ' KG'; $('cap-bar').style.height = Math.min(100, v / c * 100) + '%'; $('cap-bar').classList.toggle('full', v >= c - 1e-3); }
function moneyPop(v) { const e = document.createElement('div'); e.className = 'pop'; e.textContent = '+' + fmt(v) + ' $'; $('money-box').appendChild(e); setTimeout(() => e.remove(), 1400); chime(); }
function refreshHUD() {
  $('money').textContent = fmt(st.para);
  const pr = 1 - stat.remain / stat.total;
  $('sec').textContent = `${stat.secClean} / ${stat.secCount}`; $('pct').textContent = '%' + (pr * 100).toFixed(pr < .1 ? 3 : 2);
  const h = (st.gun * 24 + 6) % 24; $('clock').textContent = String(h | 0).padStart(2, '0') + ':' + String((h % 1) * 60 | 0).padStart(2, '0'); $('dayicon').textContent = W.dayLight > .5 ? '☀️' : '🌙';
  $('netb').innerHTML = `Oda <b>${P.room}</b> · ${remotes.size + 1} kişi${isHost() ? ' · sahip' : ''}`;
  if (panelTip && panelTip !== 'harita' && panelTip !== 'istatistik') renderPanel();
}
let panelTip = null, panelObj = null, panelSel = null;
function openPanel(tip, obj) { panelTip = tip; panelObj = obj; panelSel = null; $('panel').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); renderPanel(); }
function closePanel() { $('panel').classList.add('hidden'); input.blocked = false; panelTip = null; if (!touch) canvas.requestPointerLock?.(); }
$('panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
function card(o) { return `<div class="it ${o.on ? 'on' : ''} ${o.own ? 'own' : ''}" data-s="${o.key}"><div class="ic">${o.ic || ''}</div><div class="nm">${o.ad}</div><div class="pr">${o.own ? (o.eq ? 'ELDE' : 'SAHİP') : o.pr}</div></div>`; }
function renderPanel() {
  let L = '', R = '';
  if (panelTip === 'malzeme') {
    $('ptitle').textContent = 'MALZEME DUVARI';
    L = TOOLS.map(t => card({ key: t.id, ad: t.ad, ic: { firca: '🪥', supurge: '🧹', genis: '🧹', cekic: '🔨' }[t.tip], pr: t.fiyat + ' $', own: ME.tools.includes(t.id), eq: ME.sel === t.id, on: panelSel === t.id })).join('');
    const t = TOOLS.find(t => t.id === panelSel) || tool();
    R = `<h3>${t.ad}</h3><p>${t.acik}</p>` + (t.tip !== 'cekic' ? `<div class="kv"><span>Genişlik</span><b>${(widthOf(t.r) * 2).toFixed(2)} m</b></div><div class="kv"><span>Kapasite</span><b>${capOf(t).toFixed(1)} kg</b></div>` : '') +
      (ME.tools.includes(t.id) ? `<button class="buy" data-eq="${t.id}">${ME.sel === t.id ? 'ELİNDE' : 'ELE AL'}</button>` : `<button class="buy" data-buy="${t.id}" ${st.para < t.fiyat ? 'disabled' : ''}>SATIN AL ${t.fiyat} $</button>`);
  } else if (panelTip === 'yukseltme') {
    $('ptitle').textContent = 'YÜKSELTMELER';
    L = UPG.map(u => card({ key: u.id, ad: u.ad + ' ' + st.upg[u.id] + '/' + u.max, ic: '⬆', pr: st.upg[u.id] >= u.max ? 'MAKS' : Math.round(u.fiyat(st.upg[u.id])) + ' $', on: panelSel === u.id })).join('');
    const u = UPG.find(u => u.id === panelSel) || UPG[0], c = Math.round(u.fiyat(st.upg[u.id]));
    R = `<h3>${u.ad}</h3><p>${u.acik}</p><div class="kv"><span>Seviye</span><b>${st.upg[u.id]} / ${u.max}</b></div><p class="small">Ekipçe ortak: herkese uygulanır.</p>` + (st.upg[u.id] >= u.max ? '<button class="buy" disabled>MAKSİMUM</button>' : `<button class="buy" data-buy="${u.id}" ${st.para < c ? 'disabled' : ''}>SATIN AL ${c} $</button>`);
  } else if (panelTip === 'insa') {
    $('ptitle').textContent = 'İNŞA';
    L = BUILD.map(b => card({ key: b.id, ad: b.ad, ic: { bant: '➡', yukleyici: '📥', robot1: '🤖', robot2: '🤖', gunes: '☀', basinc: '⚙', pres: '🧱', garaj: '🏠', yuva: '🛰', jonas: '🕷' }[b.id], pr: b.fiyat + ' $' + (b.birim ? '/m' : ''), on: panelSel === b.id })).join('');
    const b = BD[panelSel] || BUILD[0];
    R = `<h3>${b.ad}</h3><p>${b.acik}</p>${b.guc > 0 ? `<div class="kv"><span>Güç ihtiyacı</span><b>${b.guc} ☀</b></div>` : ''}<button class="buy" data-build="${b.id}" ${st.para < b.fiyat ? 'disabled' : ''}>YERLEŞTİR</button>`;
  } else if (panelTip === 'garaj') {
    $('ptitle').textContent = 'GARAJ';
    L = VEH.map(v => card({ key: v.id, ad: v.ad, ic: '🚙', pr: v.fiyat + ' $', on: panelSel === v.id })).join('');
    const v = VD[panelSel] || VEH[0];
    R = `<h3>${v.ad}</h3><p>${v.acik}</p><div class="kv"><span>Genişlik</span><b>${(v.r * 2).toFixed(1)} m</b></div><div class="kv"><span>Depo</span><b>${v.cap} kg</b></div><div class="kv"><span>Hız</span><b>${v.hiz}</b></div><button class="buy" data-veh="${v.id}" ${st.para < v.fiyat ? 'disabled' : ''}>SATIN AL ${v.fiyat} $</button>`;
  } else if (panelTip === 'isinlan') {
    $('ptitle').textContent = 'IŞINLANMA';
    L = STATIONS.map(s => card({ key: s.id, ad: s.ad, ic: '📍', pr: 'git' })).join('');
    R = '<h3>Hızlı yolculuk</h3><p>Bir istasyon seç, oraya ışınlan.</p>' + STATIONS.map(s => `<button class="buy" data-tp="${s.id}">${s.ad}</button>`).join('');
  } else if (panelTip === 'harita' || panelTip === 'istatistik') {
    $('ptitle').textContent = panelTip === 'harita' ? 'AY HARİTASI' : 'İSTATİSTİK';
    L = `<canvas id="map" width="512" height="512"></canvas>`;
    const pr = 1 - stat.remain / stat.total, cnt = k => blds.filter(b => b.tip === k).length;
    R = `<h3>Temizlik</h3><div class="kv"><span>Temiz</span><b>%${(pr * 100).toFixed(3)}</b></div><div class="kv"><span>Sektör</span><b>${stat.secClean} / ${stat.secCount}</b></div><div class="kv"><span>J.O.N.A.S.</span><b>${cnt('jonas')}</b></div><div class="kv"><span>Robot süpürge</span><b>${cnt('robot1') + cnt('robot2')}</b></div><div class="kv"><span>Makine</span><b>${cnt('basinc') + cnt('pres')}</b></div><div class="kv"><span>Bayrak</span><b>${st.bayrak.length} / ${FLAGS.length}</b></div><div class="kv"><span>Toplam kazanç</span><b>${fmt(st.kazanc)} $</b></div><div class="kv"><span>Ay</span><b>${st.ay + 1}. (x${2 ** st.ay})</b></div><p class="small">Turuncu: tozlu · koyu: temiz · kırmızı: JONAS · yeşil: bulunmamış bayrak</p>`;
  }
  const B = $('pbody'); B.innerHTML = `<div class="grid ${$('map') || panelTip === 'harita' || panelTip === 'istatistik' ? 'mapg' : ''}">${L}</div><div class="det">${R}</div>`;
  B.querySelectorAll('[data-s]').forEach(e => e.onclick = () => { panelSel = e.dataset.s; renderPanel(); });
  B.querySelectorAll('[data-buy]').forEach(e => e.onclick = () => act({ a: 'buy', k: e.dataset.buy }));
  B.querySelectorAll('[data-eq]').forEach(e => e.onclick = () => { ME.sel = e.dataset.eq; saveMe(); setViewTool(); renderPanel(); });
  B.querySelectorAll('[data-veh]').forEach(e => e.onclick = () => act({ a: 'buy', k: e.dataset.veh, g: panelObj?.id }));
  B.querySelectorAll('[data-build]').forEach(e => e.onclick = () => { buildSel = e.dataset.build; beltStart = null; removeMode = false; ghostRot = 0; setGhost(); closePanel(); });
  B.querySelectorAll('[data-tp]').forEach(e => e.onclick = () => { const s = STATIONS.find(s => s.id === e.dataset.tp); pl.p.set(s.spawn.x, 0, s.spawn.z); closePanel(); $('flash').classList.add('on'); setTimeout(() => $('flash').classList.remove('on'), 350); });
  if ($('map')) drawMap($('map'));
}
function drawMap(cv) {
  const x = cv.getContext('2d'), N = WORLD.N, im = x.createImageData(512, 512), d = im.data, k = N / 512;
  for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const v = dirt[(j * k | 0) * N + (i * k | 0)] / 255, o = (j * 512 + i) * 4; d[o] = 40 + v * 215; d[o + 1] = 22 + v * 120; d[o + 2] = 10 + v * 30; d[o + 3] = 255; }
  x.putImageData(im, 0, 0); x.strokeStyle = 'rgba(255,255,255,.08)'; const sc = 512 / Wd.SEC; for (let i = 0; i <= Wd.SEC; i++) { x.beginPath(); x.moveTo(i * sc, 0); x.lineTo(i * sc, 512); x.moveTo(0, i * sc); x.lineTo(512, i * sc); x.stroke(); }
  const m = (wx, wz) => [(wx / S + .5) * 512, (wz / S + .5) * 512];
  x.fillStyle = '#3db8ff'; for (const s of STATIONS) { const [a, b] = m(s.x, s.z); x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); }
  for (const b of blds) { const ag = agents.find(a => a[0] === b.id), [a, c] = m(ag ? ag[1] : b.x, ag ? ag[2] : b.z); x.fillStyle = b.tip === 'jonas' ? '#ff3030' : '#ffe08a'; x.fillRect(a - 2, c - 2, 4, 4); }
  x.fillStyle = '#ff7a20'; for (const r of st.rocks) { const [a, b] = m(r.x, r.z); x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); }
  x.fillStyle = '#7dff6a'; for (const f of W.flags) if (!st.bayrak.includes(f.i)) { const [a, b] = m(f.x, f.z); x.fillRect(a - 2, b - 2, 4, 4); }
  for (const [, r] of remotes.map) { const [a, b] = m(r.obj.position.x, r.obj.position.z); x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); }
  const [a, b] = m(pl.p.x, pl.p.z); x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
}
$('pclose').onclick = closePanel;
function showContract() {
  $('contract').classList.remove('hidden'); input.blocked = true;
  $('clauses').innerHTML = SOZLESME.map(s => `<li>${s}</li>`).join('');
  const go = () => { ME.sozlesme = true; saveMe(); $('contract').classList.add('hidden'); input.blocked = false; toast('İşe başla! Sol tık basılı: fırçala · Q: kapsül · E: etkileşim'); if (!touch) canvas.requestPointerLock?.(); };
  $('sign').onclick = () => { $('sigline').textContent = P.name; setTimeout(go, 700); }; $('nosign').onclick = go;
}
function showFinal() { $('final').classList.remove('hidden'); input.blocked = true; document.exitPointerLock?.(); $('fstats').innerHTML = `${stat.secCount} sektör · ${blds.filter(b => b.tip === 'jonas').length} JONAS · ${fmt(st.kazanc)} $ kazanç · ${st.bayrak.length} bayrak`; }
$('newmoon').onclick = () => { act({ a: 'yeniay' }); $('final').classList.add('hidden'); input.blocked = false; };
$('keepgo').onclick = () => { $('final').classList.add('hidden'); input.blocked = false; };
$('blobby').onclick = () => { save(); saveMe(); send({ t: 'bye', id: room?.id }); $('flash').classList.add('on'); setTimeout(() => location.href = '../../index.html' + qs(P, { from: 'moon' }), 450); };
$('bmap').onclick = () => openPanel('harita'); $('bstat').onclick = () => openPanel('istatistik');
$('bbuild').onclick = () => { if (tool().tip !== 'cekic') { if (ME.tools.includes('insa')) { ME.sel = 'insa'; setViewTool(); } else return toast('Önce Malzeme Duvarından İnşa Aleti al'); } openPanel('insa'); };

// ---------- ses ----------
let AC = null, scrubG = null;
function initAudio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .9; scrubG = AC.createGain(); scrubG.gain.value = 0; s.connect(f).connect(scrubG).connect(AC.destination); s.start(); }
addEventListener('pointerdown', initAudio); addEventListener('keydown', e => { if (e.code === 'Tab') e.preventDefault(); }); addEventListener('keydown', initAudio);
function chime() { if (!AC) return; [880, 1320].forEach((fr, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = fr; g.gain.setValueAtTime(.1, AC.currentTime + i * .07); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + i * .07 + .35); o.connect(g).connect(AC.destination); o.start(AC.currentTime + i * .07); o.stop(AC.currentTime + i * .07 + .4); }); }

// ================= DÖNGÜ =================
const gfx = makeGfx(renderer, scene, camera, { composer, grade: { vig: .45, con: 1.08, sat: 1.05 } });
const clock = new THREE.Clock(); let sendT = 0, bT = 0, uiT = 0, saveT = 10, texT = 0, hostT = 0, beltOff = 0;
setViewTool();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .05);
  input.update();
  if (input.took('mouse') && touch) input.pressed.mouse_click = true;
  if (!input.blocked) {
    if (input.took('key_KeyM')) openPanel('harita');
    else if (input.took('key_Tab')) openPanel('istatistik');
    else if (input.took('key_KeyB')) $('bbuild').click();
    if (input.took('key_KeyX') && tool().tip === 'cekic') { removeMode = !removeMode; buildSel = null; beltStart = null; setGhost(); }
    if (!pl.veh && input.took('key_KeyQ')) packCapsule();
    if (!pl.veh) for (let i = 1; i <= TOOLS.length; i++) if (input.took('key_Digit' + i)) { const t = TOOLS[i - 1]; if (ME.tools.includes(t.id)) { ME.sel = t.id; setViewTool(); } }
  } else for (const k of ['key_Tab', 'key_KeyM', 'key_KeyB', 'key_KeyE', 'key_KeyQ', 'mouse_click']) input.took(k);
  if (input.took('key_Escape') && panelTip) closePanel();
  if (pl.veh) driveTick(dt);
  else {
    const l = input.takeLook(); pl.yaw -= l.x * .0028; pl.pitch = Math.max(-1.45, Math.min(1.45, pl.pitch - l.y * .0025));
    const sp = 4.2 * (1 + st.upg.bot * .1) * (input.isHeld('run') ? 1.6 : 1);
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), tx = (fx * input.move.y - fz * input.move.x) * sp, tz = (fz * input.move.y + fx * input.move.x) * sp;
    const k = Math.min(1, dt * (pl.ground ? 10 : 2)); pl.vel.x += (tx - pl.vel.x) * k; pl.vel.y += (tz - pl.vel.y) * k;
    pl.p.x += pl.vel.x * dt; pl.p.z += pl.vel.y * dt; collide(pl.p, .4);
    const g = groundAt(pl.p.x, pl.p.z);
    if (pl.ground && input.took('jump')) { pl.vy = 4.2; pl.ground = false; spin = 0; spinYaw = pl.yaw; }
    if (!pl.ground) { spin += Math.abs(pl.yaw - spinYaw); spinYaw = pl.yaw; }
    pl.vy -= 3.6 * dt; pl.p.y += pl.vy * dt; if (pl.p.y <= g) { if (!pl.ground && spin > Math.PI * 1.8) { ME.takla = (ME.takla || 0) + 1; saveMe(); act({ a: 'takla' }); toast('🤸 TAKLA! Şirket akrobasiye para ödüyor.'); } spin = 0; pl.p.y = g; pl.vy = 0; pl.ground = true; }
    if (Math.hypot(pl.vel.x, pl.vel.y) > .5 && pl.ground) bob += dt * 9;
    camera.position.set(pl.p.x, pl.p.y + 1.62 + Math.sin(bob) * .03, pl.p.z); camera.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
    cleanTick(dt); interactTick();
  }
  buildTick();
  input.took('mouse_click'); rmb = false;
  if (isHost()) {
    st.gun = (st.gun + dt / (WORLD.DAY_MIN * 60)) % 1;
    simCaps(dt); simAgents(dt); simMeteor(dt);
    hostT -= dt; if (hostT <= 0) { hostT = .2;
      send({ t: 'cp', c: caps.map(c => ({ id: c.id, k: c.k, kg: +c.kg.toFixed(2), b: c.b, x: +c.x.toFixed(2), z: +c.z.toFixed(2) })) });
      send({ t: 'vs', v: vehs.map(v => ({ id: v.id, tip: v.tip, x: +v.x.toFixed(2), z: +v.z.toFixed(2), yaw: +v.yaw.toFixed(2), load: v.load || 0, drv: v.drv || null, owner: v.owner })) });
      agents = blds.filter(b => b.tip === 'jonas' || b.rx !== undefined || b.tip === 'basinc' || b.tip === 'pres').map(b => [b.id, +(b.jx ?? b.rx ?? b.x).toFixed(1), +(b.jz ?? b.rz ?? b.z).toFixed(1), +(b.yaw || 0).toFixed(2), b.on ? 1 : 0, b.full ? 1 : 0]);
      send({ t: 'ag', a: agents });
      if (strokeBuf.length) { send({ t: 'st', r: strokeR, p: strokeBuf, w: 120 }); strokeBuf = []; }
      if (!st.final && stat.remain / stat.total < .0003) { st.final = true; sendFx({ f: 'final' }); }
    }
    bT -= dt; if (bT <= 0) { bT = .5; pushState(); }
    saveT -= dt; if (saveT <= 0) { saveT = 10; save(); }
  }
  sendT -= dt; if (sendT <= 0 && room) { sendT = 1 / 12; const v = vehs.find(v => v.id === pl.veh);
    send({ t: 'p', id: room.id, n: P.name, c: P.color, x: +pl.p.x.toFixed(2), y: +pl.p.y.toFixed(2), z: +pl.p.z.toFixed(2), r: +(pl.yaw + Math.PI).toFixed(2), a: input.held.mouse ? 1 : 0, vh: v?.id, vx: v?.x, vz: v?.z, vy: v?.yaw });
    if (strokes.length) { send({ t: 'st', r: strokeW, p: strokes, w: strokePow }); strokes = []; }
  }
  syncCaps(); syncVehs(); remotes.tick(dt); tickPuffs(dt); tickMeteors(dt);
  if (shakeT > 0) { shakeT -= dt; camera.position.x += (Math.random() - .5) * shakeT * .6; camera.position.y += (Math.random() - .5) * shakeT * .6; }
  for (let i = rockets.length - 1; i >= 0; i--) if (!rockets[i](dt)) rockets.splice(i, 1);
  beltOff += dt * 1.2; for (const m of beltMats) m.map.offset.y = beltOff;
  const agMap = new Map(agents.map(a => [a[0], a])), now = performance.now();
  for (const [id, m] of bMeshes) {
    const a = agMap.get(id); if (!a) continue; const b = m.userData.b;
    if (m.userData.roomba) { const rb = m.userData.roomba; rb.position.lerp({ x: a[1], y: groundAt(a[1], a[2]), z: a[2] }, .3); rb.rotation.y += dt * 3; m.userData.lamp.material.color.setHex(a[5] ? 0xff3030 : 0x7dff6a).multiplyScalar(3); }
    else if (b.tip === 'jonas') { m.position.lerp({ x: a[1], y: groundAt(a[1], a[2]), z: a[2] }, .3); m.rotation.y = a[3]; const Lg = m.children[0]?.userData.legs; if (Lg) Lg.forEach((l, i) => l.rotation.z = Math.sin(now / 110 + i * 1.6) * .3); }
    else if (m.userData.lamp) { m.userData.lamp.material.color.setHex(a[4] ? 0x7dff6a : 0xff3030).multiplyScalar(2); if (m.userData.piston) m.userData.piston.position.y = 2.2 - (a[4] ? Math.abs(Math.sin(now / 400)) * .7 : 0); }
  }
  W.updateSky(st.gun, pl.p); flash.intensity = (1 - W.dayLight) * 60;
  if (scrubG) scrubG.gain.value += ((((input.held.mouse && !pl.veh && tool().tip !== 'cekic') || (pl.veh && Math.abs(vc.sp) > .3)) && !input.blocked ? .06 : 0) - scrubG.gain.value) * Math.min(1, dt * 10);
  texT -= dt; if (texT <= 0 && texDirty.v) { texT = .08; dustTex.needsUpdate = true; texDirty.v = false; }
  uiT -= dt; if (uiT <= 0) { uiT = .3; refreshHUD(); }
  gfx.render();
}
setTimeout(() => $('flash').classList.remove('on'), 300);
loop();
window.DBG = { meteorNow: () => { meteorT = .01; },  st, pl, ME, get blds() { return blds; }, get caps() { return caps; }, get vehs() { return vehs; }, act, stat, openPanel, get room() { return room; }, W, input };

// ===================== %100 LİSTESİ =====================
const hasB = (t, n = 1) => blds.filter(b => b.tip === t).length >= n, hasT = t => ME.tools.includes(t);
setupKit({ game: 'moon', ad: 'Ay Süpürücüleri', P, amac: 'Ay’ın tamamını temizle: tozu süpür, sat, daha iyi aletler, robotlar ve araçlar alıp işi otomatiğe bağla.',
  ipuclari: ['Sol tık basılı: süpür. Alet dolunca Q: kapsül yap ya da üsteki TESLİM terminaline götür.', 'Malzeme Duvarı’ndan yeni alet, Yükseltmeler’den ekip geliştirmesi al.', 'İnşa Aleti alınca B: konveyör, robot, güneş paneli, makine kur.', 'Meteor yağmurundan sonra parlayan parçaları topla!'],
  ctx: () => `$${Math.round(st.para)} · sektör ${stat.secClean}/${stat.secCount} · alet ${ME.sel} · yapı ${blds.length}`,
  goals: [
    { id: 'ilk', ad: 'İlk tozu sat', ok: () => st.kazanc > 0 },
    { id: 'tirnak', ad: 'Tırnak fırçası al', ok: () => hasT('tirnak') }, { id: 'ev', ad: 'Ev süpürgesine geç', ok: () => hasT('ev') }, { id: 'ekstra', ad: 'Ekstra geniş süpürge', ok: () => hasT('ekstra') },
    { id: 'insa', ad: 'İnşa aletini al', ok: () => hasT('insa') }, { id: 'bant', ad: 'Konveyör bandı kur', ok: () => hasB('bant') }, { id: 'robot', ad: 'Robot süpürge kur', ok: () => hasB('robot1') || hasB('robot2') },
    { id: 'gunes', ad: 'Güneş paneli kur', ok: () => hasB('gunes') }, { id: 'basinc', ad: 'Basınç odası: ay kumu üret', ok: () => hasB('basinc') }, { id: 'pres', ad: 'Taş pres: tuğla üret', ok: () => hasB('pres') },
    { id: 'garaj', ad: 'Garaj kur', ok: () => hasB('garaj') }, { id: 'arac', ad: 'İlk aracını al', ok: () => vehs.length > 0 }, { id: 'mega', ad: 'Megavakum Überdüper Çekici', ok: () => vehs.some(v => v.tip === 'mega') },
    { id: 'jonas', ad: 'J.O.N.A.S. çalıştır', ok: () => hasB('jonas') }, { id: 'jonas5', ad: '5 J.O.N.A.S.', ok: () => hasB('jonas', 5) },
    { id: 's10', ad: '10 sektör temizle', ok: () => stat.secClean >= 10 }, { id: 's50', ad: '50 sektör temizle', ok: () => stat.secClean >= 50 }, { id: 's150', ad: '150 sektör temizle', ok: () => stat.secClean >= 150 },
    { id: 'k10k', ad: '$10.000 kazan', ok: () => st.kazanc >= 1e4 }, { id: 'k100k', ad: '$100.000 kazan', ok: () => st.kazanc >= 1e5 },
    { id: 'bayrak', ad: 'Bir bayrak bul', ok: () => st.bayrak.length > 0 }, { id: 'bayraklar', ad: 'Bütün bayrakları bul', ok: () => st.bayrak.length >= FLAGS.length },
    { id: 'takla', ad: 'Havada 360 dön (takla parası)', ok: () => (ME.takla || 0) > 0 }, { id: 'satranc', ad: '3 satranç bulmacasını çöz', ok: () => (st.satranc || []).length >= 3 }, { id: 'meteor', ad: 'Meteor parçası topla', ok: () => !!ME.meteor },
    { id: 'final', ad: 'AY TERTEMİZ', ok: () => st.final },
  ] });
