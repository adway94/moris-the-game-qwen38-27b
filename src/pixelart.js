// Arte 100% procedural: helpers para dibujar pixel art con fillRect en canvas
// y convertirlo a texturas three con filtrado nearest (cero assets binarios).
import * as THREE from 'three';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Dibuja un rectangulo de "píxeles" de tamaño px sobre un canvas (coordenadas en grid).
export function px(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

// Dibuja una matriz de colores ('.' = transparente) sobre un canvas.
// colors: mapa letra->color. Útil para sprites de enemigos (M5).
export function drawMatrix(g, rows, colors, ox = 0, oy = 0) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || !colors[ch]) continue;
      g.fillStyle = colors[ch];
      g.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

export function nearestTex(canvas, repeat = [1, 1]) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

// Piso de la arena: base oscura con ruido + grilla neón del sector.
export function makeFloorTexture(neonHex, baseHex) {
  const c = makeCanvas(32, 32);
  const g = c.getContext('2d');
  px(g, 0, 0, 32, 32, baseHex);
  // ruido sutil
  for (let i = 0; i < 60; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.16)';
    g.fillRect((Math.random() * 32) | 0, (Math.random() * 32) | 0, 1, 1);
  }
  g.globalAlpha = 0.4;
  px(g, 0, 0, 32, 1, neonHex);
  px(g, 0, 0, 1, 32, neonHex);
  g.globalAlpha = 0.7;
  px(g, 15, 15, 2, 2, neonHex);
  g.globalAlpha = 1;
  return nearestTex(c, [14, 14]);
}

// Textura radial "pixelada" (halos, flashes de impacto, zonas de daño).
export function makeGlowTexture(colorHex, size = 32) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - half + 0.5, y - half + 0.5) / half;
      if (d >= 1) continue;
      g.globalAlpha = Math.pow(1 - d, 1.7);
      g.fillStyle = colorHex;
      g.fillRect(x, y, 1, 1);
    }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export { hex };

// ---------------------------------------------------------------------------
// Vistas de arma en primera persona (M3): 10 sprites pixel dibujados con fillRect.
// Cada arma es una matriz de caracteres + paleta; el cañón apunta "arriba"
// (hacia el centro de la pantalla) y se ancla abajo a la derecha del HUD.
// ---------------------------------------------------------------------------
const WEAPON_DEFS = [
  // 1 PUÑOS
  {
    name: 'PUÑOS',
    matrix: [
      'GGGG..GGGG',
      'GGGGGGGGGG',
      'GDGDG.GDGDG',
      'GGGGGGGGGG',
      'GGGG..GGGG',
      'HHHH..HHHH',
      '.HHH...HHH.',
    ],
    palette: { G: '#7de8ff', D: '#0a3a4a', H: '#12303c' },
    muzzle: null,
  },
  // 2 VECINAL
  {
    name: 'VECINAL',
    matrix: [
      'BBBBBB',
      'BLLLLLB',
      'BDDDDDB',
      'BBBBBB',
      '.BBBB.',
      '.MMMB.',
      '.MMMB.',
      'HHHHH',
      'HHHHH',
    ],
    palette: { B: '#2a3444', L: '#9fb4d0', D: '#0d1218', M: '#4a5870', H: '#1c2836' },
    muzzle: { x: 3, y: 0 },
  },
  // 3 MORIS-12
  {
    name: 'MORIS-12',
    matrix: [
      'BBLLLLBB',
      'BBLLLLBB',
      'BBBBBBBB',
      '.BBBBBB.',
      '.BWWWWB.',
      '.BBBBBB.',
      '..BBBB..',
      '..HHHH..',
    ],
    palette: { B: '#33302a', L: '#c8c2a8', W: '#c8863e', H: '#1c2836' },
    muzzle: { x: 3, y: 0 },
  },
  // 4 AMETRALLADORA
  {
    name: 'AMETRALLADORA',
    matrix: [
      'BBBBBBBB',
      'BLLLLLLB',
      'BBBBBBBB',
      '.BBBBB..',
      '.BMMMB..',
      '.BMMMB..',
      '.BBBBB..',
      '.BBBBB..',
      'HHHHHH',
    ],
    palette: { B: '#2c3648', L: '#a8c0e0', M: '#54627c', H: '#1c2836' },
    muzzle: { x: 3, y: 0 },
  },
  // 5 ASADOR
  {
    name: 'ASADOR',
    matrix: [
      'NNNNN',
      'BBBBB',
      'BBNNBB',
      'BBBBBB',
      'BBBBB.BB',
      'BBBBB.NB',
      'BBBBB.BB',
      'HHHHHH',
    ],
    palette: { B: '#3a2a24', N: '#ff6a2e', H: '#241a16' },
    muzzle: { x: 2, y: 0 },
  },
  // 6 KIRA
  {
    name: 'KIRA',
    matrix: [
      'BB..BB',
      'LL..LL',
      'BB..BB',
      'BBBBBB',
      'BNNNNB',
      '.BMMB.',
      '.BMMB.',
      'HHHH',
    ],
    palette: { B: '#2f3a2c', L: '#c8e0a8', N: '#d8ff5e', M: '#5a6c50', H: '#1c2836' },
    muzzle: { x: 3, y: 0 },
  },
  // 7 MATE
  {
    name: 'MATE',
    matrix: [
      '.BBBB.',
      '.BLLB.',
      '.BBBB.WW',
      '.BBBB.WW',
      '.BBBB.WW',
      '.BBBB.WW',
      '.BBBB.',
      '.HHHH.',
    ],
    palette: { B: '#2e3440', L: '#b8c8e8', W: '#d8a23e', H: '#1c2836' },
    muzzle: { x: 3, y: 0 },
  },
  // 8 CHANGÓ
  {
    name: 'CHANGÓ',
    matrix: [
      'CCCCCC',
      'BBBBBB',
      'BLLLLB',
      'BBBBBB',
      '.BBBB.',
      '.BBBB.',
      'HHHHH',
    ],
    palette: { B: '#3a2a30', C: '#ff3e4e', L: '#d0a8b4', H: '#241a1e' },
    muzzle: { x: 3, y: 0 },
  },
  // 9 RIEL
  {
    name: 'RIEL',
    matrix: [
      '.GGG..',
      'BBBBBB',
      'BBNBBB',
      'BBBBBB',
      'BBBBBB',
      'BBBBBB',
      'BBBBBB',
      '.HHHH.',
    ],
    palette: { B: '#2a3444', G: '#eaffff', N: '#35e8ff', H: '#1c2836' },
    muzzle: { x: 3, y: 0 },
  },
  // 10 COMPILADOR
  {
    name: 'COMPILADOR',
    matrix: [
      'GGGGGGGG',
      'BBBBBBBBB',
      'BNBNBNBNB',
      'BBBBBBBBB',
      'BBBBBBBBB',
      '.BBBBBBB',
      '.BBBBBBB',
      'HHHHHHH',
    ],
    palette: { B: '#3a2440', G: '#ffe8ff', N: '#ff3ec8', H: '#241a2e' },
    muzzle: { x: 4, y: 0 },
  },
];

export function buildWeaponArt() {
  return WEAPON_DEFS.map((d) => {
    const h = d.matrix.length;
    const w = Math.max(...d.matrix.map((r) => r.length));
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    drawMatrix(g, d.matrix, d.palette);
    return { canvas: c, muzzle: d.muzzle, name: d.name };
  });
}

export const WEAPON_ART = buildWeaponArt();

// ---------------------------------------------------------------------------
// Sprites de enemigos (M5): billboards pixel art. El cañonero "escupe" y el
// "volador" orbita; todos se teñen por sector vía material.color.
// ---------------------------------------------------------------------------
const ENEMY_DEFS = {
  dron: {
    matrix: [
      'RR........RR',
      '.RRR....RRR.',
      '..RRBBBBRR..',
      '...BBBBBB...',
      '..BBEEEEBB..',
      '..BBEEWEBB..',
      '...BBBBBB...',
      '..BB....BB..',
      '.BB......BB.',
    ],
    palette: { R: '#35e8ff', B: '#1c2c3c', E: '#9ff2ff', W: '#ffffff' },
  },
  sprinter: {
    matrix: [
      '....GGGG....',
      '..GGGGGGGG..',
      '.GGRRGGRRGG.',
      '.GGGGGGGGGG.',
      'GGGWWWWWWGGG',
      'GGGGGGGGGGGG',
      '.GG.GGGG.GG.',
      '.G...GG...G.',
    ],
    palette: { G: '#3c4a2c', R: '#ffd23e', W: '#ffffff' },
  },
  tanque: {
    matrix: [
      '..BBBBBBBBBB..',
      '.BBBBBBBBBBBB.',
      'BBBRRBBBBRRBBB',
      'BBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBB',
      'BBB.BBBBBB.BBB',
      'BBB.BBBBBB.BBB',
      '.BBB.BBBB.BBB.',
      '.BBB.....BBB..',
    ],
    palette: { B: '#2c3038', R: '#ff3e4e' },
  },
  escupidor: {
    matrix: [
      '...GGGGGG...',
      '..GGGGGGGG..',
      '.GGRRGGRRGG.',
      '.GGGGGGGGGG.',
      'GGGMMMMMMGGG',
      'GGGMWWWWMMGG',
      'GGGMMMMMMGGG',
      '..GGGGGGGG..',
      '..GG....GG..',
    ],
    palette: { G: '#4a5a2c', R: '#d8ff5e', M: '#5a1a1a', W: '#ffffff' },
  },
  manchudo: {
    matrix: [
      '....SSSS....',
      '..SSSSSSSS..',
      '.SSSSSSSSSS.',
      'SSSSSSSSSSSS',
      'SSSRRSSSSRRS',
      'SSSSSSSSSSSS',
      'SSSSSSSSSSSS',
      '.SSSSSSSSSS.',
      '.SS.SSSS.SS.',
    ],
    palette: { S: '#3f6e2a', R: '#ff3e4e' },
  },
  volador: {
    matrix: [
      'W..........W',
      'WW........WW',
      'WWW......WWW',
      '.WWWBBBBWWW.',
      '..BWWRRWWB..',
      '..BWWWWWWB..',
      '...BBBBBB...',
      '....B..B....',
    ],
    palette: { W: '#7e5dff', B: '#241a30', R: '#ff3e4e' },
  },
};

// pickups
const PICKUP_DEFS = {
  health: {
    matrix: ['...G...', '...G...', 'GGGGGGG', 'GGGGGGG', 'GGGGGGG', '...G...', '...G...'],
    palette: { G: '#5dff6e' },
  },
  ammo: {
    matrix: ['...Y...', '...Y...', '..YYY..', '..YYY..', '..YYY..', '.YYYYY.', '..YYY..', '..YYY..'],
    palette: { Y: '#ffd23e' },
  },
};

function buildArt(defs) {
  const out = {};
  for (const [k, d] of Object.entries(defs)) {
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

export const ENEMY_ART = buildArt(ENEMY_DEFS);
export const PICKUP_ART = buildArt(PICKUP_DEFS);
