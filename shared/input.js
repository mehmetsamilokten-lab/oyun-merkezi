// Klavye + fare (pointer lock) + dokunmatik joystick/butonlar
export class Input {
  constructor(canvas, buttons = []) {
    this.canvas = canvas;
    this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
    this.held = {}; this.pressed = {}; this.keys = new Set(); this.blocked = false;
    this.touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
    const keyMap = { Space: 'jump', KeyE: 'action', KeyF: 'action', ShiftLeft: 'run' };
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      const a = keyMap[e.code]; if (a) { if (!this.held[a]) this.pressed[a] = true; this.held[a] = true; if (e.code === 'Space') e.preventDefault(); }
      this.pressed['key_' + e.code] = true;
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); const a = keyMap[e.code]; if (a) this.held[a] = false; });
    addEventListener('blur', () => { this.keys.clear(); this.held = {}; });

    // Masaüstü: tıkla → fare kilitlenir, fareyle bak, sol tık basılı = eylem
    canvas.addEventListener('click', () => { if (!this.touch && !this.blocked && document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
    let drag = false;
    canvas.addEventListener('mousedown', e => {
      if (document.pointerLockElement === canvas) { if (e.button === 0) { this.held.mouse = true; this.pressed.action = true; } }
      else drag = true;
    });
    addEventListener('mouseup', () => { this.held.mouse = false; drag = false; });
    addEventListener('mousemove', e => {
      if (document.pointerLockElement === canvas || (drag && !this.touch)) { this.look.x += e.movementX; this.look.y += e.movementY; }
    });

    if (this.touch) this.#touchUI(buttons);
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  isHeld(a) { return !!(this.held[a] || (a === 'action' && this.held.mouse)); }
  took(a) { const v = this.pressed[a]; this.pressed[a] = false; return !!v; }
  takeLook() { const l = { x: this.look.x, y: this.look.y }; this.look.x = this.look.y = 0; return l; }
  update() {
    let x = 0, y = 0; const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (this.joy) { x += this.joy.x; y += this.joy.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.move.x = this.blocked ? 0 : x; this.move.y = this.blocked ? 0 : y;
  }
  #touchUI(buttons) {
    const css = document.createElement('style');
    css.textContent = `.tj{position:fixed;left:28px;bottom:28px;width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.25);z-index:20;pointer-events:none}
    .tj i{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.55)}
    .tb{position:fixed;z-index:21;border-radius:50%;border:2px solid rgba(255,255,255,.5);background:rgba(20,30,60,.55);color:#fff;font:700 14px system-ui;display:flex;align-items:center;justify-content:center;user-select:none;-webkit-user-select:none;touch-action:none;text-align:center;line-height:1.1}
    .tb.on{background:rgba(120,200,255,.7)}`;
    document.head.appendChild(css);
    const jo = document.createElement('div'); jo.className = 'tj'; jo.innerHTML = '<i></i>'; document.body.appendChild(jo);
    const knob = jo.firstChild;
    this.joy = { x: 0, y: 0 };
    buttons.forEach((b, i) => {
      const el = document.createElement('div'); el.className = 'tb'; el.innerHTML = b.label;
      const s = b.size || 84; Object.assign(el.style, { width: s + 'px', height: s + 'px', right: (b.right ?? 30) + 'px', bottom: (b.bottom ?? 30) + 'px' });
      el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (b.toggle) { this.held[b.act] = !this.held[b.act]; el.classList.toggle('on', this.held[b.act]); } else { this.held[b.act] = true; el.classList.add('on'); } this.pressed[b.act] = true; }, { passive: false });
      el.addEventListener('touchend', e => { e.preventDefault(); if (!b.toggle) { this.held[b.act] = false; el.classList.remove('on'); } });
      document.body.appendChild(el); b.el = el;
    });
    let joyId = null, lookId = null, jx = 0, jy = 0, lx = 0, ly = 0;
    this.canvas.addEventListener('touchstart', e => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.42 && joyId === null) { joyId = t.identifier; jx = t.clientX; jy = t.clientY; jo.style.left = (jx - 65) + 'px'; jo.style.top = (jy - 65) + 'px'; jo.style.bottom = 'auto'; }
        else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          let dx = t.clientX - jx, dy = t.clientY - jy; const l = Math.hypot(dx, dy), m = 55;
          if (l > m) { dx *= m / l; dy *= m / l; }
          this.joy.x = dx / m; this.joy.y = -dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
        } else if (t.identifier === lookId) {
          this.look.x += (t.clientX - lx) * 1.6; this.look.y += (t.clientY - ly) * 1.6; lx = t.clientX; ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) { joyId = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; jo.style.left = '28px'; jo.style.top = 'auto'; jo.style.bottom = '28px'; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    this.canvas.addEventListener('touchend', end); this.canvas.addEventListener('touchcancel', end);
  }
}

// Üçüncü şahıs kamera + hareket
export class TPController {
  constructor(camera, input, o = {}) {
    Object.assign(this, { camera, input, heightAt: () => 0, speed: 6, gravity: -22, jumpV: 8, collide: null, dist: 6, camH: 1.7 }, o);
    this.yaw = o.yaw ?? 0; this.pitch = 0.25; this.vy = 0; this.vel = { x: 0, z: 0 }; this.grounded = true;
  }
  update(dt, obj) {
    const inp = this.input, l = inp.takeLook();
    this.yaw -= l.x * 0.0032; this.pitch = Math.max(-0.35, Math.min(1.1, this.pitch + l.y * 0.0028));
    const sp = this.speed * (inp.isHeld('run') ? 1.5 : 1);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx;
    const tx = (fx * inp.move.y + rx * inp.move.x) * sp, tz = (fz * inp.move.y + rz * inp.move.x) * sp;
    const k = Math.min(1, dt * (this.grounded ? 12 : 3));
    this.vel.x += (tx - this.vel.x) * k; this.vel.z += (tz - this.vel.z) * k;
    const p = obj.position; p.x += this.vel.x * dt; p.z += this.vel.z * dt;
    this.collide?.(p);
    const g = this.heightAt(p.x, p.z);
    if (this.grounded && inp.took('jump')) { this.vy = this.jumpV; this.grounded = false; }
    this.vy += this.gravity * dt; p.y += this.vy * dt;
    if (p.y <= g) { p.y = g; this.vy = 0; this.grounded = true; } else if (p.y - g > 0.2) this.grounded = false;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.3) { const ty = Math.atan2(this.vel.x, this.vel.z); let d = ty - obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); obj.rotation.y += d * Math.min(1, dt * 12); }
    // kamera
    const c = this.camera, cp = Math.cos(this.pitch), d = this.dist;
    const tX = p.x, tY = p.y + this.camH, tZ = p.z;
    let cx = tX + Math.sin(this.yaw) * cp * d, cy = tY + Math.sin(this.pitch) * d, cz = tZ + Math.cos(this.yaw) * cp * d;
    if (this.camCollide) [cx, cy, cz] = this.camCollide(tX, tY, tZ, cx, cy, cz);
    cy = Math.max(cy, this.heightAt(cx, cz) + 0.4);
    c.position.lerp({ x: cx, y: cy, z: cz }, Math.min(1, dt * 14)); c.lookAt(tX, tY, tZ);
    return hs;
  }
}
