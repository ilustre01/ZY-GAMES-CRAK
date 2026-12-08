-- ============================================================================
-- ZY GAMES CRAK — ESQUEMA OFICIAL DE BASE DE DATOS (PostgreSQL 16+)
-- Archivo: database/migrations/001_initial_schema.sql
-- Descripción: Migración inicial completa para infraestructura local / LAN.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Roles
CREATE TABLE IF NOT EXISTS "Roles" (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users
CREATE TABLE IF NOT EXISTS "Users" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(40) NOT NULL UNIQUE,
    display_name VARCHAR(80) NOT NULL,
    email VARCHAR(120) UNIQUE,
    password_hash TEXT NOT NULL,
    role_id INTEGER NOT NULL REFERENCES "Roles"(id) ON DELETE RESTRICT,
    avatar_url TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'in-game', 'away', 'offline')),
    current_game_id UUID,
    xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
    level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
    is_banned BOOLEAN NOT NULL DEFAULT FALSE,
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_username ON "Users"(username);
CREATE INDEX idx_users_status ON "Users"(status);

-- 3. Devices
CREATE TABLE IF NOT EXISTS "Devices" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    device_name VARCHAR(100) NOT NULL,
    platform VARCHAR(32) NOT NULL CHECK (platform IN ('windows', 'android', 'linux', 'tablet', 'streaming')),
    mac_address VARCHAR(32),
    lan_ip INET,
    hardware_fingerprint VARCHAR(128) NOT NULL,
    is_authorized BOOLEAN NOT NULL DEFAULT TRUE,
    last_connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, hardware_fingerprint)
);
CREATE INDEX idx_devices_user ON "Devices"(user_id);

-- 4. Sessions
CREATE TABLE IF NOT EXISTS "Sessions" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    device_id UUID REFERENCES "Devices"(id) ON DELETE SET NULL,
    token_jti VARCHAR(128) NOT NULL UNIQUE,
    ip_address INET,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_user_active ON "Sessions"(user_id, expires_at) WHERE revoked_at IS NULL;

-- 5. Categories
CREATE TABLE IF NOT EXISTS "Categories" (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(60) NOT NULL UNIQUE,
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- 6. Games
CREATE TABLE IF NOT EXISTS "Games" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(80) NOT NULL UNIQUE,
    title VARCHAR(140) NOT NULL,
    category_id INTEGER NOT NULL REFERENCES "Categories"(id) ON DELETE RESTRICT,
    description TEXT NOT NULL,
    cover_url TEXT NOT NULL,
    screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
    platforms JSONB NOT NULL DEFAULT '["windows"]'::jsonb,
    adapter_type VARCHAR(40) NOT NULL DEFAULT 'generic-exe',
    executable_name VARCHAR(160) NOT NULL,
    default_launch_args TEXT DEFAULT '',
    min_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
    rec_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
    license_notice TEXT NOT NULL,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_multiplayer_lan BOOLEAN NOT NULL DEFAULT FALSE,
    supports_streaming BOOLEAN NOT NULL DEFAULT TRUE,
    total_downloads BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_games_category ON "Games"(category_id);
CREATE INDEX idx_games_featured ON "Games"(is_featured);

-- 7. GameVersions
CREATE TABLE IF NOT EXISTS "GameVersions" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    version_tag VARCHAR(40) NOT NULL,
    changelog TEXT NOT NULL DEFAULT '',
    total_size_bytes BIGINT NOT NULL CHECK (total_size_bytes >= 0),
    is_latest BOOLEAN NOT NULL DEFAULT TRUE,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (game_id, version_tag)
);
CREATE INDEX idx_game_versions_game ON "GameVersions"(game_id, is_latest);

-- 8. GameManifests
CREATE TABLE IF NOT EXISTS "GameManifests" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_id UUID NOT NULL UNIQUE REFERENCES "GameVersions"(id) ON DELETE CASCADE,
    manifest_sha256 CHAR(64) NOT NULL,
    chunk_size_bytes INTEGER NOT NULL DEFAULT 4194304,
    file_count INTEGER NOT NULL DEFAULT 0,
    manifest_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. GameFiles
CREATE TABLE IF NOT EXISTS "GameFiles" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_id UUID NOT NULL REFERENCES "GameVersions"(id) ON DELETE CASCADE,
    relative_path TEXT NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
    sha256_hash CHAR(64) NOT NULL,
    chunk_hashes JSONB NOT NULL DEFAULT '[]'::jsonb,
    UNIQUE (version_id, relative_path)
);
CREATE INDEX idx_game_files_version ON "GameFiles"(version_id);

-- 10. Downloads
CREATE TABLE IF NOT EXISTS "Downloads" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    device_id UUID REFERENCES "Devices"(id) ON DELETE SET NULL,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    version_id UUID NOT NULL REFERENCES "GameVersions"(id) ON DELETE CASCADE,
    status VARCHAR(24) NOT NULL CHECK (status IN ('queued', 'downloading', 'paused', 'verifying', 'completed', 'failed')),
    priority INTEGER NOT NULL DEFAULT 5 CHECK (priority BETWEEN 1 AND 10),
    bytes_downloaded BIGINT NOT NULL DEFAULT 0,
    total_bytes BIGINT NOT NULL DEFAULT 0,
    speed_limit_kbps INTEGER NOT NULL DEFAULT 0,
    verified_sha256 BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_downloads_user_status ON "Downloads"(user_id, status);

-- 11. Installations
CREATE TABLE IF NOT EXISTS "Installations" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    device_id UUID REFERENCES "Devices"(id) ON DELETE SET NULL,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    version_id UUID NOT NULL REFERENCES "GameVersions"(id) ON DELETE RESTRICT,
    install_path TEXT NOT NULL,
    custom_args TEXT NOT NULL DEFAULT '',
    play_time_minutes INTEGER NOT NULL DEFAULT 0,
    integrity_status VARCHAR(24) NOT NULL DEFAULT 'verified' CHECK (integrity_status IN ('verified', 'needs_repair', 'updating')),
    last_played_at TIMESTAMPTZ,
    installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, game_id)
);

-- 12. Favorites
CREATE TABLE IF NOT EXISTS "Favorites" (
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, game_id)
);

-- 13. Friends
CREATE TABLE IF NOT EXISTS "Friends" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'accepted', 'blocked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (requester_id <> addressee_id),
    UNIQUE (requester_id, addressee_id)
);

-- 14. Messages
CREATE TABLE IF NOT EXISTS "Messages" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    recipient_id UUID REFERENCES "Users"(id) ON DELETE CASCADE,
    channel_type VARCHAR(24) NOT NULL CHECK (channel_type IN ('global', 'direct', 'clan', 'room')),
    channel_id VARCHAR(80) NOT NULL DEFAULT 'lan-general',
    content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_messages_channel ON "Messages"(channel_type, channel_id, created_at DESC);

-- 15. Achievements
CREATE TABLE IF NOT EXISTS "Achievements" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID REFERENCES "Games"(id) ON DELETE CASCADE,
    scope VARCHAR(20) NOT NULL CHECK (scope IN ('platform', 'game')),
    code VARCHAR(60) NOT NULL UNIQUE,
    title VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    xp_reward INTEGER NOT NULL DEFAULT 50 CHECK (xp_reward >= 0),
    badge_tier VARCHAR(20) NOT NULL CHECK (badge_tier IN ('bronze', 'silver', 'gold', 'obsidian'))
);

-- 16. UserAchievements
CREATE TABLE IF NOT EXISTS "UserAchievements" (
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    achievement_id UUID NOT NULL REFERENCES "Achievements"(id) ON DELETE CASCADE,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_by_server BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (user_id, achievement_id)
);

-- 17. GameServers
CREATE TABLE IF NOT EXISTS "GameServers" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    host_ip INET NOT NULL,
    port INTEGER NOT NULL CHECK (port BETWEEN 1024 AND 65535),
    adapter VARCHAR(40) NOT NULL,
    max_players INTEGER NOT NULL DEFAULT 20,
    current_players INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'starting', 'stopped', 'maintenance')),
    tick_rate INTEGER NOT NULL DEFAULT 64,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. MultiplayerRooms
CREATE TABLE IF NOT EXISTS "MultiplayerRooms" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    host_user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    game_server_id UUID REFERENCES "GameServers"(id) ON DELETE SET NULL,
    room_type VARCHAR(20) NOT NULL CHECK (room_type IN ('lan', 'arena_public', 'arena_private')),
    password_hash TEXT,
    max_players INTEGER NOT NULL DEFAULT 8 CHECK (max_players BETWEEN 2 AND 100),
    current_players INTEGER NOT NULL DEFAULT 1,
    latency_ms INTEGER NOT NULL DEFAULT 4,
    status VARCHAR(20) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'in_progress', 'finished')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. StreamingSessions
CREATE TABLE IF NOT EXISTS "StreamingSessions" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    device_id UUID REFERENCES "Devices"(id) ON DELETE SET NULL,
    game_id UUID REFERENCES "Games"(id) ON DELETE SET NULL,
    host_sunshine_ip INET NOT NULL,
    moonlight_pin CHAR(4),
    resolution VARCHAR(20) NOT NULL DEFAULT '1920x1080',
    fps INTEGER NOT NULL DEFAULT 60 CHECK (fps IN (30, 60, 120)),
    bitrate_mbps INTEGER NOT NULL DEFAULT 25 CHECK (bitrate_mbps BETWEEN 5 AND 80),
    controller_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'paired' CHECK (status IN ('pairing', 'paired', 'streaming', 'ended')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ
);

-- 20. Clans
CREATE TABLE IF NOT EXISTS "Clans" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag VARCHAR(8) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    leader_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE RESTRICT,
    total_points INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. ClanMembers
CREATE TABLE IF NOT EXISTS "ClanMembers" (
    clan_id UUID NOT NULL REFERENCES "Clans"(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    member_role VARCHAR(24) NOT NULL DEFAULT 'member' CHECK (member_role IN ('leader', 'captain', 'member')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (clan_id, user_id),
    UNIQUE (user_id)
);

-- 22. Tournaments
CREATE TABLE IF NOT EXISTS "Tournaments" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    format VARCHAR(32) NOT NULL DEFAULT 'single_elimination' CHECK (format IN ('single_elimination', 'round_robin', 'swiss')),
    max_participants INTEGER NOT NULL DEFAULT 16 CHECK (max_participants BETWEEN 4 AND 128),
    status VARCHAR(24) NOT NULL DEFAULT 'registration' CHECK (status IN ('registration', 'in_progress', 'completed')),
    prize_description TEXT NOT NULL DEFAULT '',
    starts_at TIMESTAMPTZ NOT NULL,
    created_by UUID NOT NULL REFERENCES "Users"(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. TournamentParticipants
CREATE TABLE IF NOT EXISTS "TournamentParticipants" (
    tournament_id UUID NOT NULL REFERENCES "Tournaments"(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    seed INTEGER,
    eliminated BOOLEAN NOT NULL DEFAULT FALSE,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tournament_id, user_id)
);

-- 24. MatchResults
CREATE TABLE IF NOT EXISTS "MatchResults" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID REFERENCES "Tournaments"(id) ON DELETE SET NULL,
    room_id UUID REFERENCES "MultiplayerRooms"(id) ON DELETE SET NULL,
    game_id UUID NOT NULL REFERENCES "Games"(id) ON DELETE CASCADE,
    winner_user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    loser_user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    winner_score INTEGER NOT NULL DEFAULT 0,
    loser_score INTEGER NOT NULL DEFAULT 0,
    verification_signature CHAR(64) NOT NULL,
    played_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (winner_user_id <> loser_user_id)
);

-- 25. PlayerRanks
CREATE TABLE IF NOT EXISTS "PlayerRanks" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    game_id UUID REFERENCES "Games"(id) ON DELETE CASCADE,
    elo_rating INTEGER NOT NULL DEFAULT 1200,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    rank_tier VARCHAR(32) NOT NULL DEFAULT 'Contendiente',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, game_id)
);
CREATE INDEX idx_player_ranks_elo ON "PlayerRanks"(game_id, elo_rating DESC);

-- 26. SystemSettings
CREATE TABLE IF NOT EXISTS "SystemSettings" (
    key VARCHAR(80) PRIMARY KEY,
    value_json JSONB NOT NULL,
    updated_by UUID REFERENCES "Users"(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 27. AuditLogs
CREATE TABLE IF NOT EXISTS "AuditLogs" (
    id BIGSERIAL PRIMARY KEY,
    actor_user_id UUID REFERENCES "Users"(id) ON DELETE SET NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(60) NOT NULL,
    target_id VARCHAR(120),
    ip_address INET,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_created ON "AuditLogs"(created_at DESC);
