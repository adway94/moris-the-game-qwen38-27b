# MORIS // ARENA

Boomer-shooter retro en primera persona. Solo HTML + JS + three.js r160 (vendorizado en `vendor/`).
**Cero assets binarios**: todo el arte es pixel art dibujado con `fillRect` en canvas, todo el audio
es síntesis WebAudio. El guion va en español rioplatense, narrado por la IA MORIS-9
(que, spoiler, es la jefa final).

## Cómo jugar

```bash
python3 -m http.server 8000
# abrir http://127.0.0.1:8000
```

(No funciona con `file://`: el import map necesita HTTP.)

### Controles

| Tecla | Acción |
| --- | --- |
| WASD | mover |
| Mouse | apuntar (pointer lock) |
| Clic izq. | disparar |
| ESPACIO | saltar |
| R | recargar |
| 1-0 / rueda | cambiar de arma |
| ESC | pausa |
| T | toggle look retro (bloom + scanlines) |
| M | silencio |

En la terminal MORIS-9: **clic 1** salta el typewriter, **clic 2 / Enter / ESPACIO** confirma.

### Lo que hay

- 5 sectores (CRIOPODS, INVERNADERO, REACTOR, CRIPTA, NÚCLEO), cada uno con oleadas y un jefe:
  **Criopylot** (ráfaga radial telegrafada + carga), **Padre Huerta** (brote de minions + muro de vid),
  **Fundidor** (marea de lava que cierra + ráfagas dirigidas), **Confesor** (teletransportes + orbes homing)
  y **MORIS-9** (3 fases: ráfagas, láseres en cruz, orbes de censura + invocaciones).
- 10 armas desde el inicio, con munición limitada y recarga:
  PUÑOS · VECINAL (semi) · MORIS-12 (escopeta) · AMETRALLADORA · ASADOR (flame) · KIRA (perforante) ·
  MATE (rebota) · CHANGÓ (explosivo) · RIEL (mantener para cargar, soltar para disparar) · COMPILADOR (BFG).
- Vidas (3 al empezar, +1 por sector, tope 5), guardado en `localStorage` (sector, vidas, récord),
  pantalla de título con CONTINUAR, ascensor entre sectores y pantalla de victoria con puntaje.

## Estructura

```
index.html        import map (three → vendor/), canvases 480×270, overlay/terminal/scanlines
src/config.js     W/H, jugador, arena, los 5 sectores (paletas, obstáculos, oleadas, jefe)
src/main.js       boot, game loop, estados (title/play/pause/terminal), flujo de campaña
src/retro.js      renderer + EffectComposer (RenderPass → UnrealBloomPass → OutputPass), toggle T
src/input.js      teclado, mouse con pointer lock, rueda
src/player.js     movimiento, salto, colisión círculo-vs-AABB, daño
src/arena.js      piso procedural, muros, obstáculos, luces, niebla por sector
src/hud.js        canvas 2D a baja resolución: vida, score, sector, crosshair, killfeed, barra de jefe
src/weapons.js    las 10 armas: hitscan, flame, proyectiles, rail con carga, BFG; tracers, sparks
src/enemies.js    billboards pixel art, 6 conductas, proyectiles enemigos, zonas de veneno, drops
src/bosses.js     el sistema de jefes + telegrafos (anillos, círculos, bandas)
src/terminal.js   MORIS-9: typewriter verde fósforo, skippable
src/story.js      guion (intro, ascensores, game over, victoria)
src/save.js       localStorage
src/audio.js      sfx y música secuenciada por sector, 100% WebAudio
src/pixelart.js   helpers de pixel art + arte de armas, enemigos, pickups y jefes
tools/check.mjs   verificación estática (sintaxis ESM, grafo de imports, http.server + curl, smoke)
tools/headless-test.cjs  runtime en Chrome headless: recorre la campaña completa y falla si hay
                          cualquier error de consola / pageerror / requestfailed
```

Resolución interna 480×270 estirada con `image-rendering: pixelated`; el look retro agrega bloom y
scanlines CSS (tecla T).

## Verificación

```bash
node tools/check.mjs          # estática + curl 200 a todos los módulos (sin navegador)
node tools/headless-test.cjs  # runtime: requiere puppeteer (fuera del repo, por ej. en un dir
                              # scratch, o MORIS_PUPPETEER_DIR=/ruta) y Chrome instalado
```

El test headless sirve el juego con `python3 -m http.server`, carga la página real en Chrome
headless (WebGL por SwiftShader) y recorre: título → terminal intro → sector 1 (disparos,
recargas, cambio de arma, kills) → y fuerza a los 5 jefes pasando cada ascensor/terminal hasta
la pantalla de victoria. Cualquier error de consola lo hace fallar.

## Cómo se construyó

Todo el código de este repo fue escrito por un **LLM local** corriendo como agente de código,
a partir de un brief de **una sola página** (`PROMPT.md`): ni spec detallada, ni código de
referencia. El agente se autogestionó milestones, commits incrementales y su propia batería de
verificación (`tools/check.mjs` + el test headless).

| | |
| --- | --- |
| Modelo | Qwen3.8-27B, GGUF Q4_K_M, contexto 256k |
| Motor | llama.cpp (`llama-server`), FA on, KV q4_0, spec-decoding `ngram-mod` |
| Hardware | 1× RTX 3090 24 GB, Linux |
| Decode | 17,6 tok/s efectivos (promedio ponderado sobre todo el run) |
| Prefill | 284,5 tok/s |
| Tokens | 205.057 generados + 182.664 de prompt = 387.721 en 124 completions |
| Duración | ~3,1 h de agente, 11 commits (plan + M1–M10) |
| Aceptación draft | 19,9 % (ngram-mod, mean len 13,75) |

Playtest humano: jugable y correcto, pero **por debajo del build original** hecho por un modelo
bastante más grande (125B serving) con más iteración. El 27B Q4 recuperó el alcance funcional
(5 sectores, 10 armas, QA propia) en 3 h en una sola 3090; lo que no alcanzó es el pulido de
game feel y balance.
