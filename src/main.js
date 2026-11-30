// MORIS // ARENA — boot y game loop.
// M1: escena de prueba con el pipeline retro (bloom + pixelación). T = retro on/off.
import * as THREE from 'three';
import { W, H, ARENA } from './config.js';
import { Retro } from './retro.js';
import { Input } from './input.js';

const gl = document.getElementById('gl');
const hud = document.getElementById('hud');

// --- renderer + pipeline ---
const retro = new Retro(gl, W, H);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070c);
scene.fog = new THREE.Fog(0x05070c, 8, 44);

const camera = new THREE.PerspectiveCamera(72, W / H, 0.1, 120);
retro.attach(scene, camera);

// --- escena de prueba (la arena real llega en M2) ---
scene.add(new THREE.AmbientLight(0x30405a, 0.7));
const key = new THREE.PointLight(0x35e8ff, 40, 50);
key.position.set(7, 7, 5);
scene.add(key);
const rim = new THREE.PointLight(0xff3ec8, 26, 50);
rim.position.set(-7, 4, -7);
scene.add(rim);

const ARENA_HALF = ARENA.half;
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA_HALF * 2 + 8, ARENA_HALF * 2 + 8),
  new THREE.MeshStandardMaterial({ color: 0x0a0f16, roughness: 0.85, metalness: 0.35 }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const grid = new THREE.GridHelper(48, 24, 0x1d3348, 0x0c1520);
grid.position.y = 0.01;
scene.add(grid);

function neonBox(w, h, d, x, z, color, ei = 1.6) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: 0x0a0f16, emissive: color, emissiveIntensity: ei, roughness: 0.4, metalness: 0.5 }),
  );
  m.position.set(x, h / 2 + 0.02, z);
  scene.add(m);
  return m;
}
neonBox(14, 0.22, 0.22, 0, -13.5, 0x35e8ff, 2.4);
neonBox(14, 0.22, 0.22, 0, 13.5, 0xff3ec8, 2.4);
neonBox(0.22, 0.22, 14, -13.5, 0, 0xff8c2e, 2.4);
neonBox(0.22, 0.22, 14, 13.5, 0, 0xff8c2e, 2.4);
const pillar = (x, z, c) => {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 4, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x0d131c, emissive: c, emissiveIntensity: 0.25, roughness: 0.6, metalness: 0.4 }),
  );
  m.position.set(x, 2, z);
  scene.add(m);
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.14, 1.66),
    new THREE.MeshStandardMaterial({ color: 0x0a0f16, emissive: c, emissiveIntensity: 2.6 }),
  );
  strip.position.set(x, 3.1, z);
  scene.add(strip);
};
pillar(7, 6, 0x35e8ff);
pillar(-8, 5, 0xff3ec8);
pillar(6, -8, 0xff8c2e);
pillar(-6, -7, 0x35e8ff);
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(0.7, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0x0a0f16, emissive: 0x9ff2ff, emissiveIntensity: 3.2 }),
);
orb.position.set(0, 2.2, 0);
scene.add(orb);

// --- entrada ---
const input = new Input();
input.attach(gl);

// --- hint en el HUD (canvas 2D a baja resolución, se llena desde M2) ---
const hudCtx = hud.getContext('2d');
function drawHint(on) {
  hudCtx.clearRect(0, 0, W, H);
  hudCtx.fillStyle = 'rgba(0,0,0,0.55)';
  hudCtx.fillRect(0, 0, W, 16);
  hudCtx.font = '8px monospace';
  hudCtx.textBaseline = 'middle';
  hudCtx.fillStyle = '#9ff2ff';
  hudCtx.fillText('MORIS // ARENA — M1 esqueleto', 8, 8);
  hudCtx.fillStyle = on ? '#5dff6e' : '#ff5d5d';
  hudCtx.fillText(`T: retro ${on ? 'ON' : 'OFF'}`, W - 78, 8);
}

// --- loop ---
drawHint(true);
let last = performance.now();
let t = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;

  if (input.justPressed.has('KeyT')) {
    const on = retro.toggleRetro();
    drawHint(on);
  }

  // cámara orbitando la escena de prueba
  const a = t * 0.25;
  camera.position.set(Math.sin(a) * 11, 3.2 + Math.sin(t * 0.17) * 1.2, Math.cos(a) * 11);
  camera.lookAt(0, 1.4, 0);
  orb.position.y = 2.2 + Math.sin(t * 1.3) * 0.4;

  retro.render();
  input.endFrame();
}
requestAnimationFrame(frame);
