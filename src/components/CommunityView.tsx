import { useState } from 'react';
import { Send, Users, Award, Tv, UserPlus, Package, Shield } from 'lucide-react';
import type {
  AchievementRecord,
  ChatMessage,
  ClanRecord,
  GameRecord,
  StreamingSession,
  UserProfile,
} from '../core/types';

interface FriendRecord {
  id: string;
  requesterUsername: string;
  addresseeUsername: string;
  status: string;
}

interface PackageModuleInfo {
  name: string;
  path: string;
  description: string;
}

interface CommunityViewProps {
  currentUser: UserProfile | null;
  messages: ChatMessage[];
  clans: ClanRecord[];
  achievements: AchievementRecord[];
  friends: FriendRecord[];
  streamingSessions: StreamingSession[];
  games: GameRecord[];
  packageModules: PackageModuleInfo[];
  onRequireAuth: () => void;
  onSendMessage: (content: string) => Promise<void>;
  onCreateClan: (tag: string, name: string, description: string) => Promise<void>;
  onJoinClan: (clanId: string) => Promise<void>;
  onAddFriend: (targetUsername: string) => Promise<void>;
  onPairStreaming: (
    gameTitle: string,
    resolution: '1280x720' | '1920x1080' | '2560x1440',
    fps: 30 | 60 | 120,
    bitrateMbps: number,
    controllerEnabled: boolean
  ) => Promise<void>;
}

export function CommunityView({
  currentUser,
  messages,
  clans,
  achievements,
  friends,
  streamingSessions,
  games,
  packageModules,
  onRequireAuth,
  onSendMessage,
  onCreateClan,
  onJoinClan,
  onAddFriend,
  onPairStreaming,
}: CommunityViewProps) {
  const [tab, setTab] = useState<'chat' | 'clans' | 'achievements' | 'streaming' | 'profile'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [clanTag, setClanTag] = useState('');
  const [clanName, setClanName] = useState('');
  const [clanDesc, setClanDesc] = useState('');
  const [friendName, setFriendName] = useState('');

  const [streamGame, setStreamGame] = useState(games[0]?.title || 'Minecraft LAN Edition (Paper/Fabric Pack)');
  const [streamRes, setStreamRes] = useState<'1280x720' | '1920x1080' | '2560x1440'>('1920x1080');
  const [streamFps, setStreamFps] = useState<30 | 60 | 120>(60);
  const [streamBitrate, setStreamBitrate] = useState(25);
  const [streamController, setStreamController] = useState(true);

  const platformAchievements = achievements.filter((a) => a.scope === 'platform');
  const gameAchievements = achievements.filter((a) => a.scope === 'game');

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white">COMUNIDAD, LOGROS Y STREAMING</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Chat LAN en tiempo real, clanes, perfil CRAK, medallas y transmisión Sunshine/Moonlight sin Internet.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#101419] p-1">
          {(
            [
              { id: 'chat', label: 'ZY CRAK CHAT' },
              { id: 'clans', label: 'Clanes' },
              { id: 'achievements', label: 'Logros' },
              { id: 'streaming', label: 'Streaming & APK' },
              { id: 'profile', label: 'Perfil y Amigos' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'chat' && (
        <div className="rounded-xl border border-white/10 bg-[#101419] p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl font-bold text-white">Canal General LAN (#lan-general)</h2>
            <span className="font-mono-tabular text-xs text-[#39FF14]">WebSocket Local Activo</span>
          </div>

          <div className="mt-4 h-80 space-y-3 overflow-y-auto rounded-lg border border-white/10 bg-[#07090B] p-4">
            {messages.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">No hay mensajes en el canal aún. Envía el primer saludo LAN.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-2">
                  <div>
                    <span className="text-xs font-bold text-[#39FF14]">{m.senderUsername}</span>
                    <span className="ml-2 text-sm text-[#E2E8F0]">{m.content}</span>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-[#64748B]">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!currentUser) {
                onRequireAuth();
                return;
              }
              if (!chatInput.trim()) return;
              await onSendMessage(chatInput);
              setChatInput('');
            }}
            className="mt-4 flex gap-3"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                currentUser ? 'Escribe un mensaje para la red local...' : 'Inicia sesión para escribir en ZY CRAK CHAT'
              }
              aria-label="Mensaje de chat LAN"
              className="flex-1 rounded-lg border border-white/15 bg-[#07090B] px-4 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#39FF14] px-5 py-2.5 text-sm font-bold text-[#07090B] hover:bg-[#5BFF3B]"
            >
              <Send className="h-4 w-4" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      )}

      {tab === 'clans' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!currentUser) {
                onRequireAuth();
                return;
              }
              if (!clanTag.trim() || !clanName.trim()) return;
              await onCreateClan(clanTag, clanName, clanDesc);
              setClanTag('');
              setClanName('');
              setClanDesc('');
            }}
            className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-4"
          >
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
              <Users className="h-5 w-5 text-[#39FF14]" />
              <span>Fundar Clan ZY CRAK</span>
            </h2>
            <div>
              <label className="block text-xs text-[#CBD5E1]">Etiqueta (2-6 letras)</label>
              <input
                type="text"
                maxLength={6}
                required
                value={clanTag}
                onChange={(e) => setClanTag(e.target.value.toUpperCase())}
                placeholder="EJ. APEX"
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1]">Nombre del Clan</label>
              <input
                type="text"
                required
                value={clanName}
                onChange={(e) => setClanName(e.target.value)}
                placeholder="Ej. Escuadrón Nocturno"
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1]">Descripción</label>
              <input
                type="text"
                value={clanDesc}
                onChange={(e) => setClanDesc(e.target.value)}
                placeholder="Especialidad competitiva"
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
              />
            </div>
            <button type="submit" className="w-full rounded-lg bg-[#39FF14] px-4 py-2.5 text-sm font-bold text-[#07090B]">
              Crear Clan
            </button>
          </form>

          <div className="space-y-4 lg:col-span-8">
            {clans.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#101419] p-5"
              >
                <div>
                  <p className="font-mono-tabular text-xs font-bold text-[#39FF14]">
                    [{c.tag}] · Líder: {c.leaderUsername}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">{c.name}</h3>
                  <p className="mt-1 text-xs text-[#94A3B8]">{c.description}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right font-mono-tabular text-xs">
                    <p className="font-bold text-white">{c.totalPoints} pts</p>
                    <p className="text-[#94A3B8]">
                      {c.memberCount} miembros · {c.wins}V/{c.losses}D
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (currentUser ? onJoinClan(c.id) : onRequireAuth())}
                    className="rounded-lg border border-[#39FF14]/60 bg-[#39FF14]/15 px-4 py-2 text-xs font-bold text-[#39FF14] hover:bg-[#39FF14] hover:text-[#07090B]"
                  >
                    Unirse
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'achievements' && (
        <div className="space-y-8">
          {!currentUser ? (
            <div className="rounded-xl border border-white/10 bg-[#101419] p-8 text-center">
              <p className="text-sm text-[#94A3B8]">Inicia sesión para consultar tus logros propios y de juego.</p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="mt-4 rounded-lg bg-[#39FF14] px-5 py-2 text-xs font-bold text-[#07090B]"
              >
                Iniciar Sesión
              </button>
            </div>
          ) : (
            <>
              <section>
                <h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold text-white">
                  <Shield className="h-5 w-5 text-[#39FF14]" />
                  <span>Logros Propios de ZY GAMES CRAK</span>
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {platformAchievements.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-5 ${
                        a.unlocked ? 'border-[#39FF14]/50 bg-[#101419]' : 'border-white/10 bg-[#0A0D11] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-tabular font-semibold text-[#39FF14]">
                          {a.badgeTier.toUpperCase()} · +{a.xpReward} XP
                        </span>
                        <span className={a.unlocked ? 'text-[#39FF14]' : 'text-[#64748B]'}>
                          {a.unlocked ? 'Desbloqueado' : 'Bloqueado'}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-xl font-bold text-white">{a.title}</h3>
                      <p className="mt-1 text-xs text-[#94A3B8]">{a.description}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold text-white">
                  <Award className="h-5 w-5 text-[#39FF14]" />
                  <span>Logros Oficiales por Videojuego</span>
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {gameAchievements.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-5 ${
                        a.unlocked ? 'border-[#39FF14]/50 bg-[#101419]' : 'border-white/10 bg-[#0A0D11] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#CBD5E1]">{a.gameTitle}</span>
                        <span className="font-mono-tabular text-[#39FF14]">+{a.xpReward} XP</span>
                      </div>
                      <h3 className="mt-2 font-display text-xl font-bold text-white">{a.title}</h3>
                      <p className="mt-1 text-xs text-[#94A3B8]">{a.description}</p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {tab === 'streaming' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!currentUser) {
                  onRequireAuth();
                  return;
                }
                await onPairStreaming(streamGame, streamRes, streamFps, streamBitrate, streamController);
              }}
              className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-5"
            >
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                <Tv className="h-5 w-5 text-[#39FF14]" />
                <span>ZY CRAK STREAMING (Sunshine / Moonlight)</span>
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Codificación NVENC hardware optimizada para NVIDIA GTX 1660 (máximo 1440p / 120 FPS en LAN Ethernet o Wi-Fi 5GHz).
              </p>

              <div>
                <label className="block text-xs text-[#CBD5E1]">Juego o escritorio a transmitir</label>
                <select
                  value={streamGame}
                  onChange={(e) => setStreamGame(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
                >
                  <option value="Escritorio Completo ZY CRAK">Escritorio Completo ZY CRAK</option>
                  {games
                    .filter((g) => g.supportsStreaming)
                    .map((g) => (
                      <option key={g.id} value={g.title}>
                        {g.title}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#CBD5E1]">Resolución</label>
                  <select
                    value={streamRes}
                    onChange={(e) => setStreamRes(e.target.value as '1280x720' | '1920x1080' | '2560x1440')}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-2 py-2 font-mono-tabular text-xs text-white"
                  >
                    <option value="1280x720">720p</option>
                    <option value="1920x1080">1080p</option>
                    <option value="2560x1440">1440p</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#CBD5E1]">FPS</label>
                  <select
                    value={streamFps}
                    onChange={(e) => setStreamFps(Number(e.target.value) as 30 | 60 | 120)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-2 py-2 font-mono-tabular text-xs text-white"
                  >
                    <option value={30}>30 FPS</option>
                    <option value={60}>60 FPS</option>
                    <option value={120}>120 FPS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#CBD5E1]">Bitrate (Mbps)</label>
                  <input
                    type="number"
                    min={5}
                    max={80}
                    value={streamBitrate}
                    onChange={(e) => setStreamBitrate(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-2 py-2 font-mono-tabular text-xs text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={streamController}
                  onChange={(e) => setStreamController(e.target.checked)}
                  className="accent-[#39FF14]"
                />
                <span>Habilitar mapeo XInput / Bluetooth para controles Android</span>
              </label>

              <button type="submit" className="w-full rounded-lg bg-[#39FF14] px-4 py-2.5 text-sm font-bold text-[#07090B]">
                Generar PIN de Emparejamiento Moonlight
              </button>
            </form>

            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-white/10 bg-[#101419] p-6">
                <h3 className="font-display text-2xl font-bold text-white">Sesiones Emparejadas</h3>
                {streamingSessions.length === 0 ? (
                  <p className="mt-2 text-sm text-[#94A3B8]">
                    Genera un PIN para emparejar tu teléfono Android, tablet o portátil con Sunshine en la GTX 1660.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-white/10">
                    {streamingSessions.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                        <div>
                          <p className="text-sm font-bold text-white">{s.gameTitle}</p>
                          <p className="font-mono-tabular text-xs text-[#94A3B8]">
                            Host Sunshine: {s.hostSunshineIp}:47990 · {s.resolution} @ {s.fps} FPS · {s.bitrateMbps} Mbps
                          </p>
                        </div>
                        <div className="text-right font-mono-tabular">
                          <p className="text-lg font-extrabold text-[#39FF14]">PIN {s.moonlightPin}</p>
                          <p className="text-[11px] text-[#94A3B8]">Listo para Moonlight</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#101419] p-6">
                <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                  <Package className="h-5 w-5 text-[#39FF14]" />
                  <span>Paquetes Oficiales del Ecosistema ZY GAMES CRAK</span>
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {packageModules.map((mod) => (
                    <div key={mod.path} className="rounded-lg border border-white/10 bg-[#07090B] p-3">
                      <p className="text-xs font-bold text-white">{mod.name}</p>
                      <p className="mt-1 font-mono-tabular text-[11px] text-[#39FF14]">{mod.path}</p>
                      <p className="mt-1 text-xs text-[#94A3B8]">{mod.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-5">
            <h2 className="font-display text-2xl font-bold text-white">ZY CRAK PROFILE</h2>
            {!currentUser ? (
              <div className="mt-4">
                <p className="text-sm text-[#94A3B8]">Inicia sesión para ver tus estadísticas, nivel y clan.</p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="mt-4 rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
                >
                  Entrar
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm">
                <p className="text-lg font-bold text-white">
                  {currentUser.displayName}{' '}
                  <span className="font-mono-tabular text-xs text-[#39FF14]">@{currentUser.username}</span>
                </p>
                <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3 font-mono-tabular text-xs">
                  <div>
                    <p className="text-[#94A3B8]">Rango ELO</p>
                    <p className="text-base font-bold text-white">
                      {currentUser.eloRating} · {currentUser.rankTier}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Experiencia / Nivel</p>
                    <p className="text-base font-bold text-[#39FF14]">
                      Nv. {currentUser.level} ({currentUser.xp} XP)
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Victorias / Derrotas</p>
                    <p className="text-white">
                      {currentUser.wins}V / {currentUser.losses}D
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Clan</p>
                    <p className="text-white">{currentUser.clanTag ? `[${currentUser.clanTag}]` : 'Sin clan'}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-white">Amigos en Red Local</h2>
            {currentUser && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!friendName.trim()) return;
                  await onAddFriend(friendName);
                  setFriendName('');
                }}
                className="mt-4 flex gap-3"
              >
                <input
                  type="text"
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="Usuario LAN del amigo..."
                  className="flex-1 rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Agregar</span>
                </button>
              </form>
            )}
            <div className="mt-4 divide-y divide-white/10">
              {friends.length === 0 ? (
                <p className="py-4 text-sm text-[#94A3B8]">Sin amigos agregados aún en esta sesión.</p>
              ) : (
                friends.map((f) => {
                  const other =
                    f.requesterUsername === currentUser?.username ? f.addresseeUsername : f.requesterUsername;
                  return (
                    <div key={f.id} className="flex items-center justify-between py-3 text-sm">
                      <span className="font-semibold text-white">{other}</span>
                      <span className="font-mono-tabular text-xs text-[#39FF14]">Conectado en LAN</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
