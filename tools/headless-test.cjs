// Verificación runtime en navegador headless (puppeteer).
// Sirve el juego con python3 -m http.server, lo carga en Chrome headless y
// captura TODOS los errores de consola y pageerror mientras avanza el flujo.
// Uso:  node tools/headless-test.cjs
const { spawn } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

// puppeteer vive fuera del repo (scratch); probamos varias rutas
let puppeteer;
try {
  puppeteer = require('puppeteer');
} catch (e) {
  const candidates = [
    process.env.MORIS_PUPPETEER_DIR,
    '/home/alemanco/.hermes/cache/scratch/opencode/moris-test',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      puppeteer = require(path.join(c, 'node_modules', 'puppeteer'));
      break;
    } catch (e2) { /* seguir probando */ }
  }
}
if (!puppeteer) {
  console.error('No encuentro puppeteer. Instalalo en un dir scratch y usalo con MORIS_PUPPETEER_DIR=/ruta');
  process.exit(2);
}

const PORT = 8791;
const errors = [];
const warnings = [];

async function main() {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 700));

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 540 });

  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
    else if (m.type() === 'warning') warnings.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', (r) => errors.push('REQFAIL: ' + r.url() + ' ' + (r.failure() || {}).errorText));

  try {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0', timeout: 20000 });
    await page.waitForSelector('#overlay:not([hidden])', { timeout: 10000 });
    const hasTitle = await page.$eval('#overlay', (el) => el.textContent.includes('MORIS // ARENA'));
    console.log('  [1] titulo visible:', hasTitle);
    if (!hasTitle) errors.push('TITULO: overlay sin título');

    const hook = await page.evaluate(() => typeof window.__MORIS !== 'undefined');
    console.log('  [2] main.js arrancó (hook):', hook);
    if (!hook) errors.push('HOOK: __MORIS ausente');

    // empezar campaña → terminal intro
    await page.click('#overlay .ov-btn[data-act="new"]');
    await page.waitForSelector('#terminal:not([hidden])', { timeout: 5000 });
    console.log('  [3] terminal intro visible');
    await new Promise((r) => setTimeout(r, 1500));
    await page.click('#terminal'); // salta el typewriter
    await new Promise((r) => setTimeout(r, 300));
    await page.click('#terminal'); // confirma
    await new Promise((r) => setTimeout(r, 2500));

    const st1 = await page.evaluate(() => {
      const g = window.__MORIS.game;
      return { state: g.state, sector: g.sector, phase: g.phase, enemies: window.__MORIS.enemySys.aliveCount() };
    });
    console.log('  [4] estado tras empezar:', JSON.stringify(st1));
    if (st1.state !== 'play') errors.push('FLUJO: estado ' + st1.state + ' esperado play');

    // simular jugada: disparar, recargar, cambiar de arma, saltar, mover
    await page.mouse.move(480, 270);
    await page.mouse.click(480, 270);
    await page.keyboard.press('KeyR');
    await page.keyboard.press('Digit3'); // MORIS-12
    await page.mouse.click(480, 270);
    await page.keyboard.press('Digit0'); // COMPILADOR (cambio de arma extremo)
    await page.keyboard.press('Digit1');
    await page.mouse.down();
    await new Promise((r) => setTimeout(r, 500));
    await page.mouse.up();
    await page.keyboard.press('Space');
    await page.keyboard.down('KeyW');
    await new Promise((r) => setTimeout(r, 400));
    await page.keyboard.up('KeyW');
    await new Promise((r) => setTimeout(r, 2000));

    const st2 = await page.evaluate(() => {
      const w = window.__MORIS.weapons;
      const p = window.__MORIS.player;
      return { state: window.__MORIS.game.state, cur: w.current, mag: w.slot.mag, hp: Math.round(p.health), pos: [p.pos.x.toFixed(1), p.pos.z.toFixed(1)] };
    });
    console.log('  [5] tras disparar/mover:', JSON.stringify(st2));
    if (st2.state !== 'play') errors.push('FLUJO: estado ' + st2.state + ' tras jugada');

    // oleada + kills forzados (prueba pipeline muerte/drop/score/killfeed)
    await page.evaluate(() => {
      const M = window.__MORIS;
      M.enemySys.spawnWave(['dron', 'sprinter', 'tanque'], M.player, M.game.sector);
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.evaluate(() => {
      const M = window.__MORIS;
      for (const e of M.enemySys.enemies.slice()) e.damage(9999);
    });
    await new Promise((r) => setTimeout(r, 1500));
    const st3 = await page.evaluate(() => ({ score: window.__MORIS.game.score, alive: window.__MORIS.enemySys.aliveCount() }));
    console.log('  [6] kills forzados:', JSON.stringify(st3));
    if (st3.score <= 0) errors.push('SCORE: no sumó puntos con kills');

    // jefe: spawn + muerte → ascensor → terminal → siguiente sector
    await page.evaluate(() => {
      const M = window.__MORIS;
      M.bossSys.spawnBoss('criopylot', { x: 0, z: -9 }, M.game.sector);
      M.bossSys.damageBoss(99999);
    });
    await new Promise((r) => setTimeout(r, 5000));
    const st4 = await page.evaluate(() => ({ state: window.__MORIS.game.state, sector: window.__MORIS.game.sector, phase: window.__MORIS.game.phase }));
    console.log('  [7] tras jefe:', JSON.stringify(st4));
    const termVisible = await page.$eval('#terminal', (el) => !el.hidden).catch(() => false);
    if (termVisible) {
      await page.click('#terminal'); // salta el typewriter
      await new Promise((r) => setTimeout(r, 400));
      await page.click('#terminal'); // confirma
      await new Promise((r) => setTimeout(r, 1200));
      const st5 = await page.evaluate(() => ({ state: window.__MORIS.game.state, sector: window.__MORIS.game.sector, phase: window.__MORIS.game.phase }));
      console.log('  [8] tras terminal ascensor:', JSON.stringify(st5));
      if (st5.sector !== 1) errors.push('SECTOR: esperado 1, got ' + st5.sector);
    } else {
      errors.push('ASCENSOR: terminal no apareció tras el jefe (state=' + st4.state + ' phase=' + st4.phase + ')');
    }

    // [9] pase completo: fuerza a los jefes de los sectores 2-5 y pasa cada ascensor
    const bossKeys = ['padre', 'fundidor', 'confesor', 'moris9'];
    for (let i = 1; i <= 4; i++) {
      await page.waitForFunction((sec) => {
        const g = window.__MORIS.game;
        return g.state === 'play' && g.sector === sec;
      }, { timeout: 15000 }, i);
      await page.evaluate((key, sec) => {
        const M = window.__MORIS;
        M.bossSys.spawnBoss(key, { x: 0, z: -9 }, sec);
        M.bossSys.damageBoss(99999);
      }, bossKeys[i - 1], i);
      await page.waitForSelector('#terminal:not([hidden])', { timeout: 15000 });
      await page.click('#terminal'); // salta el typewriter
      await new Promise((r) => setTimeout(r, 400));
      await page.click('#terminal'); // confirma
      if (i < 4) {
        await page.waitForFunction((sec) => {
          const g = window.__MORIS.game;
          return g.state === 'play' && g.sector === sec;
        }, { timeout: 15000 }, i + 1);
        console.log(`  [9.${i}] jefe ${bossKeys[i - 1]} caído → sector ${i + 1} ok`);
      } else {
        await page.waitForFunction(() => {
          const g = window.__MORIS.game;
          return g.state === 'title' && document.getElementById('overlay').textContent.includes('MISIÓN CUMPLIDA');
        }, { timeout: 15000 });
        console.log('  [9.4] jefe moris9 caído → pantalla de VICTORIA ok');
      }
    }

    // dejar correr un rato para detectar errores de loop
    await new Promise((r) => setTimeout(r, 3000));
  } catch (e) {
    errors.push('TEST: ' + e.message);
  }

  await browser.close();
  server.kill('SIGKILL');

  console.log('---');
  if (warnings.length) console.log('  warnings:', warnings.length, '(los primeros ' + Math.min(3, warnings.length) + '):', warnings.slice(0, 3).join(' | '));
  if (errors.length) {
    console.log('❌ ERRORES:');
    for (const e of errors) console.log('   -', e);
    process.exit(1);
  }
  console.log('✅ runtime limpio: cero errores de consola, pageerror ni requestfailed');
  process.exit(0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
