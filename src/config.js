// Configuración global de MORIS // ARENA
// Resolución interna baja (look Doom/Boltgun) estirada con pixelación nearest.
export const W = 480;
export const H = 270;

// Jugador
export const PLAYER = {
  speed: 7.2,        // unidades/seg en el suelo
  jump: 8.8,         // velocidad inicial del salto
  gravity: -24,
  eye: 1.55,         // altura de la cámara
  radius: 0.45,      // radio de colisión
  maxHealth: 100,
};

export const ARENA = {
  half: 14,          // la arena mide 28x28
  wallH: 4,
};
