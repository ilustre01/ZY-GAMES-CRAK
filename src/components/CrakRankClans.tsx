import { useState } from 'react';
import { Medal, Shield } from 'lucide-react';
import type { ClanRecord, UserProfile } from '../core/types';

export function CrakRankView({ ranks }: { ranks: UserProfile[] }) {
  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">CRAK RANK</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Clasificación local oficial con puntuación ELO verificada en partidas y torneos LAN.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101419]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <span className="flex items-center gap-2 font-display text-xl font-bold text-white">
            <Medal className="h-5 w-5 text-[#39FF14]" />
            <span>Tabla Global LAN</span>
          </span>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">{ranks.length} jugadores</span>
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
                  <td colSpan={7} className="px-6 py-8 text-center text-xs text-[#94A3B8]">
                    Sin jugadores clasificados todavía.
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
    </div>
  );
}

interface CrakClansViewProps {
  clans: ClanRecord[];
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onCreateClan: (tag: string, name: string, description: string) => Promise<void>;
  onJoinClan: (clanId: string) => Promise<void>;
}

export function CrakClansView({
  clans,
  isAuthenticated,
  onRequireAuth,
  onCreateClan,
  onJoinClan,
}: CrakClansViewProps) {
  const [tag, setTag] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  return (
    <div className="space-y-8">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">CRAK CLANS</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Equipos y escuadrones competitivos dentro de tu infraestructura LAN local.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!isAuthenticated) {
              onRequireAuth();
              return;
            }
            if (!tag.trim() || !name.trim()) return;
            await onCreateClan(tag, name, description);
            setTag('');
            setName('');
            setDescription('');
          }}
          className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-4"
        >
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Shield className="h-5 w-5 text-[#39FF14]" />
            <span>Crear Clan</span>
          </h2>
          <input
            type="text"
            required
            maxLength={6}
            value={tag}
            onChange={(e) => setTag(e.target.value.toUpperCase())}
            placeholder="Etiqueta (ej. APEX)"
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white"
          />
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre del equipo"
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción"
            className="w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="w-full rounded-lg bg-[#39FF14] py-2.5 text-xs font-extrabold text-[#07090B]">
            Fundar Clan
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
                  onClick={() => (isAuthenticated ? onJoinClan(c.id) : onRequireAuth())}
                  className="rounded-lg border border-[#39FF14]/60 bg-[#39FF14]/15 px-4 py-2 text-xs font-bold text-[#39FF14] hover:bg-[#39FF14] hover:text-[#07090B]"
                >
                  Unirse
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
