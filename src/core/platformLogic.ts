import crypto from 'node:crypto';
import type { GameManifestFile, TournamentMatch } from './types';

/**
 * Calcula el hash SHA-256 hexadecimal en minúsculas de un Buffer o cadena UTF-8.
 */
export function computeSha256(input: Buffer | string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Verifica que un archivo descargado coincida exactamente con el SHA-256 del manifiesto oficial.
 */
export function verifyFileIntegrity(payload: Buffer | string, expectedSha256: string): {
  valid: boolean;
  actualSha256: string;
} {
  const actualSha256 = computeSha256(payload);
  const valid = actualSha256.toLowerCase() === expectedSha256.trim().toLowerCase();
  return { valid, actualSha256 };
}

/**
 * Calcula qué archivos requieren descarga diferencial comparando el manifiesto del servidor
 * contra los hashes locales instalados en el cliente Windows/Android.
 */
export function computeDifferentialDelta(
  remoteFiles: GameManifestFile[],
  localHashes: Record<string, string>
): {
  filesToDownload: GameManifestFile[];
  unchangedFiles: GameManifestFile[];
  bytesToTransfer: number;
} {
  const filesToDownload: GameManifestFile[] = [];
  const unchangedFiles: GameManifestFile[] = [];
  let bytesToTransfer = 0;

  for (const remote of remoteFiles) {
    const localHash = localHashes[remote.relativePath];
    if (localHash && localHash.toLowerCase() === remote.sha256.toLowerCase()) {
      unchangedFiles.push(remote);
    } else {
      filesToDownload.push(remote);
      bytesToTransfer += remote.sizeBytes;
    }
  }

  return { filesToDownload, unchangedFiles, bytesToTransfer };
}

/**
 * Ordena una cola de descargas por prioridad descendente (10 = máxima) y progreso parcial.
 */
export function sortDownloadQueue<T extends { priority: number; status: string; bytesDownloaded: number }>(
  queue: T[]
): T[] {
  const statusWeight = (status: string): number => {
    if (status === 'downloading') return 3;
    if (status === 'verifying') return 2;
    if (status === 'queued') return 1;
    return 0;
  };
  return [...queue].sort((a, b) => {
    const wDiff = statusWeight(b.status) - statusWeight(a.status);
    if (wDiff !== 0) return wDiff;
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.bytesDownloaded - a.bytesDownloaded;
  });
}

/**
 * Calcula el intervalo de espera (en ms) por bloque para respetar el límite de velocidad (KB/s).
 */
export function calculateChunkDelayMs(chunkBytes: number, speedLimitKbps: number): number {
  if (speedLimitKbps <= 0) return 0;
  const bytesPerSecond = speedLimitKbps * 1024;
  return Math.max(0, Math.round((chunkBytes / bytesPerSecond) * 1000));
}

/**
 * Calcula el nuevo rating ELO para ZY CRAK RANK y valida integridad contra manipulación.
 */
export function calculateEloUpdate(params: {
  winnerElo: number;
  loserElo: number;
  winnerScore: number;
  loserScore: number;
  winnerId: string;
  loserId: string;
  kFactor?: number;
}): {
  newWinnerElo: number;
  newLoserElo: number;
  deltaWinner: number;
  deltaLoser: number;
  winnerTier: string;
} {
  const { winnerElo, loserElo, winnerScore, loserScore, winnerId, loserId, kFactor = 32 } = params;
  if (!winnerId || !loserId || winnerId === loserId) {
    throw new Error('Resultado inválido: el ganador y el perdedor deben ser jugadores distintos.');
  }
  if (winnerScore < 0 || loserScore < 0 || winnerScore <= loserScore) {
    throw new Error('Marcador inconsistente: la puntuación del ganador debe superar a la del perdedor.');
  }

  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
  const deltaWinner = Math.max(1, Math.round(kFactor * (1 - expectedWinner)));
  const deltaLoser = -deltaWinner;
  const newWinnerElo = Math.max(100, winnerElo + deltaWinner);
  const newLoserElo = Math.max(100, loserElo + deltaLoser);

  return {
    newWinnerElo,
    newLoserElo,
    deltaWinner,
    deltaLoser,
    winnerTier: getRankTierFromElo(newWinnerElo),
  };
}

export function getRankTierFromElo(elo: number): string {
  if (elo >= 2000) return 'Leyenda CRAK';
  if (elo >= 1700) return 'Maestro LAN';
  if (elo >= 1450) return 'Élite Neón';
  if (elo >= 1250) return 'Competidor';
  return 'Contendiente';
}

/**
 * Genera cruces iniciales de eliminación directa para ZY CRAK LEAGUE.
 */
export function generateEliminationBracket(participants: string[]): TournamentMatch[] {
  if (participants.length < 2) {
    return [];
  }
  const matches: TournamentMatch[] = [];
  for (let i = 0; i < participants.length; i += 2) {
    const playerA = participants[i] ?? null;
    const playerB = participants[i + 1] ?? null;
    matches.push({
      id: `r1-m${Math.floor(i / 2) + 1}`,
      round: 1,
      playerA,
      playerB,
      winner: playerB === null ? playerA : null,
      scoreA: 0,
      scoreB: 0,
    });
  }
  return matches;
}

/**
 * Sanitiza argumentos de lanzamiento y rutas de instalación para adaptadores Windows/Tauri
 * evitando inyección de comandos o escape de directorio.
 */
export function sanitizeLaunchConfiguration(installPath: string, customArgs: string): {
  safeInstallPath: string;
  safeArgs: string[];
} {
  const normalizedPath = installPath.trim();
  if (!normalizedPath || normalizedPath.includes('..') || /[;&|`$<>]/.test(normalizedPath)) {
    throw new Error('Ruta de instalación bloqueada por política de seguridad ZY CRAK.');
  }

  const forbiddenArgPattern = /[;&|`$<>\n\r]/;
  if (forbiddenArgPattern.test(customArgs)) {
    throw new Error('Argumentos de lanzamiento contienen caracteres de shell no permitidos.');
  }

  const safeArgs = customArgs
    .trim()
    .split(/\s+/)
    .filter((arg) => arg.length > 0 && /^[-a-zA-Z0-9_.:=+/,]+$/.test(arg));

  return {
    safeInstallPath: normalizedPath,
    safeArgs,
  };
}

/**
 * Valida que una dirección IP pertenezca a una subred LAN privada RFC 1918 / loopback local.
 */
export function isPrivateLanAddress(ip: string): boolean {
  const trimmed = ip.trim();
  if (trimmed === '127.0.0.1' || trimmed === 'localhost') return true;
  const parts = trimmed.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}
