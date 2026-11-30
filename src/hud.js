// HUD dibujado en canvas 2D a la misma resolución interna (480x270),
// así comparte pixelación con la escena. Secciones: crosshair, vida,
// score/sector, viñeta de daño (se suma munición/armas en M3+).
import { W, H } from './config.js';

export class Hud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  draw(s) {
    const g = this.ctx;
    this.time += s.dt;
    g.clearRect(0, 0, W, H);
    if (!s.visible) return;

    this._vignette(s);
    this._crosshair(s);
    this._top(s);
    this._health(s);
    this._weapon(s);
    this._killfeed(s);
    this._boss(s);
    this._message(s);
  }

  _boss(s) {
    if (!s.boss) return;
    const g = this.ctx;
    const w = 190;
    const x = W / 2 - w / 2;
    const y = 22;
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillRect(x - 3, y - 3, w + 6, 14);
    g.font = '7px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillStyle = '#ff9a9a';
    g.fillText(s.boss.name, W / 2, y);
    g.fillStyle = '#2a0a10';
    g.fillRect(x, y + 8, w, 3);
    g.fillStyle = '#ff3e4e';
    g.fillRect(x, y + 8, Math.round(w * Math.max(0, s.boss.frac)), 3);
    g.textAlign = 'left';
  }

  _message(s) {
    if (!s.message) return;
    const g = this.ctx;
    g.font = '8px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,0.6)';
    const wtxt = g.measureText(s.message).width;
    g.fillRect(W / 2 - wtxt / 2 - 6, H / 2 + 18, wtxt + 12, 12);
    g.fillStyle = '#5dff6e';
    g.fillText(s.message, W / 2, H / 2 + 24);
    g.textAlign = 'left';
  }

  _killfeed(s) {
    if (!s.killfeed || !s.killfeed.length) return;
    const g = this.ctx;
    g.font = '7px monospace';
    g.textAlign = 'right';
    g.textBaseline = 'top';
    s.killfeed.slice(-4).forEach((k, i) => {
      g.globalAlpha = Math.min(1, k.t / 0.5);
      const wtxt = g.measureText(k.text).width;
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(W - 14 - wtxt, 22 + i * 10, wtxt + 8, 9);
      g.fillStyle = k.color || '#ffffff';
      g.fillText(k.text, W - 10, 24 + i * 10);
    });
    g.globalAlpha = 1;
    g.textAlign = 'left';
  }

  _crosshair(s) {
    const g = this.ctx;
    const cx = W / 2;
    const cy = H / 2;
    const gap = 4 + (s.recoil || 0) * 14;
    const l = 3;
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(cx - gap - l, cy, l, 1);
    g.fillRect(cx + gap, cy, l, 1);
    g.fillRect(cx, cy - gap - l, 1, l);
    g.fillRect(cx, cy + gap, 1, l);
  }

  _top(s) {
    const g = this.ctx;
    g.font = '8px monospace';
    g.textBaseline = 'top';
    // score a la izquierda
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(6, 6, 74, 12);
    g.fillStyle = '#9ff2ff';
    g.fillText('PUNTOS', 10, 9);
    g.fillStyle = '#ffffff';
    g.fillText(String(s.score).padStart(7, '0'), 34, 9);
    // sector a la derecha
    g.textAlign = 'right';
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(W - 96, 6, 90, 12);
    g.fillStyle = '#9ff2ff';
    g.fillText(`${s.sectorIdx + 1}/${s.totalSectors}`, W - 12, 9);
    g.fillStyle = '#ffffff';
    g.fillText(s.sectorName, W - 34, 9);
    g.textAlign = 'left';
  }

  _weapon(s) {
    if (!s.weaponName) return;
    const g = this.ctx;
    g.font = '8px monospace';
    g.textBaseline = 'top';
    g.textAlign = 'right';
    const x = W - 92;
    const y = H - 18;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x - 66, y - 3, 70, 16);
    g.fillStyle = '#9ff2ff';
    g.fillText(s.weaponName, x, y);
    g.fillStyle = s.ammoLow ? '#ff3e4e' : '#ffffff';
    g.fillText(s.mag >= 0 ? `${s.mag}/${s.reserve}` : '---', x, y + 8);
    if (s.reloading > 0) {
      g.fillStyle = '#2a2410';
      g.fillRect(x - 62, y + 16, 62, 3);
      g.fillStyle = '#ffd23e';
      g.fillRect(x - 62, y + 16, Math.round(62 * Math.min(1, s.reloading)), 3);
    }
    g.textAlign = 'left';
  }

  _health(s) {
    const g = this.ctx;
    const x = 8;
    const y = H - 20;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x - 2, y - 2, 92, 16);
    g.font = '8px monospace';
    g.textBaseline = 'top';
    g.fillStyle = '#9ff2ff';
    g.fillText('VITA', x + 2, y + 2);
    // barra
    const bx = x + 30;
    const bw = 58;
    g.fillStyle = '#2a0a10';
    g.fillRect(bx, y + 2, bw, 5);
    const frac = Math.max(0, s.health / s.maxHealth);
    g.fillStyle = frac > 0.5 ? '#5dff6e' : frac > 0.25 ? '#ffd23e' : '#ff3e4e';
    g.fillRect(bx, y + 2, Math.round(bw * frac), 5);
    g.fillStyle = '#ffffff';
    g.fillText(String(Math.ceil(s.health)), bx + bw + 4, y + 2);
  }

  _vignette(s) {
    const g = this.ctx;
    let a = 0;
    if (s.hurt > 0) a = Math.max(a, s.hurt * 0.55);
    if (s.lowHp) a = Math.max(a, 0.25 + 0.18 * Math.sin(this.time * 6));
    if (a <= 0.01) return;
    g.fillStyle = `rgba(255,30,40,${a.toFixed(3)})`;
    // borde rojo con 4 rectangulos escalonados (bajo costo)
    const t = 6;
    g.fillRect(0, 0, W, t);
    g.fillRect(0, H - t, W, t);
    g.fillRect(0, 0, t, H);
    g.fillRect(W - t, 0, t, H);
    g.fillStyle = `rgba(255,30,40,${(a * 0.5).toFixed(3)})`;
    g.fillRect(0, 0, W, t * 2);
    g.fillRect(0, H - t * 2, W, t * 2);
    g.fillRect(0, 0, t * 2, H);
    g.fillRect(W - t * 2, 0, t * 2, H);
  }
}
