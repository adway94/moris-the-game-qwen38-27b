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
import { EnemySystem } from './enemies.js';
import { BossSystem, BOSS_DEFS } from './bosses.js';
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
  phase: 'spawn', // spawn | waves | intermission | boss | clear
  phaseT: 1.5,
  waveIdx: -1,
  bossDied: false,
};

let arena = new Arena(scene, 0);
const player = new Player();
player.respawn();
const hud = new Hud(hudCanvas);
const weapons = new Weapons(scene);
const enemySys = new EnemySystem(scene);
const bossSys = new BossSystem(scene, enemySys);
let killfeed = [];
let deathT = 0;

// objetivos disparables: enemigos + jefe (mismo contrato pos/cy/size/damage)
const targets = {
  get enemies() {
    const arr = enemySys.enemies.filter((e) => !e.dying);
    const b = bossSys.boss;
    if (b && !b.dying) arr.push(b);
    return arr;
  },
};

enemySys.onKill = (e) => {
  game.score += e.T.score;
  killfeed.push({ text: `${e.type.toUpperCase()}  +${e.T.score}`, t: 3, color: '#ffffff' });
  if (killfeed.length > 5) killfeed.shift();
};

bossSys.onBossDie = (b) => {
  game.bossDied = true;
  game.score += 1000;
};

function killPush(text, color) {
  killfeed.push({ text, t: 3, color });
  if (killfeed.length > 5) killfeed.shift();
}

function nextSector() {
  if (game.sector + 1 >= SECTORS.length) {
    // M9: pantalla de victoria real
    showOverlay('SECTOR COMPLETADO', ['victoria final: M9', 'por ahora, descansá']);
    game.state = 'pause';
    return;
  }
  game.sector++;
  enemySys.clear();
  weapons.clearFx();
  bossSys.clear();
  arena.dispose();
  arena = new Arena(scene, game.sector);
  player.respawn();
  game.waveIdx = -1;
  game.phase = 'spawn';
  game.phaseT = 1.5;
  game.bossDied = false;
  startMusic(game.sector);
  killPush(`SECTOR: ${SECTORS[game.sector].name}`, '#9ff2ff');
}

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
    const wasGround = player.onGround;
    player.update(dt, input, arena);
    if (wasGround && !player.onGround) sfx.jump();
    else if (!wasGround && player.onGround) sfx.land();
    weapons.update(dt, input);
    weapons.tryFire(dt, input, player, targets, arena);
    weapons.updateFx(dt);

    // enemigos
    enemySys.update(dt, player, {
      sectorIdx: game.sector,
      onPlayerHit: (d) => {
        if (player.damage(d)) sfx.hurt();
      },
      onPickup: (kind) => {
        if (kind === 'health') {
          player.health = Math.min(PLAYER.maxHealth, player.health + 25);
          killPush('SALUD +25', '#5dff6e');
        } else {
          const add = weapons.grabAmmo();
          killPush(`MUNICIÓN +${add}`, '#ffd23e');
        }
      },
    });
    // jefe
    bossSys.update(dt, player, {
      onPlayerHit: (d) => {
        if (player.damage(d)) sfx.hurt();
      },
    });

    // --- flujo del sector: oleadas → jefe → clear ---
    game.phaseT -= dt;
    const S = SECTORS[game.sector];
    if (game.phase === 'spawn') {
      if (game.phaseT <= 0) game.phase = 'waves';
    } else if (game.phase === 'waves') {
      if (enemySys.aliveCount() === 0) {
        if (game.waveIdx + 1 < S.waves.length) {
          game.phase = 'intermission';
          game.phaseT = 1.8;
          killPush('OLEADA LIMPIA', '#5dff6e');
        } else {
          game.phase = 'boss';
          game.phaseT = 2.2;
          game.bossDied = false;
          killPush('¡ALGO GRANDE SE ACERCA!', '#ff3e4e');
        }
      }
    } else if (game.phase === 'intermission') {
      if (game.phaseT <= 0) {
        game.waveIdx++;
        enemySys.spawnWave(S.waves[game.waveIdx], player, game.sector);
        game.phase = 'waves';
        killPush(`OLEADA ${game.waveIdx + 1}/${S.waves.length}`, '#9ff2ff');
      }
    } else if (game.phase === 'boss') {
      if (game.phaseT <= 0 && !bossSys.boss && !game.bossDied) {
        bossSys.spawnBoss(S.boss, { x: 0, z: -9 }, game.sector);
        startMusic(game.sector, true);
        killPush(`JEFE: ${BOSS_DEFS[S.boss].name}`, '#ff3e4e');
      }
      if (game.bossDied && !bossSys.boss) {
        game.phase = 'clear';
        game.phaseT = 2.2;
        killPush('JEFE ELIMINADO  +1000', '#ffd23e');
        stopMusic();
      }
    } else if (game.phase === 'clear') {
      if (game.phaseT <= 0) nextSector();
    }

    // muerte simple (M8: vidas y guardado)
    if (player.dead) {
      deathT += dt;
      if (deathT > 1.8) {
        deathT = 0;
        player.respawn();
        killPush('MORIS-9: te reparé. No me lo agradezcas.', '#5dff6e');
      }
    }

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
  for (const k of killfeed) k.t -= dt;
  killfeed = killfeed.filter((k) => k.t > 0);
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
    reloading: weapons.reloading > 0 ? 1 - weapons.reloading / weapons.def.reload : 0,
    boss: bossSys.boss && !bossSys.boss.dying
      ? { name: bossSys.boss.def.name, frac: bossSys.boss.hp / bossSys.boss.maxHp }
      : null,
    killfeed,
    message: player.dead ? 'SISTEMA: REPARANDO OPERADOR...' : null,
  });
  if (game.state === 'play') {
    weapons.draw(hud.ctx, game.t, { moving: player.bobAmp > 0, bobPhase: player.bobPhase });
  }

  retro.render();
  input.endFrame();
}
requestAnimationFrame(frame);
