import { useCallback, useEffect, useRef, useState } from 'react';
import { markAllNotificationsRead, type NotificationItem } from './core/frontendHelpers';
import type {
  AchievementRecord,
  AuditLogEntry,
  ChatMessage,
  ClanRecord,
  DownloadTask,
  GameRecord,
  GameServerRecord,
  LibraryEntry,
  MultiplayerRoom,
  StreamingSession,
  SystemTelemetry,
  TournamentRecord,
  UserProfile,
} from './core/types';
import { apiRequest, apiUrl, apiWebSocketUrl, getApiBaseUrl, saveApiBaseUrl, sha256Buffer } from './utils/api';
import { AdminView } from './components/AdminView';
import { ArenaView } from './components/ArenaView';
import { CrakIntro } from './components/CrakIntro';
import { CrakLogin } from './components/CrakLogin';
import { CrakClansView, CrakRankView } from './components/CrakRankClans';
import { CrakSettings } from './components/CrakSettings';
import { DownloadManager } from './components/DownloadManager';
import { FriendsPanel } from './components/FriendsPanel';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { Sidebar, type CrakScreen } from './components/Sidebar';
import { StoreView } from './components/StoreView';
import { UserProfileView } from './components/UserProfile';

type AppStage = 'intro' | 'login' | 'workspace';

export default function App() {
  const autostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';

  const [stage, setStage] = useState<AppStage>(autostart ? 'workspace' : 'intro');
  const [activeScreen, setActiveScreen] = useState<CrakScreen>('home');
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [bootstrapLoading, setBootstrapLoading] = useState(false);

  const [lanServerUrl, setLanServerUrl] = useState(getApiBaseUrl());
  const [installRootDir, setInstallRootDir] = useState('C:\\ZyCrakGames');
  const [searchQuery, setSearchQuery] = useState('');

  const [games, setGames] = useState<GameRecord[]>([]);
  const [selectedGame, setSelectedGame] = useState<GameRecord | null>(null);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [downloads, setDownloads] = useState<DownloadTask[]>([]);
  const [rooms, setRooms] = useState<MultiplayerRoom[]>([]);
  const [servers, setServers] = useState<GameServerRecord[]>([]);
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const [ranks, setRanks] = useState<UserProfile[]>([]);
  const [clans, setClans] = useState<ClanRecord[]>([]);
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [friends, setFriends] = useState<
    Array<{ id: string; requesterUsername: string; addresseeUsername: string; status: string }>
  >([]);
  const [streamingSessions, setStreamingSessions] = useState<StreamingSession[]>([]);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [packageModules, setPackageModules] = useState<
    Array<{ name: string; path: string; description: string }>
  >([]);
  const [adminUsers, setAdminUsers] = useState<
    Array<{
      id: string;
      username: string;
      display_name: string;
      role: 'admin' | 'moderator' | 'player';
      elo_rating: number;
      is_banned: number;
    }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [launchFeedback, setLaunchFeedback] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'init-lan',
      title: 'ZY CRAK SERVER en línea',
      detail: 'Conectado a la red LAN local sin dependencias cloud externas.',
      category: 'system',
      read: false,
      createdAt: new Date().toISOString(),
    },
  ]);

  const pausedDownloadsRef = useRef<Set<string>>(new Set());

  function pushNotification(
    title: string,
    detail: string,
    category: NotificationItem['category'] = 'system'
  ) {
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        category,
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev.slice(0, 19),
    ]);
  }

  // El estado del primer administrador se consulta de forma independiente.
  // Un error en el catálogo, torneos o telemetría nunca debe ocultar "Reclamar Admin".
  const loadAdminBootstrap = useCallback(async () => {
    setBootstrapLoading(true);
    setBootstrapError(null);
    try {
      const bootstrap = await apiRequest<{ adminClaimed: boolean; envPasscodeConfigured: boolean }>(
        '/api/auth/bootstrap-status'
      );
      setAdminClaimed(bootstrap.adminClaimed);
      setEnvPasscodeConfigured(bootstrap.envPasscodeConfigured);
    } catch (err) {
      setAdminClaimed(null);
      setBootstrapError((err as Error).message || 'No se pudo comprobar el estado del administrador.');
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  const loadPublicData = useCallback(async () => {
    await loadAdminBootstrap();

    try {
      const [
        storeGames,
        mpRooms,
        srvList,
        tourList,
        rankList,
        clanList,
        chatList,
        telData,
        pkgData,
      ] = await Promise.all([
        apiRequest<GameRecord[]>('/api/store/games'),
        apiRequest<MultiplayerRoom[]>('/api/multiplayer/rooms'),
        apiRequest<GameServerRecord[]>('/api/servers'),
        apiRequest<TournamentRecord[]>('/api/tournaments'),
        apiRequest<UserProfile[]>('/api/ranks'),
        apiRequest<ClanRecord[]>('/api/clans'),
        apiRequest<ChatMessage[]>('/api/chat/messages'),
        apiRequest<SystemTelemetry>('/api/telemetry'),
        apiRequest<{ modules: Array<{ name: string; path: string; description: string }> }>(
          '/api/packages/bundle-index'
        ),
      ]);

      setGames(storeGames);
      setRooms(mpRooms);
      setServers(srvList);
      setTournaments(tourList);
      setRanks(rankList);
      setClans(clanList);
      setMessages(chatList);
      setTelemetry(telData);
      setPackageModules(pkgData.modules);
    } catch (err) {
      setBannerError((err as Error).message);
    }
  }, [loadAdminBootstrap]);

  const loadUserData = useCallback(async (authToken: string, role: string) => {
    try {
      const [lib, dl, ach, fr, str] = await Promise.all([
        apiRequest<LibraryEntry[]>('/api/library', { token: authToken }),
        apiRequest<DownloadTask[]>('/api/downloads', { token: authToken }),
        apiRequest<AchievementRecord[]>('/api/achievements', { token: authToken }),
        apiRequest<Array<{ id: string; requesterUsername: string; addresseeUsername: string; status: string }>>(
          '/api/community/friends',
          { token: authToken }
        ),
        apiRequest<StreamingSession[]>('/api/streaming/sessions', { token: authToken }),
      ]);
      setLibrary(lib);
      setDownloads(dl);
      setAchievements(ach);
      setFriends(fr);
      setStreamingSessions(str);

      if (role === 'admin') {
        const overview = await apiRequest<{
          telemetry: SystemTelemetry;
          users: Array<{
            id: string;
            username: string;
            display_name: string;
            role: 'admin' | 'moderator' | 'player';
            elo_rating: number;
            is_banned: number;
          }>;
          auditLogs: AuditLogEntry[];
        }>('/api/admin/overview', { token: authToken });
        setTelemetry(overview.telemetry);
        setAdminUsers(overview.users);
        setAuditLogs(overview.auditLogs);
      }
    } catch (err) {
      setBannerError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const ws = new WebSocket(apiWebSocketUrl(token));

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as { event: string; payload: unknown };
        if (parsed.event === 'chat:message') {
          const msg = parsed.payload as ChatMessage;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        } else if (parsed.event === 'room:created') {
          const room = parsed.payload as MultiplayerRoom;
          setRooms((prev) => (prev.some((r) => r.id === room.id) ? prev : [room, ...prev]));
          pushNotification('Nueva sala LAN creada', `${room.name} (${room.gameTitle})`, 'arena');
        } else if (parsed.event === 'room:updated') {
          const updated = parsed.payload as MultiplayerRoom;
          setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        } else if (parsed.event === 'telemetry:update') {
          setTelemetry(parsed.payload as SystemTelemetry);
        } else if (parsed.event === 'presence:count') {
          const data = parsed.payload as { connectedUsers: number };
          setTelemetry((prev) => (prev ? { ...prev, connectedUsers: data.connectedUsers } : prev));
        } else if (parsed.event === 'tournament:updated') {
          apiRequest<TournamentRecord[]>('/api/tournaments').then(setTournaments).catch(() => {});
        }
      } catch {
        // Ignorar frames malformados
      }
    };

    return () => ws.close();
  }, [token, lanServerUrl]);

  async function executeChunkedDownload(task: DownloadTask, authToken: string) {
    const chunkSize = 65536;
    let offset = task.bytesDownloaded;
    const chunks: Uint8Array[] = [];

    if (offset > 0 && offset < task.totalBytes) {
      const priorRes = await fetch(apiUrl(`/api/downloads/stream/${task.gameId}?speedLimitKbps=${task.speedLimitKbps}`), {
        headers: { Authorization: `Bearer ${authToken}`, Range: `bytes=0-${offset - 1}` },
      });
      if (priorRes.ok) chunks.push(new Uint8Array(await priorRes.arrayBuffer()));
    }

    while (offset < task.totalBytes) {
      if (pausedDownloadsRef.current.has(task.id)) return;
      const end = Math.min(task.totalBytes - 1, offset + chunkSize - 1);
      const res = await fetch(apiUrl(`/api/downloads/stream/${task.gameId}?speedLimitKbps=${task.speedLimitKbps}`), {
        headers: { Authorization: `Bearer ${authToken}`, Range: `bytes=${offset}-${end}` },
      });
      if (!res.ok) throw new Error('Error al transferir bloque desde ZY CRAK SERVER.');

      const buf = new Uint8Array(await res.arrayBuffer());
      chunks.push(buf);
      offset += buf.byteLength;
      const chunksCompleted = Math.ceil(offset / chunkSize);

      setDownloads((prev) =>
        prev.map((d) =>
          d.id === task.id ? { ...d, bytesDownloaded: offset, chunksCompleted, status: 'downloading' } : d
        )
      );

      await apiRequest(`/api/downloads/${task.id}`, {
        method: 'PATCH',
        token: authToken,
        body: { status: 'downloading', bytesDownloaded: offset, chunksCompleted },
      });
    }

    const totalLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
    const merged = new Uint8Array(totalLen);
    let cursor = 0;
    for (const c of chunks) {
      merged.set(c, cursor);
      cursor += c.byteLength;
    }

    const actualSha = await sha256Buffer(merged.buffer);
    const verifyRes = await apiRequest<{ ok: boolean; verifiedSha256: boolean }>(`/api/downloads/${task.id}`, {
      method: 'PATCH',
      token: authToken,
      body: {
        status: 'completed',
        bytesDownloaded: totalLen,
        chunksCompleted: task.totalChunks,
        actualSha256: actualSha,
      },
    });

    setDownloads((prev) =>
      prev.map((d) =>
        d.id === task.id
          ? {
              ...d,
              status: 'completed',
              bytesDownloaded: totalLen,
              chunksCompleted: task.totalChunks,
              actualSha256: actualSha,
              verifiedSha256: verifyRes.verifiedSha256,
            }
          : d
      )
    );

    pushNotification(
      'Descarga SHA-256 completada',
      `${task.gameTitle} listo en CRAK LIBRARY.`,
      'download'
    );

    if (currentUser) {
      await loadUserData(authToken, currentUser.role);
      await loadPublicData();
    }
  }

  async function handleStartDownload(game: GameRecord) {
    if (!token || !currentUser) {
      setStage('login');
      return;
    }
    try {
      const created = await apiRequest<DownloadTask>('/api/downloads/start', {
        method: 'POST',
        token,
        body: { gameId: game.id, priority: 8, speedLimitKbps: 0 },
      });
      setDownloads((prev) => [created, ...prev]);
      setActiveScreen('downloads');
      pushNotification('Descarga iniciada', `Transfiriendo ${game.title} desde ZY CRAK SERVER.`, 'download');
      await executeChunkedDownload(created, token);
    } catch (err) {
      setBannerError((err as Error).message);
    }
  }

  async function handlePauseResume(task: DownloadTask) {
    if (!token) return;
    if (task.status === 'paused') {
      pausedDownloadsRef.current.delete(task.id);
      setDownloads((prev) => prev.map((d) => (d.id === task.id ? { ...d, status: 'downloading' } : d)));
      await executeChunkedDownload({ ...task, status: 'downloading' }, token);
    } else {
      pausedDownloadsRef.current.add(task.id);
      setDownloads((prev) => prev.map((d) => (d.id === task.id ? { ...d, status: 'paused' } : d)));
      await apiRequest(`/api/downloads/${task.id}`, {
        method: 'PATCH',
        token,
        body: { status: 'paused' },
      });
    }
  }

  async function handleLaunchGame(gameId: string) {
    if (!token) {
      setStage('login');
      return;
    }
    const res = await apiRequest<{ commandPreview: string; adapterType: string }>('/api/library/launch', {
      method: 'POST',
      token,
      body: { gameId },
    });
    setLaunchFeedback(
      `[Adaptador ${res.adapterType}] ${res.commandPreview} (Ejecución nativa de .exe activa dentro de Tauri 2 Desktop)`
    );
    setActiveScreen('library');
    if (currentUser) await loadUserData(token, currentUser.role);
  }

  async function handleToggleFavorite(gameId: string) {
    if (!token || !currentUser) {
      setStage('login');
      return;
    }
    await apiRequest('/api/library/favorite', { method: 'POST', token, body: { gameId } });
    await loadUserData(token, currentUser.role);
  }

  if (stage === 'intro') {
    return (
      <CrakIntro
        adminClaimed={adminClaimed}
        onStart={() => setStage('login')}
        onConfigure={() => {
          setActiveScreen('settings');
          setStage('workspace');
        }}
        onEnterGuest={() => {
          setActiveScreen('home');
          setStage('workspace');
        }}
      />
    );
  }

  if (stage === 'login') {
    return (
      <CrakLogin
        adminClaimed={adminClaimed}
        envPasscodeConfigured={envPasscodeConfigured}
        bootstrapError={bootstrapError}
        bootstrapLoading={bootstrapLoading}
        onRetryBootstrap={loadAdminBootstrap}
        onAuthenticated={async (nextToken, user) => {
          setToken(nextToken);
          setCurrentUser(user);
          if (user.role === 'admin') setAdminClaimed(true);
          setStage('workspace');
          setActiveScreen('home');
          pushNotification('Sesión iniciada', `Bienvenido a la red LAN, ${user.displayName}.`, 'system');
          await loadPublicData();
          await loadUserData(nextToken, user.role);
        }}
        onSkipGuest={() => {
          setStage('workspace');
          setActiveScreen('home');
        }}
        onBackIntro={() => setStage('intro')}
      />
    );
  }

  const activeDownloadCount = downloads.filter(
    (d) => d.status === 'downloading' || d.status === 'queued'
  ).length;

  return (
    <div className="flex min-h-screen bg-[#07090B] text-[#F8FAFC]">
      <Sidebar
        activeScreen={activeScreen}
        isAdmin={currentUser?.role === 'admin'}
        activeDownloadCount={activeDownloadCount}
        telemetry={telemetry}
        onSelectScreen={setActiveScreen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeScreen={activeScreen}
          currentUser={currentUser}
          searchQuery={searchQuery}
          activeDownloadCount={activeDownloadCount}
          notifications={notifications}
          onSearchChange={setSearchQuery}
          onSelectScreen={setActiveScreen}
          onOpenLogin={() => setStage('login')}
          onLogout={() => {
            setToken(null);
            setCurrentUser(null);
            setLibrary([]);
            setDownloads([]);
            setStage('login');
          }}
          onMarkAllNotificationsRead={() => setNotifications((prev) => markAllNotificationsRead(prev))}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {bannerError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200"
            >
              <span>{bannerError}</span>
              <button type="button" onClick={() => setBannerError(null)} className="font-bold underline">
                Cerrar
              </button>
            </div>
          )}

          {activeScreen === 'home' && (
            <HomeView
              games={games}
              library={library}
              tournaments={tournaments}
              ranks={ranks}
              currentUser={currentUser}
              onNavigate={(screen) => setActiveScreen(screen)}
              onSelectGame={(game) => {
                setSelectedGame(game);
                setActiveScreen('store');
              }}
              onDownloadGame={handleStartDownload}
              onLaunchGame={handleLaunchGame}
              onToggleFavorite={handleToggleFavorite}
              onJoinTournament={async (tournamentId) => {
                if (!token) {
                  setStage('login');
                  return;
                }
                await apiRequest(`/api/tournaments/${tournamentId}/join`, { method: 'POST', token });
                await loadPublicData();
                setActiveScreen('arena');
              }}
            />
          )}

          {activeScreen === 'store' && (
            <StoreView
              games={games}
              library={library}
              selectedGame={selectedGame}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectGame={setSelectedGame}
              onDownloadGame={handleStartDownload}
              onLaunchGame={handleLaunchGame}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {activeScreen === 'library' && (
            <LibraryView
              games={games}
              library={library}
              downloads={downloads}
              isAuthenticated={Boolean(token && currentUser)}
              onRequireAuth={() => setStage('login')}
              onStartDownload={handleStartDownload}
              onPauseResumeDownload={handlePauseResume}
              onUpdateSpeedLimit={async (taskId, speedLimitKbps) => {
                if (!token) return;
                setDownloads((prev) => prev.map((d) => (d.id === taskId ? { ...d, speedLimitKbps } : d)));
                await apiRequest(`/api/downloads/${taskId}`, {
                  method: 'PATCH',
                  token,
                  body: { speedLimitKbps },
                });
              }}
              onLaunchGame={handleLaunchGame}
              onRepairGame={async (gameId) => {
                if (!token) return;
                const res = await apiRequest<{ verified: boolean; actualSha256: string }>('/api/library/repair', {
                  method: 'POST',
                  token,
                  body: { gameId },
                });
                setLaunchFeedback(
                  res.verified
                    ? `Verificación SHA-256 correcta (${res.actualSha256.slice(0, 16)}...).`
                    : 'Archivo inconsistente reparado.'
                );
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onUninstallGame={async (gameId) => {
                if (!token) return;
                await apiRequest(`/api/library/${gameId}`, { method: 'DELETE', token });
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onToggleFavorite={handleToggleFavorite}
              onSaveAdapterConfig={async (gameId, installPath, customArgs) => {
                if (!token) return;
                await apiRequest('/api/library/config', {
                  method: 'PATCH',
                  token,
                  body: { gameId, installPath, customArgs },
                });
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              launchFeedback={launchFeedback}
            />
          )}

          {activeScreen === 'downloads' && (
            <DownloadManager
              downloads={downloads}
              isAuthenticated={Boolean(token && currentUser)}
              onRequireAuth={() => setStage('login')}
              onPauseResume={handlePauseResume}
              onUpdateSpeedLimit={async (taskId, speedLimitKbps) => {
                if (!token) return;
                setDownloads((prev) => prev.map((d) => (d.id === taskId ? { ...d, speedLimitKbps } : d)));
                await apiRequest(`/api/downloads/${taskId}`, {
                  method: 'PATCH',
                  token,
                  body: { speedLimitKbps },
                });
              }}
              onOpenStore={() => setActiveScreen('store')}
            />
          )}

          {activeScreen === 'community' && (
            <FriendsPanel
              variant="full-community"
              currentUser={currentUser}
              friends={friends}
              messages={messages}
              ranks={ranks}
              onRequireAuth={() => setStage('login')}
              onSendMessage={async (content) => {
                if (!token) return;
                await apiRequest('/api/chat/messages', {
                  method: 'POST',
                  token,
                  body: { channelType: 'global', channelId: 'lan-general', content },
                });
              }}
              onAddFriend={async (targetUsername) => {
                if (!token) return;
                await apiRequest('/api/community/friends', {
                  method: 'POST',
                  token,
                  body: { targetUsername },
                });
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
            />
          )}

          {activeScreen === 'rank' && <CrakRankView ranks={ranks} />}

          {activeScreen === 'arena' && (
            <ArenaView
              games={games}
              rooms={rooms}
              servers={servers}
              tournaments={tournaments}
              ranks={ranks}
              currentUser={currentUser}
              onRequireAuth={() => setStage('login')}
              onCreateRoom={async (name, gameId, roomType, maxPlayers) => {
                if (!token) return;
                await apiRequest('/api/multiplayer/rooms', {
                  method: 'POST',
                  token,
                  body: { name, gameId, roomType, maxPlayers },
                });
              }}
              onJoinRoom={async (roomId) => {
                if (!token) return;
                await apiRequest(`/api/multiplayer/rooms/${roomId}/join`, { method: 'POST', token });
              }}
              onCreateTournament={async (name, gameId, maxParticipants, prizeDescription) => {
                if (!token) return;
                await apiRequest('/api/tournaments', {
                  method: 'POST',
                  token,
                  body: { name, gameId, maxParticipants, prizeDescription },
                });
                await loadPublicData();
              }}
              onJoinTournament={async (tournamentId) => {
                if (!token) return;
                await apiRequest(`/api/tournaments/${tournamentId}/join`, { method: 'POST', token });
                await loadPublicData();
              }}
              onReportMatch={async (tournamentId, winnerUsername, loserUsername, winnerScore, loserScore) => {
                if (!token) return;
                await apiRequest(`/api/tournaments/${tournamentId}/report-match`, {
                  method: 'POST',
                  token,
                  body: { winnerUsername, loserUsername, winnerScore, loserScore },
                });
                await loadPublicData();
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
            />
          )}

          {activeScreen === 'clans' && (
            <CrakClansView
              clans={clans}
              isAuthenticated={Boolean(token && currentUser)}
              onRequireAuth={() => setStage('login')}
              onCreateClan={async (tag, name, description) => {
                if (!token) return;
                await apiRequest('/api/clans', {
                  method: 'POST',
                  token,
                  body: { tag, name, description },
                });
                await loadPublicData();
                const me = await apiRequest<UserProfile>('/api/auth/me', { token });
                setCurrentUser(me);
              }}
              onJoinClan={async (clanId) => {
                if (!token) return;
                await apiRequest(`/api/clans/${clanId}/join`, { method: 'POST', token });
                await loadPublicData();
                const me = await apiRequest<UserProfile>('/api/auth/me', { token });
                setCurrentUser(me);
              }}
            />
          )}

          {activeScreen === 'profile' && (
            <UserProfileView
              currentUser={currentUser}
              achievements={achievements}
              streamingSessions={streamingSessions}
              games={games}
              onRequireAuth={() => setStage('login')}
              onPairStreaming={async (gameTitle, resolution, fps, bitrateMbps, controllerEnabled) => {
                if (!token) return;
                await apiRequest('/api/streaming/pair', {
                  method: 'POST',
                  token,
                  body: { gameTitle, resolution, fps, bitrateMbps, controllerEnabled },
                });
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
            />
          )}

          {activeScreen === 'settings' && (
            <CrakSettings
              lanServerUrl={lanServerUrl}
              installRootDir={installRootDir}
              isAdmin={currentUser?.role === 'admin'}
              telemetry={telemetry}
              packageModules={packageModules}
              onUpdateSettings={(nextUrl, nextRoot) => {
                saveApiBaseUrl(nextUrl);
                setLanServerUrl(nextUrl);
                setInstallRootDir(nextRoot);
                void loadPublicData();
                pushNotification('Ajustes LAN actualizados', `Endpoint: ${nextUrl}`, 'system');
              }}
              onOpenAdmin={() => setActiveScreen('admin')}
            />
          )}

          {activeScreen === 'admin' && (
            <AdminView
              isAdmin={currentUser?.role === 'admin'}
              telemetry={telemetry}
              users={adminUsers}
              servers={servers}
              auditLogs={auditLogs}
              onRequireAuth={() => setStage('login')}
              onToggleInternet={async (enabled) => {
                if (!token) return;
                const nextTel = await apiRequest<SystemTelemetry>('/api/admin/internet-control', {
                  method: 'POST',
                  token,
                  body: { enabled },
                });
                setTelemetry(nextTel);
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onAddGame={async (payload) => {
                if (!token) return;
                await apiRequest('/api/admin/games', { method: 'POST', token, body: payload });
                await loadPublicData();
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onToggleServer={async (serverId) => {
                if (!token) return;
                await apiRequest(`/api/servers/${serverId}/toggle`, { method: 'POST', token });
                await loadPublicData();
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onUpdateUserRole={async (userId, role) => {
                if (!token) return;
                await apiRequest(`/api/admin/users/${userId}/role`, {
                  method: 'PATCH',
                  token,
                  body: { role },
                });
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onToggleBanUser={async (userId, banned) => {
                if (!token) return;
                await apiRequest(`/api/admin/users/${userId}/ban`, {
                  method: 'PATCH',
                  token,
                  body: { banned },
                });
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onExportBackup={async () => {
                if (!token) return;
                const res = await apiRequest<{ filename: string; snapshot: unknown }>('/api/admin/backup', { token });
                const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = res.filename;
                link.click();
                URL.revokeObjectURL(url);
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
              onRestoreBackup={async (jsonText) => {
                if (!token) return;
                const snapshot = JSON.parse(jsonText);
                await apiRequest('/api/admin/restore', {
                  method: 'POST',
                  token,
                  body: { snapshot },
                });
                await loadPublicData();
                if (currentUser) await loadUserData(token, currentUser.role);
              }}
            />
          )}
        </main>

        <footer className="border-t border-white/10 bg-[#050608] px-6 py-4">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
            <p className="font-semibold text-[#CBD5E1]">
              ZY GAMES CRAK — NO JUEGUES PARA PARTICIPAR. JUEGA PARA DOMINAR.
            </p>
            <p>Infraestructura local LAN independiente · Preparado para Tauri 2 Desktop y Android APK</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
