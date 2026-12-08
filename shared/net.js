// Oda sistemi: ilk giren otomatik "host" olur, diğerleri ona bağlanır.
// Host düşerse kalanlardan biri otomatik host olur. Sunucu yok (PeerJS WebRTC).
const PREFIX = 'ogm-merkez-v1-';
const OPT = location.hostname === 'localhost' ? { debug: 0, host: '127.0.0.1', port: 9000, path: '/' } : { debug: 0 };

export function createRoom(roomKey, h = {}) {
  const hostId = PREFIX + String(roomKey).toLowerCase().replace(/[^a-z0-9-]/g, '');
  let peer = null, isHost = false, myId = 'yerel', hostConn = null, dead = false, readyOnce = false;
  const conns = new Map(); let lastRx = Date.now();
  addEventListener('pagehide', () => { dead = true; peer?.destroy(); });
  setInterval(() => { if (!dead && !isHost && hostConn && Date.now() - lastRx > 6000) { lastRx = Date.now(); h.onHostLost?.(); const old = peer; hostConn = null; old?.destroy(); setTimeout(tryHost, 300 + Math.random() * 1500); } }, 1000);
  const ready = (host) => { isHost = host; h.onReady?.(host, myId); readyOnce = true; };

  if (typeof Peer === 'undefined') { setTimeout(() => ready(true), 0); return api(); }

  function tryHost() {
    if (dead) return;
    peer = new Peer(hostId, OPT);
    peer.on('open', id => { myId = id; ready(true); });
    peer.on('connection', c => {
      c.on('open', () => { conns.set(c.peer, c); h.onJoin?.(c.peer); });
      c.on('data', d => h.onMessage?.(c.peer, d));
      c.on('close', () => { conns.delete(c.peer); h.onLeave?.(c.peer); });
      c.on('error', () => {});
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { peer.destroy(); joinAsClient(); }
      else if (!readyOnce && ['network', 'server-error', 'socket-error', 'browser-incompatible'].includes(e.type)) {
        h.onStatus?.('Çevrimdışı: tek başına oynuyorsun'); ready(true);
      }
    });
  }

  function joinAsClient() {
    if (dead) return;
    peer = new Peer(undefined, OPT);
    peer.on('open', id => {
      myId = id;
      hostConn = peer.connect(hostId, { reliable: true });
      hostConn.on('open', () => { lastRx = Date.now(); ready(false); });
      hostConn.on('data', d => { lastRx = Date.now(); h.onMessage?.(hostId, d); });
      const myConn = hostConn;
      hostConn.on('close', () => {
        if (dead || hostConn !== myConn) return; hostConn = null;
        h.onHostLost?.(); peer.destroy();
        setTimeout(tryHost, 400 + Math.random() * 1600);
      });
    });
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') { peer.destroy(); setTimeout(tryHost, 300 + Math.random() * 900); }
    });
  }

  tryHost();
  return api();

  function api() {
    return {
      get isHost() { return isHost; },
      get id() { return myId; },
      get count() { return isHost ? conns.size + 1 : null; },
      // host: herkese gönderir; istemci: host'a gönderir
      send(m) {
        if (isHost) { for (const c of conns.values()) if (c.open) c.send(m); }
        else if (hostConn?.open) hostConn.send(m);
      },
      sendTo(id, m) { const c = conns.get(id); if (c?.open) c.send(m); },
      relay(from, m) { for (const [k, c] of conns) if (k !== from && c.open) c.send(m); },
      destroy() { dead = true; peer?.destroy(); },
    };
  }
}

// Uzak oyuncuların yumuşak hareketi
export class Remotes {
  constructor(scene, make) { this.scene = scene; this.make = make; this.map = new Map(); }
  upd(m) {
    let r = this.map.get(m.id);
    if (!r || r.key !== m.n + m.c) {
      if (r) this.scene.remove(r.obj);
      r = { obj: this.make(m), key: m.n + m.c };
      r.obj.position.set(m.x, m.y, m.z); r.obj.rotation.y = m.r;
      this.scene.add(r.obj); this.map.set(m.id, r);
    }
    r.m = m; r.t = performance.now();
  }
  del(id) { const r = this.map.get(id); if (r) { this.scene.remove(r.obj); this.map.delete(id); } }
  tick(dt) {
    const now = performance.now();
    for (const [id, r] of this.map) {
      if (now - r.t > 6000) { this.del(id); continue; }
      const o = r.obj, m = r.m, k = Math.min(1, dt * 10);
      const px = o.position.x, pz = o.position.z;
      o.position.x += (m.x - o.position.x) * k; o.position.y += (m.y - o.position.y) * k; o.position.z += (m.z - o.position.z) * k;
      let d = m.r - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * k;
      const sp = Math.hypot(o.position.x - px, o.position.z - pz) / Math.max(dt, 1e-3);
      o.animate?.(dt, sp, m.a, m);
    }
  }
  get size() { return this.map.size; }
}

export function params() {
  const q = new URLSearchParams(location.search);
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('ogm-profil') || '{}'); } catch {}
  return {
    name: q.get('name') || saved.name || '',
    room: q.get('room') || saved.room || 'ekip',
    color: q.get('color') || saved.color || '#ff7a3d',
    from: q.get('from') || '',
  };
}
export function saveProfile(p) { try { localStorage.setItem('ogm-profil', JSON.stringify(p)); } catch {} }
export function qs(p, extra = {}) {
  return '?' + new URLSearchParams({ room: p.room, name: p.name, color: p.color, ...extra }).toString();
}
