// Terminal MORIS-9: pantalla verde fósforo con efecto typewriter.
// Clic o Enter/ESPACIO para saltar al texto completo; luego confirma y sigue.
import { sfx } from './audio.js';

export class Terminal {
  constructor(el, input) {
    this.el = el;
    this.input = input; // opcional: para consumir el clic de "saltar"
    this.onComplete = null;
    this.showing = false;
    this.full = '';
    this.pos = 0;
    this.acc = 0;
    this.done = false;
    el.addEventListener('click', () => this.skipOrDone());
  }

  show(lines, onComplete) {
    this.full = lines.join('\n');
    this.pos = 0;
    this.acc = 0;
    this.done = false;
    this.showing = true;
    this.onComplete = onComplete;
    this.el.innerHTML = '<pre class="term-text"></pre>';
    this.el.hidden = false;
    this._render();
  }

  update(dt, input) {
    if (!this.showing) return;
    if (!this.done) {
      this.acc += dt * 46; // chars/seg
      const n = Math.floor(this.acc);
      if (n > 0) {
        this.acc -= n;
        const before = this.full.slice(0, this.pos).split('\n').length;
        this.pos = Math.min(this.full.length, this.pos + n);
        const after = this.full.slice(0, this.pos).split('\n').length;
        if (after > before) sfx.type();
        this._render();
        if (this.pos >= this.full.length) this.done = true;
      }
    } else if (input.justClicked || input.justPressed.has('Enter') || input.justPressed.has('Space')) {
      this._finish();
    }
  }

  skipOrDone() {
    if (!this.showing) return;
    if (!this.done) {
      this.pos = this.full.length;
      this.done = true;
      this._render();
      sfx.ui();
      // el mismo clic que saltó el texto no debe confirmar la terminal
      if (this.input) this.input.consumeClick();
    } else {
      this._finish();
    }
  }

  _render() {
    const el = this.el.querySelector('.term-text');
    if (!el) return;
    let txt = this.full.slice(0, this.pos);
    if (!this.done) txt += '█';
    if (this.done) txt += '\n\n> [ CLIC O ENTER PARA CONTINUAR ]';
    el.textContent = txt;
  }

  _finish() {
    this.showing = false;
    this.el.hidden = true;
    const fn = this.onComplete;
    this.onComplete = null;
    sfx.ui();
    if (fn) fn();
  }
}
