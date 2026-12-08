import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resourceDir = path.join(repoRoot, 'platforms', 'zy-crak-launcher-tauri', 'src-tauri', 'resources');
const nodeExe = path.join(resourceDir, 'node.exe');
const serverScriptPath = path.join(resourceDir, 'server.cjs');
const serverScript = './server.cjs';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-crak-server-ci-'));
const port = 32173;

for (const file of [nodeExe, serverScriptPath, path.join(resourceDir, 'dist', 'index.html')]) {
  if (!fs.existsSync(file)) throw new Error(`Falta un recurso obligatorio del servidor: ${file}`);
}

const child = spawn(nodeExe, [serverScript], {
  cwd: resourceDir,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    ZY_CRAK_DATA_DIR: dataDir,
    ZY_CRAK_ADMIN_PASSCODE: '',
  },
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let output = '';
child.stdout.on('data', (chunk) => { output += chunk.toString(); });
child.stderr.on('data', (chunk) => { output += chunk.toString(); });

try {
  let health = null;
  let bootstrap = null;
  const deadline = Date.now() + 20000;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`El servidor empaquetado terminó con código ${child.exitCode}.\n${output}`);
    }

    try {
      const healthResponse = await fetch(`http://127.0.0.1:${port}/api/health`, {
        signal: AbortSignal.timeout(1500),
      });
      if (healthResponse.ok) health = await healthResponse.json();

      const bootstrapResponse = await fetch(`http://127.0.0.1:${port}/api/auth/bootstrap-status`, {
        signal: AbortSignal.timeout(1500),
      });
      if (bootstrapResponse.ok) bootstrap = await bootstrapResponse.json();
      if (health && bootstrap) break;
    } catch {
      // The server may still be creating the SQLite database and listening.
    }

    await delay(300);
  }

  if (!health || health.status !== 'ok' || health.service !== 'ZY CRAK SERVER') {
    throw new Error(`El endpoint /api/health no respondió correctamente.\n${output}`);
  }
  if (!bootstrap || bootstrap.adminClaimed !== false || bootstrap.envPasscodeConfigured !== false) {
    throw new Error(`El endpoint de primer administrador devolvió un estado inesperado.\n${JSON.stringify(bootstrap)}\n${output}`);
  }

  console.log('[ZY CRAK SERVER TEST] OK: servidor integrado iniciado, SQLite inicializada y bootstrap-status disponible.');
} finally {
  child.kill();
  await Promise.race([new Promise((resolve) => child.once('exit', resolve)), delay(5000)]);
  fs.rmSync(dataDir, { recursive: true, force: true });
}
