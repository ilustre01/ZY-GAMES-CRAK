export type GameCategorySlug =
  | 'minecraft'
  | 'gta'
  | 'carreras'
  | 'shooters'
  | 'accion'
  | 'aventura'
  | 'estrategia'
  | 'emuladores'
  | 'retro'
  | 'android'
  | 'otros';

export interface GameCategory {
  id: number;
  slug: GameCategorySlug;
  name: string;
}

export interface GameManifestFile {
  relativePath: string;
  sizeBytes: number;
  sha256: string;
  chunks: number;
}

export interface GameImportMetadata {
  title: string;
  category: GameCategorySlug;
  version: string;
  executableName: string;
  description: string;
  licenseNotice: string;
  licenseConfirmed: boolean;
}

export interface GameImportResult {
  gameId: string;
  title: string;
  version: string;
  packageSha256: string;
  packageSizeBytes: number;
  filesCount: number;
  totalUnpackedBytes: number;
}

export interface GameManifest {
  version: string;
  manifestSha256: string;
  packageFormat?: 'zip';
  packageKind?: 'demo-fixture' | 'licensed';
  chunkSizeBytes: number;
  files: GameManifestFile[];
}

export interface GameRecord {
  id: string;
  slug: string;
  title: string;
  category: GameCategorySlug;
  categoryLabel: string;
  description: string;
  coverUrl: string;
  accentColor: string;
  platforms: Array<'windows' | 'android' | 'linux'>;
  version: string;
  sizeBytes: number;
  sizeLabel: string;
  adapterType: 'minecraft-lan' | 'gta-lan-legit' | 'fps-dedicated' | 'racing-lan' | 'retro-emulator' | 'android-apk' | 'generic-exe';
  executableName: string;
  defaultLaunchArgs: string;
  minRequirements: string;
  recRequirements: string;
  compatibility: string;
  licenseNotice: string;
  isFeatured: boolean;
  isMultiplayerLan: boolean;
  supportsStreaming: boolean;
  totalDownloads: number;
  isDemoPackage?: boolean;
  manifest: GameManifest;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'moderator' | 'player';
  status: 'online' | 'in-game' | 'away' | 'offline';
  xp: number;
  level: number;
  eloRating: number;
  wins: number;
  losses: number;
  rankTier: string;
  clanTag: string | null;
  createdAt: string;
}

export interface LibraryEntry {
  gameId: string;
  installed: boolean;
  installPath: string;
  customArgs: string;
  playTimeMinutes: number;
  lastPlayedAt: string | null;
  isFavorite: boolean;
  installedVersion: string;
  integrityStatus: 'verified' | 'needs_repair' | 'updating';
}

export interface DownloadTask {
  id: string;
  gameId: string;
  gameTitle: string;
  version: string;
  status: 'queued' | 'downloading' | 'paused' | 'verifying' | 'installing' | 'completed' | 'failed';
  priority: number;
  bytesDownloaded: number;
  totalBytes: number;
  speedLimitKbps: number;
  verifiedSha256: boolean;
  expectedSha256: string;
  actualSha256: string;
  chunksCompleted: number;
  totalChunks: number;
}

export interface GameServerRecord {
  id: string;
  name: string;
  gameId: string;
  gameTitle: string;
  hostIp: string;
  port: number;
  adapter: string;
  maxPlayers: number;
  currentPlayers: number;
  status: 'online' | 'starting' | 'stopped';
  tickRate: number;
}

export interface MultiplayerRoom {
  id: string;
  name: string;
  gameId: string;
  gameTitle: string;
  hostUsername: string;
  roomType: 'lan' | 'arena_public' | 'arena_private';
  maxPlayers: number;
  currentPlayers: number;
  players: string[];
  latencyMs: number;
  status: 'waiting' | 'in_progress' | 'finished';
  serverAddress: string;
  createdAt: string;
}

export interface TournamentMatch {
  id: string;
  round: number;
  playerA: string | null;
  playerB: string | null;
  winner: string | null;
  scoreA: number;
  scoreB: number;
}

export interface TournamentRecord {
  id: string;
  name: string;
  gameId: string;
  gameTitle: string;
  format: 'single_elimination' | 'round_robin';
  maxParticipants: number;
  participants: string[];
  status: 'registration' | 'in_progress' | 'completed';
  prizeDescription: string;
  startsAt: string;
  matches: TournamentMatch[];
}

export interface AchievementRecord {
  id: string;
  scope: 'platform' | 'game';
  gameTitle: string | null;
  code: string;
  title: string;
  description: string;
  xpReward: number;
  badgeTier: 'bronze' | 'silver' | 'gold' | 'obsidian';
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface ClanRecord {
  id: string;
  tag: string;
  name: string;
  description: string;
  leaderUsername: string;
  memberCount: number;
  members: string[];
  totalPoints: number;
  wins: number;
  losses: number;
}

export interface ChatMessage {
  id: string;
  senderUsername: string;
  senderRole: string;
  channelType: 'global' | 'direct' | 'clan' | 'room';
  channelId: string;
  content: string;
  createdAt: string;
}

export interface StreamingSession {
  id: string;
  username: string;
  gameTitle: string;
  hostSunshineIp: string;
  moonlightPin: string;
  resolution: '1280x720' | '1920x1080' | '2560x1440';
  fps: 30 | 60 | 120;
  bitrateMbps: number;
  controllerEnabled: boolean;
  status: 'pairing' | 'paired' | 'streaming' | 'ended';
  startedAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface SystemTelemetry {
  serverName: string;
  platformVersion: string;
  internetAccessEnabled: boolean;
  lanModeStatus: 'LAN_ISOLATED_ACTIVE' | 'HYBRID_INTERNET_ALLOWED';
  cpuModel: string;
  cpuUsagePct: number;
  ramTotalGb: number;
  ramUsedGb: number;
  gpuModel: string;
  gpuVramUsedMb: number;
  storageTotalGb: number;
  storageUsedGb: number;
  connectedUsers: number;
  maxUsersCapacity: number;
  activeDownloads: number;
  activeServers: number;
  uptimeSeconds: number;
  lanIp: string;
}
