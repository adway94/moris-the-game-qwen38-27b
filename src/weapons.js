// Arsenal de MORIS // ARENA: 10 armas, inventario, recarga, disparo y vista en pantalla.
// M4: disparos hitscan (VECINAL, MORIS-12, AMET, KIRA) + puños.
// M6: proyectiles (MATE, CHANGÓ, COMPILADOR), ASADOR y RIEL.
import * as THREE from 'three';
import { W, H, ARENA, PLAYER } from './config.js';
import { WEAPON_ART, makeGlowTexture } from './pixelart.js';
import { sfx, flameOn, flameOff, chargeStart, chargeStop } from './audio.js';

export const WEAPONS = [
  { id: 'punos',      name: 'PUÑOS',         type: 'melee',      dmg: 25,  rate: 0.4,  mag: -1,  reserve: -1,  reload: 0,   spread: 0 },
  { id: 'vecinal',    name: 'VECINAL',       type: 'hitscan',    dmg: 34,  rate: 0.35, mag: 8,   reserve: 64,  reload: 1.1, spread: 0.012 },
  { id: 'moris12',    name: 'MORIS-12',      type: 'hitscan',    dmg: 9,   pellets: 8, rate: 0.9, mag: 6,   reserve: 36,  reload: 1.6, spread: 0.085 },
  { id: 'amet',       name: 'AMETRALLADORA', type: 'hitscan',    dmg: 12,  rate: 0.09, mag: 30,  reserve: 120, reload: 1.8, spread: 0.045, auto: true },
  { id: 'asador',     name: 'ASADOR',        type: 'flame',      dmg: 4,   rate: 0.06, mag: 40,  reserve: 100, reload: 2.2, spread: 0, auto: true },
  { id: 'kira',       name: 'KIRA',          type: 'hitscan',    dmg: 26,  rate: 0.12, mag: 12,  reserve: 60,  reload: 1.3, spread: 0.004, pierce: true },
  { id: 'mate',       name: 'MATE',          type: 'projectile', dmg: 40,  rate: 1.2,  mag: 3,   reserve: 18,  reload: 2.0, speed: 15, bounces: 4 },
  { id: 'chango',     name: 'CHANGÓ',        type: 'projectile', dmg: 85,  rate: 1.5,  mag: 2,   reserve: 12,  reload: 2.4, speed: 18, explode: 4 },
  { id: 'riell',      name: 'RIEL',          type: 'rail',       dmgMin: 120, dmgMax: 400, chargeTime: 1.4, mag: 4, reserve: 16, reload: 1.8, spread: 0 },
  { id: 'compilador', name: 'COMPILADOR',    type: 'bfg',        dmg: 160, rate: 2.5,  mag: 1,   reserve: 4,   reload: 3.0, speed: 13, explode: 6 },
];

// color de traza por arma
const TRACER_COLOR = {
  vecinal: 0x9ff2ff,
  moris12: 0xffd23e,
  amet: 0xffd23e,
  kira: 0xd8ff5e,
};

// color y tamaño de proyectil por arma
const PROJECTILE_STYLE = {
  mate:       { color: 0xd8a23e, size: 0.22 },
  chango:     { color: 0xff3e4e, size: 0.26 },
  compilador: { color: 0xff3ec8, size: 0.42 },
  asador:     { color: 0xff6a2e, size: 0.2  },
};

const KEY_TO_IDX = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
  Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9,
};

function camDir(yaw, pitch) {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}

// rayo vs esferas de enemigos (y jefes: comparten el mismo contrato pos/cy/size)
function raycastEnemies(origin, dir, enemies) {
  const hits = [];
  for (const e of enemies) {
    if (e.dead) continue;
    const cx = e.pos.x;
    const cy = e.cy ?? 1;
    const cz = e.pos.z;
    const ox = origin.x - cx;
    const oy = origin.y - cy;
    const oz = origin.z - cz;
    const b = ox * dir.x + oy * dir.y + oz * dir.z;
    const r = e.size ?? 0.6;
    const c = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - c;
    if (disc < 0) continue;
    const t = -b - Math.sqrt(disc);
    if (t > 0.15) {
      hits.push({ t, point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t }, enemy: e });
    }
  }
  hits.sort((a, b2) => a.t - b2.t);
  return hits;
}

// rayo vs arena (piso, techo, muros y obstáculos AABB). Devuelve la distancia al impacto.
function raycastArena(origin, dir, arena) {
  let t = 60;
  if (dir.y < -0.001) t = Math.min(t, -origin.y / dir.y);
  if (dir.y > 0.001) t = Math.min(t, (ARENA.wallH - origin.y) / dir.y);
  if (dir.x > 0.0001) t = Math.min(t, (ARENA.half - origin.x) / dir.x);
  if (dir.x < -0.0001) t = Math.min(t, (-ARENA.half - origin.x) / dir.x);
  if (dir.z > 0.0001) t = Math.min(t, (ARENA.half - origin.z) / dir.z);
  if (dir.z < -0.0001) t = Math.min(t, (-ARENA.half - origin.z) / dir.z);
  for (const c of arena.colliders) {
    let tmin = 0;
    let tmax = 60;
    const slab = (o, d, min, max) => {
      if (Math.abs(d) < 1e-6) return o >= min && o <= max;
      let t1 = (min - o) / d;
      let t2 = (max - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      return true;
    };
    if (!slab(origin.x, dir.x, c.minX, c.maxX)) continue;
    if (!slab(origin.z, dir.z, c.minZ, c.maxZ)) continue;
    if (!slab(origin.y, dir.y, 0, c.h)) continue;
    if (tmax >= tmin && tmin >= 0) t = Math.min(t, tmin);
  }
  return t;
}

export class Weapons {
  constructor(scene) {
    this.scene = scene;
    this.fxGroup = new THREE.Group();
    scene.add(this.fxGroup);
    this.slots = WEAPONS.map((def) => ({ mag: def.mag, reserve: def.reserve }));
    this.current = 1; // arrancamos con la VECINAL
    this.reloading = 0; // segundos restantes de recarga
    this.charge = 0;    // carga del RIEL (0..1)
    this.cool = 0;
    this.recoil = 0;
    this.flash = 0;
    this.tracers = [];
    this.sparks = [];
    this.projectiles = [];
    this.esys = null; // EnemySystem, se setea en tryFire
    this._railHeld = false;
    this.glowTex = null; // lazy
  }

  get def() {
    return WEAPONS[this.current];
  }
  get slot() {
    return this.slots[this.current];
  }
  _glow() {
    if (!this.glowTex) this.glowTex = makeGlowTexture('#ffffff');
    return this.glowTex;
  }

  switchTo(i) {
    if (i < 0 || i >= WEAPONS.length || i === this.current) return false;
    this.current = i;
    this.reloading = 0;
    this.charge = 0;
    this._railHeld = false;
    this.cool = 0.12;
    flameOff();
    chargeStop();
    return true;
  }

  cycle(dir) {
    this.switchTo((this.current + dir + WEAPONS.length) % WEAPONS.length);
  }

  startReload() {
    const def = this.def;
    const s = this.slot;
    if (def.mag < 0) return; // melee: no lleva munición
    if (this.reloading > 0) return;
    if (s.mag >= def.mag || s.reserve <= 0) return;
    this.reloading = def.reload;
    sfx.reloadStart();
  }

  finishReload() {
    const def = this.def;
    const s = this.slot;
    const take = Math.min(def.mag - s.mag, s.reserve);
    s.mag += take;
    s.reserve -= take;
    sfx.reloadEnd();
  }

  update(dt, input) {
    for (const [code, idx] of Object.entries(KEY_TO_IDX)) {
      if (input.justPressed.has(code)) this.switchTo(idx);
    }
    if (input.wheelDelta !== 0) this.cycle(input.wheelDelta);
    if (input.justPressed.has('KeyR')) this.startReload();
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.finishReload();
      }
    }
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.flash = Math.max(0, this.flash - dt * 14);
    this.cool = Math.max(0, this.cool - dt);
    if (this.def.type !== 'rail') this.charge = 0;
    if (this.def.type !== 'flame') flameOff();
  }

  grabAmmo() {
    // suma munición a un arma aleatoria que lleve cargador
    const cands = WEAPONS.map((d, i) => ({ d, i })).filter((c) => c.d.mag >= 0);
    const c = cands[(Math.random() * cands.length) | 0];
    const add = Math.max(6, c.d.mag * 2);
    this.slots[c.i].reserve += add;
    return add;
  }

  // ------------------------------------------------------------- disparo
  tryFire(dt, input, player, enemies, arena) {
    this.esys = enemies;
    const def = this.def;
    switch (def.type) {
      case 'melee':
        return this._fireMelee(player, enemies);
      case 'hitscan':
        return this._fireHitscan(input, player, enemies, arena);
      case 'flame':
        return this._fireFlame(dt, input, player);
      case 'projectile':
      case 'bfg':
        return this._fireProjectile(input, player, arena, def);
      case 'rail':
        return this._fireRail(dt, input, player, enemies, arena);
      default:
        return false;
    }
  }

  _enemyList(enemies) {
    return enemies && enemies.enemies ? enemies.enemies : enemies || [];
  }

  _spawnProjectile(kind, pos, vel, def) {
    const style = PROJECTILE_STYLE[kind] || { color: 0xffffff, size: 0.2 };
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(style.size, 8, 6),
      new THREE.MeshBasicMaterial({
        color: style.color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.position.set(pos.x, pos.y, pos.z);
    this.fxGroup.add(mesh);
    this.projectiles.push({
      kind,
      pos: { ...pos },
      vel: { ...vel },
      dmg: def.dmg,
      life: kind === 'asador' ? 0.45 : 4,
      bounces: def.bounces || 0,
      explode: def.explode || 0,
      gravity: kind === 'asador' ? 0 : -16,
      hit: new Set(),
      mesh,
    });
  }

  _fireFlame(dt, input, player) {
    const def = this.def;
    const slot = this.slot;
    const canFire = input.mouseDown && this.cool <= 0 && this.reloading <= 0 && slot.mag > 0;
    if (!canFire) {
      flameOff();
      if (input.mouseDown && slot.mag <= 0 && input.justClicked) {
        sfx.empty();
        this.startReload();
      }
      return false;
    }
    this.cool = def.rate;
    slot.mag--;
    this.flash = 1;
    this.recoil = Math.min(1, this.recoil + 0.06);
    flameOn();
    const dir = this._spreadDir(player);
    const o = this._origin(player);
    this._spawnProjectile('asador', { x: o.x + dir.x * 0.7, y: o.y + dir.y * 0.7 - 0.1, z: o.z + dir.z * 0.7 }, { x: dir.x * 24, y: dir.y * 24, z: dir.z * 24 }, def);
    if (slot.mag <= 0) this.startReload();
    return true;
  }

  _fireProjectile(input, player, arena, def) {
    if (!input.justClicked) return false;
    const slot = this.slot;
    if (this.cool > 0 || this.reloading > 0) return false;
    if (slot.mag <= 0) {
      sfx.empty();
      this.startReload();
      return false;
    }
    slot.mag--;
    this.cool = def.rate;
    this.recoil = Math.min(1, this.recoil + 0.7);
    this.flash = 1;
    sfx.shot(def.id);
    const dir = camDir(player.yaw, player.pitch);
    const o = this._origin(player);
    this._spawnProjectile(def.id, { x: o.x + dir.x * 0.7, y: o.y + dir.y * 0.7 - 0.12, z: o.z + dir.z * 0.7 }, { x: dir.x * def.speed, y: dir.y * def.speed, z: dir.z * def.speed }, def);
    if (slot.mag <= 0) this.startReload();
    return true;
  }

  _fireRail(dt, input, player, enemies, arena) {
    const def = this.def;
    const slot = this.slot;
    if (input.mouseDown) {
      if (slot.mag <= 0) {
        if (input.justClicked) {
          sfx.empty();
          this.startReload();
        }
        return false;
      }
      if (this.reloading <= 0) {
        this.charge = Math.min(1, this.charge + dt / def.chargeTime);
        if (!this._railHeld) {
          this._railHeld = true;
          chargeStart(def.chargeTime);
        }
      }
      return false;
    }
    if (this._railHeld) {
      this._railHeld = false;
      chargeStop();
      const c = this.charge;
      this.charge = 0;
      if (c > 0.05 && slot.mag > 0 && this.reloading <= 0) {
        slot.mag--;
        const dmg = Math.round(def.dmgMin + (def.dmgMax - def.dmgMin) * c);
        const dir = camDir(player.yaw, player.pitch);
        const origin = this._origin(player);
        const wallT = raycastArena(origin, dir, arena);
        const hits = raycastEnemies(origin, dir, this._enemyList(enemies));
        for (const h of hits) {
          if (h.t < wallT) {
            h.enemy.damage(dmg);
            this._spark(h.point, 0x9ff2ff, 0.7);
          }
        }
        if (wallT < 60) this._spark({ x: origin.x + dir.x * wallT, y: origin.y + dir.y * wallT, z: origin.z + dir.z * wallT }, 0xffffff, 0.9);
        this._tracerThick(origin, { x: origin.x + dir.x * Math.min(wallT, 60), y: origin.y + dir.y * Math.min(wallT, 60), z: origin.z + dir.z * Math.min(wallT, 60) }, 0x9ff2ff, 0.14);
        this.recoil = 1;
        this.flash = 1;
        sfx.shot('riell');
        if (slot.mag <= 0) this.startReload();
        return true;
      }
    }
    return false;
  }

  _origin(player) {
    return { x: player.pos.x, y: player.y + PLAYER.eye, z: player.pos.z };
  }

  _muzzlePos(player, dir) {
    const o = this._origin(player);
    return { x: o.x + dir.x * 0.6, y: o.y + dir.y * 0.6 - 0.15, z: o.z + dir.z * 0.6 };
  }

  _fireMelee(player, enemies) {
    if (this.cool > 0) return false;
    this.cool = this.def.rate;
    this.recoil = 1;
    sfx.shot('punos');
    const o = this._origin(player);
    const dir = camDir(player.yaw, player.pitch);
    let hit = false;
    for (const e of this._enemyList(enemies)) {
      if (e.dead) continue;
      const dx = e.pos.x - o.x;
      const dy = (e.cy ?? 1) - o.y;
      const dz = e.pos.z - o.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 1.9 + (e.size ?? 0.6)) continue;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (d || 1);
      if (dot < 0.4) continue;
      if (e.damage(this.def.dmg)) hit = true;
    }
    if (hit) sfx.enemyHit();
    return true;
  }

  _spreadDir(player) {
    const d = camDir(player.yaw, player.pitch);
    const sp = this.def.spread;
    return {
      x: d.x + (Math.random() - 0.5) * 2 * sp,
      y: d.y + (Math.random() - 0.5) * 2 * sp,
      z: d.z + (Math.random() - 0.5) * 2 * sp,
    };
  }

  _fireHitscan(input, player, enemies, arena) {
    const def = this.def;
    const slot = this.slot;
    const wantFire = def.auto ? input.mouseDown : input.justClicked;
    if (!wantFire) return false;
    if (this.cool > 0 || this.reloading > 0) return false;
    if (slot.mag <= 0) {
      sfx.empty();
      this.startReload();
      return false;
    }
    slot.mag--;
    this.cool = def.rate;
    this.recoil = Math.min(1, this.recoil + 0.4);
    this.flash = 1;
    sfx.shot(def.id);

    const origin = this._origin(player);
    const muzzle = this._muzzlePos(player, camDir(player.yaw, player.pitch));
    const color = TRACER_COLOR[def.id] || 0xffffff;
    const list = this._enemyList(enemies);
    for (let p = 0; p < (def.pellets || 1); p++) {
      const dir = this._spreadDir(player);
      const wallT = raycastArena(origin, dir, arena);
      let endT = wallT;
      const hits = raycastEnemies(origin, dir, list);
      if (def.pierce) {
        for (const h of hits) {
          if (h.t > endT) break;
          if (h.enemy.damage(def.dmg)) sfx.enemyHit();
          this._spark(h.point, 0x9ff2ff, 0.5);
        }
      } else if (hits.length) {
        const h = hits[0];
        if (h.t < endT) {
          if (h.enemy.damage(def.dmg)) sfx.enemyHit();
          this._spark(h.point, 0x9ff2ff, 0.5);
          endT = h.t;
        }
      }
      if (wallT < 60) this._spark({ x: origin.x + dir.x * wallT, y: origin.y + dir.y * wallT, z: origin.z + dir.z * wallT }, color, 0.35);
      this._tracer(muzzle, { x: origin.x + dir.x * endT, y: origin.y + dir.y * endT, z: origin.z + dir.z * endT }, color);
    }
    if (slot.mag === 0) this.startReload();
    return true;
  }

  // ------------------------------------------------------------- FX
  _tracer(from, to, color) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, len),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }),
    );
    m.position.set(from.x + dx / 2, from.y + dy / 2, from.z + dz / 2);
    m.lookAt(new THREE.Vector3(to.x, to.y, to.z));
    this.fxGroup.add(m);
    this.tracers.push({ m, life: 0.07, t: 0 });
  }

  _spark(pos, color, size) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this._glow(),
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    s.position.set(pos.x, pos.y, pos.z);
    const base = size || 0.4;
    s.scale.set(base, base, 1);
    this.fxGroup.add(s);
    this.sparks.push({ s, life: 0.16, t: 0, base });
  }

  _tracerThick(from, to, color, life) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, len),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }),
    );
    m.position.set(from.x + dx / 2, from.y + dy / 2, from.z + dz / 2);
    m.lookAt(new THREE.Vector3(to.x, to.y, to.z));
    this.fxGroup.add(m);
    this.tracers.push({ m, life, t: 0, thick: true });
  }

  _explode(pos, radius, dmg, color) {
    sfx.explode();
    this._spark(pos, color, 2.4);
    this._spark(pos, 0xffffff, 1.3);
    for (const e of this._enemyList(this.esys)) {
      if (e.dead) continue;
      const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      if (d < radius + e.size) {
        const k = 1 - 0.5 * (d / (radius + e.size));
        e.damage(dmg * k);
      }
    }
  }

  _despawnProjectile(p, i) {
    this.fxGroup.remove(p.mesh);
    p.mesh.geometry.dispose();
    p.mesh.material.dispose();
    this.projectiles.splice(i, 1);
  }

  updateFx(dt) {
    // proyectiles del jugador
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.gravity) p.vel.y += p.gravity * dt;
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;
      p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      let dead = p.life <= 0;
      let explodeAt = null;
      // colisión con enemigos
      if (!dead && this.esys) {
        for (const e of this._enemyList(this.esys)) {
          if (e.dead) continue;
          const cy = e.cy ?? 1;
          const d = Math.hypot(e.pos.x - p.pos.x, cy - p.pos.y, e.pos.z - p.pos.z);
          if (d < (e.size ?? 0.6) + 0.25) {
            if (p.kind === 'asador') {
              if (!p.hit.has(e)) {
                p.hit.add(e);
                e.damage(p.dmg);
              }
            } else if (p.explode) {
              explodeAt = { ...p.pos };
              dead = true;
            } else {
              e.damage(p.dmg);
              dead = true;
            }
            break;
          }
        }
      }
      // colisión con arena
      if (!dead) {
        const hitWall = Math.abs(p.pos.x) > ARENA.half - 0.3 || Math.abs(p.pos.z) > ARENA.half - 0.3 || p.pos.y > ARENA.wallH - 0.2;
        const hitFloor = p.pos.y < 0.12;
        if (p.bounces > 0 && (hitWall || hitFloor)) {
          // rebote (MATE)
          if (hitWall) {
            if (Math.abs(p.pos.x) > ARENA.half - 0.3) p.vel.x *= -0.65;
            else p.vel.z *= -0.65;
            p.pos.x = Math.max(-ARENA.half + 0.4, Math.min(ARENA.half - 0.4, p.pos.x));
            p.pos.z = Math.max(-ARENA.half + 0.4, Math.min(ARENA.half - 0.4, p.pos.z));
          } else {
            p.pos.y = 0.12;
            p.vel.y = Math.abs(p.vel.y) * 0.55;
            p.vel.x *= 0.8;
            p.vel.z *= 0.8;
          }
          p.bounces--;
          p.dmg *= 0.75;
          sfx.enemyHit();
          if (p.bounces < 0 || Math.hypot(p.vel.x, p.vel.y, p.vel.z) < 1.5) dead = true;
        } else if (hitWall || hitFloor) {
          if (p.explode) explodeAt = { ...p.pos };
          dead = true;
        }
      }
      if (dead) {
        if (explodeAt) this._explode(explodeAt, p.explode, p.dmg, PROJECTILE_STYLE[p.kind].color);
        this._despawnProjectile(p, i);
      }
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.t += dt;
      if (tr.t >= tr.life) {
        this.fxGroup.remove(tr.m);
        tr.m.geometry.dispose();
        tr.m.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.m.material.opacity = 0.85 * (1 - tr.t / tr.life);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.t += dt;
      if (sp.t >= sp.life) {
        this.fxGroup.remove(sp.s);
        sp.s.material.dispose();
        this.sparks.splice(i, 1);
      } else {
        const k = sp.t / sp.life;
        const sc = sp.base * (0.6 + k * 1.6);
        sp.s.scale.set(sc, sc, 1);
        sp.s.material.opacity = 0.95 * (1 - k);
      }
    }
  }

  clearFx() {
    for (const p of this.projectiles) {
      this.fxGroup.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    this.projectiles = [];
    for (const tr of this.tracers) {
      this.fxGroup.remove(tr.m);
      tr.m.geometry.dispose();
      tr.m.material.dispose();
    }
    for (const sp of this.sparks) {
      this.fxGroup.remove(sp.s);
      sp.s.material.dispose();
    }
    this.tracers = [];
    this.sparks = [];
  }

  // ------------------------------------------------------------- vista en primera persona
  draw(ctx2d, t, p) {
    const art = WEAPON_ART[this.current];
    const def = this.def;
    const s = 4;
    const w = art.canvas.width * s;
    const h = art.canvas.height * s;
    const moving = p.moving ? 1 : 0;
    const swayX = Math.sin(t * 1.9) * 2.5 + Math.sin(p.bobPhase) * 2.2 * moving;
    const swayY = Math.cos(t * 2.3) * 1.5 + Math.cos(p.bobPhase * 2) * 1.6 * moving;
    const kick = this.recoil * 9;
    const dip = this.reloading > 0 ? 10 : 0;
    const x = Math.round(W - 64 - w / 2 + swayX);
    const y = Math.round(H + 8 - h - kick + swayY + dip);

    ctx2d.imageSmoothingEnabled = false;
    ctx2d.drawImage(art.canvas, x, y, w, h);

    if (this.flash > 0 && art.muzzle) {
      const cx = x + art.muzzle.x * s;
      const cy = y + art.muzzle.y * s;
      ctx2d.fillStyle = '#fff8d8';
      ctx2d.fillRect(cx - 3, cy - 3, 6, 6);
      ctx2d.fillStyle = '#ffd23e';
      ctx2d.fillRect(cx - 6, cy - 1, 12, 2);
      ctx2d.fillRect(cx - 1, cy - 6, 2, 12);
    }

    if (def.type === 'rail' && this.charge > 0) {
      const cx = x + (art.muzzle ? art.muzzle.x * s : w / 2);
      const hgt = 16 + this.charge * 34;
      ctx2d.globalAlpha = 0.3 + 0.5 * this.charge;
      ctx2d.fillStyle = '#9ff2ff';
      ctx2d.fillRect(cx - 1, y - hgt, 2, hgt);
      ctx2d.globalAlpha = 1;
      if (this.charge >= 1) {
        ctx2d.fillStyle = '#ffffff';
        ctx2d.fillRect(cx - 2, y - 4, 4, 4);
      }
    }
  }
}
