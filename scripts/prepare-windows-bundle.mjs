import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tauriDir = path.join(repoRoot, 'platforms', 'zy-crak-launcher-tauri', 'src-tauri');
const resourceDir = path.join(tauriDir, 'resources');
const distDir = path.join(repoRoot, 'dist');
const nodeExe = process.env.ZY_CRAK_NODE_EXE || process.execPath;

function fail(message) {
  console.error(`[ZY CRAK BUNDLE] ERROR: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(nodeExe)) fail(`No se encontró el runtime Node.js: ${nodeExe}`);
if (!fs.existsSync(distDir) || !fs.existsSync(path.join(distDir, 'index.html'))) {
  fail('No existe dist/index.html. Ejecuta primero el build de Vite.');
}

const nodeVersion = process.env.ZY_CRAK_NODE_VERSION || process.versions.node;
const nodeMajor = Number(nodeVersion.split('.')[0]);
if (!Number.isFinite(nodeMajor) || nodeMajor < 22) {
  fail(`Se necesita Node.js 22 o superior para node:sqlite. Versión detectada: ${nodeVersion}`);
}

fs.rmSync(resourceDir, { recursive: true, force: true });
fs.mkdirSync(path.join(resourceDir, 'dist'), { recursive: true });

await build({
  entryPoints: [path.join(repoRoot, 'server.ts')],
  outfile: path.join(resourceDir, 'server.cjs'),
  bundle: true,
  packages: 'bundle',
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['vite'],
  sourcemap: false,
  legalComments: 'eof',
  logLevel: 'info',
});

fs.copyFileSync(nodeExe, path.join(resourceDir, 'node.exe'));
fs.cpSync(distDir, path.join(resourceDir, 'dist'), { recursive: true });

const nodeDirectory = path.dirname(nodeExe);
for (const candidate of [
  path.join(nodeDirectory, 'LICENSE'),
  path.join(path.dirname(nodeDirectory), 'LICENSE'),
  path.join(path.dirname(nodeDirectory), 'license.txt'),
]) {
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    fs.copyFileSync(candidate, path.join(resourceDir, 'NODE-LICENSE.txt'));
    break;
  }
}

console.log('[ZY CRAK BUNDLE] Servidor Node.js empaquetado correctamente.');
console.log(`[ZY CRAK BUNDLE] Runtime: Node.js ${nodeVersion}`);
console.log(`[ZY CRAK BUNDLE] Recursos: ${resourceDir}`);
