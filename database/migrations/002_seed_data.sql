-- ============================================================================
-- ZY GAMES CRAK — DATOS INICIALES OFICIALES
-- Archivo: database/migrations/002_seed_data.sql
-- ============================================================================

INSERT INTO "Roles" (name, description, permissions) VALUES
  ('admin', 'Administrador maestro de ZY GAMES CRAK con acceso a ZY CRAK ADMIN y control LAN.', '["*"]'),
  ('moderator', 'Moderador de torneos ZY CRAK LEAGUE, salas y comunidad.', '["arena:manage","league:manage","chat:moderate"]'),
  ('player', 'Jugador registrado de ZY GAMES CRAK en red LAN.', '["store:read","library:manage","multiplayer:join","chat:send"]')
ON CONFLICT (name) DO NOTHING;

INSERT INTO "Categories" (slug, name, sort_order) VALUES
  ('minecraft', 'Minecraft', 1),
  ('gta', 'GTA', 2),
  ('carreras', 'Carreras', 3),
  ('shooters', 'Shooters', 4),
  ('accion', 'Acción', 5),
  ('aventura', 'Aventura', 6),
  ('estrategia', 'Estrategia', 7),
  ('emuladores', 'Emuladores', 8),
  ('retro', 'Retro', 9),
  ('android', 'Android', 10),
  ('otros', 'Otros videojuegos', 11)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO "SystemSettings" (key, value_json) VALUES
  ('internet_access_enabled', '{"enabled": false, "mode": "LAN_ONLY", "note": "Control maestro de acceso a Internet: todos los servicios ZY CRAK operan 100% en LAN local."}'),
  ('max_concurrent_users', '{"limit": 200, "scale_nodes": 1}'),
  ('download_default_speed_kbps', '{"limit_kbps": 0, "parallel_chunks": 4}'),
  ('sunshine_streaming', '{"host": "192.168.1.10", "port": 47990, "nvenc_gpu": "NVIDIA GTX 1660", "max_fps": 120}')
ON CONFLICT (key) DO NOTHING;
