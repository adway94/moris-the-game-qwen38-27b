// Arsenal de MORIS // ARENA: 10 armas, inventario, recarga, vista en pantalla.
// M3: esqueleto funcional (cambio de arma + vista procedural). Los disparos
// llegan en M4 (VECINAL) y M6 (resto del arsenal).
import { W, H } from './config.js';
import { WEAPON_ART } from './pixelart.js';

export const WEAPONS = [
  { id: 'punos',      name: 'PUÑOS',         type: 'melee',      dmg: 25,  rate: 0.4,  mag: -1,  reserve: -1,  reload: 0,   spread: 0 },
  { id: 'vecinal',    name: 'VECINAL',       type: 'hitscan',    dmg: 34,  rate: 0.35, mag: 8,   reserve: 48,  reload: 1.1, spread: 0.012 },
  { id: 'moris12',    name: 'MORIS-12',      type: 'hitscan',    dmg: 9,   pellets: 8, rate: 0.9, mag: 6,   reserve: 30,  reload: 1.6, spread: 0.085 },
  { id: 'amet',       name: 'AMETRALLADORA', type: 'hitscan',    dmg: 12,  rate: 0.09, mag: 30,  reserve: 90,  reload: 1.8, spread: 0.045, auto: true },
  { id: 'asador',     name: 'ASADOR',        type: 'flame',      dmg: 4,   rate: 0.06, mag: 40,  reserve: 80,  reload: 2.2, spread: 0, auto: true },
  { id: 'kira',       name: 'KIRA',          type: 'hitscan',    dmg: 26,  rate: 0.12, mag: 12,  reserve: 48,  reload: 1.3, spread: 0.004, pierce: true },
  { id: 'mate',       name: 'MATE',          type: 'projectile', dmg: 40,  rate: 1.2,  mag: 3,   reserve: 12,  reload: 2.0, speed: 15, bounces: 4 },
  { id: 'chango',     name: 'CHANGÓ',        type: 'projectile', dmg: 85,  rate: 1.5,  mag: 2,   reserve: 8,   reload: 2.4, speed: 18, explode: 4 },
  { id: 'riell',      name: 'RIEL',          type: 'rail',       dmgMin: 120, dmgMax: 400, chargeTime: 1.4, mag: 4, reserve: 12, reload: 1.8, spread: 0 },
  { id: 'compilador', name: 'COMPILADOR',    type: 'bfg',        dmg: 160, rate: 2.5,  mag: 1,   reserve: 3,   reload: 3.0, speed: 13, explode: 6 },
];

const KEY_TO_IDX = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
  Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9,
};

export class Weapons {
  constructor() {
    this.slots = WEAPONS.map((def) => ({ mag: def.mag, reserve: def.reserve }));
    this.current = 1; // arrancamos con la VECINAL
    this.reloading = 0; // segundos restantes de recarga
    this.charge = 0;    // carga del RIEL (0..1)
    this.cool = 0;
    this.recoil = 0;
    this.flash = 0;
    this.firing = false; // el ASADOR mantiene el chorro
  }

  get def() {
    return WEAPONS[this.current];
  }
  get slot() {
    return this.slots[this.current];
  }

  switchTo(i) {
    if (i < 0 || i >= WEAPONS.length || i === this.current) return false;
    this.current = i;
    this.reloading = 0;
    this.charge = 0;
    this.cool = 0.12; // micro-animacion de cambio
    return true;
  }

  cycle(dir) {
    let i = (this.current + dir + WEAPONS.length) % WEAPONS.length;
    this.switchTo(i);
  }

  startReload() {
    const def = this.def;
    const s = this.slot;
    if (def.mag < 0) return; // melee: no lleva municion
    if (this.reloading > 0) return;
    if (s.mag >= def.mag || s.reserve <= 0) return;
    this.reloading = def.reload;
  }

  finishReload() {
    const def = this.def;
    const s = this.slot;
    const need = def.mag - s.mag;
    const take = Math.min(need, s.reserve);
    s.mag += take;
    s.reserve -= take;
  }

  update(dt, input) {
    for (const [code, idx] of Object.entries(KEY_TO_IDX)) {
      if (input.justPressed.has(code)) this.switchTo(idx);
    }
    if (input.wheelDelta !== 0) this.cycle(input.wheelDelta);
    if (input.justPressed.has('KeyR')) this.startReload();
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.finishReload();
      }
    }
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.flash = Math.max(0, this.flash - dt * 14);
    this.cool = Math.max(0, this.cool - dt);
    if (this.def.type !== 'rail') this.charge = 0;
  }

  // Vista en primera persona sobre el HUD (canvas 2D)
  draw(ctx, t, p) {
    const art = WEAPON_ART[this.current];
    const def = this.def;
    const s = 4; // escala de pixel
    const w = art.canvas.width * s;
    const h = art.canvas.height * s;
    const moving = p.moving ? 1 : 0;
    const swayX = Math.sin(t * 1.9) * 2.5 + Math.sin(p.bobPhase) * 2.2 * moving;
    const swayY = Math.cos(t * 2.3) * 1.5 + Math.cos(p.bobPhase * 2) * 1.6 * moving;
    const kick = this.recoil * 9;
    const dip = this.reloading > 0 ? 10 : 0;
    const x = Math.round(W - 64 - w / 2 + swayX);
    const y = Math.round(H + 8 - h - kick + swayY + dip);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art.canvas, x, y, w, h);

    if (this.flash > 0 && art.muzzle) {
      const cx = x + art.muzzle.x * s;
      const cy = y + art.muzzle.y * s;
      ctx.fillStyle = '#fff8d8';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(cx - 6, cy - 1, 12, 2);
      ctx.fillRect(cx - 1, cy - 6, 2, 12);
    }

    // RIEL: columna de energia mientras carga
    if (def.type === 'rail' && this.charge > 0) {
      const cx = x + (art.muzzle ? art.muzzle.x * s : w / 2);
      const hgt = 16 + this.charge * 34;
      ctx.globalAlpha = 0.3 + 0.5 * this.charge;
      ctx.fillStyle = '#9ff2ff';
      ctx.fillRect(cx - 1, y - hgt, 2, hgt);
      ctx.globalAlpha = 1;
      if (this.charge >= 1) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 2, y - 4, 4, 4);
      }
    }
  }
}
