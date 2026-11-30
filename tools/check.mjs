#!/usr/bin/env node
// Verificación de MORIS // ARENA:
//  1) sintaxis ESM de cada módulo src/*.js (node --check sobre copia .mjs)
//  2) grafo de imports: que cada import relativo resuelva a un archivo existente
//  3) servidor: python3 -m http.server + curl 200 a index.html y a todos los módulos
import { execSync, spawn } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, copyFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src');
const tmp = '/tmp/moris-check';
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

let failures = 0;
const fail = (msg) => { failures++; console.error('  FAIL:', msg); };
const ok = (msg) => console.log('  ok:', msg);

// ---- 1) sintaxis ----
console.log('[1/4] sintaxis ESM');
const files = readdirSync(SRC).filter((f) => f.endsWith('.js'));
for (const f of files) {
  const m = path.join(tmp, f.replace(/\.js$/, '.mjs'));
  copyFileSync(path.join(SRC, f), m);
  try {
    execSync(`node --check "${m}"`, { stdio: 'pipe' });
    ok(f);
  } catch (e) {
    fail(`${f}: ${e.stderr ? e.stderr.toString().trim().split('\n').slice(0, 4).join(' | ') : e.message}`);
  }
}

// ---- 2) grafo de imports ----
console.log('[2/4] grafo de imports');
const importRe = /(?:import|export)\s*(?:[\s\S]*?from\s*)?['"]([^'"]+)['"]/g;
for (const f of files) {
  const text = readFileSync(path.join(SRC, f), 'utf8');
  let m;
  importRe.lastIndex = 0;
  while ((m = importRe.exec(text)) !== null) {
    const spec = m[1];
    // import map: 'three' y 'three/addons/' resuelven a vendor/
    if (spec === 'three') {
      if (!existsSync(path.join(ROOT, 'vendor/three.module.min.js'))) fail(`${f}: falta vendor/three.module.min.js`);
      continue;
    }
    if (spec.startsWith('three/addons/')) {
      const target = path.join(ROOT, 'vendor/examples/jsm/', spec.slice('three/addons/'.length));
      if (!existsSync(target)) fail(`${f}: import no resuelve vía import map: ${spec}`);
      continue;
    }
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const target = path.resolve(path.join(SRC, spec));
      if (!existsSync(target)) fail(`${f}: import no resuelve: ${spec}`);
    } else {
      fail(`${f}: import inesperado: ${spec}`);
    }
  }
}
ok('imports resueltos');

// index.html: main.js y vendor referenciados existen
const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const ref of ['src/main.js', 'vendor/three.module.min.js']) {
  if (html.includes(ref) && !existsSync(path.join(ROOT, ref))) fail(`index.html referencia inexistente: ${ref}`);
}
ok('index.html');

// ---- 3) servidor + curl ----
console.log('[3/4] python3 -m http.server + curl');
const port = 8123 + Math.floor(Math.random() * 500);
const py = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOut = '';
py.stdout.on('data', (d) => (serverOut += d));
py.stderr.on('data', (d) => (serverOut += d));
await new Promise((r) => setTimeout(r, 700));

const targets = ['index.html', ...files.map((f) => `src/${f}`)];
let httpOk = true;
for (const t of targets) {
  const url = `http://127.0.0.1:${port}/${t}`;
  try {
    const code = execSync(`curl -s -o /dev/null -w '%{http_code}' "${url}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
    if (code !== '200') { fail(`HTTP ${code}: ${url}`); httpOk = false; }
  } catch (e) {
    fail(`curl falló: ${url}: ${e.message}`);
    httpOk = false;
  }
}
if (httpOk) ok(`${targets.length} archivos devuelven 200`);
py.kill('SIGKILL');

// ---- 4) smoke runtime: three + addons importan de verdad en Node ----
console.log('[4/4] smoke runtime (imports reales en Node)');
const smoke = '/tmp/moris-smoke';
rmSync(smoke, { recursive: true, force: true });
mkdirSync(path.join(smoke, 'node_modules/three'), { recursive: true });
execSync(`cp -r "${ROOT}/vendor" "${smoke}/vendor"`);
execSync(`cp "${ROOT}/vendor/three.module.min.js" "${smoke}/node_modules/three/three.module.min.js"`);
writeFileSync(
  path.join(smoke, 'node_modules/three/package.json'),
  JSON.stringify({ name: 'three', version: '0.160.0', type: 'module', main: 'three.module.min.js' }),
);
const pureMods = files.filter((f) => ['config.js', 'save.js', 'story.js'].includes(f));
if (pureMods.length) execSync(`mkdir -p "${smoke}/src" && cp ${pureMods.map((f) => `"${SRC}/${f}"`).join(' ')} "${smoke}/src/"`);
writeFileSync(
  path.join(smoke, 'shim.mjs'),
  `globalThis.localStorage = { _d: {}, getItem(k){ return this._d[k] ?? null; }, setItem(k, v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; } };\nexport {};\n`,
);
writeFileSync(
  path.join(smoke, 'smoke.mjs'),
  `import './shim.mjs';
import * as THREE from 'three';
if (!THREE.WebGLRenderer || !THREE.REVISION) throw new Error('three incompleto');
const mods = [
  './vendor/examples/jsm/postprocessing/EffectComposer.js',
  './vendor/examples/jsm/postprocessing/RenderPass.js',
  './vendor/examples/jsm/postprocessing/UnrealBloomPass.js',
  './vendor/examples/jsm/postprocessing/OutputPass.js',
  ${pureMods.map((f) => `'./src/${f}'`).join(',\n  ')},
];
for (const m of mods) {
  const mod = await import(m);
  if (!Object.keys(mod).length) throw new Error('sin exports: ' + m);
}
console.log('three r' + THREE.REVISION + ' + addons + modulos puros ok');
`,
);
try {
  const out = execSync(`node smoke.mjs`, { cwd: smoke, encoding: 'utf8' });
  ok(out.trim());
} catch (e) {
  fail(`smoke runtime: ${e.stderr ? e.stderr.toString().trim().split('\n').slice(0, 6).join(' | ') : e.message}`);
}

if (failures) {
  console.error(`\n❌ ${failures} fallos`);
  process.exit(1);
}
console.log('\n✅ todo verde');
