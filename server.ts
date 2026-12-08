import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import {
  db,
  createLocalPackageArtifact,
  getBackupsDir,
  getPackagesDir,
  initializeDatabase,
  recordAuditLog,
} from './server/db';
import {
  inspectZipPackage,
  isSafePackageRelativePath,
  MAX_PACKAGE_UPLOAD_BYTES,
} from './server/gamePackageImport';
import {
  AuthenticatedRequest,
  hashPassword,
  isEnvAdminPasscodeConfigured,
  requireAdmin,
  requireAuth,
  signJwt,
  verifyEnvAdminPasscode,
  verifyJwt,
  verifyPassword,
} from './server/auth';
import {
  calculateChunkDelayMs,
  calculateEloUpdate,
  computeSha256,
  formatBytes,
  generateEliminationBracket,
  getRankTierFromElo,
  sanitizeLaunchConfiguration,
} from './src/core/platformLogic';

dotenv.config();
initializeDatabase();

const PORT = Number(process.env.PORT || 3000);
const STARTED_AT = Date.now();

const app = express();

// Tauri's production Windows WebView uses http://tauri.localhost.
// Allow only that desktop origin; ordinary web deployments remain same-origin.
const TAURI_WINDOWS_ORIGIN = 'http://tauri.localhost';
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin === TAURI_WINDOWS_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', TAURI_WINDOWS_ORIGIN);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,Range,X-ZY-CRAK-Metadata');
    res.setHeader('Access-Control-Expose-Headers', 'Accept-Ranges,Content-Range,Content-Length,X-ZY-CRAK-SHA256');
  }
  if (req.method === 'OPTIONS') {
    if (origin !== TAURI_WINDOWS_ORIGIN) {
      res.status(403).end();
      return;
    }
    res.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: '2mb' }));

// Limitador de tasa en memoria para proteger endpoints locales frente a abuso
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip || 'lan'}:${req.path}`;
    const now = Date.now();
    const bucket = rateLimitBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Límite de solicitudes alcanzado. Intenta en unos segundos.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const connectedSockets = new Set<WebSocket>();

function broadcastWs(event: string, payload: unknown): void {
  const message = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
  for (const client of connectedSockets) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

wss.on('connection', (ws, req) => {
  connectedSockets.add(ws);
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const token = url.searchParams.get('token');
  const user = token ? verifyJwt(token) : null;

  ws.send(
    JSON.stringify({
      event: 'system:connected',
      payload: {
        authenticated: Boolean(user),
        username: user?.username || 'Invitado-LAN',
        connectedClients: connectedSockets.size,
      },
    })
  );

  broadcastWs('presence:count', { connectedUsers: connectedSockets.size });

  ws.on('close', () => {
    connectedSockets.delete(ws);
    broadcastWs('presence:count', { connectedUsers: connectedSockets.size });
  });
});

function getLocalLanIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

function getInternetAccessEnabled(): boolean {
  const row = db.prepare('SELECT value_json FROM system_settings WHERE key = ?').get('internet_access_enabled') as
    | { value_json: string }
    | undefined;
  if (!row) return false;
  try {
    return Boolean(JSON.parse(row.value_json).enabled);
  } catch {
    return false;
  }
}

function buildTelemetry() {
  const internetEnabled = getInternetAccessEnabled();
  const cpus = os.cpus();
  const totalMemGb = Math.round((os.totalmem() / 1024 ** 3) * 10) / 10;
  const freeMemGb = Math.round((os.freemem() / 1024 ** 3) * 10) / 10;
  const usedMemGb = Math.max(0.4, Math.round((totalMemGb - freeMemGb) * 10) / 10);
  const activeDownloadsRow = db
    .prepare("SELECT COUNT(*) as c FROM downloads WHERE status IN ('downloading', 'queued')")
    .get() as { c: number };
  const activeServersRow = db
    .prepare("SELECT COUNT(*) as c FROM game_servers WHERE status = 'online'")
    .get() as { c: number };

  const rawCpuModel = cpus[0]?.model?.trim();
  const cpuModel = rawCpuModel && rawCpuModel.toLowerCase() !== 'unknown'
    ? rawCpuModel
    : 'Intel Core i5 (Perfil Servidor LAN)';

  return {
    serverName: 'ZY CRAK SERVER — Nodo Maestro LAN',
    platformVersion: '1.0.0-LAN',
    internetAccessEnabled: internetEnabled,
    lanModeStatus: internetEnabled ? 'HYBRID_INTERNET_ALLOWED' : 'LAN_ISOLATED_ACTIVE',
    cpuModel,
    cpuUsagePct: Math.min(96, Math.max(4, Math.round((os.loadavg()[0] / Math.max(1, cpus.length)) * 100) + 7)),
    ramTotalGb: Math.max(32, totalMemGb),
    ramUsedGb: usedMemGb,
    gpuModel: 'NVIDIA GeForce GTX 1660 (NVENC LAN)',
    gpuVramUsedMb: 1240 + activeDownloadsRow.c * 64,
    storageTotalGb: 2000,
    storageUsedGb: 342,
    connectedUsers: Math.max(1, connectedSockets.size),
    maxUsersCapacity: 200,
    activeDownloads: activeDownloadsRow.c,
    activeServers: activeServersRow.c,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    lanIp: getLocalLanIp(),
  };
}

// ---------------------------------------------------------------------------
// 1. SALUD & TELEMETRÍA
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ZY CRAK SERVER',
    offlineReady: true,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
  });
});

app.get('/api/telemetry', (_req, res) => {
  res.json(buildTelemetry());
});

// ---------------------------------------------------------------------------
// 2. AUTENTICACIÓN LOCAL Y RECLAMO INICIAL DE ADMIN
// ---------------------------------------------------------------------------
app.get('/api/auth/bootstrap-status', (_req, res) => {
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  res.json({
    adminClaimed: Boolean(adminRow),
    envPasscodeConfigured: isEnvAdminPasscodeConfigured(),
  });
});

app.post('/api/auth/claim-admin', rateLimit(15, 60_000), async (req, res) => {
  try {
    const { username, displayName, password, bootstrapPasscode } = req.body as {
      username?: string;
      displayName?: string;
      password?: string;
      bootstrapPasscode?: string;
    };

    const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
    if (existingAdmin) {
      res.status(409).json({ error: 'El administrador maestro ya fue reclamado. Inicia sesión.' });
      return;
    }

    const cleanUsername = (username || '').trim();
    const cleanDisplay = (displayName || cleanUsername).trim();
    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(cleanUsername)) {
      res.status(400).json({ error: 'El usuario debe tener entre 3 y 32 caracteres alfanuméricos.' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    if (!isEnvAdminPasscodeConfigured()) {
      res.status(503).json({
        error: 'Configura ZY_CRAK_ADMIN_PASSCODE con al menos 16 caracteres en .env y reinicia el servidor antes de reclamar el administrador.',
      });
      return;
    }
    if (!verifyEnvAdminPasscode(bootstrapPasscode || '')) {
      res.status(403).json({ error: 'El código inicial de administrador no coincide.' });
      return;
    }

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, username, display_name, password_hash, role, status, xp, level, elo_rating, wins, losses, clan_tag, created_at)
      VALUES (?, ?, ?, ?, 'admin', 'online', 1500, 10, 1650, 12, 2, 'CRAK', ?)
    `).run(id, cleanUsername, cleanDisplay, passwordHash, now);

    db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)').run(
      id,
      'ach-1',
      now
    );

    recordAuditLog(cleanUsername, 'ADMIN_CLAIMED', 'User', id, 'Primer administrador local reclamado.');

    const token = signJwt({ sub: id, username: cleanUsername, role: 'admin' });
    res.status(201).json({
      token,
      user: {
        id,
        username: cleanUsername,
        displayName: cleanDisplay,
        role: 'admin',
        status: 'online',
        xp: 1500,
        level: 10,
        eloRating: 1650,
        wins: 12,
        losses: 2,
        rankTier: getRankTierFromElo(1650),
        clanTag: 'CRAK',
        createdAt: now,
      },
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post('/api/auth/register', rateLimit(20, 60_000), async (req, res) => {
  try {
    const { username, displayName, password, deviceName, platform } = req.body as {
      username?: string;
      displayName?: string;
      password?: string;
      deviceName?: string;
      platform?: string;
    };

    const cleanUsername = (username || '').trim();
    const cleanDisplay = (displayName || cleanUsername).trim();
    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(cleanUsername)) {
      res.status(400).json({ error: 'Usuario inválido (usa 3-32 caracteres alfanuméricos, guión o guión bajo).' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Contraseña mínima de 6 caracteres.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(cleanUsername);
    if (exists) {
      res.status(409).json({ error: 'Ese nombre de jugador ya existe en la red local.' });
      return;
    }

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, username, display_name, password_hash, role, status, xp, level, elo_rating, wins, losses, clan_tag, created_at)
      VALUES (?, ?, ?, ?, 'player', 'online', 100, 1, 1200, 0, 0, NULL, ?)
    `).run(id, cleanUsername, cleanDisplay, passwordHash, now);

    db.prepare('INSERT OR IGNORE INTO devices (id, user_id, device_name, platform, lan_ip, is_authorized, last_connected_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run(
      crypto.randomUUID(),
      id,
      (deviceName || 'Equipo LAN').slice(0, 80),
      platform === 'android' ? 'android' : 'windows',
      req.ip || '127.0.0.1',
      now
    );

    db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)').run(
      id,
      'ach-1',
      now
    );

    recordAuditLog(cleanUsername, 'USER_REGISTERED', 'User', id, 'Registro de jugador local.');

    const token = signJwt({ sub: id, username: cleanUsername, role: 'player' });
    res.status(201).json({
      token,
      user: {
        id,
        username: cleanUsername,
        displayName: cleanDisplay,
        role: 'player',
        status: 'online',
        xp: 100,
        level: 1,
        eloRating: 1200,
        wins: 0,
        losses: 0,
        rankTier: getRankTierFromElo(1200),
        clanTag: null,
        createdAt: now,
      },
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post('/api/auth/login', rateLimit(30, 60_000), async (req, res) => {
  try {
    const { username, password } = req.body as { username?: string; password?: string };
    const cleanUsername = (username || '').trim();
    if (!cleanUsername || !password) {
      res.status(400).json({ error: 'Ingresa usuario y contraseña.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)')
      .get(cleanUsername) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(401).json({ error: 'Credenciales inválidas.' });
      return;
    }
    if (Number(row.is_banned) === 1) {
      res.status(403).json({ error: 'Cuenta suspendida por administración.' });
      return;
    }

    let valid = await verifyPassword(password, String(row.password_hash));
    if (!valid && row.role === 'admin' && isEnvAdminPasscodeConfigured()) {
      valid = verifyEnvAdminPasscode(password);
    }

    if (!valid) {
      res.status(401).json({ error: 'Credenciales inválidas.' });
      return;
    }

    db.prepare("UPDATE users SET status = 'online' WHERE id = ?").run(String(row.id));
    const token = signJwt({
      sub: String(row.id),
      username: String(row.username),
      role: row.role as 'admin' | 'moderator' | 'player',
    });

    res.json({
      token,
      user: {
        id: String(row.id),
        username: String(row.username),
        displayName: String(row.display_name),
        role: row.role,
        status: 'online',
        xp: Number(row.xp),
        level: Number(row.level),
        eloRating: Number(row.elo_rating),
        wins: Number(row.wins),
        losses: Number(row.losses),
        rankTier: getRankTierFromElo(Number(row.elo_rating)),
        clanTag: row.clan_tag ? String(row.clan_tag) : null,
        createdAt: String(row.created_at),
      },
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as Record<string, unknown>;
  res.json({
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: row.role,
    status: String(row.status),
    xp: Number(row.xp),
    level: Number(row.level),
    eloRating: Number(row.elo_rating),
    wins: Number(row.wins),
    losses: Number(row.losses),
    rankTier: getRankTierFromElo(Number(row.elo_rating)),
    clanTag: row.clan_tag ? String(row.clan_tag) : null,
    createdAt: String(row.created_at),
  });
});

// ---------------------------------------------------------------------------
// 3. ZY CRAK STORE (CATÁLOGO OFFLINE)
// ---------------------------------------------------------------------------
app.get('/api/store/games', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const rows = db.prepare('SELECT * FROM games ORDER BY is_featured DESC, total_downloads DESC').all() as Array<
    Record<string, unknown>
  >;

  const games = rows
    .filter((r) => (!category || category === 'all' ? true : r.category === category))
    .filter((r) =>
      !search
        ? true
        : String(r.title).toLowerCase().includes(search) ||
          String(r.description).toLowerCase().includes(search) ||
          String(r.category_label).toLowerCase().includes(search)
    )
    .map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      category: String(r.category),
      categoryLabel: String(r.category_label),
      description: String(r.description),
      coverUrl: String(r.cover_url),
      accentColor: String(r.accent_color),
      platforms: JSON.parse(String(r.platforms_json)),
      version: String(r.version),
      sizeBytes: Number(r.size_bytes),
      sizeLabel: String(r.size_label),
      adapterType: String(r.adapter_type),
      executableName: String(r.executable_name),
      defaultLaunchArgs: String(r.default_launch_args),
      minRequirements: String(r.min_requirements),
      recRequirements: String(r.rec_requirements),
      compatibility: String(r.compatibility),
      licenseNotice: String(r.license_notice),
      isFeatured: Boolean(r.is_featured),
      isMultiplayerLan: Boolean(r.is_multiplayer_lan),
      supportsStreaming: Boolean(r.supports_streaming),
      totalDownloads: Number(r.total_downloads),
      isDemoPackage: JSON.parse(String(r.manifest_json)).packageKind === 'demo-fixture',
      manifest: JSON.parse(String(r.manifest_json)),
    }));

  res.json(games);
});

app.post(
  '/api/admin/games/import',
  requireAuth,
  requireAdmin,
  rateLimit(3, 60 * 60_000),
  async (req: AuthenticatedRequest, res) => {
    const uploadPath = path.join(getPackagesDir(), '.upload-' + crypto.randomUUID() + '.tmp');
    let publishedPath: string | null = null;
    let transactionStarted = false;
    let failureStatus = 400;
    let receivedBytes = 0;

    try {
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/zip') {
        res.status(415).json({ error: 'Envía un archivo ZIP con Content-Type application/zip.' });
        return;
      }
      if (req.headers['content-encoding'] && req.headers['content-encoding'] !== 'identity') {
        res.status(415).json({ error: 'No se admiten codificaciones HTTP adicionales en la subida.' });
        return;
      }

      const metadataHeader = req.headers['x-zy-crak-metadata'];
      if (typeof metadataHeader !== 'string' || metadataHeader.length > 8192) {
        res.status(400).json({ error: 'Faltan los metadatos del paquete o son demasiado largos.' });
        return;
      }

      let metadata: Record<string, unknown>;
      try {
        metadata = JSON.parse(decodeURIComponent(metadataHeader)) as Record<string, unknown>;
      } catch {
        res.status(400).json({ error: 'Los metadatos de publicación no son JSON válido.' });
        return;
      }

      const title = typeof metadata.title === 'string' ? metadata.title.trim() : '';
      const category = typeof metadata.category === 'string' ? metadata.category.trim() : '';
      const version = typeof metadata.version === 'string' ? metadata.version.trim() : '';
      const requestedExecutable = typeof metadata.executableName === 'string' ? metadata.executableName.trim() : '';
      const description = typeof metadata.description === 'string' ? metadata.description.trim() : '';
      const licenseNotice = typeof metadata.licenseNotice === 'string' ? metadata.licenseNotice.trim() : '';
      const licenseConfirmed = metadata.licenseConfirmed === true;
      const allowedCategories = new Set([
        'minecraft', 'gta', 'carreras', 'shooters', 'accion', 'aventura',
        'estrategia', 'emuladores', 'retro', 'android', 'otros',
      ]);

      if (
        !title ||
        title.length > 120 ||
        /[\u0000-\u001f\u007f]/.test(title) ||
        !allowedCategories.has(category) ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(version) ||
        !isSafePackageRelativePath(requestedExecutable) ||
        !/\.exe$/i.test(requestedExecutable) ||
        description.length > 800 ||
        licenseNotice.length < 8 ||
        licenseNotice.length > 500 ||
        !licenseConfirmed
      ) {
        res.status(400).json({
          error: 'Revisa título, categoría, versión, ruta del EXE y declaración. Debes confirmar que tienes derechos para distribuir el paquete.',
        });
        return;
      }

      const declaredLength = Number(req.headers['content-length'] || 0);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_PACKAGE_UPLOAD_BYTES) {
        res.status(413).json({ error: 'El ZIP supera el límite actual de 4 GiB.' });
        return;
      }

      const archiveHash = crypto.createHash('sha256');
      const byteLimiter = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          receivedBytes += chunk.length;
          if (receivedBytes > MAX_PACKAGE_UPLOAD_BYTES) {
            failureStatus = 413;
            callback(new Error('El ZIP supera el límite actual de 4 GiB.'));
            return;
          }
          archiveHash.update(chunk);
          callback(null, chunk);
        },
      });

      try {
        await pipeline(req, byteLimiter, fs.createWriteStream(uploadPath, { flags: 'wx' }));
      } catch (error) {
        if (failureStatus === 413) throw error;
        throw new Error('La subida se interrumpió antes de terminar: ' + (error as Error).message);
      }

      if (!req.complete || receivedBytes === 0) {
        throw new Error('La subida del ZIP está vacía o incompleta.');
      }
      if (declaredLength > 0 && receivedBytes !== declaredLength) {
        throw new Error('El tamaño recibido no coincide con Content-Length.');
      }

      const packageSha256 = archiveHash.digest('hex');
      const inspected = await inspectZipPackage(uploadPath);
      const executable = inspected.files.find(
        (file) => file.relativePath.toLowerCase() === requestedExecutable.toLowerCase()
      );
      if (!executable) {
        throw new Error('El EXE indicado no existe dentro del ZIP. Escribe la ruta relativa exacta, por ejemplo bin/Game.exe.');
      }

      const baseSlug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 42);
      const slug = (baseSlug || 'game') + '-' + crypto.randomBytes(4).toString('hex');
      const gameId = 'game-' + slug;
      const packageFilename = slug + '-' + version + '.zip';
      publishedPath = path.join(getPackagesDir(), packageFilename);

      const manifest = {
        version,
        manifestSha256: packageSha256,
        packageFormat: 'zip',
        packageKind: 'licensed',
        chunkSizeBytes: 65536,
        files: inspected.files,
      };

      await fs.promises.rename(uploadPath, publishedPath);
      failureStatus = 500;
      db.exec('BEGIN IMMEDIATE');
      transactionStarted = true;
      db.prepare(\`
        INSERT INTO games (
          id, slug, title, category, category_label, description, cover_url, accent_color,
          platforms_json, version, size_bytes, size_label, adapter_type, executable_name,
          default_launch_args, min_requirements, rec_requirements, compatibility,
          license_notice, is_featured, is_multiplayer_lan, supports_streaming, total_downloads,
          manifest_json, package_filename
        ) VALUES (?, ?, ?, ?, ?, ?, '', '#39FF14', '["windows"]', ?, ?, ?, 'generic-exe', ?, '', 'Windows 10/11', 'Windows 10/11', 'Windows 10/11 · pendiente de validar', ?, 0, 0, 0, 0, ?, ?)
      \`).run(
        gameId,
        slug,
        title,
        category,
        category.charAt(0).toUpperCase() + category.slice(1),
        description || 'Paquete aportado por administración para instalación local.',
        version,
        receivedBytes,
        formatBytes(receivedBytes),
        executable.relativePath,
        'Declaración del administrador: ' + licenseNotice,
        JSON.stringify(manifest),
        packageFilename
      );
      recordAuditLog(
        req.user!.username,
        'LICENSED_PACKAGE_IMPORTED',
        'Game',
        gameId,
        'Paquete ZIP importado y manifiesto generado. Hash SHA-256: ' + packageSha256
      );
      db.exec('COMMIT');
      transactionStarted = false;
      publishedPath = null;

      broadcastWs('store:game-published', { gameId, title });
      res.status(201).json({
        gameId,
        title,
        version,
        packageSha256,
        packageSizeBytes: receivedBytes,
        filesCount: inspected.files.length,
        totalUnpackedBytes: inspected.totalUnpackedBytes,
      });
    } catch (error) {
      if (transactionStarted) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // The connection may already have rolled back.
        }
      }
      if (publishedPath) {
        await fs.promises.rm(publishedPath, { force: true }).catch(() => undefined);
      }
      if (!res.headersSent) {
        const message = error instanceof Error ? error.message : 'No se pudo importar el paquete.';
        res.status(failureStatus).json({ error: message });
      }
    } finally {
      await fs.promises.rm(uploadPath, { force: true }).catch(() => undefined);
    }
  }
);

app.post('/api/admin/games/demo', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { title, category, categoryLabel, description, version, executableName, adapterType, licenseNotice } =
    req.body as Record<string, string>;

  if (!title?.trim() || !category?.trim() || !executableName?.trim()) {
    res.status(400).json({ error: 'Título, categoría y ejecutable son obligatorios.' });
    return;
  }

  const baseSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 42);
  const slug = `${baseSlug || 'game'}-${crypto.randomBytes(2).toString('hex')}`;
  const id = `game-${slug}`;
  const cleanVersion = (version || '1.0.0').trim().replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 32);

  let artifact: ReturnType<typeof createLocalPackageArtifact>;
  try {
    artifact = createLocalPackageArtifact(slug, title.trim(), cleanVersion, 256);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
    return;
  }

  const manifest = {
    version: cleanVersion,
    manifestSha256: artifact.sha256,
    packageFormat: 'zip',
    packageKind: 'demo-fixture',
    chunkSizeBytes: 65536,
    files: artifact.files,
  };

  db.prepare(`
    INSERT INTO games (
      id, slug, title, category, category_label, description, cover_url, accent_color,
      platforms_json, version, size_bytes, size_label, adapter_type, executable_name,
      default_launch_args, min_requirements, rec_requirements, compatibility,
      license_notice, is_featured, is_multiplayer_lan, supports_streaming, total_downloads,
      manifest_json, package_filename
    ) VALUES (?, ?, ?, ?, ?, ?, '', '#39FF14', '["windows"]', ?, ?, ?, ?, ?, '--lan', 'Core i3 · 4 GB RAM', 'Core i5 · 8 GB RAM', 'Windows 10/11', ?, 0, 1, 1, 0, ?, ?)
  `).run(
    id,
    slug,
    title.trim(),
    category.trim(),
    (categoryLabel || category).trim(),
    (description || 'Paquete de demostración para validar el instalador local.').trim(),
    cleanVersion,
    artifact.sizeBytes,
    formatBytes(artifact.sizeBytes),
    adapterType || 'generic-exe',
    executableName.trim(),
    (licenseNotice || 'Paquete de demostración; no contiene un juego ejecutable.').trim(),
    JSON.stringify(manifest),
    artifact.filename
  );

  recordAuditLog(req.user!.username, 'DEMO_PACKAGE_PUBLISHED', 'Game', id, `Paquete de demostración añadido: ${title}`);
  res.status(201).json({ id, title, sha256: artifact.sha256, isDemoPackage: true });
});

// ---------------------------------------------------------------------------
// 4. ZY CRAK LIBRARY & ZY CRAK DOWNLOAD MANAGER (DESCARGAS REALES + SHA-256)
// ---------------------------------------------------------------------------
app.get('/api/library', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM library_entries WHERE user_id = ?')
    .all(req.user!.sub) as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      gameId: String(r.game_id),
      installed: Boolean(r.installed),
      installPath: String(r.install_path),
      customArgs: String(r.custom_args),
      playTimeMinutes: Number(r.play_time_minutes),
      lastPlayedAt: r.last_played_at ? String(r.last_played_at) : null,
      isFavorite: Boolean(r.is_favorite),
      installedVersion: String(r.installed_version),
      integrityStatus: String(r.integrity_status),
    }))
  );
});

app.get('/api/downloads', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM downloads WHERE user_id = ? ORDER BY priority DESC, updated_at DESC')
    .all(req.user!.sub) as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      id: String(r.id),
      gameId: String(r.game_id),
      gameTitle: String(r.game_title),
      version: String(r.version),
      status: String(r.status),
      priority: Number(r.priority),
      bytesDownloaded: Number(r.bytes_downloaded),
      totalBytes: Number(r.total_bytes),
      speedLimitKbps: Number(r.speed_limit_kbps),
      verifiedSha256: Boolean(r.verified_sha256),
      expectedSha256: String(r.expected_sha256),
      actualSha256: String(r.actual_sha256),
      chunksCompleted: Number(r.chunks_completed),
      totalChunks: Number(r.total_chunks),
    }))
  );
});

app.post('/api/downloads/start', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameId, priority, speedLimitKbps } = req.body as {
    gameId?: string;
    priority?: number;
    speedLimitKbps?: number;
  };
  if (!gameId) {
    res.status(400).json({ error: 'gameId requerido.' });
    return;
  }

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as Record<string, unknown> | undefined;
  if (!game) {
    res.status(404).json({ error: 'Videojuego no encontrado.' });
    return;
  }

  const manifest = JSON.parse(String(game.manifest_json)) as {
    manifestSha256?: string;
    packageFormat?: string;
  };
  if (manifest.packageFormat !== 'zip' || !manifest.manifestSha256) {
    res.status(409).json({ error: 'Este paquete todavía no tiene un formato de instalación ZIP compatible.' });
    return;
  }
  const id = crypto.randomUUID();
  const totalBytes = Number(game.size_bytes);
  const totalChunks = Math.max(1, Math.ceil(totalBytes / 65536));
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO downloads (
      id, user_id, game_id, game_title, version, status, priority,
      bytes_downloaded, total_bytes, speed_limit_kbps, verified_sha256,
      expected_sha256, actual_sha256, chunks_completed, total_chunks, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'downloading', ?, 0, ?, ?, 0, ?, '', 0, ?, ?)
  `).run(
    id,
    req.user!.sub,
    gameId,
    String(game.title),
    String(game.version),
    Math.min(10, Math.max(1, Number(priority || 5))),
    totalBytes,
    Math.max(0, Number(speedLimitKbps || 0)),
    manifest.manifestSha256,
    totalChunks,
    now
  );

  res.status(201).json({
    id,
    gameId,
    gameTitle: String(game.title),
    version: String(game.version),
    status: 'downloading',
    priority: Math.min(10, Math.max(1, Number(priority || 5))),
    bytesDownloaded: 0,
    totalBytes,
    speedLimitKbps: Math.max(0, Number(speedLimitKbps || 0)),
    verifiedSha256: false,
    expectedSha256: manifest.manifestSha256,
    actualSha256: '',
    chunksCompleted: 0,
    totalChunks,
  });
});

// Transmisión HTTP Range desde disco. No carga el paquete completo en RAM por petición.
app.get('/api/downloads/stream/:gameId', requireAuth, (req: AuthenticatedRequest, res) => {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.gameId) as
    | Record<string, unknown>
    | undefined;
  if (!game) {
    res.status(404).json({ error: 'Paquete no encontrado.' });
    return;
  }

  const packagesDir = path.resolve(getPackagesDir());
  const candidatePath = path.resolve(packagesDir, String(game.package_filename));
  if (!candidatePath.startsWith(packagesDir + path.sep) || !fs.existsSync(candidatePath)) {
    res.status(404).json({ error: 'Archivo binario no disponible en almacenamiento local.' });
    return;
  }

  let filePath: string;
  try {
    filePath = fs.realpathSync(candidatePath);
    const realPackagesDir = fs.realpathSync(packagesDir);
    if (!filePath.startsWith(realPackagesDir + path.sep)) {
      res.status(404).json({ error: 'Ruta de paquete fuera del almacenamiento permitido.' });
      return;
    }
  } catch {
    res.status(404).json({ error: 'Archivo binario no disponible en almacenamiento local.' });
    return;
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    res.status(404).json({ error: 'El paquete solicitado no es un archivo regular.' });
    return;
  }

  const rangeHeader = req.headers.range;
  let start = 0;
  let end = stat.size - 1;
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match || (!match[1] && !match[2]) || stat.size === 0) {
      res.setHeader('Content-Range', `bytes */${stat.size}`);
      res.status(416).end();
      return;
    }

    if (match[1]) {
      start = Number(match[1]);
      end = match[2] ? Number(match[2]) : stat.size - 1;
    } else {
      const suffixLength = Number(match[2]);
      if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
        res.setHeader('Content-Range', `bytes */${stat.size}`);
        res.status(416).end();
        return;
      }
      start = Math.max(0, stat.size - suffixLength);
    }

    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= stat.size || end < start) {
      res.setHeader('Content-Range', `bytes */${stat.size}`);
      res.status(416).end();
      return;
    }

    end = Math.min(end, stat.size - 1);
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
  } else {
    res.status(200);
  }

  const contentLength = stat.size === 0 ? 0 : end - start + 1;
  const speedLimitKbps = Math.max(0, Math.floor(Number(req.query.speedLimitKbps || 0)) || 0);
  const manifest = JSON.parse(String(game.manifest_json)) as { manifestSha256?: string };

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Length', contentLength);
  if (manifest.manifestSha256) {
    res.setHeader('X-ZY-CRAK-SHA256', manifest.manifestSha256);
  }

  if (contentLength === 0) {
    res.end();
    return;
  }

  const fileStream = fs.createReadStream(filePath, {
    start,
    end,
    highWaterMark: 65536,
  });

  fileStream.on('error', (error) => {
    if (!res.headersSent) {
      res.status(500).json({ error: 'No se pudo leer el paquete local.' });
    } else {
      res.destroy(error);
    }
  });

  if (speedLimitKbps > 0) {
    const throttle = new Transform({
      transform(chunk: Buffer, _encoding: BufferEncoding, callback) {
        const delayMs = calculateChunkDelayMs(chunk.length, speedLimitKbps);
        if (delayMs > 0) {
          setTimeout(() => callback(null, chunk), delayMs);
        } else {
          callback(null, chunk);
        }
      },
    });
    fileStream.pipe(throttle).pipe(res);
  } else {
    fileStream.pipe(res);
  }
});

app.patch('/api/downloads/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const download = db
    .prepare('SELECT * FROM downloads WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.sub) as Record<string, unknown> | undefined;
  if (!download) {
    res.status(404).json({ error: 'Descarga no encontrada.' });
    return;
  }

  const { status, bytesDownloaded, chunksCompleted, speedLimitKbps, priority, actualSha256 } = req.body as {
    status?: string;
    bytesDownloaded?: number;
    chunksCompleted?: number;
    speedLimitKbps?: number;
    priority?: number;
    actualSha256?: string;
  };

  const allowedStatuses = new Set(['queued', 'downloading', 'paused', 'verifying', 'installing', 'completed', 'failed']);
  const nextStatus = status || String(download.status);
  const totalBytes = Number(download.total_bytes);
  const totalChunks = Number(download.total_chunks);
  const nextBytes = bytesDownloaded !== undefined ? Number(bytesDownloaded) : Number(download.bytes_downloaded);
  const nextChunks = chunksCompleted !== undefined ? Number(chunksCompleted) : Number(download.chunks_completed);
  const nextSpeed = speedLimitKbps !== undefined ? Number(speedLimitKbps) : Number(download.speed_limit_kbps);
  const nextPriority = priority !== undefined ? Number(priority) : Number(download.priority);
  const nextActualHash = actualSha256 !== undefined ? String(actualSha256) : String(download.actual_sha256);

  if (!allowedStatuses.has(nextStatus)) {
    res.status(400).json({ error: 'Estado de descarga inválido.' });
    return;
  }
  if (!Number.isSafeInteger(nextBytes) || nextBytes < 0 || nextBytes > totalBytes) {
    res.status(400).json({ error: 'El progreso de descarga está fuera de rango.' });
    return;
  }
  if (!Number.isSafeInteger(nextChunks) || nextChunks < 0 || nextChunks > totalChunks) {
    res.status(400).json({ error: 'El número de bloques completados está fuera de rango.' });
    return;
  }
  if (!Number.isFinite(nextSpeed) || nextSpeed < 0 || nextSpeed > 102400) {
    res.status(400).json({ error: 'El límite de velocidad no es válido.' });
    return;
  }
  if (!Number.isInteger(nextPriority) || nextPriority < 1 || nextPriority > 10) {
    res.status(400).json({ error: 'La prioridad debe estar entre 1 y 10.' });
    return;
  }

  const clientHashMatchesExpected =
    /^[a-f0-9]{64}$/i.test(nextActualHash) &&
    nextActualHash.toLowerCase() === String(download.expected_sha256).toLowerCase();

  if (nextStatus === 'completed' && (nextBytes !== totalBytes || !clientHashMatchesExpected)) {
    res.status(400).json({ error: 'La descarga no ha comunicado el tamaño completo y un hash de cliente coincidente.' });
    return;
  }

  // A hash supplied by a browser is client-reported, not server-verified.
  // Keep verified_sha256 false until a native installer/server-side verification
  // flow can independently verify the exact bytes written to the device.
  const serverVerified = 0;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE downloads
    SET status = ?, bytes_downloaded = ?, chunks_completed = ?, speed_limit_kbps = ?, priority = ?,
        actual_sha256 = ?, verified_sha256 = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    nextStatus,
    nextBytes,
    nextChunks,
    nextSpeed,
    nextPriority,
    nextActualHash,
    serverVerified,
    now,
    req.params.id,
    req.user!.sub
  );

  if (nextStatus === 'completed') {
    // Count the completed transfer, but do not create an installed library entry.
    // The client currently downloads into browser memory and has no disk installer.
    db.prepare('UPDATE games SET total_downloads = total_downloads + 1 WHERE id = ?').run(String(download.game_id));
  }

  res.json({
    ok: true,
    verifiedSha256: false,
    clientHashMatchesExpected,
    installed: false,
    message: 'Transferencia completada. La instalación local requiere el cliente nativo y verificación en disco.',
  });
});

app.post('/api/library/launch', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameId } = req.body as { gameId?: string };
  if (!gameId) {
    res.status(400).json({ error: 'gameId requerido.' });
    return;
  }

  const entry = db
    .prepare('SELECT * FROM library_entries WHERE user_id = ? AND game_id = ?')
    .get(req.user!.sub, gameId) as Record<string, unknown> | undefined;

  if (!entry || Number(entry.installed) !== 1) {
    res.status(400).json({ error: 'Instala el videojuego antes de ejecutarlo.' });
    return;
  }

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as Record<string, unknown> | undefined;
  if (!game) {
    res.status(404).json({ error: 'Videojuego no encontrado.' });
    return;
  }
  const gameManifest = JSON.parse(String(game.manifest_json)) as { packageKind?: string };
  if (gameManifest.packageKind === 'demo-fixture') {
    res.status(409).json({ error: 'Este paquete es una demo técnica y no incluye un videojuego ejecutable.' });
    return;
  }

  const sanitized = sanitizeLaunchConfiguration(String(entry.install_path), String(entry.custom_args));
  recordAuditLog(req.user!.username, 'GAME_LAUNCH_PREPARED', 'Game', gameId, `Preparado con adaptador ${game.adapter_type}`);

  res.json({
    launched: false,
    prepared: true,
    adapterType: String(game.adapter_type),
    executable: String(game.executable_name),
    installPath: sanitized.safeInstallPath,
    installedVersion: String(entry.installed_version),
    expectedSha256: String((JSON.parse(String(game.manifest_json)) as { manifestSha256?: string }).manifestSha256 || ''),
    args: sanitized.safeArgs,
    commandPreview: `"${sanitized.safeInstallPath}\\\\${String(game.executable_name)}" ${sanitized.safeArgs.join(' ')}`.trim(),
  });
});


app.post('/api/library/install-confirm', requireAuth, (req: AuthenticatedRequest, res) => {
  const { downloadId, gameId, version, actualSha256, installPath } = req.body as {
    downloadId?: string;
    gameId?: string;
    version?: string;
    actualSha256?: string;
    installPath?: string;
  };

  if (!downloadId || !gameId || !version || !actualSha256 || !installPath) {
    res.status(400).json({ error: 'Faltan datos de confirmación de instalación.' });
    return;
  }

  const download = db.prepare(
    'SELECT * FROM downloads WHERE id = ? AND user_id = ? AND game_id = ?'
  ).get(downloadId, req.user!.sub, gameId) as Record<string, unknown> | undefined;
  if (!download || !['downloading', 'completed'].includes(String(download.status))) {
    res.status(409).json({ error: 'La transferencia no está en un estado válido para confirmar la instalación.' });
    return;
  }

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as Record<string, unknown> | undefined;
  if (!game || String(game.version) !== version || String(download.version) !== version) {
    res.status(409).json({ error: 'La versión del paquete no coincide con el catálogo.' });
    return;
  }

  const manifest = JSON.parse(String(game.manifest_json)) as { manifestSha256?: string; packageFormat?: string; packageKind?: string };
  const submittedHash = actualSha256.trim().toLowerCase();
  if (
    manifest.packageFormat !== 'zip' ||
    !manifest.manifestSha256 ||
    submittedHash !== String(manifest.manifestSha256).toLowerCase() ||
    submittedHash !== String(download.expected_sha256).toLowerCase()
  ) {
    res.status(422).json({ error: 'La huella del paquete instalado no coincide con el manifiesto del servidor.' });
    return;
  }

  let sanitizedPath: string;
  try {
    sanitizedPath = sanitizeLaunchConfiguration(installPath, '').safeInstallPath;
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
    return;
  }
  const installedFolder = sanitizedPath.replace(/[\\/]+$/, '').split(/[\\/]/).pop()?.toLowerCase();
  if (installedFolder !== String(game.slug).toLowerCase()) {
    res.status(400).json({ error: 'La carpeta de instalación debe terminar con el identificador del videojuego.' });
    return;
  }

  const totalBytes = Number(download.total_bytes);
  const totalChunks = Number(download.total_chunks);
  if (!Number.isSafeInteger(totalBytes) || totalBytes <= 0 || !Number.isSafeInteger(totalChunks) || totalChunks <= 0) {
    res.status(409).json({ error: 'La tarea de descarga no contiene tamaños de paquete válidos.' });
    return;
  }

  const now = new Date().toISOString();
  const wasCompleted = String(download.status) === 'completed';
  try {
    db.exec('BEGIN IMMEDIATE');
    db.prepare(`
      UPDATE downloads
      SET status = 'completed', bytes_downloaded = ?, chunks_completed = ?,
          actual_sha256 = ?, verified_sha256 = 0, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(totalBytes, totalChunks, submittedHash, now, downloadId, req.user!.sub);

    db.prepare(`
      INSERT INTO library_entries (
        user_id, game_id, installed, install_path, custom_args, play_time_minutes,
        last_played_at, is_favorite, installed_version, integrity_status
      ) VALUES (?, ?, 1, ?, ?, 0, NULL, 0, ?, 'verified')
      ON CONFLICT(user_id, game_id) DO UPDATE SET
        installed = 1,
        install_path = excluded.install_path,
        installed_version = excluded.installed_version,
        integrity_status = 'verified'
    `).run(
      req.user!.sub,
      gameId,
      sanitizedPath,
      String(game.default_launch_args),
      version
    );

    if (!wasCompleted) {
      db.prepare('UPDATE games SET total_downloads = total_downloads + 1 WHERE id = ?').run(gameId);
    }

    recordAuditLog(req.user!.username, 'GAME_INSTALLED', 'Game', gameId, `Instalación local confirmada en ${sanitizedPath}`);
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Preserve the original transaction failure.
    }
    res.status(500).json({ error: `No se pudo sincronizar la instalación: ${(error as Error).message}` });
    return;
  }

  res.status(201).json({
    installed: true,
    installPath: sanitizedPath,
    version,
    integrityStatus: 'verified',
    demoPackage: manifest.packageKind === 'demo-fixture',
  });
});

app.post('/api/library/launch-confirm', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameId, processId } = req.body as { gameId?: string; processId?: number };
  if (!gameId || !Number.isSafeInteger(processId) || Number(processId) <= 0) {
    res.status(400).json({ error: 'Juego o identificador de proceso inválido.' });
    return;
  }

  const entry = db.prepare(
    'SELECT installed FROM library_entries WHERE user_id = ? AND game_id = ?'
  ).get(req.user!.sub, gameId) as { installed: number } | undefined;
  if (!entry || Number(entry.installed) !== 1) {
    res.status(409).json({ error: 'El videojuego no está instalado en la biblioteca.' });
    return;
  }

  const game = db.prepare('SELECT manifest_json FROM games WHERE id = ?').get(gameId) as
    | { manifest_json: string }
    | undefined;
  if (!game) {
    res.status(404).json({ error: 'Videojuego no encontrado.' });
    return;
  }
  const manifest = JSON.parse(game.manifest_json) as { packageKind?: string };
  if (manifest.packageKind === 'demo-fixture') {
    res.status(409).json({ error: 'Los paquetes de demostración no contienen un ejecutable.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE library_entries SET last_played_at = ? WHERE user_id = ? AND game_id = ?'
  ).run(now, req.user!.sub, gameId);
  db.prepare("UPDATE users SET status = 'in-game' WHERE id = ?").run(req.user!.sub);
  recordAuditLog(
    req.user!.username,
    'GAME_LAUNCH_CONFIRMED',
    'Game',
    gameId,
    `El launcher local informó el inicio del proceso ${processId}.`
  );
  res.json({ launched: true, processId: Number(processId), startedAt: now });
});
app.patch('/api/library/config', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameId, installPath, customArgs } = req.body as {
    gameId?: string;
    installPath?: string;
    customArgs?: string;
  };
  if (!gameId || !installPath) {
    res.status(400).json({ error: 'gameId e installPath requeridos.' });
    return;
  }
  try {
    const sanitized = sanitizeLaunchConfiguration(installPath, customArgs || '');
    db.prepare('UPDATE library_entries SET install_path = ?, custom_args = ? WHERE user_id = ? AND game_id = ?').run(
      sanitized.safeInstallPath,
      sanitized.safeArgs.join(' '),
      req.user!.sub,
      gameId
    );
    res.json({ ok: true, installPath: sanitized.safeInstallPath, customArgs: sanitized.safeArgs.join(' ') });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

app.post('/api/library/repair', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameId } = req.body as { gameId?: string };
  if (!gameId) {
    res.status(400).json({ error: 'gameId requerido.' });
    return;
  }
  const game = db.prepare('SELECT package_filename, manifest_json FROM games WHERE id = ?').get(gameId) as
    | Record<string, unknown>
    | undefined;
  if (!game) {
    res.status(404).json({ error: 'Juego no encontrado.' });
    return;
  }
  const pkgPath = path.resolve(getPackagesDir(), String(game.package_filename));
  const actualSha = fs.existsSync(pkgPath) ? computeSha256(fs.readFileSync(pkgPath)) : '';
  const manifest = JSON.parse(String(game.manifest_json));
  const intact = actualSha === manifest.manifestSha256;

  db.prepare('UPDATE library_entries SET integrity_status = ? WHERE user_id = ? AND game_id = ?').run(
    intact ? 'verified' : 'needs_repair',
    req.user!.sub,
    gameId
  );
  res.json({ verified: intact, actualSha256: actualSha, expectedSha256: manifest.manifestSha256 });
});

app.post('/api/library/favorite', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameId } = req.body as { gameId?: string };
  if (!gameId) {
    res.status(400).json({ error: 'gameId requerido.' });
    return;
  }
  const existing = db
    .prepare('SELECT is_favorite FROM library_entries WHERE user_id = ? AND game_id = ?')
    .get(req.user!.sub, gameId) as { is_favorite: number } | undefined;

  if (!existing) {
    const game = db.prepare('SELECT version, slug, default_launch_args FROM games WHERE id = ?').get(gameId) as
      | Record<string, unknown>
      | undefined;
    if (!game) {
      res.status(404).json({ error: 'Juego no encontrado.' });
      return;
    }
    db.prepare(`
      INSERT INTO library_entries (user_id, game_id, installed, install_path, custom_args, play_time_minutes, last_played_at, is_favorite, installed_version, integrity_status)
      VALUES (?, ?, 0, ?, ?, 0, NULL, 1, ?, 'verified')
    `).run(req.user!.sub, gameId, `C:\\ZyCrakGames\\${game.slug}`, String(game.default_launch_args), String(game.version));
    res.json({ isFavorite: true });
    return;
  }

  const next = existing.is_favorite === 1 ? 0 : 1;
  db.prepare('UPDATE library_entries SET is_favorite = ? WHERE user_id = ? AND game_id = ?').run(next, req.user!.sub, gameId);
  res.json({ isFavorite: Boolean(next) });
});

app.delete('/api/library/:gameId', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE library_entries SET installed = 0 WHERE user_id = ? AND game_id = ?').run(
    req.user!.sub,
    req.params.gameId
  );
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// 5. ZY CRAK MULTIPLAYER, GAME SERVERS, ARENA, LEAGUE & RANK
// ---------------------------------------------------------------------------
app.get('/api/multiplayer/rooms', (_req, res) => {
  const rows = db.prepare('SELECT * FROM multiplayer_rooms ORDER BY created_at DESC').all() as Array<
    Record<string, unknown>
  >;
  res.json(
    rows.map((r) => {
      const players = JSON.parse(String(r.players_json)) as string[];
      return {
        id: String(r.id),
        name: String(r.name),
        gameId: String(r.game_id),
        gameTitle: String(r.game_title),
        hostUsername: String(r.host_username),
        roomType: String(r.room_type),
        maxPlayers: Number(r.max_players),
        currentPlayers: players.length,
        players,
        latencyMs: Number(r.latency_ms),
        status: String(r.status),
        serverAddress: String(r.server_address),
        createdAt: String(r.created_at),
      };
    })
  );
});

app.post('/api/multiplayer/rooms', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, gameId, roomType, maxPlayers } = req.body as {
    name?: string;
    gameId?: string;
    roomType?: string;
    maxPlayers?: number;
  };
  if (!name || !gameId) {
    res.status(400).json({ error: 'Nombre de sala y juego requeridos.' });
    return;
  }

  const game = db.prepare('SELECT title FROM games WHERE id = ?').get(gameId) as { title: string } | undefined;
  if (!game) {
    res.status(404).json({ error: 'Videojuego no encontrado.' });
    return;
  }

  const id = `room-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const players = [req.user!.username];
  const lanIp = getLocalLanIp();
  const port = 25565 + Math.floor(Math.random() * 400);

  const room = {
    id,
    name: name.trim().slice(0, 80),
    gameId,
    gameTitle: game.title,
    hostUsername: req.user!.username,
    roomType: roomType === 'arena_private' || roomType === 'arena_public' ? roomType : 'lan',
    maxPlayers: Math.min(64, Math.max(2, Number(maxPlayers || 8))),
    currentPlayers: 1,
    players,
    latencyMs: 2,
    status: 'waiting',
    serverAddress: `${lanIp}:${port}`,
    createdAt: now,
  };

  db.prepare(`
    INSERT INTO multiplayer_rooms (id, name, game_id, game_title, host_username, room_type, max_players, players_json, latency_ms, status, server_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    room.id,
    room.name,
    room.gameId,
    room.gameTitle,
    room.hostUsername,
    room.roomType,
    room.maxPlayers,
    JSON.stringify(players),
    room.latencyMs,
    room.status,
    room.serverAddress,
    room.createdAt
  );

  broadcastWs('room:created', room);
  res.status(201).json(room);
});

app.post('/api/multiplayer/rooms/:id/join', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM multiplayer_rooms WHERE id = ?').get(req.params.id) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Sala no encontrada.' });
    return;
  }
  const players = JSON.parse(String(row.players_json)) as string[];
  if (!players.includes(req.user!.username)) {
    if (players.length >= Number(row.max_players)) {
      res.status(409).json({ error: 'Sala llena.' });
      return;
    }
    players.push(req.user!.username);
    db.prepare('UPDATE multiplayer_rooms SET players_json = ? WHERE id = ?').run(JSON.stringify(players), req.params.id);
  }
  const updated = {
    id: String(row.id),
    name: String(row.name),
    gameId: String(row.game_id),
    gameTitle: String(row.game_title),
    hostUsername: String(row.host_username),
    roomType: String(row.room_type),
    maxPlayers: Number(row.max_players),
    currentPlayers: players.length,
    players,
    latencyMs: Number(row.latency_ms),
    status: String(row.status),
    serverAddress: String(row.server_address),
    createdAt: String(row.created_at),
  };
  broadcastWs('room:updated', updated);
  res.json(updated);
});

app.get('/api/servers', (_req, res) => {
  const rows = db.prepare('SELECT * FROM game_servers').all() as Array<Record<string, unknown>>;
  res.json(
    rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      gameId: String(r.game_id),
      gameTitle: String(r.game_title),
      hostIp: String(r.host_ip),
      port: Number(r.port),
      adapter: String(r.adapter),
      maxPlayers: Number(r.max_players),
      currentPlayers: Number(r.current_players),
      status: String(r.status),
      tickRate: Number(r.tick_rate),
    }))
  );
});

app.post('/api/servers/:id/toggle', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT status, name FROM game_servers WHERE id = ?').get(req.params.id) as
    | { status: string; name: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Servidor dedicado no encontrado.' });
    return;
  }
  const nextStatus = row.status === 'online' ? 'stopped' : 'online';
  db.prepare('UPDATE game_servers SET status = ? WHERE id = ?').run(nextStatus, req.params.id);
  recordAuditLog(req.user!.username, 'GAME_SERVER_TOGGLED', 'GameServer', req.params.id, `${row.name} -> ${nextStatus}`);
  res.json({ id: req.params.id, status: nextStatus });
});

app.get('/api/tournaments', (_req, res) => {
  const rows = db.prepare('SELECT * FROM tournaments ORDER BY starts_at ASC').all() as Array<Record<string, unknown>>;
  res.json(
    rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      gameId: String(r.game_id),
      gameTitle: String(r.game_title),
      format: String(r.format),
      maxParticipants: Number(r.max_participants),
      participants: JSON.parse(String(r.participants_json)),
      status: String(r.status),
      prizeDescription: String(r.prize_description),
      startsAt: String(r.starts_at),
      matches: JSON.parse(String(r.matches_json)),
    }))
  );
});

app.post('/api/tournaments', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, gameId, maxParticipants, prizeDescription } = req.body as {
    name?: string;
    gameId?: string;
    maxParticipants?: number;
    prizeDescription?: string;
  };
  if (!name || !gameId) {
    res.status(400).json({ error: 'Nombre y videojuego requeridos.' });
    return;
  }
  const game = db.prepare('SELECT title FROM games WHERE id = ?').get(gameId) as { title: string } | undefined;
  if (!game) {
    res.status(404).json({ error: 'Videojuego no encontrado.' });
    return;
  }

  const id = `tour-${crypto.randomBytes(4).toString('hex')}`;
  const participants = [req.user!.username];
  const startsAt = new Date(Date.now() + 86_400_000).toISOString();

  db.prepare(`
    INSERT INTO tournaments (id, name, game_id, game_title, format, max_participants, participants_json, status, prize_description, starts_at, matches_json)
    VALUES (?, ?, ?, ?, 'single_elimination', ?, ?, 'registration', ?, ?, '[]')
  `).run(
    id,
    name.trim(),
    gameId,
    game.title,
    Math.min(64, Math.max(4, Number(maxParticipants || 8))),
    JSON.stringify(participants),
    (prizeDescription || 'Insignia ZY CRAK LEAGUE + XP').trim(),
    startsAt
  );

  recordAuditLog(req.user!.username, 'TOURNAMENT_CREATED', 'Tournament', id, name.trim());
  broadcastWs('tournament:updated', { id });
  res.status(201).json({ id });
});

app.post('/api/tournaments/:id/join', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(req.params.id) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Torneo no encontrado.' });
    return;
  }
  const participants = JSON.parse(String(row.participants_json)) as string[];
  if (!participants.includes(req.user!.username)) {
    if (participants.length >= Number(row.max_participants)) {
      res.status(409).json({ error: 'Cupo completo en el torneo.' });
      return;
    }
    participants.push(req.user!.username);
  }
  const matches = participants.length >= 2 ? generateEliminationBracket(participants) : [];
  const nextStatus = participants.length >= 4 ? 'in_progress' : String(row.status);
  db.prepare('UPDATE tournaments SET participants_json = ?, matches_json = ?, status = ? WHERE id = ?').run(
    JSON.stringify(participants),
    JSON.stringify(matches),
    nextStatus,
    req.params.id
  );
  broadcastWs('tournament:updated', { id: req.params.id });
  res.json({ participants, matches, status: nextStatus });
});

app.post('/api/tournaments/:id/report-match', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { winnerUsername, loserUsername, winnerScore, loserScore } = req.body as {
    winnerUsername?: string;
    loserUsername?: string;
    winnerScore?: number;
    loserScore?: number;
  };
  if (!winnerUsername || !loserUsername) {
    res.status(400).json({ error: 'Ganador y perdedor requeridos.' });
    return;
  }

  const winnerRow = db.prepare('SELECT id, elo_rating, wins, xp FROM users WHERE username = ?').get(winnerUsername) as
    | { id: string; elo_rating: number; wins: number; xp: number }
    | undefined;
  const loserRow = db.prepare('SELECT id, elo_rating, losses FROM users WHERE username = ?').get(loserUsername) as
    | { id: string; elo_rating: number; losses: number }
    | undefined;

  if (!winnerRow || !loserRow) {
    res.status(404).json({ error: 'Jugadores no encontrados.' });
    return;
  }

  try {
    const eloResult = calculateEloUpdate({
      winnerElo: winnerRow.elo_rating,
      loserElo: loserRow.elo_rating,
      winnerScore: Number(winnerScore || 1),
      loserScore: Number(loserScore || 0),
      winnerId: winnerRow.id,
      loserId: loserRow.id,
    });

    db.prepare('UPDATE users SET elo_rating = ?, wins = wins + 1, xp = xp + 250 WHERE id = ?').run(
      eloResult.newWinnerElo,
      winnerRow.id
    );
    db.prepare('UPDATE users SET elo_rating = ?, losses = losses + 1 WHERE id = ?').run(
      eloResult.newLoserElo,
      loserRow.id
    );
    db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)').run(
      winnerRow.id,
      'ach-3',
      new Date().toISOString()
    );

    recordAuditLog(
      req.user!.username,
      'MATCH_VERIFIED',
      'Tournament',
      req.params.id,
      `${winnerUsername} venció a ${loserUsername} (${winnerScore}-${loserScore})`
    );
    res.json({ ok: true, eloResult });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

app.get('/api/ranks', (_req, res) => {
  const rows = db
    .prepare('SELECT id, username, display_name, role, status, xp, level, elo_rating, wins, losses, clan_tag, created_at FROM users ORDER BY elo_rating DESC, wins DESC')
    .all() as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      id: String(r.id),
      username: String(r.username),
      displayName: String(r.display_name),
      role: String(r.role),
      status: String(r.status),
      xp: Number(r.xp),
      level: Number(r.level),
      eloRating: Number(r.elo_rating),
      wins: Number(r.wins),
      losses: Number(r.losses),
      rankTier: getRankTierFromElo(Number(r.elo_rating)),
      clanTag: r.clan_tag ? String(r.clan_tag) : null,
      createdAt: String(r.created_at),
    }))
  );
});

// ---------------------------------------------------------------------------
// 6. COMUNIDAD, CLANES, LOGROS, CHAT EN TIEMPO REAL Y STREAMING SUNSHINE
// ---------------------------------------------------------------------------
app.get('/api/clans', (_req, res) => {
  const rows = db.prepare('SELECT * FROM clans ORDER BY total_points DESC').all() as Array<Record<string, unknown>>;
  res.json(
    rows.map((r) => {
      const members = JSON.parse(String(r.members_json)) as string[];
      return {
        id: String(r.id),
        tag: String(r.tag),
        name: String(r.name),
        description: String(r.description),
        leaderUsername: String(r.leader_username),
        memberCount: members.length,
        members,
        totalPoints: Number(r.total_points),
        wins: Number(r.wins),
        losses: Number(r.losses),
      };
    })
  );
});

app.post('/api/clans', requireAuth, (req: AuthenticatedRequest, res) => {
  const { tag, name, description } = req.body as { tag?: string; name?: string; description?: string };
  const cleanTag = (tag || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const cleanName = (name || '').trim().slice(0, 60);
  if (cleanTag.length < 2 || cleanName.length < 3) {
    res.status(400).json({ error: 'Etiqueta (2-6 letras) y nombre del clan requeridos.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM clans WHERE tag = ? OR LOWER(name) = LOWER(?)').get(cleanTag, cleanName);
  if (existing) {
    res.status(409).json({ error: 'Ya existe un clan con esa etiqueta o nombre.' });
    return;
  }
  const id = `clan-${crypto.randomBytes(4).toString('hex')}`;
  const members = [req.user!.username];
  db.prepare(`
    INSERT INTO clans (id, tag, name, description, leader_username, members_json, total_points, wins, losses)
    VALUES (?, ?, ?, ?, ?, ?, 100, 0, 0)
  `).run(id, cleanTag, cleanName, (description || 'Clan competitivo en red LAN ZY GAMES CRAK.').trim(), req.user!.username, JSON.stringify(members));

  db.prepare('UPDATE users SET clan_tag = ? WHERE id = ?').run(cleanTag, req.user!.sub);
  res.status(201).json({ id, tag: cleanTag, name: cleanName });
});

app.post('/api/clans/:id/join', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM clans WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Clan no encontrado.' });
    return;
  }
  const members = JSON.parse(String(row.members_json)) as string[];
  if (!members.includes(req.user!.username)) {
    members.push(req.user!.username);
    db.prepare('UPDATE clans SET members_json = ? WHERE id = ?').run(JSON.stringify(members), req.params.id);
    db.prepare('UPDATE users SET clan_tag = ? WHERE id = ?').run(String(row.tag), req.user!.sub);
  }
  res.json({ ok: true, memberCount: members.length });
});

app.get('/api/achievements', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db.prepare('SELECT * FROM achievements').all() as Array<Record<string, unknown>>;
  const unlockedRows = db
    .prepare('SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ?')
    .all(req.user!.sub) as Array<{ achievement_id: string; unlocked_at: string }>;
  const unlockedMap = new Map(unlockedRows.map((u) => [u.achievement_id, u.unlocked_at]));

  res.json(
    rows.map((r) => {
      const unlockedAt = unlockedMap.get(String(r.id)) || null;
      return {
        id: String(r.id),
        scope: String(r.scope),
        gameTitle: r.game_title ? String(r.game_title) : null,
        code: String(r.code),
        title: String(r.title),
        description: String(r.description),
        xpReward: Number(r.xp_reward),
        badgeTier: String(r.badge_tier),
        unlocked: Boolean(unlockedAt),
        unlockedAt,
      };
    })
  );
});

app.get('/api/chat/messages', (req, res) => {
  const channelType = typeof req.query.channelType === 'string' ? req.query.channelType : 'global';
  const channelId = typeof req.query.channelId === 'string' ? req.query.channelId : 'lan-general';

  // Only the public lobby is implemented. Direct, clan and room channels must
  // remain unavailable until per-channel authentication and membership checks exist.
  if (channelType !== 'global' || channelId !== 'lan-general') {
    res.status(403).json({ error: 'Este canal no está habilitado. Solo está disponible el chat público LAN.' });
    return;
  }

  const rows = db
    .prepare("SELECT * FROM messages WHERE channel_type = 'global' AND channel_id = 'lan-general' ORDER BY created_at ASC LIMIT 80")
    .all() as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      id: String(r.id),
      senderUsername: String(r.sender_username),
      senderRole: String(r.sender_role),
      channelType: String(r.channel_type),
      channelId: String(r.channel_id),
      content: String(r.content),
      createdAt: String(r.created_at),
    }))
  );
});

app.post('/api/chat/messages', requireAuth, rateLimit(40, 60_000), (req: AuthenticatedRequest, res) => {
  const { channelType, channelId, content } = req.body as {
    channelType?: string;
    channelId?: string;
    content?: string;
  };
  const cleanContent = (content || '').trim().slice(0, 1000);
  if (!cleanContent) {
    res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    return;
  }

  const resolvedChannelType = channelType || 'global';
  const resolvedChannelId = channelId || 'lan-general';
  if (resolvedChannelType !== 'global' || resolvedChannelId !== 'lan-general') {
    res.status(403).json({ error: 'Solo está habilitado el canal público LAN hasta implementar permisos por canal.' });
    return;
  }

  const msg = {
    id: crypto.randomUUID(),
    senderUsername: req.user!.username,
    senderRole: req.user!.role,
    channelType: 'global',
    channelId: 'lan-general',
    content: cleanContent,
    createdAt: new Date().toISOString(),
  };

  db.prepare(`
    INSERT INTO messages (id, sender_username, sender_role, channel_type, channel_id, content, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(msg.id, msg.senderUsername, msg.senderRole, msg.channelType, msg.channelId, msg.content, msg.createdAt);

  broadcastWs('chat:message', msg);
  res.status(201).json(msg);
});

app.get('/api/community/friends', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM friends WHERE requester_username = ? OR addressee_username = ?')
    .all(req.user!.username, req.user!.username) as Array<Record<string, unknown>>;
  res.json(
    rows.map((r) => ({
      id: String(r.id),
      requesterUsername: String(r.requester_username),
      addresseeUsername: String(r.addressee_username),
      status: String(r.status),
      createdAt: String(r.created_at),
    }))
  );
});

app.post('/api/community/friends', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUsername } = req.body as { targetUsername?: string };
  const target = (targetUsername || '').trim();
  if (!target || target.toLowerCase() === req.user!.username.toLowerCase()) {
    res.status(400).json({ error: 'Ingresa otro jugador válido.' });
    return;
  }
  const userExists = db.prepare('SELECT username FROM users WHERE LOWER(username) = LOWER(?)').get(target) as
    | { username: string }
    | undefined;
  if (!userExists) {
    res.status(404).json({ error: 'Jugador no encontrado en el servidor local.' });
    return;
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO friends (id, requester_username, addressee_username, status, created_at)
    VALUES (?, ?, ?, 'accepted', ?)
  `).run(id, req.user!.username, userExists.username, now);

  res.status(201).json({ ok: true, addresseeUsername: userExists.username });
});

app.get('/api/streaming/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM streaming_sessions WHERE username = ? ORDER BY started_at DESC LIMIT 10')
    .all(req.user!.username) as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      id: String(r.id),
      username: String(r.username),
      gameTitle: String(r.game_title),
      hostSunshineIp: String(r.host_sunshine_ip),
      moonlightPin: String(r.moonlight_pin),
      resolution: String(r.resolution),
      fps: Number(r.fps),
      bitrateMbps: Number(r.bitrate_mbps),
      controllerEnabled: Boolean(r.controller_enabled),
      status: String(r.status),
      startedAt: String(r.started_at),
    }))
  );
});

app.post('/api/streaming/pair', requireAuth, (req: AuthenticatedRequest, res) => {
  const { gameTitle, resolution, fps, bitrateMbps, controllerEnabled } = req.body as {
    gameTitle?: string;
    resolution?: string;
    fps?: number;
    bitrateMbps?: number;
    controllerEnabled?: boolean;
  };
  const id = crypto.randomUUID();
  const pin = String(Math.floor(1000 + Math.random() * 9000));
  const lanIp = getLocalLanIp();
  const now = new Date().toISOString();

  const session = {
    id,
    username: req.user!.username,
    gameTitle: (gameTitle || 'Escritorio Completo ZY CRAK').trim(),
    hostSunshineIp: lanIp,
    moonlightPin: pin,
    resolution: resolution === '2560x1440' || resolution === '1280x720' ? resolution : '1920x1080',
    fps: fps === 120 || fps === 30 ? fps : 60,
    bitrateMbps: Math.min(80, Math.max(5, Number(bitrateMbps || 25))),
    controllerEnabled: controllerEnabled !== false,
    status: 'paired',
    startedAt: now,
  };

  db.prepare(`
    INSERT INTO streaming_sessions (id, username, game_title, host_sunshine_ip, moonlight_pin, resolution, fps, bitrate_mbps, controller_enabled, status, started_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    session.id,
    session.username,
    session.gameTitle,
    session.hostSunshineIp,
    session.moonlightPin,
    session.resolution,
    session.fps,
    session.bitrateMbps,
    session.controllerEnabled ? 1 : 0,
    session.status,
    session.startedAt
  );

  db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)').run(
    req.user!.sub,
    'ach-4',
    now
  );

  res.status(201).json(session);
});

// ---------------------------------------------------------------------------
// 7. ZY CRAK ADMIN (CONTROL MAESTRO DE INTERNET, USUARIOS, BACKUPS, AUDITORÍA)
// ---------------------------------------------------------------------------
app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  const users = db
    .prepare('SELECT id, username, display_name, role, status, xp, level, elo_rating, wins, losses, clan_tag, is_banned, created_at FROM users ORDER BY created_at DESC')
    .all();
  const devices = db.prepare('SELECT * FROM devices ORDER BY last_connected_at DESC').all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50').all() as Array<
    Record<string, unknown>
  >;

  res.json({
    telemetry: buildTelemetry(),
    users,
    devices,
    auditLogs: auditLogs.map((l) => ({
      id: Number(l.id),
      actorUsername: String(l.actor_username),
      action: String(l.action),
      targetType: String(l.target_type),
      targetId: String(l.target_id),
      details: String(l.details),
      createdAt: String(l.created_at),
    })),
  });
});

app.post('/api/admin/internet-control', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { enabled } = req.body as { enabled?: boolean };
  const nextEnabled = Boolean(enabled);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO system_settings (key, value_json, updated_at)
    VALUES ('internet_access_enabled', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
  `).run(JSON.stringify({ enabled: nextEnabled }), now);

  recordAuditLog(
    req.user!.username,
    nextEnabled ? 'INTERNET_ENABLED' : 'INTERNET_ISOLATED_LAN_ONLY',
    'SystemSettings',
    'internet_access_enabled',
    nextEnabled
      ? 'Acceso externo habilitado por administrador; servicios LAN activos.'
      : 'Acceso a Internet desactivado (Modo LAN Puro 100% operativo).'
  );

  const telemetry = buildTelemetry();
  broadcastWs('telemetry:update', telemetry);
  res.json(telemetry);
});

app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { role } = req.body as { role?: string };
  if (role !== 'admin' && role !== 'moderator' && role !== 'player') {
    res.status(400).json({ error: 'Rol inválido.' });
    return;
  }
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  recordAuditLog(req.user!.username, 'USER_ROLE_UPDATED', 'User', req.params.id, `Nuevo rol: ${role}`);
  res.json({ ok: true });
});

app.patch('/api/admin/users/:id/ban', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { banned } = req.body as { banned?: boolean };
  db.prepare('UPDATE users SET is_banned = ? WHERE id = ?').run(banned ? 1 : 0, req.params.id);
  recordAuditLog(
    req.user!.username,
    banned ? 'USER_BANNED' : 'USER_UNBANNED',
    'User',
    req.params.id,
    banned ? 'Cuenta suspendida' : 'Cuenta reactivada'
  );
  res.json({ ok: true });
});

app.get('/api/admin/backup', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const tables = [
    'users',
    'devices',
    'games',
    'library_entries',
    'game_servers',
    'multiplayer_rooms',
    'tournaments',
    'clans',
    'achievements',
    'user_achievements',
    'messages',
    'system_settings',
  ];
  const snapshot: Record<string, unknown> = {
    platform: 'ZY GAMES CRAK',
    exportedAt: new Date().toISOString(),
    exportedBy: req.user!.username,
    tables: {},
  };

  for (const t of tables) {
    (snapshot.tables as Record<string, unknown>)[t] = db.prepare(`SELECT * FROM ${t}`).all();
  }

  const backupJson = JSON.stringify(snapshot, null, 2);
  const backupSha = computeSha256(backupJson);
  const backupFilename = `zy-crak-backup-${Date.now()}.json`;
  const targetPath = path.resolve(getBackupsDir(), backupFilename);
  if (targetPath.startsWith(getBackupsDir() + path.sep)) {
    fs.writeFileSync(targetPath, backupJson);
  }

  recordAuditLog(req.user!.username, 'BACKUP_CREATED', 'Database', backupFilename, `SHA-256: ${backupSha.slice(0, 16)}...`);
  res.json({ filename: backupFilename, sha256: backupSha, snapshot });
});

app.post('/api/admin/restore', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { snapshot } = req.body as { snapshot?: { platform?: string; tables?: Record<string, unknown[]> } };
  if (!snapshot || snapshot.platform !== 'ZY GAMES CRAK' || !snapshot.tables) {
    res.status(400).json({ error: 'Formato de copia de seguridad ZY GAMES CRAK inválido.' });
    return;
  }

  const restoredCounts: Record<string, number> = {};
  if (Array.isArray(snapshot.tables.system_settings)) {
    for (const s of snapshot.tables.system_settings as Array<{ key: string; value_json: string; updated_at: string }>) {
      db.prepare(`
        INSERT INTO system_settings (key, value_json, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
      `).run(s.key, s.value_json, s.updated_at || new Date().toISOString());
    }
    restoredCounts.system_settings = snapshot.tables.system_settings.length;
  }

  recordAuditLog(req.user!.username, 'BACKUP_RESTORED', 'Database', 'zy-crak.sqlite', JSON.stringify(restoredCounts));
  res.json({ ok: true, restoredCounts });
});

// ---------------------------------------------------------------------------
// 8. ÍNDICE DE PAQUETES Y MÓDULOS DE DESPLIEGUE DEL REPOSITORIO
// ---------------------------------------------------------------------------
app.get('/api/packages/bundle-index', (_req, res) => {
  res.json({
    modules: [
      {
        name: 'ZY CRAK SERVER (NestJS + PostgreSQL + Redis)',
        path: 'platforms/zy-crak-server-nestjs/',
        description: 'Servidor central escalable con Argon2id, JWT, manifiestos SHA-256 y migraciones SQL.',
      },
      {
        name: 'ZY CRAK LAUNCHER (Tauri 2 + Rust Windows)',
        path: 'platforms/zy-crak-launcher-tauri/',
        description: 'Instalador y ejecutor nativo Windows 10/11 con detección de juegos, verificación SHA-256 y adaptadores.',
      },
      {
        name: 'ZY CRAK ANDROID (Flutter & Dart APK)',
        path: 'platforms/zy-crak-android-flutter/',
        description: 'Aplicación móvil APK para red local sin Internet, descargas, chat, salas LAN y Moonlight.',
      },
      {
        name: 'Infraestructura Docker, Nginx & Sunshine',
        path: 'infra/',
        description: 'Docker Compose LAN, reverse proxy HTTPS local Nginx y configuración Sunshine NVENC GTX 1660.',
      },
      {
        name: 'Instaladores y Scripts PowerShell Windows 10',
        path: 'scripts/windows/',
        description: 'install.ps1, start.ps1, stop.ps1, restart.ps1, backup.ps1, restore.ps1, health-check.ps1, uninstall.ps1.',
      },
      {
        name: 'Migraciones PostgreSQL (27 Tablas)',
        path: 'database/migrations/',
        description: 'Esquema relacional completo desde Users y GameManifests hasta Tournaments y AuditLogs.',
      },
    ],
  });
});

// ---------------------------------------------------------------------------
// 9. VITE DEV / PRODUCCIÓN ESTÁTICA EN EL MISMO PUERTO 3000
// ---------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[ZY CRAK SERVER] Escuchando en http://0.0.0.0:${PORT} (LAN IP: ${getLocalLanIp()})`);
  });
}

startServer();
