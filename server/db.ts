import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { zipSync, strToU8 } from 'fflate';
import { computeSha256, formatBytes } from '../src/core/platformLogic';

const DATA_DIR = path.resolve(process.cwd(), process.env.ZY_CRAK_DATA_DIR || './zy-crak-data');
const PACKAGES_DIR = path.resolve(DATA_DIR, 'packages');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PACKAGES_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });

export const dbPath = path.join(DATA_DIR, 'zy-crak.sqlite');
export const db = new DatabaseSync(dbPath);

export function getPackagesDir(): string {
  return PACKAGES_DIR;
}

export function getBackupsDir(): string {
  return BACKUPS_DIR;
}

export function initializeDatabase(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      status TEXT NOT NULL DEFAULT 'online',
      xp INTEGER NOT NULL DEFAULT 120,
      level INTEGER NOT NULL DEFAULT 1,
      elo_rating INTEGER NOT NULL DEFAULT 1200,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      clan_tag TEXT,
      is_banned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_name TEXT NOT NULL,
      platform TEXT NOT NULL,
      lan_ip TEXT NOT NULL,
      is_authorized INTEGER NOT NULL DEFAULT 1,
      last_connected_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL,
      description TEXT NOT NULL,
      cover_url TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      platforms_json TEXT NOT NULL,
      version TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      size_label TEXT NOT NULL,
      adapter_type TEXT NOT NULL,
      executable_name TEXT NOT NULL,
      default_launch_args TEXT NOT NULL,
      min_requirements TEXT NOT NULL,
      rec_requirements TEXT NOT NULL,
      compatibility TEXT NOT NULL,
      license_notice TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_multiplayer_lan INTEGER NOT NULL DEFAULT 0,
      supports_streaming INTEGER NOT NULL DEFAULT 1,
      total_downloads INTEGER NOT NULL DEFAULT 0,
      manifest_json TEXT NOT NULL,
      package_filename TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_entries (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      installed INTEGER NOT NULL DEFAULT 0,
      install_path TEXT NOT NULL,
      custom_args TEXT NOT NULL DEFAULT '',
      play_time_minutes INTEGER NOT NULL DEFAULT 0,
      last_played_at TEXT,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      installed_version TEXT NOT NULL,
      integrity_status TEXT NOT NULL DEFAULT 'verified',
      PRIMARY KEY (user_id, game_id)
    );

    CREATE TABLE IF NOT EXISTS downloads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      game_title TEXT NOT NULL,
      version TEXT NOT NULL,
      status TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 5,
      bytes_downloaded INTEGER NOT NULL DEFAULT 0,
      total_bytes INTEGER NOT NULL,
      speed_limit_kbps INTEGER NOT NULL DEFAULT 0,
      verified_sha256 INTEGER NOT NULL DEFAULT 0,
      expected_sha256 TEXT NOT NULL,
      actual_sha256 TEXT NOT NULL DEFAULT '',
      chunks_completed INTEGER NOT NULL DEFAULT 0,
      total_chunks INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS game_servers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      game_title TEXT NOT NULL,
      host_ip TEXT NOT NULL,
      port INTEGER NOT NULL,
      adapter TEXT NOT NULL,
      max_players INTEGER NOT NULL,
      current_players INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'online',
      tick_rate INTEGER NOT NULL DEFAULT 64
    );

    CREATE TABLE IF NOT EXISTS multiplayer_rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      game_title TEXT NOT NULL,
      host_username TEXT NOT NULL,
      room_type TEXT NOT NULL,
      max_players INTEGER NOT NULL,
      players_json TEXT NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 3,
      status TEXT NOT NULL DEFAULT 'waiting',
      server_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      game_title TEXT NOT NULL,
      format TEXT NOT NULL,
      max_participants INTEGER NOT NULL,
      participants_json TEXT NOT NULL,
      status TEXT NOT NULL,
      prize_description TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      matches_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clans (
      id TEXT PRIMARY KEY,
      tag TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      leader_username TEXT NOT NULL,
      members_json TEXT NOT NULL,
      total_points INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL,
      game_title TEXT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      xp_reward INTEGER NOT NULL,
      badge_tier TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, achievement_id)
    );

    CREATE TABLE IF NOT EXISTS friends (
      id TEXT PRIMARY KEY,
      requester_username TEXT NOT NULL,
      addressee_username TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (requester_username, addressee_username)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_username TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      channel_type TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS streaming_sessions (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      game_title TEXT NOT NULL,
      host_sunshine_ip TEXT NOT NULL,
      moonlight_pin TEXT NOT NULL,
      resolution TEXT NOT NULL,
      fps INTEGER NOT NULL,
      bitrate_mbps INTEGER NOT NULL,
      controller_enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_username TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  seedInitialData();
  migrateLegacyPlaceholderPackages();
}

export interface LocalPackageArtifact {
  filename: string;
  sha256: string;
  sizeBytes: number;
  files: Array<{ relativePath: string; sizeBytes: number; sha256: string; chunks: number }>;
}

export function createLocalPackageArtifact(
  slug: string,
  title: string,
  version: string,
  payloadRepeatKb: number
): LocalPackageArtifact {
  const safeSlug = slug.toLowerCase();
  const safeVersion = version.trim().replace(/[^a-zA-Z0-9._-]/g, '-');
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(safeSlug) || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(safeVersion)) {
    throw new Error('Identificador de paquete inválido.');
  }

  const filename = `${safeSlug}-${safeVersion}.zip`;
  const filePath = path.join(PACKAGES_DIR, filename);
  const readme = strToU8([
    'ZY GAMES CRAK — PAQUETE DE DEMOSTRACIÓN',
    '',
    `Título: ${title}`,
    `Identificador: ${safeSlug}`,
    `Versión: ${safeVersion}`,
    '',
    'Este archivo es una muestra técnica para validar el instalador ZY CRAK.',
    'No contiene un videojuego, instalador comercial ni ejecutable.',
    'No es posible jugar este paquete.',
    '',
    'Para publicar un juego real, el administrador debe aportar un ZIP autorizado',
    'con su ejecutable, recursos y manifiesto SHA-256 correspondiente.',
    '',
  ].join('\n'));
  const payloadBytes = Math.max(64, Math.min(4096, Math.floor(payloadRepeatKb))) * 1024;
  const seed = crypto.createHash('sha256').update(`${safeSlug}:${safeVersion}:demo-fixture`).digest();
  const fixture = Buffer.allocUnsafe(payloadBytes);
  for (let i = 0; i < fixture.length; i += 1) {
    fixture[i] = seed[i % seed.length] ^ (i & 0xff);
  }

  const readmeBuffer = Buffer.from(readme);
  const files = [
    {
      relativePath: 'README_ZY_CRAK_DEMO.txt',
      sizeBytes: readmeBuffer.length,
      sha256: computeSha256(readmeBuffer),
      chunks: Math.max(1, Math.ceil(readmeBuffer.length / 65536)),
    },
    {
      relativePath: 'fixture-data.bin',
      sizeBytes: fixture.length,
      sha256: computeSha256(fixture),
      chunks: Math.max(1, Math.ceil(fixture.length / 65536)),
    },
  ];

  if (!fs.existsSync(filePath)) {
    const archive = Buffer.from(
      zipSync(
        {
          'README_ZY_CRAK_DEMO.txt': readmeBuffer,
          'fixture-data.bin': fixture,
        },
        { level: 0 }
      )
    );
    fs.writeFileSync(filePath, archive, { flag: 'wx' });
  }

  const archiveBytes = fs.readFileSync(filePath);
  return {
    filename,
    sha256: computeSha256(archiveBytes),
    sizeBytes: archiveBytes.length,
    files,
  };
}

function migrateLegacyPlaceholderPackages(): void {
  const rows = db
    .prepare('SELECT id, slug, title, version, size_bytes, package_filename, manifest_json FROM games')
    .all() as Array<Record<string, unknown>>;

  for (const row of rows) {
    let manifest: Record<string, unknown> = {};
    try {
      manifest = JSON.parse(String(row.manifest_json)) as Record<string, unknown>;
    } catch {
      manifest = {};
    }

    const packageFilename = String(row.package_filename);
    if (manifest.packageFormat === 'zip' && manifest.packageKind === 'demo-fixture' && packageFilename.endsWith('.zip')) {
      continue;
    }

    // Older repository versions generated synthetic .bin files. Migrate those
    // records to an explicit ZIP demo fixture; never interpret them as game files.
    if (!packageFilename.endsWith('.zycrak.bin') && manifest.packageFormat === 'zip') {
      continue;
    }

    const payloadKb = Math.max(64, Math.min(4096, Math.ceil(Number(row.size_bytes || 65536) / 1024)));
    const artifact = createLocalPackageArtifact(
      String(row.slug),
      String(row.title),
      String(row.version),
      payloadKb
    );
    const nextManifest = {
      version: String(row.version),
      manifestSha256: artifact.sha256,
      packageFormat: 'zip',
      packageKind: 'demo-fixture',
      chunkSizeBytes: 65536,
      files: artifact.files,
    };

    db.prepare(
      'UPDATE games SET package_filename = ?, size_bytes = ?, size_label = ?, manifest_json = ? WHERE id = ?'
    ).run(
      artifact.filename,
      artifact.sizeBytes,
      formatBytes(artifact.sizeBytes),
      JSON.stringify(nextManifest),
      String(row.id)
    );
  }
}

function seedInitialData(): void {
  const existingSetting = db.prepare('SELECT key FROM system_settings WHERE key = ?').get('internet_access_enabled');
  if (!existingSetting) {
    const now = new Date().toISOString();
    db.prepare('INSERT INTO system_settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
      'internet_access_enabled',
      JSON.stringify({ enabled: false }),
      now
    );
  }

  const gameCountRow = db.prepare('SELECT COUNT(*) as count FROM games').get() as { count: number };
  if (gameCountRow.count === 0) {
    const seedGames = [
      {
        id: 'game-voxel-realms',
        slug: 'voxel-realms-lan',
        title: 'Minecraft LAN Edition (Paper/Fabric Pack)',
        category: 'minecraft',
        categoryLabel: 'Minecraft',
        description: 'Edición optimizada para servidor dedicado PaperMC y clientes LAN con packs de rendimiento, soporte TCP/UDP local y verificación oficial de cuenta/licencia.',
        coverUrl: '/assets/images/cover_voxel_realms_1796707084071.jpg',
        accentColor: '#39FF14',
        platforms: ['windows', 'linux', 'android'],
        version: '1.21.4-lan.2',
        displaySizeLabel: '1.4 GB',
        payloadKb: 512,
        adapterType: 'minecraft-lan',
        executableName: 'zy-minecraft-launcher.exe',
        defaultLaunchArgs: '--lan-server=192.168.1.10:25565 --offline-lan-pack',
        minRequirements: 'Intel Core i3 · 4 GB RAM · OpenGL 4.4',
        recRequirements: 'Intel Core i5 · 8 GB RAM · GTX 1050 / 1660',
        compatibility: 'Windows 10/11 · Android APK (Pojav/Bedrock LAN)',
        licenseNotice: 'Distribución de paquete de configuración, mods libres y adaptador LAN; requiere licencia legítima del cliente base.',
        isFeatured: 1,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 184,
      },
      {
        id: 'game-tactical-strike',
        slug: 'tactical-strike-cs-lan',
        title: 'Tactical Strike: LAN Arena',
        category: 'shooters',
        categoryLabel: 'Shooters',
        description: 'Shooter táctico 5v5 de baja latencia optimizado para torneos en red local a 128 ticks con soporte dedicado para ZY CRAK ARENA y verificación de partidas.',
        coverUrl: '/assets/images/cover_tactical_strike_1796707083650.jpg',
        accentColor: '#39FF14',
        platforms: ['windows'],
        version: '2.4.1',
        displaySizeLabel: '6.8 GB',
        payloadKb: 768,
        adapterType: 'fps-dedicated',
        executableName: 'TacticalStrikeWin64.exe',
        defaultLaunchArgs: '-tickrate 128 -novid -lan',
        minRequirements: 'Core i5-8400 · 8 GB RAM · GTX 1050 Ti',
        recRequirements: 'Core i5-10400 · 16 GB RAM · GTX 1660',
        compatibility: 'Windows 10/11 · Streaming Sunshine 120 FPS',
        licenseNotice: 'Paquete oficial LAN competitivo autorizado para distribución en red local.',
        isFeatured: 1,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 142,
      },
      {
        id: 'game-neon-drift',
        slug: 'neon-drift-gp',
        title: 'Apex Drift: Midnight Circuit',
        category: 'carreras',
        categoryLabel: 'Carreras',
        description: 'Simulador arcade de derrape y circuito nocturno con soporte para hasta 16 pilotos en red LAN local, telemetría en tiempo real y compatibilidad total con mandos.',
        coverUrl: '/assets/images/cover_neon_drift_1796707084593.jpg',
        accentColor: '#22C55E',
        platforms: ['windows', 'android'],
        version: '3.1.0',
        displaySizeLabel: '4.2 GB',
        payloadKb: 384,
        adapterType: 'racing-lan',
        executableName: 'ApexDriftLAN.exe',
        defaultLaunchArgs: '--lan-lobby --fps=120',
        minRequirements: 'Core i3 · 8 GB RAM · DirectX 11',
        recRequirements: 'Core i5 · 16 GB RAM · GTX 1660',
        compatibility: 'Windows 10 · Moonlight Android TV / Tablet',
        licenseNotice: 'Licencia de distribución local verificada por el administrador de ZY GAMES CRAK.',
        isFeatured: 1,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 118,
      },
      {
        id: 'game-san-andreas-lan',
        slug: 'gta-san-andreas-lan-bridge',
        title: 'GTA Multiplayer LAN Bridge (OpenMP / FiveM Local)',
        category: 'gta',
        categoryLabel: 'GTA',
        description: 'Adaptador legítimo y puente de servidor dedicado LAN para OpenMP y entornos FiveM locales privados, preservando licencias oficiales instaladas en cada equipo.',
        coverUrl: '/assets/images/cover_san_andreas_lan_1796707083977.jpg',
        accentColor: '#39FF14',
        platforms: ['windows'],
        version: '1.6.0-omp',
        displaySizeLabel: '890 MB',
        payloadKb: 256,
        adapterType: 'gta-lan-legit',
        executableName: 'zy-gta-omp-bridge.exe',
        defaultLaunchArgs: '--connect-lan=192.168.1.10:7777 --verify-retail-install',
        minRequirements: 'Core i5 · 8 GB RAM · Copia legítima instalada',
        recRequirements: 'Core i5 · 16 GB RAM · GTX 1660',
        compatibility: 'Windows 10/11 · Requiere instalación original verificada',
        licenseNotice: 'Adaptador exclusivamente técnico para servidor LAN OpenMP/FiveM; no distribuye binarios comerciales sin licencia.',
        isFeatured: 1,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 165,
      },
      {
        id: 'game-shadow-citadel',
        slug: 'shadow-citadel-action',
        title: 'Shadow Protocol: Zero Dawn',
        category: 'accion',
        categoryLabel: 'Acción',
        description: 'Acción cooperativa táctica para 4 jugadores en LAN local con misiones procedimentales y soporte completo para mandos vía Sunshine.',
        coverUrl: '',
        accentColor: '#39FF14',
        platforms: ['windows'],
        version: '1.2.0',
        displaySizeLabel: '5.1 GB',
        payloadKb: 192,
        adapterType: 'generic-exe',
        executableName: 'ShadowProtocol.exe',
        defaultLaunchArgs: '-coop-lan',
        minRequirements: 'Core i5 · 8 GB RAM · GTX 1050',
        recRequirements: 'Core i5 · 16 GB RAM · GTX 1660',
        compatibility: 'Windows 10/11',
        licenseNotice: 'Contenido independiente autorizado en servidor local.',
        isFeatured: 0,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 76,
      },
      {
        id: 'game-horizon-odyssey',
        slug: 'horizon-odyssey-adventure',
        title: 'Aether Odyssey: Lost Arch',
        category: 'aventura',
        categoryLabel: 'Aventura',
        description: 'Aventura narrativa de exploración y puzles ambientales con guardado sincronizado contra el servidor ZY CRAK SERVER en la red doméstica.',
        coverUrl: '',
        accentColor: '#38BDF8',
        platforms: ['windows'],
        version: '1.0.8',
        displaySizeLabel: '3.6 GB',
        payloadKb: 160,
        adapterType: 'generic-exe',
        executableName: 'AetherOdyssey.exe',
        defaultLaunchArgs: '--cloud-sync=local-lan',
        minRequirements: 'Core i3 · 8 GB RAM · GPU 2GB',
        recRequirements: 'Core i5 · 16 GB RAM · GTX 1660',
        compatibility: 'Windows 10 · Streaming Moonlight',
        licenseNotice: 'Paquete local autorizado para la biblioteca ZY GAMES CRAK.',
        isFeatured: 0,
        isMultiplayerLan: 0,
        supportsStreaming: 1,
        totalDownloads: 54,
      },
      {
        id: 'game-iron-dominion',
        slug: 'iron-dominion-rts',
        title: 'Iron Dominion: LAN Command',
        category: 'estrategia',
        categoryLabel: 'Estrategia',
        description: 'Estrategia en tiempo real (RTS) hasta 8 comandantes simultáneos en red LAN sin latencia de Internet ni servidores externos.',
        coverUrl: '',
        accentColor: '#F59E0B',
        platforms: ['windows'],
        version: '2.0.4',
        displaySizeLabel: '2.9 GB',
        payloadKb: 160,
        adapterType: 'generic-exe',
        executableName: 'IronDominionRTS.exe',
        defaultLaunchArgs: '--lan-matchmaking',
        minRequirements: 'Core i3 · 8 GB RAM',
        recRequirements: 'Core i5 · 16 GB RAM',
        compatibility: 'Windows 10/11',
        licenseNotice: 'Distribución local autorizada.',
        isFeatured: 0,
        isMultiplayerLan: 1,
        supportsStreaming: 0,
        totalDownloads: 63,
      },
      {
        id: 'game-retroarch-crak',
        slug: 'zy-retroarch-hub',
        title: 'ZY CRAK RetroArch Core Suite',
        category: 'emuladores',
        categoryLabel: 'Emuladores',
        description: 'Suite de emulación preconfigurada con Netplay LAN automático para partidas cooperativas y competitivas desde PC y Android.',
        coverUrl: '',
        accentColor: '#39FF14',
        platforms: ['windows', 'android'],
        version: '1.19.1-crak',
        displaySizeLabel: '420 MB',
        payloadKb: 256,
        adapterType: 'retro-emulator',
        executableName: 'retroarch.exe',
        defaultLaunchArgs: '--netplay-lan --fullscreen',
        minRequirements: 'Cualquier CPU x64 / ARM64 · 2 GB RAM',
        recRequirements: 'Core i5 · 4 GB RAM',
        compatibility: 'Windows 10 · Android 10+',
        licenseNotice: 'Software libre bajo licencia GPLv3; los usuarios aportan sus copias de seguridad legales.',
        isFeatured: 0,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 129,
      },
      {
        id: 'game-pixel-brawlers',
        slug: 'pixel-brawlers-94',
        title: 'Cyber Brawlers 94 (Homebrew)',
        category: 'retro',
        categoryLabel: 'Retro',
        description: 'Beat-em-up arcade homebrew a 60 FPS bloqueados con netplay rollback integrado para hasta 4 jugadores en sala LAN.',
        coverUrl: '',
        accentColor: '#A855F7',
        platforms: ['windows', 'android'],
        version: '1.4.2',
        displaySizeLabel: '185 MB',
        payloadKb: 128,
        adapterType: 'retro-emulator',
        executableName: 'CyberBrawlers94.exe',
        defaultLaunchArgs: '--rollback-lan',
        minRequirements: '2 GB RAM · OpenGL 3.0',
        recRequirements: '4 GB RAM',
        compatibility: 'Windows · Android APK',
        licenseNotice: 'Juego Homebrew libre incluido en el catálogo oficial ZY GAMES CRAK.',
        isFeatured: 0,
        isMultiplayerLan: 1,
        supportsStreaming: 1,
        totalDownloads: 91,
      },
      {
        id: 'game-zy-crak-mobile-arena',
        slug: 'arena-blitz-android',
        title: 'Arena Blitz APK (Android LAN)',
        category: 'android',
        categoryLabel: 'Android',
        description: 'Título competitivo nativo Android diseñado para juego cruzado en la misma red Wi-Fi del router local sin consumir datos móviles.',
        coverUrl: '',
        accentColor: '#39FF14',
        platforms: ['android'],
        version: '1.3.0-apk',
        displaySizeLabel: '310 MB',
        payloadKb: 192,
        adapterType: 'android-apk',
        executableName: 'zy-arena-blitz-v1.3.0.apk',
        defaultLaunchArgs: '--lan-discovery',
        minRequirements: 'Android 10 · 3 GB RAM · Wi-Fi 5GHz',
        recRequirements: 'Android 12+ · 6 GB RAM',
        compatibility: 'Android Phones & Tablets',
        licenseNotice: 'APK firmado localmente por ZY GAMES CRAK.',
        isFeatured: 0,
        isMultiplayerLan: 1,
        supportsStreaming: 0,
        totalDownloads: 88,
      },
      {
        id: 'game-tabletop-lan',
        slug: 'chess-tactics-lan',
        title: 'Grandmaster LAN Chess & Tabletop',
        category: 'otros',
        categoryLabel: 'Otros videojuegos',
        description: 'Mesa táctica multijugador para torneos rápidos suizos y relojes competitivos dentro de la comunidad local ZY CRAK.',
        coverUrl: '',
        accentColor: '#E2E8F0',
        platforms: ['windows', 'android'],
        version: '1.1.0',
        displaySizeLabel: '140 MB',
        payloadKb: 96,
        adapterType: 'generic-exe',
        executableName: 'GrandmasterLAN.exe',
        defaultLaunchArgs: '--clock=5+3',
        minRequirements: '2 GB RAM',
        recRequirements: '4 GB RAM',
        compatibility: 'Windows · Android · Navegador LAN',
        licenseNotice: 'Licencia libre MIT/Apache para ZY GAMES CRAK.',
        isFeatured: 0,
        isMultiplayerLan: 1,
        supportsStreaming: 0,
        totalDownloads: 42,
      },
    ];

    const insertGame = db.prepare(`
      INSERT INTO games (
        id, slug, title, category, category_label, description, cover_url, accent_color,
        platforms_json, version, size_bytes, size_label, adapter_type, executable_name,
        default_launch_args, min_requirements, rec_requirements, compatibility,
        license_notice, is_featured, is_multiplayer_lan, supports_streaming, total_downloads,
        manifest_json, package_filename
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const g of seedGames) {
      const artifact = createLocalPackageArtifact(g.slug, g.title, g.version, g.payloadKb);
      const manifest = {
        version: g.version,
        manifestSha256: artifact.sha256,
        packageFormat: 'zip',
        packageKind: 'demo-fixture',
        chunkSizeBytes: 65536,
        files: artifact.files,
      };

      insertGame.run(
        g.id,
        g.slug,
        g.title,
        g.category,
        g.categoryLabel,
        g.description,
        g.coverUrl,
        g.accentColor,
        JSON.stringify(g.platforms),
        g.version,
        artifact.sizeBytes,
        formatBytes(artifact.sizeBytes),
        g.adapterType,
        g.executableName,
        g.defaultLaunchArgs,
        g.minRequirements,
        g.recRequirements,
        g.compatibility,
        g.licenseNotice,
        g.isFeatured,
        g.isMultiplayerLan,
        g.supportsStreaming,
        g.totalDownloads,
        JSON.stringify(manifest),
        artifact.filename
      );
    }
  }

  const serverCount = db.prepare('SELECT COUNT(*) as count FROM game_servers').get() as { count: number };
  if (serverCount.count === 0) {
    const insertServer = db.prepare(`
      INSERT INTO game_servers (id, name, game_id, game_title, host_ip, port, adapter, max_players, current_players, status, tick_rate)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertServer.run('srv-mc-01', 'ZY CRAK Survival & PvP PaperMC #1', 'game-voxel-realms', 'Minecraft LAN Edition (Paper/Fabric Pack)', '192.168.1.10', 25565, 'minecraft-papermc', 40, 12, 'online', 20);
    insertServer.run('srv-fps-01', 'ZY CRAK Arena 128-Tick #1', 'game-tactical-strike', 'Tactical Strike: LAN Arena', '192.168.1.10', 27015, 'srcds-lan', 10, 8, 'online', 128);
    insertServer.run('srv-gta-01', 'ZY CRAK OpenMP Freeroam LAN', 'game-san-andreas-lan', 'GTA Multiplayer LAN Bridge (OpenMP / FiveM Local)', '192.168.1.10', 7777, 'openmp-lan', 32, 6, 'online', 60);
    insertServer.run('srv-race-01', 'Midnight Circuit Dedicated LAN', 'game-neon-drift', 'Apex Drift: Midnight Circuit', '192.168.1.10', 28000, 'racing-udp', 16, 4, 'online', 60);
  }

  const achCount = db.prepare('SELECT COUNT(*) as count FROM achievements').get() as { count: number };
  if (achCount.count === 0) {
    const insertAch = db.prepare(`
      INSERT INTO achievements (id, scope, game_title, code, title, description, xp_reward, badge_tier)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAch.run('ach-1', 'platform', null, 'CRAK_FIRST_BOOT', 'Conexión Inicial LAN', 'Inicia sesión por primera vez en el ecosistema independiente ZY GAMES CRAK.', 100, 'bronze');
    insertAch.run('ach-2', 'platform', null, 'CRAK_SHA256_VERIFIED', 'Integridad Blindada', 'Completa una descarga local verificada al 100% mediante hash SHA-256.', 150, 'silver');
    insertAch.run('ach-3', 'platform', null, 'CRAK_TOURNAMENT_VICTOR', 'Campeón de ZY CRAK LEAGUE', 'Gana un enfrentamiento oficial verificado dentro de un torneo LAN.', 500, 'gold');
    insertAch.run('ach-4', 'platform', null, 'CRAK_STREAM_OPERATOR', 'Operador Sunshine LAN', 'Empareja un cliente Android o portátil vía Sunshine/Moonlight.', 200, 'silver');
    insertAch.run('ach-5', 'game', 'Minecraft LAN Edition (Paper/Fabric Pack)', 'MC_DRAGON_SLAYER', 'Conquistador del End LAN', 'Derrota al Dragón del End junto a tu escuadrón en el servidor PaperMC local.', 350, 'obsidian');
    insertAch.run('ach-6', 'game', 'Tactical Strike: LAN Arena', 'TS_ACE_ROUND', 'Ronda Perfecta 5v5', 'Consigue 5 eliminaciones en una sola ronda competitiva 128-Tick.', 400, 'gold');
  }

  const clanCount = db.prepare('SELECT COUNT(*) as count FROM clans').get() as { count: number };
  if (clanCount.count === 0) {
    const insertClan = db.prepare(`
      INSERT INTO clans (id, tag, name, description, leader_username, members_json, total_points, wins, losses)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertClan.run('clan-crak', 'CRAK', 'Escuadrón Obsidiana', 'Equipo fundador competitivo de la red ZY GAMES CRAK.', 'Sistema', JSON.stringify(['Sistema']), 2450, 18, 4);
    insertClan.run('clan-volt', 'VOLT', 'Voltaje LAN', 'Especialistas en shooters 128-Tick y circuitos nocturnos.', 'Sistema', JSON.stringify(['Sistema']), 1980, 14, 7);
  }

  const tourCount = db.prepare('SELECT COUNT(*) as count FROM tournaments').get() as { count: number };
  if (tourCount.count === 0) {
    const insertTour = db.prepare(`
      INSERT INTO tournaments (id, name, game_id, game_title, format, max_participants, participants_json, status, prize_description, starts_at, matches_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertTour.run(
      'tour-apertura-lan',
      'Copa Inaugural ZY CRAK LEAGUE — Shooter 5v5',
      'game-tactical-strike',
      'Tactical Strike: LAN Arena',
      'single_elimination',
      16,
      JSON.stringify([]),
      'registration',
      'Medalla Obsidiana + 1,000 XP + Trofeo LAN Local',
      '2026-12-12T20:00:00.000Z',
      JSON.stringify([])
    );
    insertTour.run(
      'tour-drift-night',
      'Grand Prix Nocturno LAN',
      'game-neon-drift',
      'Apex Drift: Midnight Circuit',
      'single_elimination',
      8,
      JSON.stringify([]),
      'registration',
      'Insignia Oro Piloto + 600 XP',
      '2026-12-14T21:00:00.000Z',
      JSON.stringify([])
    );
  }

  const roomCount = db.prepare('SELECT COUNT(*) as count FROM multiplayer_rooms').get() as { count: number };
  if (roomCount.count === 0) {
    db.prepare(`
      INSERT INTO multiplayer_rooms (id, name, game_id, game_title, host_username, room_type, max_players, players_json, latency_ms, status, server_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'room-mc-principal',
      'Survival LAN Principal — Base Router',
      'game-voxel-realms',
      'Minecraft LAN Edition (Paper/Fabric Pack)',
      'ZY CRAK SERVER',
      'lan',
      20,
      JSON.stringify(['ZY CRAK SERVER']),
      2,
      'waiting',
      '192.168.1.10:25565',
      new Date().toISOString()
    );
  }
}

export function recordAuditLog(actorUsername: string, action: string, targetType: string, targetId: string, details: string): void {
  db.prepare(`
    INSERT INTO audit_logs (actor_username, action, target_type, target_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actorUsername, action, targetType, targetId, details, new Date().toISOString());
}
