// Arena de cada sector: piso procedural, muros perimetrales, obstáculos,
// luces, niebla y puntos de spawn. Se reconstruye por sector y se dispose.
import * as THREE from 'three';
import { ARENA, SECTORS } from './config.js';
import { makeFloorTexture, hex } from './pixelart.js';

export class Arena {
  constructor(scene, sectorIdx) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.colliders = [];      // AABBs en XZ que bloquean al jugador
    this.spawnPoints = [];    // puntos de aparición de enemigos
    this.build(sectorIdx);
  }

  build(idx) {
    const S = SECTORS[idx];
    this.scene.background = new THREE.Color(S.bg);
    this.scene.fog = new THREE.Fog(S.fog, 9, 42);

    // piso
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA.half * 2, ARENA.half * 2),
      new THREE.MeshStandardMaterial({
        map: makeFloorTexture(hex(S.neon), hex(S.floorBase)),
        roughness: 0.85,
        metalness: 0.3,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);

    // muros perimetrales con franja neón
    const half = ARENA.half;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.7, metalness: 0.4 });
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x05070c, emissive: S.neon, emissiveIntensity: 2.4 });
    const wall = (w, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, ARENA.wallH, d), wallMat);
      m.position.set(x, ARENA.wallH / 2, z);
      this.group.add(m);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), stripMat);
      strip.position.set(x, ARENA.wallH - 0.35, z);
      this.group.add(strip);
    };
    wall(ARENA.half * 2 + 1.2, 0.5, 0, -half - 0.3);
    wall(ARENA.half * 2 + 1.2, 0.5, 0, half + 0.3);
    wall(0.5, ARENA.half * 2 + 1.2, -half - 0.3, 0);
    wall(0.5, ARENA.half * 2 + 1.2, half + 0.3, 0);

    // obstáculos del sector
    for (const [x, z, w, d, h] of S.obstacles) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          color: 0x0d1420,
          roughness: 0.65,
          metalness: 0.45,
          emissive: S.neon,
          emissiveIntensity: 0.07,
        }),
      );
      m.position.set(x, h / 2, z);
      this.group.add(m);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.1, d + 0.05), stripMat);
      strip.position.set(x, h - 0.14, z);
      this.group.add(strip);
      if (h >= 1.4) {
        this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
      }
    }

    // luces (modo físico: intensidades en candelas, decaimiento 2)
    this.group.add(new THREE.AmbientLight(0x405068, 0.55));
    this.group.add(new THREE.HemisphereLight(S.neon, 0x000000, 0.4));
    const key = new THREE.PointLight(S.neon, 130, 55, 2);
    key.position.set(0, 7, 0);
    this.group.add(key);
    const rim = new THREE.PointLight(S.accent, 45, 35, 2);
    rim.position.set(-9, 3, 9);
    this.group.add(rim);

    // spawn points en un anillo cerca de los muros
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      const r = ARENA.half - 2.5;
      this.spawnPoints.push(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
    }

    this.scene.add(this.group);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
  }
}
