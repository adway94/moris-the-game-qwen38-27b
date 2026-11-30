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

// Los 5 sectores: paleta, obstáculos [x, z, w, d, h], oleadas y jefe.
// h >= 1.4 bloquea; h < 1.4 es una caja que se puede saltar.
export const SECTORS = [
  {
    name: 'CRIOPODS',
    sub: 'Almacenamiento criogénico',
    bg: 0x04101a, fog: 0x05202e, neon: 0x35e8ff, accent: 0x9ff2ff, floorBase: 0x0a1620,
    obstacles: [
      [7, 6, 1.8, 1.8, 4], [-8, 5, 1.8, 1.8, 4], [6, -8, 1.8, 1.8, 4], [-6, -7, 1.8, 1.8, 4],
      [0, 10.5, 3, 1, 1.1],
    ],
    waves: [
      ['dron', 'dron', 'dron'],
      ['dron', 'dron', 'dron', 'sprinter', 'sprinter'],
      ['dron', 'dron', 'sprinter', 'sprinter', 'tanque'],
    ],
    boss: 'criopylot',
  },
  {
    name: 'INVERNADERO',
    sub: 'Biomas experimentales',
    bg: 0x05140a, fog: 0x0a2a12, neon: 0x5dff6e, accent: 0xd8ff5e, floorBase: 0x0a1a0e,
    obstacles: [
      [0, 0, 3.4, 3.4, 1.1],
      [9, 9, 1.2, 1.2, 1.2], [-9, 9, 1.2, 1.2, 1.2], [9, -9, 1.2, 1.2, 1.2], [-9, -9, 1.2, 1.2, 1.2],
    ],
    waves: [
      ['dron', 'dron', 'sprinter', 'sprinter'],
      ['escupidor', 'escupidor', 'dron', 'dron'],
      ['sprinter', 'sprinter', 'sprinter', 'manchudo', 'manchudo'],
      ['tanque', 'tanque', 'volador', 'volador'],
    ],
    boss: 'padre',
  },
  {
    name: 'REACTOR',
    sub: 'Sala de fusión',
    bg: 0x140a04, fog: 0x2a1406, neon: 0xff8c2e, accent: 0xffd23e, floorBase: 0x160d06,
    obstacles: [
      [0, 0, 3, 3, 1.5],
      [10, 0, 1.2, 1.2, 1.2], [-10, 0, 1.2, 1.2, 1.2], [0, 10, 1.2, 1.2, 1.2], [0, -10, 1.2, 1.2, 1.2],
    ],
    waves: [
      ['sprinter', 'sprinter', 'sprinter', 'dron', 'dron'],
      ['escupidor', 'escupidor', 'escupidor', 'sprinter', 'sprinter'],
      ['tanque', 'tanque', 'manchudo', 'manchudo'],
      ['volador', 'volador', 'volador', 'escupidor', 'escupidor', 'dron', 'dron'],
    ],
    boss: 'fundidor',
  },
  {
    name: 'CRIPTA',
    sub: 'Necrópolis orbital',
    bg: 0x100414, fog: 0x200826, neon: 0xd84dff, accent: 0x8e5dff, floorBase: 0x120618,
    obstacles: [
      [6, 6, 1.4, 1.4, 3], [-6, 6, 1.4, 1.4, 3], [6, -6, 1.4, 1.4, 3], [-6, -6, 1.4, 1.4, 3],
      [0, 11, 2, 1, 1.4], [0, -11, 2, 1, 1.4],
    ],
    waves: [
      ['volador', 'volador', 'volador', 'sprinter', 'sprinter'],
      ['escupidor', 'escupidor', 'escupidor', 'manchudo', 'manchudo'],
      ['tanque', 'tanque', 'volador', 'volador'],
      ['sprinter', 'sprinter', 'sprinter', 'sprinter', 'escupidor', 'escupidor'],
      ['tanque', 'tanque', 'manchudo', 'manchudo', 'manchudo', 'dron', 'dron'],
    ],
    boss: 'confesor',
  },
  {
    name: 'NÚCLEO',
    sub: 'Núcleo de MORIS-9',
    bg: 0x140406, fog: 0x26060a, neon: 0xff3e4e, accent: 0xffffff, floorBase: 0x160609,
    obstacles: [
      [9, 9, 1.2, 1.2, 1], [-9, 9, 1.2, 1.2, 1], [9, -9, 1.2, 1.2, 1], [-9, -9, 1.2, 1.2, 1],
    ],
    waves: [
      ['dron', 'dron', 'dron', 'dron', 'sprinter', 'sprinter'],
      ['tanque', 'tanque', 'escupidor', 'escupidor', 'escupidor'],
      ['volador', 'volador', 'volador', 'volador', 'manchudo', 'manchudo'],
      ['tanque', 'tanque', 'tanque', 'sprinter', 'sprinter', 'sprinter', 'sprinter'],
      ['tanque', 'tanque', 'escupidor', 'escupidor', 'escupidor', 'volador', 'volador', 'volador', 'dron', 'dron', 'dron'],
    ],
    boss: 'moris9',
  },
];
