import assert from 'node:assert/strict';

const BASE_URL = process.env.ZY_CRAK_TEST_URL || 'http://127.0.0.1:3000';
const CONCURRENT_USERS = 200;

async function simulateUserSession(index: number): Promise<{ ok: boolean; latencyMs: number }> {
  const start = performance.now();
  const [healthRes, gamesRes, roomsRes, ranksRes] = await Promise.all([
    fetch(`${BASE_URL}/api/health`),
    fetch(`${BASE_URL}/api/store/games`),
    fetch(`${BASE_URL}/api/multiplayer/rooms`),
    fetch(`${BASE_URL}/api/ranks`),
  ]);

  const ok = healthRes.ok && gamesRes.ok && roomsRes.ok && ranksRes.ok;
  if (!ok) {
    throw new Error(`Usuario simulado #${index} falló con status HTTP no-200`);
  }
  await Promise.all([healthRes.json(), gamesRes.json(), roomsRes.json(), ranksRes.json()]);
  return { ok: true, latencyMs: performance.now() - start };
}

async function runLoadTest() {
  console.log(`[ZY CRAK API SMOKE] Iniciando ${CONCURRENT_USERS} clientes virtuales de solo lectura contra ${BASE_URL}...`);
  console.log('[ZY CRAK API SMOKE] Esta prueba NO valida sesiones autenticadas, WebSockets, escrituras, descargas, streaming ni capacidad real de 200 usuarios.');
  const t0 = performance.now();
  const results = await Promise.all(
    Array.from({ length: CONCURRENT_USERS }, (_, idx) => simulateUserSession(idx + 1))
  );
  const elapsedMs = performance.now() - t0;
  const maxLatency = Math.max(...results.map((r) => r.latencyMs));
  const avgLatency = results.reduce((sum, r) => sum + r.latencyMs, 0) / results.length;

  assert.equal(results.length, CONCURRENT_USERS);
  assert.ok(results.every((r) => r.ok));
  console.log(
    `[ZY CRAK API SMOKE] ÉXITO: ${results.length}/${CONCURRENT_USERS} sesiones completadas en ${elapsedMs.toFixed(1)} ms (latencia promedio ${avgLatency.toFixed(1)} ms, máxima ${maxLatency.toFixed(1)} ms).`
  );
}

runLoadTest().catch((err) => {
  console.error('[ZY CRAK API SMOKE] ERROR:', err);
  process.exit(1);
});
