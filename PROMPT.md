# MORIS ARENA — brief corto para replicar (versión "vaga")

> Este es el brief del juego que tenés que construir. Nada más hace falta.

---

Construí **MORIS // ARENA**, un FPS boomer-shooter por niveles que corre 100% en el navegador.

## Restricciones duras (no negociables)
- **Solo HTML + JS + three.js.** Módulos ES sin bundler ni build step: tiene que andar con `python3 -m http.server` desde la carpeta. Three.js vendorizado local (decime qué archivos copiar del paquete npm `three`); cero CDN en runtime.
- **Cero assets binarios.** Ningún PNG, modelo 3D, fuente ni audio: **todo el arte y el sonido se generan proceduralmente en código** (pixel art dibujado con `fillRect` en canvas, geometría con primitivas de three.js, SFX sintetizados con WebAudio). Si necesitás un asset, dibujalo o sintetizalo con código.
- Todo el texto del juego en **español rioplatense**, tono directo y con humor seco.

## Estética (criterio general, después inventás vos)
Look Doom/Boltgun: resolución interna baja (~270px) estirada con pixelación nearest, niebla por bandas de profundidad, bloom sobre colores neón (cián/magenta/naranja sobre base oscura), enemigos como billboards de pixel art, arma en primera persona dibujada en canvas, scanlines sutiles. Toggle T = retro on/off.

## Estructura
- Campaña de **5 sectores** con un ascensor entre ellos: CRIOPODS → INVERNADERO → REACTOR → CRIPTA → NÚCLEO. Arena cerrada estilo arcade, oleadas de enemigos por sector y un **jefe al final de cada uno**.
- La historia la cuenta **MORIS-9**, la IA central de la Estación Córdoba-7, a través de una pantalla de terminal verde fósforo con efecto typewriter entre niveles: te da misiones, pistas mecánicas y aliento moral, pero **no es confiable** (el guion lo inventás vos siguiendo ese tono).
- Loop simple: spawn → oleadas → jefe → terminal → siguiente sector. Muerte = pierde una vida, reinicia el sector. Guardado en localStorage.

## Arsenal (elegí comportamiento razonable, la gracia es que se sienta distinto cada uno)
PUÑOS · VECINAL (pistola) · MORIS-12 (shotgun) · AMETRALLADORA · ASADOR (quemador) · KIRA (rápida/perforante) · MATE (proyectil rebotante, obvio) · CHANGÓ (explosivo) · RIEL (railgun: mantener cargado, soltar para disparar) · COMPILADOR (BFG, la más bestia). Munición limitada por tipo, recarga con R.

## Enemigos (billboards pixel art, conductas simples y legibles)
Drones, sprinters rápidos, brutales tanques, enemigos que dejan zonas de daño, proyectiles, y bichos que hay que esquivar en círculo. En cada sector aparece una variante más dura y el jefe tiene 1 mecánica clara (telegrafiada). Cantidad y números a tu criterio: lo importante es que se pueda **pasar** sin frustración.

## Controles
WASD + mouse (pointer lock), ESPACIO saltar, R recargar, 1-0/rueda cambiar arma, ESC pausa. Si agregás gamepad o touch, bien, pero lo mínimo jugable es teclado+mouse.

## Criterio de éxito
Alguien que nunca vio el original lo sirve con `python3 -m http.server`, juega 5 minutos y dice "esto es un boomer-shooter retro con estilo". Que ande de punta a punta (los 5 sectores y los jefes) vale más que cualquier detalle gráfico.
