// Audio 100% procedural: WebAudio, cero samples.
// SFX sintetizados (osciladores + ruido filtrado) y música secuenciada por sector.
let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let muted = false;

const NOTE = (semi, root) => root * Math.pow(2, semi / 12);

// --- música: patrones de 16 corcheas (16tos). número = semitonos desde la raíz, -1 = silencio ---
const SECTOR_MUSIC = [
  { // 1 CRIOPODS — frío y constante
    root: 55.0, bpm: 118,
    bass: [0, -1, 0, -1, 0, -1, 0, -1, 3, -1, 3, -1, 5, -1, 3, -1],
    lead: [12, -1, -1, 12, -1, -1, 7, -1, 12, -1, -1, 10, 7, -1, 5, -1],
  },
  { // 2 INVERNADERO — ácido y rítmico
    root: 49.0, bpm: 126,
    bass: [0, -1, 7, -1, 0, -1, 7, -1, 5, -1, 12, -1, 7, -1, 7, -1],
    lead: [-1, 14, -1, -1, 12, -1, 10, -1, -1, 7, -1, 12, 10, -1, 7, -1],
  },
  { // 3 REACTOR — industrial, rápido
    root: 65.41, bpm: 138,
    bass: [0, 0, -1, 0, 7, 7, -1, 7, 0, 0, -1, 0, 8, 8, -1, 10],
    lead: [12, -1, 15, -1, -1, -1, 12, -1, 17, -1, 15, -1, 12, -1, 10, -1],
  },
  { // 4 CRIPTA — funeral
    root: 41.2, bpm: 108,
    bass: [0, -1, -1, -1, 3, -1, -1, -1, 6, -1, -1, -1, 8, -1, 6, -1],
    lead: [-1, -1, 15, -1, -1, 13, -1, -1, -1, -1, 11, -1, 8, -1, -1, -1],
  },
  { // 5 NÚCLEO — pánico
    root: 55.0, bpm: 150,
    bass: [0, -1, 0, 0, -1, 0, -1, 0, 10, -1, 10, 10, -1, 12, -1, 10],
    lead: [12, 12, -1, 15, 12, -1, 10, -1, 17, 17, -1, 15, 12, -1, 7, -1],
  },
];

const music = { timer: null, step: 0, nextTime: 0, spec: null };

// --- boot ---
export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.9;
  sfxBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.32;
  musicBus.connect(master);
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() {
  return muted;
}

// --- primitivas ---
function toneAt(t0, type, f0, f1, dur, vol, bus, lp) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(1, f0), t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur * 0.9);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = o;
  if (lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    o.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(bus);
  o.start(t0);
  o.stop(t0 + dur + 0.06);
}

let noiseBuf = null;
function getNoise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function noiseAt(t0, type, f0, dur, vol, bus, f1) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(Math.max(20, f0), t0);
  if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start(t0);
  src.stop(t0 + dur + 0.06);
}

// envoltura "ahora" (para SFX interactivos)
function tone(o) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (o.when || 0);
  toneAt(t0, o.type || 'square', o.f0, o.f1 || o.f0, o.dur || 0.1, o.vol || 0.2, o.bus || sfxBus, o.lp);
}
function noise(o) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (o.when || 0);
  noiseAt(t0, o.type || 'lowpass', o.f0 || 1000, o.dur || 0.1, o.vol || 0.2, o.bus || sfxBus, o.f1);
}

// --- SFX ---
export const sfx = {
  empty() {
    tone({ type: 'square', f0: 700, dur: 0.04, vol: 0.1 });
    tone({ type: 'square', f0: 420, dur: 0.05, vol: 0.1, when: 0.07 });
  },
  shot(id) {
    switch (id) {
      case 'vecinal':
        tone({ type: 'square', f0: 650, f1: 140, dur: 0.09, vol: 0.22 });
        noise({ dur: 0.06, vol: 0.18, type: 'lowpass', f0: 1400, f1: 300 });
        break;
      case 'moris12':
        noise({ dur: 0.24, vol: 0.42, type: 'lowpass', f0: 700, f1: 140 });
        tone({ type: 'square', f0: 120, f1: 50, dur: 0.12, vol: 0.26 });
        break;
      case 'amet':
        tone({ type: 'square', f0: 850, f1: 280, dur: 0.05, vol: 0.15 });
        noise({ dur: 0.045, vol: 0.13, type: 'highpass', f0: 1800 });
        break;
      case 'kira':
        tone({ type: 'sine', f0: 1900, f1: 500, dur: 0.1, vol: 0.2 });
        tone({ type: 'square', f0: 300, f1: 90, dur: 0.05, vol: 0.09 });
        break;
      case 'punos':
        tone({ type: 'square', f0: 110, f1: 55, dur: 0.09, vol: 0.3 });
        noise({ dur: 0.05, vol: 0.14, type: 'lowpass', f0: 500 });
        break;
      case 'mate':
        tone({ type: 'sine', f0: 170, f1: 50, dur: 0.16, vol: 0.3 });
        noise({ dur: 0.1, vol: 0.11, type: 'lowpass', f0: 400 });
        break;
      case 'chango':
        noise({ dur: 0.14, vol: 0.15, type: 'bandpass', f0: 300, f1: 900 });
        break;
      case 'riell':
        tone({ type: 'sawtooth', f0: 2600, f1: 120, dur: 0.28, vol: 0.3 });
        noise({ dur: 0.2, vol: 0.18, type: 'highpass', f0: 2500, f1: 400 });
        break;
      case 'compilador':
        tone({ type: 'sine', f0: 90, f1: 32, dur: 0.5, vol: 0.4 });
        noise({ dur: 0.4, vol: 0.3, type: 'lowpass', f0: 900, f1: 120 });
        tone({ type: 'square', f0: 440, f1: 880, dur: 0.12, vol: 0.07, when: 0.06 });
        break;
      default:
        tone({ type: 'square', f0: 500, f1: 200, dur: 0.07, vol: 0.15 });
    }
  },
  reloadStart() {
    tone({ type: 'square', f0: 1300, dur: 0.03, vol: 0.12 });
    noise({ dur: 0.05, vol: 0.06, type: 'bandpass', f0: 2500 });
  },
  reloadEnd() {
    tone({ type: 'square', f0: 900, dur: 0.04, vol: 0.14 });
    tone({ type: 'square', f0: 1500, dur: 0.03, vol: 0.1, when: 0.05 });
  },
  pickup() {
    tone({ type: 'square', f0: 880, dur: 0.05, vol: 0.14 });
    tone({ type: 'square', f0: 1318, dur: 0.07, vol: 0.14, when: 0.06 });
  },
  hurt() {
    noise({ dur: 0.12, vol: 0.3, type: 'lowpass', f0: 900, f1: 200 });
    tone({ type: 'square', f0: 210, f1: 70, dur: 0.14, vol: 0.24 });
  },
  jump() {
    tone({ type: 'sine', f0: 320, f1: 520, dur: 0.07, vol: 0.07 });
  },
  land() {
    noise({ dur: 0.05, vol: 0.1, type: 'lowpass', f0: 240 });
  },
  enemyHit() {
    tone({ type: 'square', f0: 520, f1: 180, dur: 0.05, vol: 0.13 });
  },
  enemyDie() {
    tone({ type: 'square', f0: 320, f1: 55, dur: 0.22, vol: 0.2 });
    noise({ dur: 0.14, vol: 0.15, type: 'lowpass', f0: 500, f1: 100 });
  },
  explode() {
    noise({ dur: 0.5, vol: 0.5, type: 'lowpass', f0: 700, f1: 80 });
    tone({ type: 'sine', f0: 110, f1: 38, dur: 0.4, vol: 0.4 });
  },
  bossRoar() {
    tone({ type: 'sawtooth', f0: 60, f1: 28, dur: 0.9, vol: 0.4, lp: 500 });
    noise({ dur: 0.7, vol: 0.25, type: 'lowpass', f0: 300, f1: 90 });
  },
  elevator() {
    tone({ type: 'sine', f0: 180, f1: 420, dur: 1.1, vol: 0.2 });
    tone({ type: 'sine', f0: 90, f1: 210, dur: 1.1, vol: 0.12, when: 0.1 });
  },
  type() {
    tone({ type: 'square', f0: 1500 + Math.random() * 500, dur: 0.013, vol: 0.06 });
  },
  ui() {
    tone({ type: 'square', f0: 640, dur: 0.05, vol: 0.12 });
  },
  click() {
    tone({ type: 'square', f0: 1200, dur: 0.03, vol: 0.1 });
  },
};

// --- bucles (llama mientras se sostiene) ---
let flameNode = null;
export function flameOn() {
  if (!ctx || flameNode) return;
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 420;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.07);
  src.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  src.start();
  flameNode = { src, g };
}
export function flameOff() {
  if (!ctx || !flameNode) return;
  const { src, g } = flameNode;
  flameNode = null;
  g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
  setTimeout(() => {
    try { src.stop(); } catch (e) { /* ya parado */ }
  }, 250);
}

let chargeNode = null;
export function chargeStart(dur) {
  if (!ctx || chargeNode) return;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(160, ctx.currentTime);
  o.frequency.linearRampToValueAtTime(1100, ctx.currentTime + Math.max(0.2, dur));
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1600;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.05);
  o.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  o.start();
  chargeNode = { o, g };
}
export function chargeStop() {
  if (!ctx || !chargeNode) return;
  const { o, g } = chargeNode;
  chargeNode = null;
  g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
  setTimeout(() => {
    try { o.stop(); } catch (e) { /* ya parado */ }
  }, 200);
}

// --- música ---
function playStep(i, t) {
  const { root, bass, lead, boss } = music.spec;
  if (i % 4 === 0) toneAt(t, 'sine', 150, 42, 0.12, 0.5, musicBus); // bombo
  if (i === 4 || i === 12) noiseAt(t, 'bandpass', 1900, 0.09, 0.26, musicBus); // caja
  if (i % 4 === 2) noiseAt(t, 'highpass', 7000, 0.03, 0.09, musicBus); // hi-hat
  const b = bass[i];
  if (b >= 0) {
    const f = NOTE(b, root);
    toneAt(t, boss ? 'sawtooth' : 'square', f, f, 0.16, 0.24, musicBus, 420);
  }
  if (lead && !boss) {
    const l = lead[i];
    if (l >= 0) {
      const f = NOTE(l, root * 2);
      toneAt(t, 'square', f, f, 0.1, 0.045, musicBus, 3200);
    }
  }
}

function schedTick() {
  if (!music.timer || !music.spec) return;
  const spb = 60 / music.spec.bpm / 4;
  while (music.nextTime < ctx.currentTime + 0.15) {
    playStep(music.step % 16, music.nextTime);
    music.nextTime += spb;
    music.step++;
  }
}

export function startMusic(sectorIdx, boss = false) {
  if (!ctx) return;
  stopMusic();
  const base = SECTOR_MUSIC[sectorIdx % SECTOR_MUSIC.length];
  music.spec = { root: base.root, bass: base.bass, lead: base.lead, bpm: boss ? base.bpm * 1.16 : base.bpm, boss };
  music.step = 0;
  music.nextTime = ctx.currentTime + 0.08;
  music.timer = setInterval(schedTick, 25);
}

export function stopMusic() {
  if (music.timer) {
    clearInterval(music.timer);
    music.timer = null;
  }
}

export function isMusicPlaying() {
  return music.timer !== null;
}

export function setMusicDucked(d) {
  if (musicBus) musicBus.gain.value = d ? 0.09 : 0.32;
}
