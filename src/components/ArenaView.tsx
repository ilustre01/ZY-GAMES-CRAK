import { useState } from 'react';
import { Plus, Users, Server, Trophy, Medal, Swords } from 'lucide-react';
import type {
  GameRecord,
  GameServerRecord,
  MultiplayerRoom,
  TournamentRecord,
  UserProfile,
} from '../core/types';

interface ArenaViewProps {
  games: GameRecord[];
  rooms: MultiplayerRoom[];
  servers: GameServerRecord[];
  tournaments: TournamentRecord[];
  ranks: UserProfile[];
  currentUser: UserProfile | null;
  onRequireAuth: () => void;
  onCreateRoom: (name: string, gameId: string, roomType: string, maxPlayers: number) => Promise<void>;
  onJoinRoom: (roomId: string) => Promise<void>;
  onCreateTournament: (name: string, gameId: string, maxParticipants: number, prize: string) => Promise<void>;
  onJoinTournament: (tournamentId: string) => Promise<void>;
  onReportMatch: (
    tournamentId: string,
    winnerUsername: string,
    loserUsername: string,
    winnerScore: number,
    loserScore: number
  ) => Promise<void>;
}

export function ArenaView({
  games,
  rooms,
  servers,
  tournaments,
  ranks,
  currentUser,
  onRequireAuth,
  onCreateRoom,
  onJoinRoom,
  onCreateTournament,
  onJoinTournament,
  onReportMatch,
}: ArenaViewProps) {
  const [subTab, setSubTab] = useState<'multiplayer' | 'league' | 'ranks' | 'servers'>('multiplayer');
  const [roomName, setRoomName] = useState('');
  const [roomGameId, setRoomGameId] = useState(games[0]?.id || 'game-voxel-realms');
  const [roomType, setRoomType] = useState('lan');
  const [roomMax, setRoomMax] = useState(8);

  const [tourName, setTourName] = useState('');
  const [tourGameId, setTourGameId] = useState(games[1]?.id || 'game-tactical-strike');
  const [tourPrize, setTourPrize] = useState('Trofeo LAN + 500 XP');

  const [matchWinner, setMatchWinner] = useState('');
  const [matchLoser, setMatchLoser] = useState('');
  const [matchTourId, setMatchTourId] = useState(tournaments[0]?.id || '');

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white">ARENA, MULTIJUGADOR Y LIGA</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Salas LAN en tiempo real, servidores dedicados locales, torneos ZY CRAK LEAGUE y clasificación ELO.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#101419] p-1">
          {(
            [
              { id: 'multiplayer', label: 'Salas LAN y Arena' },
              { id: 'league', label: 'Torneos League' },
              { id: 'ranks', label: 'ZY CRAK RANK' },
              { id: 'servers', label: 'Servidores Dedicados' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                subTab === t.id ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'multiplayer' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-4">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
              <Swords className="h-5 w-5 text-[#39FF14]" />
              <span>Crear Sala LAN / Arena</span>
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Visible instantáneamente vía WebSocket para todos los clientes en el router.
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!currentUser) {
                  onRequireAuth();
                  return;
                }
                if (!roomName.trim()) return;
                await onCreateRoom(roomName, roomGameId, roomType, roomMax);
                setRoomName('');
              }}
              className="mt-5 space-y-4"
            >
              <div>
                <label htmlFor="room-name" className="block text-xs font-medium text-[#CBD5E1]">
                  Nombre de la sala
                </label>
                <input
                  id="room-name"
                  type="text"
                  required
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Ej. Survival Nocturno LAN"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="room-game" className="block text-xs font-medium text-[#CBD5E1]">
                  Videojuego
                </label>
                <select
                  id="room-game"
                  value={roomGameId}
                  onChange={(e) => setRoomGameId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="room-type" className="block text-xs font-medium text-[#CBD5E1]">
                    Modalidad
                  </label>
                  <select
                    id="room-type"
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                  >
                    <option value="lan">Sala LAN Pública</option>
                    <option value="arena_public">ZY CRAK ARENA Pública</option>
                    <option value="arena_private">ZY CRAK ARENA Privada</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="room-max" className="block text-xs font-medium text-[#CBD5E1]">
                    Máx. Jugadores
                  </label>
                  <input
                    id="room-max"
                    type="number"
                    min={2}
                    max={64}
                    value={roomMax}
                    onChange={(e) => setRoomMax(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#39FF14] px-4 py-2.5 text-sm font-bold text-[#07090B] hover:bg-[#5BFF3B]"
              >
                <Plus className="h-4 w-4" />
                <span>Abrir Sala en Red Local</span>
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-8">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#101419] p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#39FF14]">
                      {room.roomType === 'lan' ? 'LAN DIRECTA' : room.roomType === 'arena_public' ? 'ARENA' : 'PRIVADA'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{room.gameTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{room.serverAddress}</span>
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">{room.name}</h3>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Anfitrión: {room.hostUsername} · Jugadores: {room.players.join(', ')}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right font-mono-tabular">
                    <p className="text-sm font-bold text-white">
                      {room.currentPlayers}/{room.maxPlayers}
                    </p>
                    <p className="text-xs text-[#39FF14]">{room.latencyMs} ms</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (currentUser ? onJoinRoom(room.id) : onRequireAuth())}
                    className="whitespace-nowrap rounded-lg border border-[#39FF14]/60 bg-[#39FF14]/15 px-4 py-2 text-xs font-bold text-[#39FF14] hover:bg-[#39FF14] hover:text-[#07090B]"
                  >
                    Unirse
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'league' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!currentUser) {
                  onRequireAuth();
                  return;
                }
                if (!tourName.trim()) return;
                await onCreateTournament(tourName, tourGameId, 16, tourPrize);
                setTourName('');
              }}
              className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6"
            >
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                <Trophy className="h-5 w-5 text-[#39FF14]" />
                <span>Nuevo Torneo ZY CRAK</span>
              </h2>
              <div>
                <label className="block text-xs text-[#CBD5E1]">Nombre del torneo</label>
                <input
                  type="text"
                  required
                  value={tourName}
                  onChange={(e) => setTourName(e.target.value)}
                  placeholder="Ej. Copa Fin de Semana LAN"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#CBD5E1]">Videojuego</label>
                <select
                  value={tourGameId}
                  onChange={(e) => setTourGameId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-sm text-white"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#CBD5E1]">Premio / Insignia</label>
                <input
                  type="text"
                  value={tourPrize}
                  onChange={(e) => setTourPrize(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#39FF14] px-4 py-2.5 text-sm font-bold text-[#07090B]"
              >
                Publicar Torneo
              </button>
            </form>

            {currentUser?.role === 'admin' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!matchWinner || !matchLoser || !matchTourId) return;
                  await onReportMatch(matchTourId, matchWinner, matchLoser, 16, 10);
                  setMatchWinner('');
                  setMatchLoser('');
                }}
                className="space-y-3 rounded-xl border border-white/10 bg-[#101419] p-6"
              >
                <h3 className="font-display text-xl font-bold text-white">Registrar Resultado Verificado</h3>
                <select
                  value={matchTourId}
                  onChange={(e) => setMatchTourId(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Usuario ganador"
                  value={matchWinner}
                  onChange={(e) => setMatchWinner(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Usuario perdedor"
                  value={matchLoser}
                  onChange={(e) => setMatchLoser(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg border border-[#39FF14] px-4 py-2 text-xs font-bold text-[#39FF14]"
                >
                  Validar Acta y Actualizar ELO
                </button>
              </form>
            )}
          </div>

          <div className="space-y-4 lg:col-span-8">
            {tournaments.map((t) => (
              <div key={t.id} className="rounded-xl border border-white/10 bg-[#101419] p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#39FF14]">
                      {t.gameTitle} · {t.format === 'single_elimination' ? 'Eliminación directa' : 'Liga'}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-bold text-white">{t.name}</h3>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      Premio: {t.prizeDescription} · Inscritos ({t.participants.length}/{t.maxParticipants}):{' '}
                      {t.participants.length > 0 ? t.participants.join(', ') : 'Sin inscritos aún'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (currentUser ? onJoinTournament(t.id) : onRequireAuth())}
                    className="whitespace-nowrap rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
                  >
                    Inscribirse
                  </button>
                </div>

                {t.matches.length > 0 && (
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                    {t.matches.map((m) => (
                      <div key={m.id} className="rounded-lg border border-white/10 bg-[#07090B] p-3 font-mono-tabular text-xs">
                        <p className="text-[#94A3B8]">Ronda {m.round}</p>
                        <p className="mt-1 text-white">
                          {m.playerA || 'BYE'} vs {m.playerB || 'BYE'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'ranks' && (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101419]">
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
              <Medal className="h-5 w-5 text-[#39FF14]" />
              <span>Clasificación Global Local — ZY CRAK RANK</span>
            </h2>
            <span className="font-mono-tabular text-xs text-[#94A3B8]">{ranks.length} jugadores clasificados</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-[#07090B] text-xs text-[#94A3B8]">
                <tr>
                  <th className="px-6 py-3">#</th>
                  <th className="px-6 py-3">Jugador</th>
                  <th className="px-6 py-3">Rango</th>
                  <th className="px-6 py-3">Clan</th>
                  <th className="px-6 py-3 text-right">ELO</th>
                  <th className="px-6 py-3 text-right">V / D</th>
                  <th className="px-6 py-3 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {ranks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-sm text-[#94A3B8]">
                      Aún no hay jugadores registrados en el nodo local.
                    </td>
                  </tr>
                ) : (
                  ranks.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-white/[0.03]">
                      <td className="px-6 py-3 font-mono-tabular font-bold text-[#39FF14]">{idx + 1}</td>
                      <td className="px-6 py-3 font-semibold text-white">{p.displayName}</td>
                      <td className="px-6 py-3 text-xs text-[#CBD5E1]">{p.rankTier}</td>
                      <td className="px-6 py-3 font-mono-tabular text-xs text-[#94A3B8]">
                        {p.clanTag ? `[${p.clanTag}]` : '—'}
                      </td>
                      <td className="px-6 py-3 text-right font-mono-tabular font-bold text-white">{p.eloRating}</td>
                      <td className="px-6 py-3 text-right font-mono-tabular text-xs text-[#CBD5E1]">
                        {p.wins} / {p.losses}
                      </td>
                      <td className="px-6 py-3 text-right font-mono-tabular text-xs text-[#39FF14]">{p.xp}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'servers' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {servers.map((srv) => (
            <div key={srv.id} className="rounded-xl border border-white/10 bg-[#101419] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#39FF14]">{srv.adapter.toUpperCase()}</p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">{srv.name}</h3>
                  <p className="mt-1 text-xs text-[#94A3B8]">{srv.gameTitle}</p>
                </div>
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    srv.status === 'online' ? 'text-[#39FF14]' : 'text-amber-400'
                  }`}
                >
                  {srv.status === 'online' ? 'ACTIVO' : 'DETENIDO'}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4 font-mono-tabular text-xs text-[#CBD5E1]">
                <span className="flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5 text-[#39FF14]" />
                  {srv.hostIp}:{srv.port}
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  {srv.currentPlayers}/{srv.maxPlayers} · {srv.tickRate} Hz
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
