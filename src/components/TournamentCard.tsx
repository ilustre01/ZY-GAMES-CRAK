import { Trophy, Users } from 'lucide-react';
import type { TournamentRecord } from '../core/types';

interface TournamentCardProps {
  tournament: TournamentRecord;
  variant?: 'spotlight' | 'standard';
  onParticipate: (tournamentId: string) => void;
}

export function TournamentCard({ tournament, variant = 'standard', onParticipate }: TournamentCardProps) {
  if (variant === 'spotlight') {
    return (
      <section
        className="relative overflow-hidden rounded-xl border border-[#39FF14]/35 bg-[#0C1214] p-6"
        style={{
          backgroundImage:
            'radial-gradient(circle at 85% 20%, rgba(57, 255, 20, 0.18), transparent 55%), linear-gradient(160deg, #0D1418 0%, #07090B 100%)',
        }}
      >
        <div className="flex items-center justify-between text-xs text-[#39FF14]">
          <span className="font-bold tracking-wider">TORNEO CRAK</span>
          <Trophy className="h-4 w-4" />
        </div>
        <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight text-white">
          {tournament.name}
        </h3>
        <p className="mt-1.5 text-xs text-[#CBD5E1]">{tournament.gameTitle}</p>
        <p className="mt-2 font-mono-tabular text-xs text-[#94A3B8]">
          {tournament.status === 'registration' ? 'Inscripciones abiertas' : 'En curso'} ·{' '}
          {tournament.participants.length}/{tournament.maxParticipants} jugadores
        </p>

        <button
          type="button"
          onClick={() => onParticipate(tournament.id)}
          className="mt-5 w-full rounded-lg bg-[#39FF14] py-2.5 text-sm font-extrabold text-[#07090B] transition-colors hover:bg-[#5BFF3B]"
        >
          Participar
        </button>
      </section>
    );
  }

  return (
    <article className="rounded-xl border border-white/10 bg-[#101419] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#39FF14]">
            {tournament.gameTitle} · {tournament.format === 'single_elimination' ? 'Eliminación directa' : 'Liga'}
          </p>
          <h3 className="mt-1 font-display text-2xl font-bold text-white">{tournament.name}</h3>
          <p className="mt-1 text-xs text-[#94A3B8]">Premio: {tournament.prizeDescription}</p>
          <p className="mt-2 flex items-center gap-1.5 font-mono-tabular text-xs text-[#CBD5E1]">
            <Users className="h-3.5 w-3.5 text-[#39FF14]" />
            <span>
              {tournament.participants.length}/{tournament.maxParticipants} inscritos
              {tournament.participants.length > 0 ? `: ${tournament.participants.join(', ')}` : ''}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onParticipate(tournament.id)}
          className="whitespace-nowrap rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-extrabold text-[#07090B] hover:bg-[#5BFF3B]"
        >
          Participar
        </button>
      </div>

      {tournament.matches.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
          {tournament.matches.map((m) => (
            <div key={m.id} className="rounded-lg border border-white/10 bg-[#07090B] p-3 font-mono-tabular text-xs">
              <p className="text-[#94A3B8]">Ronda {m.round}</p>
              <p className="mt-1 text-white">
                {m.playerA || 'BYE'} vs {m.playerB || 'BYE'}
              </p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
