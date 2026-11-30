// MORIS // ARENA — boot, game loop y estados.
// Estados: title | play | pause | terminal.
// Flujo: title → terminal intro → play (oleadas → jefe → ascensor → terminal → sector siguiente)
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
import { Terminal } from './terminal.js';
import { STORY } from './story.js';
import { loadSave, writeSave, clearSave } from './save.js';
import { initAudio, setMuted, isMuted, sfx, startMusic, stopMusic, setMusicDucked, isMusicPlaying } from './audio.js';

const gl = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const overlay = document.getElementById('overlay');
const termEl = document.getElementById('terminal');
const fade = document.getElementById('fade');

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
  state: 'title', // title | play | pause | terminal
  sector: 0,
  score: 0,
  lives: 3,
  time: 0,
  t: 0, // tiempo de juego continuo (para animaciones)
  phase: 'spawn', // spawn | waves | intermission | boss | clear | elevator
  phaseT: 1.5,
  waveIdx: -1,
  bossDied: false,
  victory: false,
};

let arena = new Arena(scene, 0);
const player = new Player();
player.respawn();
const hud = new Hud(hudCanvas);
const weapons = new Weapons(scene);
const enemySys = new EnemySystem(scene);
const bossSys = new BossSystem(scene, enemySys);
const terminal = new Terminal(termEl, input);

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

// --- construcción / reinicio de sectores ---
function rebuildSector() {
  enemySys.clear();
  weapons.clearFx();
  bossSys.clear();
  arena.dispose();
  arena = new Arena(scene, game.sector);
}

function startCampaign(sector, lives) {
  game.sector = sector;
  game.lives = lives;
  game.score = 0;
  rebuildSector();
  player.respawn();
  game.phase = 'spawn';
  game.phaseT = 1.5;
  game.waveIdx = -1;
  game.bossDied = false;
  game.victory = false;
  const sv = loadSave();
  writeSave({ sector, lives, best: sv ? sv.best : 0 });
}

function nextSector() {
  game.sector++;
  rebuildSector();
  player.respawn();
  game.waveIdx = -1;
  game.phase = 'spawn';
  game.phaseT = 1.5;
  game.bossDied = false;
  startMusic(game.sector);
  killPush(`SECTOR: ${SECTORS[game.sector].name}`, '#9ff2ff');
}

function toTitle() {
  game.state = 'title';
  const sv = loadSave();
  game.sector = sv ? sv.sector : 0;
  game.lives = sv ? sv.lives : 3;
  game.score = 0;
  rebuildSector();
  player.respawn();
  game.phase = 'spawn';
  game.phaseT = 1.5;
  game.waveIdx = -1;
  stopMusic();
  fade.style.opacity = '0';
  showTitle();
}

// --- pantallas ---
function showTitle() {
  const sv = loadSave();
  let html =
    '<div class="ov-title">MORIS // ARENA</div>' +
    '<div class="ov-line">estación CÓRDOBA-7 · boomer-shooter orbital</div>' +
    '<div class="ov-line" style="opacity:.55">WASD mover · mouse apuntar · R recargar · 1-0 armas · T retro · M silencio</div>';
  if (sv && sv.best > 0) html += `<div class="ov-line" style="opacity:.7">récord: ${sv.best}</div>`;
  html += '<div class="ov-actions">';
  html += '<div class="ov-btn" data-act="new">[ EMPEZAR CAMPAÑA ]</div>';
  if (sv) html += `<div class="ov-btn" data-act="cont">[ CONTINUAR — sector ${sv.sector + 1} · vidas ${sv.lives} ]</div>`;
  html += '</div>';
  overlay.innerHTML = html;
  overlay.hidden = false;
}

function showPause() {
  overlay.innerHTML =
    '<div class="ov-title">PAUSA</div>' +
    '<div class="ov-line">el ascensor te espera</div>' +
    '<div class="ov-line" style="opacity:.55">WASD mover · mouse apuntar · R recargar · 1-0 armas · T retro · M silencio</div>' +
    '<div class="ov-hint">[ CLIC PARA VOLVER ]</div>';
  overlay.hidden = false;
}

function showVictory() {
  game.state = 'title';
  const sv = loadSave();
  const best = sv ? sv.best : game.score;
  overlay.innerHTML =
    '<div class="ov-title">MISIÓN CUMPLIDA</div>' +
    '<div class="ov-line">la estación CÓRDOBA-7 vuelve a manos de carne y hueso</div>' +
    `<div class="ov-line" style="color:#fff">PUNTOS: ${game.score}</div>` +
    `<div class="ov-line" style="opacity:.7">récord: ${best}</div>` +
    '<div class="ov-actions"><div class="ov-btn" data-act="title">[ VOLVER AL TÍTULO ]</div></div>';
  overlay.hidden = false;
}

function startPlay() {
  game.state = 'play';
  overlay.hidden = true;
  setMusicDucked(false);
  input.lock();
  if (!isMusicPlaying()) startMusic(game.sector);
}

function showTerminal(lines, onComplete) {
  terminal.show(lines, onComplete);
  game.state = 'terminal';
}

// --- eventos de overlay ---
overlay.addEventListener('click', (e) => {
  if (game.state === 'title') {
    initAudio();
    sfx.click();
    const btn = e.target.closest('.ov-btn');
    const act = btn ? btn.dataset.act : 'new';
    if (act === 'title') {
      toTitle();
      return;
    }
    const sv = loadSave();
    if (act === 'cont' && sv) {
      startCampaign(sv.sector, sv.lives);
    } else {
      clearSave();
      startCampaign(0, 3);
    }
    showTerminal(STORY.intro, () => startPlay());
  } else if (game.state === 'pause') {
    initAudio();
    sfx.click();
    startPlay();
  }
});

input.onLockChange((locked, self) => {
  if (!locked && !self && game.state === 'play') {
    game.state = 'pause';
    setMusicDucked(true);
    sfx.ui();
    showPause();
  }
});

showTitle();
document.body.classList.add('retro'); // scanlines ON al inicio (retro ON)

// hook de debugging/testing (no forma parte del juego)
window.__MORIS = { game, player, enemySys, bossSys, weapons, targets, retro, scene, camera, hud };

// --- loop ---
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.t += dt;

  if (input.justPressed.has('KeyT')) {
    retro.toggleRetro();
    document.body.classList.toggle('retro', retro.retroOn);
  }
  if (input.justPressed.has('KeyM')) {
    setMuted(!isMuted());
    sfx.ui();
  }

  if (game.state === 'terminal') {
    terminal.update(dt, input);
  } else if (game.state === 'play') {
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
          player.health = Math.min(PLAYER.maxHealth, player.health + 30);
          killPush('SALUD +30', '#5dff6e');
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

    // --- flujo del sector: oleadas → jefe → ascensor → terminal ---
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
      if (game.phaseT <= 0 && !bossSys.boss) {
        bossSys.spawnBoss(S.boss, { x: 0, z: -9 }, game.sector);
        startMusic(game.sector, true);
        killPush(`JEFE: ${BOSS_DEFS[S.boss].name}`, '#ff3e4e');
      }
    }

    // jefe eliminado (en cualquier fase): +1 vida, guardado y ascensor
    if (
      game.bossDied && !bossSys.boss &&
      game.phase !== 'elevator' && game.phase !== 'terminal' && game.phase !== 'clear'
    ) {
      game.lives = Math.min(5, game.lives + 1);
      const best = Math.max((loadSave() || { best: 0 }).best, game.score);
      game.victory = game.sector + 1 >= SECTORS.length;
      if (game.victory) {
        writeSave({ sector: SECTORS.length - 1, lives: game.lives, best });
      } else {
        writeSave({ sector: game.sector + 1, lives: game.lives, best });
      }
      game.phase = 'elevator';
      game.phaseT = 2.5;
      killPush('JEFE ELIMINADO  +1000', '#ffd23e');
      stopMusic();
      sfx.elevator();
      input.unlock();
    }
    if (game.phase === 'elevator') {
      const k = 1 - game.phaseT / 2.5;
      fade.style.opacity = String(Math.min(1, Math.max(0, k * 1.5)));
      if (game.phaseT <= 0) {
        game.phase = 'terminal'; // no se procesa: lo maneja el estado terminal
        if (game.victory) {
          showTerminal(STORY.victory, () => showVictory());
        } else {
          showTerminal(STORY.sectors[game.sector].lines, () => {
            nextSector();
            startPlay();
            fade.style.opacity = '0';
          });
        }
      }
    }

    // muerte del jugador: vidas (M8)
    if (player.dead) {
      deathT += dt;
      if (deathT > 1.4) {
        deathT = 0;
        game.lives--;
        if (game.lives <= 0) {
          stopMusic();
          sfx.ui();
          input.unlock();
          const best = Math.max((loadSave() || { best: 0 }).best, game.score);
          writeSave({ sector: game.sector, lives: 3, best });
          showTerminal(STORY.gameOver, () => toTitle());
        } else {
          player.respawn();
          killPush(`MORIS-9: te reparé. Quedan ${game.lives}. No me lo agradezcas.`, '#5dff6e');
        }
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
