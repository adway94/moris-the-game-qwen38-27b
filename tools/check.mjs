#!/usr/bin/env node
// Verificación de MORIS // ARENA:
//  1) sintaxis ESM de cada módulo src/*.js (node --check sobre copia .mjs)
//  2) grafo de imports: que cada import relativo resuelva a un archivo existente
//  3) servidor: python3 -m http.server + curl 200 a index.html y a todos los módulos
import { execSync, spawn } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, copyFileSync, rmSync, mkdirSync } from 'node:fs';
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
console.log('[1/3] sintaxis ESM');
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
console.log('[2/3] grafo de imports');
const importRe = /(?:import|export)\s*(?:[\s\S]*?from\s*)?['"]([^'"]+)['"]/g;
const bareOk = new Set(['three', 'three/addons/']);
for (const f of files) {
  const text = readFileSync(path.join(SRC, f), 'utf8');
  let m;
  importRe.lastIndex = 0;
  while ((m = importRe.exec(text)) !== null) {
    const spec = m[1];
    if (bareOk.has(spec) || spec.startsWith('three')) continue;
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
console.log('[3/3] python3 -m http.server + curl');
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
try {
  const out = execSync(
    `curl -s -o /dev/null -w '%{http_code} %{url_effective}\\n' ` + targets.map((t) => `"http://127.0.0.1:${port}/${t}"`).join(' '),
    { encoding: 'utf8' },
  );
  for (const line of out.trim().split('\n')) {
    const [code] = line.split(' ');
    if (code !== '200') { fail(`HTTP ${code}: ${line}`); httpOk = false; }
  }
  if (httpOk) ok(`${targets.length} archivos devuelven 200`);
} catch (e) {
  fail(`curl falló: ${e.message}\n${serverOut}`);
}
py.kill('SIGKILL');

if (failures) {
  console.error(`\n❌ ${failures} fallos`);
  process.exit(1);
}
console.log('\n✅ todo verde');
