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
