# PLAN DE TRABAJO — MORIS // ARENA

Repo: solo HTML + JS + three.js r160 vendorizado (ya está en `vendor/`).
Zero assets binarios: todo el arte y el audio se genera en código.
Verificación en cada commit: `node tools/check.mjs` (sintaxis ESM + grafo de imports + `python3 -m http.server` + curl 200 a todo).

## Milestones (uno a la vez, commit por cada uno)

### M1 — Esqueleto + pipeline retro
- `index.html` con import map (`three` → `vendor/three.module.min.js`, `three/addons/` → `vendor/examples/jsm/`), canvas WebGL 480×270 + canvas HUD superpuesto (object-fit contain, pixelación nearest).
- `src/main.js`: boot, game loop, toggle **T** (retro on/off).
- `src/retro.js`: renderer antialias-off + `EffectComposer` (RenderPass → UnrealBloomPass → OutputPass) + render directo cuando retro OFF.
- Escena de prueba: piso, cajas neón, niebla → se ve el bloom.
- Commit: `M1: esqueleto index + import map + pipeline retro (pixelación+bloom) con toggle T`

### M2 — Jugador + arena + HUD base
- `src/input.js`: WASD, mouse con pointer lock, ESPACIO, R, 1-0/rueda, ESC, T, M.
- `src/player.js`: movimiento, salto, gravedad, colisión círculo-vs-AABB con paredes.
- `src/arena.js`: piso con textura procedural (grid + neón del sector), muros, pilares, luces, niebla por sector.
- `src/hud.js`: canvas HUD (vida, score, sector, crosshair, viñeta de daño).
- Commit: `M2: jugador WASD+pointer lock, colisión arena, HUD base`

### M3 — Arte procedural de armas
- `src/pixelart.js`: helpers de pixel art (fillRect en canvas, paletas, `makeCanvas`, `nearestTex`).
- Las **10 vistas de arma** dibujadas a mano en código (PUÑOS, VECINAL, MORIS-12, AMET, ASADOR, KIRA, MATE, CHANGÓ, RIEL, COMPILADOR) con recoil/sway/muzzle en el HUD.
- `src/weapons.js` (esqueleto): inventario, cambio de arma, vista en pantalla.
- Commit: `M3: pixel art helpers + 10 vistas de arma dibujadas en canvas`

### M4 — Audio procedural + primer disparo
- `src/audio.js`: WebAudio 100% sintetizado — sfx por arma, recarga, golpes, pickups, terminal, música secuenciada por sector.
- Disparo funcional de **VECINAL** (hitscan + traza + impacto + sfx).
- Commit: `M4: audio WebAudio procedural + VECINAL disparando`

### M5 — Sistema de enemigos
- `src/enemies.js`: billboards sprite (texturas pixel procedurales), hitbox esférica, flash de daño, muerte con drops (salud).
- 3 conductas: **DRON** (vuela, persigue), **SPRINTER** (rápido), **TANQUE** (lento, fuerte).
- Oleadas mínimas por sector para probar.
- Commit: `M5: billboards enemigos + drone/sprinter/tanque + daño y drops`

### M6 — Arsenal completo
- Las 10 armas con recarga (R), munición limitada, pickups de munición:
  - PUÑOS (melee) · VECINAL (semi) · MORIS-12 (spread) · AMETRALLADORA (auto) · ASADOR (flujo de fuego) · KIRA (perforante) · MATE (rebotante) · CHANGÓ (explosivo) · RIEL (mantener para cargar, soltar para disparar) · COMPILADOR (BFG).
- Commit: `M6: arsenal completo, 10 armas con recarga/munición, RIEL y COMPILADOR`

### M7 — Sectores 1-2 con jefes
- `src/config.js`: paletas, layouts y oleadas de CRIOPODS e INVERNADERO.
- `src/bosses.js`: **Criopylot** (ráfaga radial de escarcha telegrafada) y **Padre Huerta** (brote de brotes + vid que barre el piso, telegrafado).
- Flujo: oleadas → alerta de jefe → jefe → sector completado.
- Commit: `M7: sectores 1-2 con oleadas + jefes Criopylot y Padre Huerta`

### M8 — Terminal MORIS-9 + flujo de campaña
- `src/terminal.js`: pantalla verde fósforo, typewriter con ticks, skippable; guion rioplatense (misiones, pistas, aliento + mentiras).
- Ascensor entre sectores (animación + sfx).
- `src/save.js`: localStorage (sector actual, vidas, récord).
- Vidas: muerte = -1 vida y reinicio de sector; +1 vida al completar sector (tope 5).
- Commit: `M8: terminal MORIS-9 typewriter + ascensor + guardado + vidas`

### M9 — Sectores 3-5 + jefes finales
- REACTOR (**Fundidor**: marea de lava cerrándose + ráfagas dirigidas).
- CRIPTA (**Confesor**: teletransportes telegrafados + orbes homing).
- NÚCLEO (**MORIS-9**: 3 fases con protocolos telegrafados; giro narrativo: la IA es la jefa final).
- Commit: `M9: sectores 3-5 + jefes Fundidor, Confesor y MORIS-9 final`

### M10 — Pulido + pase completo
- Scanlines CSS, killfeed, pantalla de pausa, título, game over, victoria con score.
- Balanceo: que se pueda pasar sin frustración (numeros de vida/damage).
- Pase final por los 5 sectores, verificación completa, README con instrucciones.
- Commit final: `M10: pulido, pantallas, killfeed, pase completo por los 5 sectores`

## Reglas
- Un milestone a la vez; verificar que lo anterior sigue cargando antes de cada commit.
- Si algo se traba: commit `WIP M<n>` y seguir.
- Si se acaba el tiempo: commit + `ESTADO.md` con milestone actual y pendientes.
