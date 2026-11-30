// Jefes: un jefe por sector, con 1-2 mecánicas claras y SIEMPRE telegrafadas
// (anillos, círculos y bandas en el piso antes del daño).
// M7: Criopylot y Padre Huerta. M9: Fundidor, Confesor y MORIS-9.
import * as THREE from 'three';
import { ARENA, PLAYER } from './config.js';
import { makeCanvas, drawMatrix, makeGlowTexture } from './pixelart.js';
import { sfx } from './audio.js';

export const BOSS_DEFS = {
  criopylot: { hp: 900, w: 5.2, h: 4.4, name: 'CRIOPYLOT', contact: 35 },
  padre: { hp: 1200, w: 5.6, h: 5.4, name: 'PADRE HUERTA', contact: 25 },
  fundidor: { hp: 1500, w: 5.6, h: 4.8, name: 'FUNDIDOR', contact: 30 },
  confesor: { hp: 1800, w: 5.0, h: 5.6, name: 'CONFESOR', contact: 32 },
  moris9: { hp: 2600, w: 6.4, h: 6.4, name: 'MORIS-9', contact: 35 },
};

const BOSS_ART_DEFS = {
  criopylot: {
    matrix: [
      '......IIIIIIII......',
      '....IIIIIIIIIIII....',
      '...IIIIIIIIIIIIII...',
      '...IIWWWWWWWWWWII...',
      '..IIWWRRWWWWRRWWII..',
      '..IIWWRRWWWWRRWWII..',
      '..IIWWWWWWWWWWWWII..',
      '..IIWWWWWWWWWWWWII..',
      '...IIWWWWWWWWWWII...',
      '...IIIIIIIIIIIIII...',
      '....IIIIIIIIIIII....',
      '......IIIIIIII......',
      '.....II......II.....',
      '....II........II....',
      '...II..........II...',
    ],
    palette: { I: '#9fd8ef', W: '#e8fbff', R: '#ff3e4e' },
  },
  padre: {
    matrix: [
      '....GG....GG....GG....',
      '...GGGG..GGGG..GGGG...',
      '..GGGGGGGGGGGGGGGGGG..',
      '...GGGGGGGGGGGGGGGG...',
      '..GGRRGGGGGGGGGGRRGG..',
      '..GGRRGGGGGGGGGGRRGG..',
      '..GGGGGGGGGGGGGGGGGG..',
      '..GGGGGMMMMMMMMGGGGG..',
      '..GGGGMMMMMMMMMMGGGG..',
      '..GGGGGMMMMMMMMGGGGG..',
      '...GGGGGGGGGGGGGGGG...',
      '.....GGGGGGGGGGGG.....',
      '......GGGGGGGGGG......',
      '......GGGGGGGGGG......',
      '.....VVVVVVVVVVVV.....',
      '....VVVVVVVVVVVVVV....',
      '....VV....VV....VV....',
    ],
    palette: { G: '#2e7a2e', R: '#ffd23e', M: '#14080a', V: '#1e5a2e' },
  },
  fundidor: {
    matrix: [
      '.....OOOOOOOOOO.....',
      '....OOOOOOOOOOOO....',
      '...OOORRRRRRRROOO...',
      '...OORRRWWWWRRROO...',
      '..OOORRWWWWWWRRROO..',
      '..OORWWWWWWWWWWROO..',
      '..OOWWWWWWWWWWWOO...',
      '..OOWWWWWWWWWWWOO...',
      '...OOWWWWWWWWWOO....',
      '...OOOOOOOOOOOO.....',
      '....OOOOOOOOOO......',
      '....RR........RR....',
      '...RR..........RR...',
    ],
    palette: { O: '#8a2a10', R: '#ff6a2e', W: '#ffd23e' },
  },
  confesor: {
    matrix: [
      '....PPPPPPPP....',
      '...PPPPPPPPPP...',
      '...PPPPPPPPPP...',
      '..PPPPPPPPPPPP..',
      '..PPRRPPPPRRPP..',
      '..PPRRPPPPRRPP..',
      '..PPPPPPPPPPPP..',
      '..PPPPMMMMPPPP..',
      '..PPPPPPPPPPPP..',
      '...PPPPPPPPPP...',
      '...PPPPPPPPPP...',
      '..PPPPPPPPPPPP..',
      '.PPPPPPPPPPPPPP.',
      '.PP.PP.PP.PP.PP.',
    ],
    palette: { P: '#2c2140', R: '#ff3e4e', M: '#0a0410' },
  },
  moris9: {
    matrix: [
      '......MMMMMMMM......',
      '....MMMMMMMMMMMM....',
      '...MMWWWWWWWWWWMM...',
      '..MMWWRRWWWWRRWWMM..',
      '..MMWWRRWWWWRRWWMM..',
      '..MMWWWWWWWWWWWWMM..',
      '..MMWWRRRRRRRRWWMM..',
      '..MMWWWWWWWWWWWWMM..',
      '..MMWWWWWWWWWWWWMM..',
      '..MMWWRRWWWWRRWWMM..',
      '..MMWWRRWWWWRRWWMM..',
      '...MMWWWWWWWWWWMM...',
      '....MMMMMMMMMMMM....',
      '......MMMMMMMM......',
    ],
    palette: { M: '#4a0a14', W: '#ffd8e0', R: '#ff3e4e' },
  },
};

function buildBossArt() {
  const out = {};
  for (const [k, d] of Object.entries(BOSS_ART_DEFS)) {
    const w = Math.max(...d.matrix.map((r) => r.length));
    const c = makeCanvas(w, d.matrix.length);
    drawMatrix(c.getContext('2d'), d.matrix, d.palette);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    out[k] = t;
  }
  return out;
}

const BOSS_ART = buildBossArt();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class BossSystem {
  constructor(scene, enemySys) {
    this.scene = scene;
    this.enemySys = enemySys;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.boss = null;
    this.telegraphs = [];
    this.projectiles = [];
    this.walls = [];
    this.onBossDie = null;
    this.glow = null;
    this.t = 0;
  }

  _glow() {
    if (!this.glow) this.glow = makeGlowTexture('#ffffff');
    return this.glow;
  }

  spawnBoss(type, pos, sectorIdx = 0) {
    const def = BOSS_DEFS[type];
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: BOSS_ART[type], transparent: true }),
    );
    const b = {
      type, def, sprite,
      pos: { x: pos.x, z: pos.z },
      y: 0,
      cy: def.h / 2,
      size: def.w * 0.55,
      hp: def.hp, maxHp: def.hp,
      dead: false, dying: false, deathT: 0,
      t: 0, atkT: 2.8, atkCount: 0,
      mode: 'idle', windupT: 0,
      flash: 0, contactT: 0,
      chargeDir: null, chargeT: 0, chargeCd: 3,
      _burst: false, _bx: 0, _bz: 0,
    };
    b.damage = (d) => this.damageBoss(d);
    if (type === 'criopylot') b.y = 1.9;
    if (type === 'moris9') b.y = 2.4;
    this.sectorIdx = sectorIdx;
    this.group.add(sprite);
    this.boss = b;
    sfx.bossRoar();
    return b;
  }

  damageBoss(d) {
    const b = this.boss;
    if (!b || b.dying) return false;
    b.hp -= d;
    b.flash = 1;
    if (b.hp <= 0) {
      b.hp = 0;
      b.dead = true;
      b.dying = true;
      b.deathT = 0;
      sfx.explode();
      if (this.onBossDie) this.onBossDie(b);
    }
    return true;
  }

  update(dt, player, cb) {
    this.t += dt;
    this._updateTelegraphs(dt);
    this._updateProjectiles(dt, player, cb);
    this._updateWalls(dt, player, cb);
    const b = this.boss;
    if (!b) return;

    if (b.dying) {
      b.deathT += dt;
      const k = Math.min(1, b.deathT / 1.0);
      const sc = b.def.w * (1 + k * 0.8);
      b.sprite.scale.set(sc, sc * (b.def.h / b.def.w), 1);
      b.sprite.material.opacity = 1 - k;
      if (b.deathT >= 1.0) {
        this.group.remove(b.sprite);
        b.sprite.material.dispose();
        this.boss = null;
      }
      return;
    }

    b.t += dt;
    b.flash = Math.max(0, b.flash - dt * 4);
    b.contactT -= dt;
    this._updateBoss(b, dt, player, cb);

    // contacto
    const d = Math.hypot(player.pos.x - b.pos.x, player.pos.z - b.pos.z);
    if (d < b.size + PLAYER.radius && Math.abs(b.cy - (player.y + 0.9)) < b.def.h / 2 + 0.9 && b.contactT <= 0) {
      b.contactT = 0.9;
      if (cb.onPlayerHit) cb.onPlayerHit(b.def.contact);
    }

    // sprite
    b.sprite.position.set(b.pos.x, b.cy, b.pos.z);
    const wob = 1 + Math.sin(b.t * 5) * 0.02;
    b.sprite.scale.set(b.def.w * wob, b.def.h * wob, 1);
    b.sprite.material.color.setScalar(1 + b.flash * 1.4);
  }

  // ------------------------------------------------------------- lógica por jefe
  _updateBoss(b, dt, player, cb) {
    const P2 = b.hp < b.maxHp * 0.5;
    switch (b.type) {
      case 'criopylot':
        this._criopylot(b, dt, player, P2);
        break;
      case 'padre':
        this._padre(b, dt, player, P2);
        break;
      case 'fundidor':
        this._placeholder(b, dt, player, P2, 3.2, 0xff8c2e, 16, 6.5);
        break;
      case 'confesor':
        this._placeholder(b, dt, player, P2, 3.6, 0xd84dff, 18, 5.5);
        break;
      case 'moris9':
        this._placeholder(b, dt, player, P2, 3.0, 0xff3e4e, 20, 5.0);
        break;
      default:
        break;
    }
  }

  // M7: CRIOPYLOT — hovers, mantiene distancia, ráfaga radial telegrafada + carga.
  _criopylot(b, dt, player, P2) {
    b.cy = b.y + Math.sin(b.t * 1.4) * 0.35;
    const dx = player.pos.x - b.pos.x;
    const dz = player.pos.z - b.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;

    if (b.mode === 'idle') {
      const speed = P2 ? 4.4 : 3.3;
      let vx = 0;
      let vz = 0;
      if (dist > 9.5) {
        vx = (dx / dist) * speed;
        vz = (dz / dist) * speed;
      } else if (dist < 6.5) {
        vx = -(dx / dist) * speed;
        vz = -(dz / dist) * speed;
      }
      b.pos.x += vx * dt;
      b.pos.z += vz * dt;
      b.atkT -= dt;
      if (b.atkT <= 0) {
        if (b.chargeCd <= 0 && Math.random() < 0.45) {
          b.mode = 'windup';
          b.windupT = 0.6;
          b._burst = false;
          b.chargeDir = { x: dx / dist, z: dz / dist };
        } else {
          b.mode = 'windup';
          b.windupT = 1.1;
          b._burst = true;
          b._bx = player.pos.x;
          b._bz = player.pos.z;
          this._telegraphRing(b._bx, b._bz, 2.4, 1.1, '#ff3e4e');
        }
      }
    } else if (b.mode === 'windup') {
      b.windupT -= dt;
      if (b.windupT <= 0) {
        if (b._burst) {
          b._burst = false;
          const n = P2 ? 20 : 14;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            this._bossProjectile(
              { x: b._bx, y: 1.2, z: b._bz },
              { x: Math.cos(a) * 8.5, y: 0, z: Math.sin(a) * 8.5 },
              18, 0x9ff2ff, 1.7, 0.22,
            );
          }
          sfx.shot('moris12');
          b.mode = 'idle';
          b.atkT = P2 ? 4 : 5.5;
        } else {
          b.mode = 'charge';
          b.chargeT = 0.85;
          sfx.bossRoar();
        }
      }
    } else if (b.mode === 'charge') {
      b.pos.x += b.chargeDir.x * 15 * dt;
      b.pos.z += b.chargeDir.z * 15 * dt;
      b.pos.x = clamp(b.pos.x, -ARENA.half + 1, ARENA.half - 1);
      b.pos.z = clamp(b.pos.z, -ARENA.half + 1, ARENA.half - 1);
      b.chargeT -= dt;
      if (b.chargeT <= 0 || Math.abs(b.pos.x) >= ARENA.half - 1 || Math.abs(b.pos.z) >= ARENA.half - 1) {
        b.mode = 'idle';
        b.atkT = 3.5;
        b.chargeCd = 4;
      }
    }
    b.chargeCd = Math.max(0, b.chargeCd - dt);
  }

  // M7: PADRE HUERTA — enraizado; brote (minions telegrafados) + vid (muro que cae).
  _padre(b, dt, player, P2) {
    b.cy = b.def.h / 2;
    b.atkT -= dt;
    if (b.atkT > 0) return;
    b.atkCount++;
    if (b.atkCount % 2 === 1) {
      // Brote: spots telegrafados que invocan sprinters
      const n = P2 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 3.5 + Math.random() * 5.5;
        const x = clamp(player.pos.x + Math.cos(a) * r, -ARENA.half + 1.5, ARENA.half - 1.5);
        const z = clamp(player.pos.z + Math.sin(a) * r, -ARENA.half + 1.5, ARENA.half - 1.5);
        if (Math.hypot(x - player.pos.x, z - player.pos.z) < 2.5) continue;
        this._telegraphCircle(x, z, 1.1, 1.5, '#5dff6e', () => {
          if (this.boss && !this.boss.dying) this.enemySys.spawn('sprinter', { x, z }, this.sectorIdx);
        });
      }
      b.atkT = 5;
    } else {
      // Vid: banda(s) telegrafadas, luego muro de vid que cae
      const vertical = Math.random() < 0.5;
      const off = (Math.random() * 2 - 1) * (ARENA.half - 4);
      const bands = P2 ? 2 : 1;
      for (let k = 0; k < bands; k++) {
        const o2 = off + (k === 1 ? (vertical ? 4.5 : 0) : 0);
        this._telegraphBand(vertical, o2, 1.3, '#5dff6e', () => {
          if (this.boss && !this.boss.dying) this.walls.push(this._makeVineWall(vertical, o2));
        });
      }
      b.atkT = P2 ? 6 : 8;
    }
  }

  // Esqueleto para M9: persigue y dispara ráfaga radial telegrafada.
  _placeholder(b, dt, player, P2, speed, color, count, atkEvery) {
    b.cy = (b.y || 0) + b.def.h / 2 + Math.sin(b.t * 1.2) * 0.3;
    const dx = player.pos.x - b.pos.x;
    const dz = player.pos.z - b.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    if (dist > 5) {
      b.pos.x += (dx / dist) * speed * dt;
      b.pos.z += (dz / dist) * speed * dt;
    }
    b.atkT -= dt;
    if (b.atkT <= 0) {
      b.atkT = atkEvery;
      b._bx = player.pos.x;
      b._bz = player.pos.z;
      this._telegraphRing(b._bx, b._bz, 2.2, 1.0, '#ff3e4e');
      setTimeout(() => {
        if (!this.boss || this.boss.dying) return;
        const n = P2 ? count + 6 : count;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          this._bossProjectile({ x: b._bx, y: 1.3, z: b._bz }, { x: Math.cos(a) * 9, y: 0, z: Math.sin(a) * 9 }, 20, color, 1.6, 0.22);
        }
      }, 1000);
    }
  }

  // ------------------------------------------------------------- telegrafos
  _telegraphRing(x, z, radius, dur, color, onDone) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.2, radius - 0.3), radius, 28),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.9,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.05, z);
    this.group.add(mesh);
    this.telegraphs.push({ mesh, t: 0, dur, onDone });
  }

  _telegraphCircle(x, z, radius, dur, color, onDone) {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 20),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.4,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.05, z);
    this.group.add(mesh);
    this.telegraphs.push({ mesh, t: 0, dur, onDone });
  }

  _telegraphBand(vertical, off, dur, color, onDone) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(vertical ? 2.4 : ARENA.half * 2, vertical ? ARENA.half * 2 : 2.4),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.35,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(vertical ? off : 0, 0.05, vertical ? 0 : off);
    this.group.add(mesh);
    this.telegraphs.push({ mesh, t: 0, dur, onDone });
  }

  _updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.t += dt;
      const k = tg.t / tg.dur;
      const pulse = 0.75 + 0.25 * Math.sin(this.t * 14);
      tg.mesh.material.opacity = (0.5 + 0.4 * k) * pulse;
      tg.mesh.scale.setScalar(0.7 + 0.3 * k);
      if (tg.t >= tg.dur) {
        this.group.remove(tg.mesh);
        tg.mesh.geometry.dispose();
        tg.mesh.material.dispose();
        this.telegraphs.splice(i, 1);
        if (tg.onDone) tg.onDone();
      }
    }
  }

  // ------------------------------------------------------------- proyectiles del jefe
  _bossProjectile(pos, vel, dmg, color, life, size) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 8, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    mesh.position.set(pos.x, pos.y, pos.z);
    this.group.add(mesh);
    this.projectiles.push({
      pos: { ...pos }, vel: { ...vel }, dmg, life, mesh,
    });
  }

  _updateProjectiles(dt, player, cb) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;
      p.life -= dt;
      p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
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
      }
    }
  }

  // ------------------------------------------------------------- muros de vid (Padre)
  _makeVineWall(vertical, off) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(vertical ? 2.4 : ARENA.half * 2, 2.2),
      new THREE.MeshBasicMaterial({
        color: 0x5dff6e, transparent: true, opacity: 0.6,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    mesh.position.set(vertical ? off : 0, 1.1, vertical ? 0 : off);
    if (!vertical) mesh.rotation.y = Math.PI / 2;
    this.group.add(mesh);
    return { vertical, off, t: 0, dur: 0.8, dmg: 25, mesh, hit: false };
  }

  _updateWalls(dt, player, cb) {
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.t += dt;
      w.mesh.material.opacity = 0.35 + 0.3 * Math.sin(this.t * 10);
      if (!w.hit && player.y < 2.2) {
        const inBand = w.vertical
          ? Math.abs(player.pos.x - w.off) < 1.2
          : Math.abs(player.pos.z - w.off) < 1.2;
        if (inBand) {
          w.hit = true;
          if (cb.onPlayerHit) cb.onPlayerHit(w.dmg);
        }
      }
      if (w.t >= w.dur) {
        this.group.remove(w.mesh);
        w.mesh.geometry.dispose();
        w.mesh.material.dispose();
        this.walls.splice(i, 1);
      }
    }
  }

  clear() {
    if (this.boss) {
      this.group.remove(this.boss.sprite);
      this.boss.sprite.material.dispose();
      this.boss = null;
    }
    for (const tg of this.telegraphs) {
      this.group.remove(tg.mesh);
      tg.mesh.geometry.dispose();
      tg.mesh.material.dispose();
    }
    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    for (const w of this.walls) {
      this.group.remove(w.mesh);
      w.mesh.geometry.dispose();
      w.mesh.material.dispose();
    }
    this.telegraphs = [];
    this.projectiles = [];
    this.walls = [];
  }
}
