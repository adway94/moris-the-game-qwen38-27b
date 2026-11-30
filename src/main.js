// MORIS // ARENA — boot, game loop y estados (title/play/pause).
// M2: arena por sector + jugador con pointer lock + HUD base.
import * as THREE from 'three';
import { W, H, SECTORS, PLAYER } from './config.js';
import { Retro } from './retro.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Arena } from './arena.js';
import { Hud } from './hud.js';
import { Weapons } from './weapons.js';
import { initAudio, setMuted, isMuted, sfx, startMusic, stopMusic, setMusicDucked, isMusicPlaying } from './audio.js';

const gl = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const overlay = document.getElementById('overlay');

// --- renderer + pipeline ---
const retro = new Retro(gl, W, H);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, W / H, 0.1, 120);
camera.rotation.order = 'YXZ';
retro.attach(scene, camera);

// --- entrada ---
const input = new Input();
input.attach(gl);

// --- estado del juego ---
const game = {
  state: 'title', // title | play | pause
  sector: 0,
  score: 0,
  lives: 3,
  time: 0,
  t: 0, // tiempo de juego continuo (para animaciones)
};

let arena = new Arena(scene, 0);
const player = new Player();
player.respawn();
const hud = new Hud(hudCanvas);
const weapons = new Weapons(scene);
let enemies = []; // M5: los llena el sistema de enemigos

// --- overlay DOM (título/pausa; se pule en M10) ---
function showOverlay(title, lines) {
  overlay.innerHTML =
    `<div class="ov-title">${title}</div>` +
    lines.map((l) => `<div class="ov-line">${l}</div>`).join('') +
    `<div class="ov-hint">[ CLIC PARA CONTINUAR ]</div>`;
  overlay.hidden = false;
}

function startPlay() {
  game.state = 'play';
  overlay.hidden = true;
  setMusicDucked(false);
  input.lock();
  if (!isMusicPlaying()) startMusic(game.sector);
}

overlay.addEventListener('click', () => {
  if (game.state === 'title' || game.state === 'pause') {
    initAudio();
    sfx.click();
    startPlay();
  }
});
input.onLockChange((locked) => {
  if (!locked && game.state === 'play') {
    game.state = 'pause';
    setMusicDucked(true);
    sfx.ui();
    showOverlay('PAUSA', ['el ascensor te espera', 'ESC o clic para volver']);
  }
});
showOverlay('MORIS // ARENA', ['estación CÓRDOBA-7', 'clic para empezar']);

// --- loop ---
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.t += dt;

  if (input.justPressed.has('KeyT')) retro.toggleRetro();
  if (input.justPressed.has('KeyM')) {
    setMuted(!isMuted());
    sfx.ui();
  }

  if (game.state === 'play') {
    const { dx, dy } = input.consumeMouse();
    player.look(dx, dy);
    player.update(dt, input, arena);
    weapons.update(dt, input);
    weapons.tryFire(input, player, enemies, arena);
    weapons.updateFx(dt);
    camera.position.set(player.pos.x, player.y + PLAYER.eye + player.bobOffset, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
  } else {
    // title/pause: la cámara orbita la arena como fondo
    game.time += dt;
    const a = game.time * 0.15;
    camera.position.set(Math.sin(a) * 10, 4.5, Math.cos(a) * 10);
    camera.lookAt(0, 1, 0);
  }

  const S = SECTORS[game.sector];
  const slot = weapons.slot;
  hud.draw({
    dt,
    visible: game.state === 'play',
    health: player.health,
    maxHealth: PLAYER.maxHealth,
    score: game.score,
    sectorName: S.name,
    sectorIdx: game.sector,
    totalSectors: SECTORS.length,
    hurt: player.hurtFlash,
    lowHp: player.health < 30 && !player.dead,
    recoil: weapons.recoil,
    weaponName: weapons.def.name,
    mag: slot.mag,
    reserve: slot.reserve,
    ammoLow: slot.mag === 0 || (slot.mag >= 0 && slot.reserve === 0),
  });
  if (game.state === 'play') {
    weapons.draw(hud.ctx, game.t, { moving: player.bobAmp > 0, bobPhase: player.bobPhase });
  }

  retro.render();
  input.endFrame();
}
requestAnimationFrame(frame);
