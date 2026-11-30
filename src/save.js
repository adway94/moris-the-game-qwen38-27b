// Guardado en localStorage: sector actual, vidas y récord.
const KEY = 'moris9_save_v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (typeof d.sector !== 'number' || d.sector < 0 || d.sector > 4) return null;
    return {
      sector: Math.min(4, Math.max(0, d.sector)),
      lives: Math.min(5, Math.max(1, d.lives || 3)),
      best: typeof d.best === 'number' ? d.best : 0,
    };
  } catch (e) {
    return null;
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    // modo privado o storage lleno: se juega sin guardado
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    // nada que hacer
  }
}
