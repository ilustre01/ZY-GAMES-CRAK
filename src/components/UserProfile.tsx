import { Award, Shield, Tv } from 'lucide-react';
import type { AchievementRecord, GameRecord, StreamingSession, UserProfile } from '../core/types';
import { useState } from 'react';

interface UserProfileProps {
  currentUser: UserProfile | null;
  achievements: AchievementRecord[];
  streamingSessions: StreamingSession[];
  games: GameRecord[];
  onRequireAuth: () => void;
  onPairStreaming: (
    gameTitle: string,
    resolution: '1280x720' | '1920x1080' | '2560x1440',
    fps: 30 | 60 | 120,
    bitrateMbps: number,
    controllerEnabled: boolean
  ) => Promise<void>;
}

export function UserProfileView({
  currentUser,
  achievements,
  streamingSessions,
  games,
  onRequireAuth,
  onPairStreaming,
}: UserProfileProps) {
  const [streamGame, setStreamGame] = useState(games[0]?.title || 'Escritorio Completo ZY CRAK');
  const [streamRes, setStreamRes] = useState<'1280x720' | '1920x1080' | '2560x1440'>('1920x1080');
  const [streamFps, setStreamFps] = useState<30 | 60 | 120>(60);

  if (!currentUser) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#101419] p-10 text-center">
        <h1 className="font-display text-3xl font-extrabold text-white">CRAK PROFILE</h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          Inicia sesión para consultar tu perfil competitvo, logros propios, logros por juego y sesiones Sunshine.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 rounded-lg bg-[#39FF14] px-6 py-2.5 text-sm font-bold text-[#07090B]"
        >
          Ir a CRAK LOGIN
        </button>
      </div>
    );
  }

  const platformAchievements = achievements.filter((a) => a.scope === 'platform');
  const gameAchievements = achievements.filter((a) => a.scope === 'game');

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-white/10 bg-[#101419] p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[#39FF14]/40 bg-[#39FF14]/15 font-display text-2xl font-extrabold text-[#39FF14]">
            {currentUser.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-xs font-semibold text-[#39FF14]">
              @{currentUser.username} · {currentUser.role.toUpperCase()}
            </p>
            <h1 className="font-display text-3xl font-extrabold text-white">{currentUser.displayName}</h1>
            <p className="mt-1 font-mono-tabular text-xs text-[#94A3B8]">
              Nivel {currentUser.level} · {currentUser.xp} XP · {currentUser.rankTier}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 font-mono-tabular">
          <div>
            <p className="text-xs text-[#94A3B8]">ELO</p>
            <p className="text-xl font-bold text-white">{currentUser.eloRating}</p>
          </div>
          <div>
            <p className="text-xs text-[#94A3B8]">V / D</p>
            <p className="text-xl font-bold text-[#39FF14]">
              {currentUser.wins} / {currentUser.losses}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#94A3B8]">Clan</p>
            <p className="text-xl font-bold text-white">{currentUser.clanTag ? `[${currentUser.clanTag}]` : '—'}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#101419] p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Shield className="h-5 w-5 text-[#39FF14]" />
            <span>Logros Propios ZY GAMES CRAK</span>
          </h2>
          <div className="mt-4 space-y-3">
            {platformAchievements.map((a) => (
              <div
                key={a.id}
                className={`rounded-lg border p-3.5 ${
                  a.unlocked ? 'border-[#39FF14]/45 bg-[#07090B]' : 'border-white/10 bg-[#07090B]/60 opacity-70'
                }`}
              >
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-white">{a.title}</span>
                  <span className="font-mono-tabular text-[#39FF14]">+{a.xpReward} XP</span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">{a.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-white/10 bg-[#101419] p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Award className="h-5 w-5 text-[#39FF14]" />
            <span>Logros Oficiales por Juego</span>
          </h2>
          <div className="mt-4 space-y-3">
            {gameAchievements.map((a) => (
              <div
                key={a.id}
                className={`rounded-lg border p-3.5 ${
                  a.unlocked ? 'border-[#39FF14]/45 bg-[#07090B]' : 'border-white/10 bg-[#07090B]/60 opacity-70'
                }`}
              >
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-white">{a.title}</span>
                  <span className="font-mono-tabular text-[#39FF14]">{a.gameTitle}</span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">{a.description}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ZY CRAK STREAMING */}
      <section className="grid grid-cols-1 gap-6 rounded-xl border border-white/10 bg-[#101419] p-6 lg:grid-cols-12">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onPairStreaming(streamGame, streamRes, streamFps, 25, true);
          }}
          className="space-y-4 lg:col-span-5"
        >
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Tv className="h-5 w-5 text-[#39FF14]" />
            <span>Streaming LAN (Sunshine / Moonlight)</span>
          </h2>
          <select
            value={streamGame}
            onChange={(e) => setStreamGame(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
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
          <div className="grid grid-cols-2 gap-3">
            <select
              value={streamRes}
              onChange={(e) => setStreamRes(e.target.value as '1280x720' | '1920x1080' | '2560x1440')}
              className="rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white"
            >
              <option value="1280x720">720p</option>
              <option value="1920x1080">1080p</option>
              <option value="2560x1440">1440p</option>
            </select>
            <select
              value={streamFps}
              onChange={(e) => setStreamFps(Number(e.target.value) as 30 | 60 | 120)}
              className="rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white"
            >
              <option value={30}>30 FPS</option>
              <option value={60}>60 FPS</option>
              <option value={120}>120 FPS</option>
            </select>
          </div>
          <button type="submit" className="w-full rounded-lg bg-[#39FF14] py-2.5 text-xs font-extrabold text-[#07090B]">
            Generar PIN Moonlight
          </button>
        </form>

        <div className="lg:col-span-7">
          <h3 className="text-sm font-bold text-white">Sesiones emparejadas</h3>
          <div className="mt-3 divide-y divide-white/10">
            {streamingSessions.length === 0 ? (
              <p className="py-4 text-xs text-[#94A3B8]">Sin sesiones activas todavía.</p>
            ) : (
              streamingSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-white">{s.gameTitle}</p>
                    <p className="font-mono-tabular text-[#94A3B8]">
                      {s.hostSunshineIp}:47990 · {s.resolution} @ {s.fps} FPS
                    </p>
                  </div>
                  <span className="font-mono-tabular text-base font-extrabold text-[#39FF14]">
                    PIN {s.moonlightPin}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
