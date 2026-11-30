// Sistema de enemigos: billboards pixel art con conductas simples y legibles.
// M5: dron, sprinter, tanque + escupidor, manchudo, volador, proyectiles
// enemigos, zonas de daño, pickups y drops.
import * as THREE from 'three';
import { ARENA, SECTORS, PLAYER } from './config.js';
import { ENEMY_ART, PICKUP_ART, makeGlowTexture } from './pixelart.js';
import { sfx } from './audio.js';

export const ENEMY_TYPES = {
  dron:      { hp: 40,  speed: 4.6, w: 1.4, h: 1.2, contact: 12, cd: 0.8,  score: 100, fly: true },
  sprinter:  { hp: 25,  speed: 7.6, w: 1.2, h: 0.9, contact: 15, cd: 0.8,  score: 150 },
  tanque:    { hp: 170, speed: 2.7, w: 2.6, h: 2.4, contact: 30, cd: 1.2,  score: 300 },
  escupidor: { hp: 55,  speed: 3.4, w: 1.5, h: 1.3, contact: 10, cd: 0.8,  score: 250, shoot: { dmg: 14, speed: 9, rate: 2.2, range: 15 } },
  manchudo:  { hp: 60,  speed: 3.0, w: 1.5, h: 1.2, contact: 10, cd: 0.8,  score: 200, poison: true },
  volador:   { hp: 30,  speed: 5.2, w: 1.5, h: 1.2, contact: 18, cd: 0.7,  score: 200, fly: true, orbit: true },
};

const clampLen = (x, z, max) => {
  const l = Math.hypot(x, z);
  if (l <= max || l < 1e-6) return [x, z];
  return [(x / l) * max, (z / l) * max];
};

export class EnemySystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];
    this.pickups = [];
    this.glow = null;
    this.t = 0;
  }

  _glow() {
    if (!this.glow) this.glow = makeGlowTexture('#ffffff');
    return this.glow;
  }

  // ------------------------------------------------------------- spawn
  spawn(type, pos, sectorIdx = 0) {
    const T = ENEMY_TYPES[type];
    const hpMul = 1 + 0.22 * sectorIdx;
    const spMul = 1 + 0.045 * sectorIdx;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: ENEMY_ART[type], transparent: true }),
    );
    // variante de sector: tinte hacia el neón del sector
    if (sectorIdx > 0) {
      const accent = new THREE.Color(SECTORS[sectorIdx % SECTORS.length].accent);
      sprite.material.color.copy(new THREE.Color(0xffffff).lerp(accent, Math.min(0.5, 0.18 * sectorIdx)));
    }
    const e = {
      type, T,
      pos: { x: pos.x, z: pos.z },
      y: T.fly ? 1.15 : 0,
      hp: T.hp * hpMul,
      maxHp: T.hp * hpMul,
      speed: T.speed * spMul,
      dead: false, dying: false, deathT: 0,
      flash: 0, contactT: 0, shootT: 1.2 + Math.random() * 1.5,
      orbitA: Math.random() * Math.PI * 2,
      phase: Math.random() * 10,
      size: Math.max(T.w, T.h) * 0.45,
      cy: T.fly ? 1.25 : T.h / 2, // centro de la hitbox (lo mantiene _updateEnemy)
      sprite,
    };
    e.damage = (d) => this.damageEnemy(e, d);
    this.group.add(sprite);
    this.enemies.push(e);
    return e;
  }

  // oleada: lista de tipos ["dron","dron","sprinter"] en puntos alejados del jugador
  spawnWave(list, player, sectorIdx = 0) {
    const pts = [];
    let guard = 0;
    while (pts.length < list.length && guard++ < 240) {
      const a = Math.random() * Math.PI * 2;
      const r = ARENA.half - 2.5 - Math.random() * 3;
      const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
      if (Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 8) continue;
      pts.push(p);
    }
    // respaldo: anillo fijo (por si el azar no alcanza)
    while (pts.length < list.length) {
      const a = (pts.length / list.length) * Math.PI * 2 + 0.7;
      pts.push({ x: Math.sin(a) * (ARENA.half - 2.5), z: Math.cos(a) * (ARENA.half - 2.5) });
    }
    const spawned = [];
    list.forEach((type, i) => {
      spawned.push(this.spawn(type, pts[i], sectorIdx));
    });
    return spawned;
  }

  aliveCount() {
    return this.enemies.filter((e) => !e.dying).length;
  }

  // ------------------------------------------------------------- daño
  damageEnemy(e, d) {
    if (e.dead) return false;
    e.hp -= d;
    e.flash = 1;
    sfx.enemyHit();
    if (e.hp <= 0) {
      e.dead = true;
      e.dying = true;
      e.deathT = 0;
      sfx.enemyDie();
      this._onDeath(e);
    }
    return true;
  }

  _onDeath(e) {
    if (this.onKill) this.onKill(e);
    // zona de daño si es manchudo
    if (e.T.poison) {
      const zone = {
        pos: { x: e.pos.x, z: e.pos.z },
        r: 2.3, t: 0, dur: 5, dps: 9, tick: 0,
        mesh: null,
      };
      zone.mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          map: this._glow(),
          color: 0x5dff6e,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      zone.mesh.rotation.x = -Math.PI / 2;
      zone.mesh.scale.set(zone.r * 2, zone.r * 2, 1);
      zone.mesh.position.set(zone.pos.x, 0.04, zone.pos.z);
      this.group.add(zone.mesh);
      this.zones.push(zone);
    }
    // drop: 22% de probabilidad
    if (Math.random() < 0.22) {
      const kind = Math.random() < 0.5 ? 'health' : 'ammo';
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: PICKUP_ART[kind], transparent: true }),
      );
      sprite.scale.set(0.7, 0.7, 1);
      this.group.add(sprite);
      this.pickups.push({ kind, pos: { x: e.pos.x, z: e.pos.z }, t: 0, life: 12, sprite });
    }
  }

  // ------------------------------------------------------------- actualizacion
  update(dt, player, cb) {
    this.t += dt;
    // enemigos
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) {
        e.deathT += dt;
        const k = e.deathT / 0.3;
        if (k >= 1) {
          this.group.remove(e.sprite);
          e.sprite.material.dispose();
          this.enemies.splice(i, 1);
          continue;
        }
        const sc = Math.max(e.T.w, e.T.h) * 0.8 * (1 + k * 1.4);
        e.sprite.scale.set(sc, sc * (e.T.h / e.T.w), 1);
        e.sprite.material.opacity = 1 - k;
        continue;
      }
      this._updateEnemy(e, dt, player, cb);
    }
    // separación barata: que no se amontonen encima
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.dying) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const c = this.enemies[j];
        if (c.dying) continue;
        const dx = c.pos.x - a.pos.x;
        const dz = c.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        const min = (a.size + c.size) * 0.9;
        if (d > 1e-4 && d < min) {
          const push = (min - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.pos.x -= nx * push;
          a.pos.z -= nz * push;
          c.pos.x += nx * push;
          c.pos.z += nz * push;
        }
      }
    }
    this._updateProjectiles(dt, player, cb);
    this._updateZones(dt, player, cb);
    this._updatePickups(dt, player, cb);
  }

  _updateEnemy(e, dt, player, cb) {
    const T = e.T;
    const dx = player.pos.x - e.pos.x;
    const dz = player.pos.z - e.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;
    let vx = 0;
    let vz = 0;
    e.phase += dt;

    switch (e.type) {
      case 'dron':
        e.y = 1.15 + Math.sin(e.phase * 2.2) * 0.18;
        vx = nx * e.speed;
        vz = nz * e.speed;
        break;
      case 'sprinter':
        vx = nx * e.speed - nz * Math.sin(e.phase * 3.1) * e.speed * 0.45;
        vz = nz * e.speed + nx * Math.sin(e.phase * 3.1) * e.speed * 0.45;
        break;
      case 'tanque':
        vx = nx * e.speed;
        vz = nz * e.speed;
        break;
      case 'escupidor':
        if (dist < 7) {
          vx = -nx * e.speed;
          vz = -nz * e.speed;
        } else if (dist > 13) {
          vx = nx * e.speed;
          vz = nz * e.speed;
        }
        e.shootT -= dt;
        if (e.shootT <= 0 && dist < T.shoot.range) {
          e.shootT = T.shoot.rate;
          this._enemyShoot(e, player, T.shoot);
        }
        break;
      case 'manchudo':
        vx = nx * e.speed;
        vz = nz * e.speed;
        break;
      case 'volador': {
        e.orbitA += dt * (0.9 + e.speed * 0.12);
        const r = 3.1;
        const tx = player.pos.x + Math.cos(e.orbitA) * r;
        const tz = player.pos.z + Math.sin(e.orbitA) * r;
        vx = (tx - e.pos.x) * 2.2;
        vz = (tz - e.pos.z) * 2.2;
        [vx, vz] = clampLen(vx, vz, e.speed * 1.8);
        e.y = 0.95 + Math.sin(e.phase * 3.2) * 0.22;
        break;
      }
      default:
        vx = nx * e.speed;
        vz = nz * e.speed;
    }

    e.pos.x += vx * dt;
    e.pos.z += vz * dt;
    const lim = ARENA.half - 0.4;
    e.pos.x = Math.max(-lim, Math.min(lim, e.pos.x));
    e.pos.z = Math.max(-lim, Math.min(lim, e.pos.z));

    // contacto
    e.contactT -= dt;
    const cdist = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    const cy = e.y + T.h / 2;
    const vertOk = Math.abs(cy - (player.y + 0.9)) < T.h / 2 + 0.9;
    if (cdist < e.size + PLAYER.radius && vertOk && e.contactT <= 0) {
      e.contactT = T.cd;
      if (cb.onPlayerHit) cb.onPlayerHit(T.contact);
    }

    // sprite
    e.cy = T.fly ? e.y + 0.1 : e.y + T.h / 2;
    const centerY = e.cy;
    e.sprite.position.set(e.pos.x, centerY, e.pos.z);
    const wob = 1 + Math.sin(e.phase * 6) * 0.03;
    e.sprite.scale.set(T.w * wob, T.h * wob, 1);
    if (e.flash > 0) {
      e.sprite.material.color.setScalar(1).lerp(new THREE.Color(0xffffff), 0.7);
      e.flash = Math.max(0, e.flash - dt * 5);
    } else {
      // restaurar tinte de sector
      const base = new THREE.Color(0xffffff);
      const si = cb.sectorIdx || 0;
      if (si > 0) base.lerp(new THREE.Color(SECTORS[si % SECTORS.length].accent), Math.min(0.5, 0.18 * si));
      e.sprite.material.color.copy(base);
    }
  }

  _enemyShoot(e, player, shoot) {
    const from = { x: e.pos.x, y: e.y + e.T.h * 0.55, z: e.pos.z };
    const to = { x: player.pos.x, y: player.y + 1.1, z: player.pos.z };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xd8ff5e }),
    );
    mesh.position.set(from.x, from.y, from.z);
    this.group.add(mesh);
    this.projectiles.push({
      pos: from,
      vel: { x: (dx / l) * shoot.speed, y: (dy / l) * shoot.speed, z: (dz / l) * shoot.speed },
      dmg: shoot.dmg, life: 3, mesh,
    });
    sfx.enemyHit();
  }

  _updateProjectiles(dt, player, cb) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;
      p.life -= dt;
      let kill = p.life <= 0;
      if (!kill) {
        const dx = player.pos.x - p.pos.x;
        const dz = player.pos.z - p.pos.z;
        if (Math.hypot(dx, dz) < 0.55 && Math.abs(player.y + 1.0 - p.pos.y) < 1.1) {
          if (cb.onPlayerHit) cb.onPlayerHit(p.dmg);
          kill = true;
        }
      }
      if (!kill && (Math.abs(p.pos.x) > ARENA.half - 0.3 || Math.abs(p.pos.z) > ARENA.half - 0.3 || p.pos.y < 0.05 || p.pos.y > ARENA.wallH - 0.2)) {
        kill = true;
      }
      if (kill) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      } else {
        p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      }
    }
  }

  _updateZones(dt, player, cb) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t += dt;
      z.tick -= dt;
      z.mesh.material.opacity = 0.35 + 0.2 * Math.sin(this.t * 5) * (1 - z.t / z.dur);
      if (z.t >= z.dur) {
        this.group.remove(z.mesh);
        z.mesh.geometry.dispose();
        z.mesh.material.dispose();
        this.zones.splice(i, 1);
        continue;
      }
      if (z.tick <= 0 && Math.hypot(player.pos.x - z.pos.x, player.pos.z - z.pos.z) < z.r && player.y < 1.2) {
        z.tick = 0.5;
        if (cb.onPlayerHit) cb.onPlayerHit(Math.round(z.dps * 0.5));
      }
    }
  }

  _updatePickups(dt, player, cb) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      if (p.t > p.life) {
        this.group.remove(p.sprite);
        p.sprite.material.dispose();
        this.pickups.splice(i, 1);
        continue;
      }
      p.sprite.position.set(p.pos.x, 0.5 + Math.sin(this.t * 3 + i) * 0.15, p.pos.z);
      if (p.t > p.life - 2) p.sprite.material.opacity = Math.sin(this.t * 10) > 0 ? 0.3 : 1;
      if (Math.hypot(player.pos.x - p.pos.x, player.pos.z - p.pos.z) < 1.0) {
        this.group.remove(p.sprite);
        p.sprite.material.dispose();
        this.pickups.splice(i, 1);
        sfx.pickup();
        if (cb.onPickup) cb.onPickup(p.kind);
      }
    }
  }

  clear() {
    for (const e of this.enemies) {
      this.group.remove(e.sprite);
      e.sprite.material.dispose();
    }
    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    for (const z of this.zones) {
      this.group.remove(z.mesh);
      z.mesh.geometry.dispose();
      z.mesh.material.dispose();
    }
    for (const p of this.pickups) {
      this.group.remove(p.sprite);
      p.sprite.material.dispose();
    }
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];
    this.pickups = [];
  }
}
