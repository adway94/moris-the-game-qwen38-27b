// Entrada: teclado, mouse (pointer lock), rueda.
// Los estados se consumen en el loop; endFrame() limpia los "just" una vez por frame.
export class Input {
  constructor() {
    this.canvas = null;
    this.pressed = new Set();      // teclas mantenidas
    this.justPressed = new Set();  // teclas presionadas este frame (se limpia en endFrame)
    this.locked = false;
    this.lockListeners = [];
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.mouseDown = false;
    this.justClicked = false;
    this.wheelDelta = 0;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.pressed.add(e.code);
      this.justPressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.pressed.delete(e.code);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.locked) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    });
    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouseDown = true;
        this.justClicked = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    window.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > 0) this.wheelDelta += Math.sign(e.deltaY);
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      const self = this._selfUnlock;
      this._selfUnlock = false;
      for (const fn of this.lockListeners) fn(this.locked, self);
    });
    // Evitar contexto derecho al apretar con el mouse
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  attach(canvas) {
    this.canvas = canvas;
  }

  onLockChange(fn) {
    this.lockListeners.push(fn);
  }

  lock() {
    if (this.canvas && !this.locked) {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    }
  }

  unlock() {
    if (this.locked) {
      this._selfUnlock = true;
      document.exitPointerLock();
    }
  }

  consumeMouse() {
    const dx = this.mouseDX;
    const dy = this.mouseDY;
    this.mouseDX = 0;
    this.mouseDY = 0;
    return { dx, dy };
  }

  consumeClick() {
    this.justClicked = false;
  }

  endFrame() {
    this.justPressed.clear();
    this.justClicked = false;
    this.wheelDelta = 0;
  }
}
