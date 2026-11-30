// Jugador: movimiento WASD relativo al yaw, salto, gravedad,
// colisión círculo-vs-AABB contra la arena, daño y respawn.
import { PLAYER, ARENA } from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Player {
  constructor() {
    this.pos = { x: 0, z: 10 };
    this.y = 0;
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.health = PLAYER.maxHealth;
    this.onGround = true;
    this.iframes = 0;
    this.dead = false;
    this.bobPhase = 0;
    this.bobAmp = 0;
    this.hurtFlash = 0; // 0..1, viñeta roja del HUD
  }

  respawn(x = 0, z = 10, yaw = 0) {
    this.pos.x = x;
    this.pos.z = z;
    this.y = 0;
    this.vy = 0;
    this.yaw = yaw;
    this.pitch = 0;
    this.health = PLAYER.maxHealth;
    this.dead = false;
    this.iframes = 2;
    this.hurtFlash = 0;
  }

  look(dx, dy, sens = 0.0022) {
    this.yaw -= dx * sens;
    this.pitch = clamp(this.pitch - dy * sens, -1.45, 1.45);
  }

  // vectores derivados del yaw (conveniencia three.js: yaw=0 mira a -Z)
  forward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }
  right() {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }

  update(dt, input, arena) {
    if (this.dead) return;

    if (input.justPressed.has('Space') && this.onGround) {
      this.vy = PLAYER.jump;
      this.onGround = false;
    }
    this.vy += PLAYER.gravity * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0;
      this.vy = 0;
      this.onGround = true;
    }

    const f = (input.pressed.has('KeyW') ? 1 : 0) - (input.pressed.has('KeyS') ? 1 : 0);
    const s = (input.pressed.has('KeyD') ? 1 : 0) - (input.pressed.has('KeyA') ? 1 : 0);
    const fwd = this.forward();
    const rgt = this.right();
    let dx = fwd.x * f + rgt.x * s;
    let dz = fwd.z * f + rgt.z * s;
    const len = Math.hypot(dx, dz);
    if (len > 0) {
      dx /= len;
      dz /= len;
      this.pos.x += dx * PLAYER.speed * dt;
      this.pos.z += dz * PLAYER.speed * dt;
    }
    const lim = ARENA.half - PLAYER.radius;
    this.pos.x = clamp(this.pos.x, -lim, lim);
    this.pos.z = clamp(this.pos.z, -lim, lim);
    for (const c of arena.colliders) this._resolveCircle(c);

    const moving = len > 0 && this.onGround;
    this.bobAmp = moving ? 1 : 0;
    if (moving) this.bobPhase += dt * 11;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.6);
    this.iframes = Math.max(0, this.iframes - dt);
  }

  _resolveCircle(c) {
    const r = PLAYER.radius;
    const cx = clamp(this.pos.x, c.minX, c.maxX);
    const cz = clamp(this.pos.z, c.minZ, c.maxZ);
    const dx = this.pos.x - cx;
    const dz = this.pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      this.pos.x = cx + (dx / d) * r;
      this.pos.z = cz + (dz / d) * r;
    } else {
      const left = this.pos.x - c.minX;
      const right = c.maxX - this.pos.x;
      const top = this.pos.z - c.minZ;
      const bottom = c.maxZ - this.pos.z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) this.pos.x = c.minX - r;
      else if (m === right) this.pos.x = c.maxX + r;
      else if (m === top) this.pos.z = c.minZ - r;
      else this.pos.z = c.maxZ + r;
    }
  }

  damage(amount) {
    if (this.dead || this.iframes > 0) return false;
    this.health -= amount;
    this.hurtFlash = 1;
    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
    }
    return true;
  }

  get bobOffset() {
    return Math.sin(this.bobPhase * 2) * 0.045 * this.bobAmp;
  }
}
