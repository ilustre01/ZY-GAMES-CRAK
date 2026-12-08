import { Gamepad2, Rocket, ShieldCheck, Trophy, Users, Zap } from 'lucide-react';
import type { GameRecord, LibraryEntry, TournamentRecord, UserProfile } from '../core/types';
import { FeaturedBanner } from './FeaturedBanner';
import { FriendsPanel } from './FriendsPanel';
import { GameCard } from './GameCard';
import { TournamentCard } from './TournamentCard';

interface HomeViewProps {
  games: GameRecord[];
  library: LibraryEntry[];
  tournaments: TournamentRecord[];
  ranks: UserProfile[];
  currentUser: UserProfile | null;
  onNavigate: (screen: 'store' | 'library' | 'community' | 'arena') => void;
  onSelectGame: (game: GameRecord) => void;
  onDownloadGame: (game: GameRecord) => void;
  onLaunchGame: (gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
  onJoinTournament: (tournamentId: string) => void;
}

export function HomeView({
  games,
  library,
  tournaments,
  ranks,
  currentUser,
  onNavigate,
  onSelectGame,
  onDownloadGame,
  onLaunchGame,
  onToggleFavorite,
  onJoinTournament,
}: HomeViewProps) {
  const libraryMap = new Map(library.map((e) => [e.gameId, e]));
  const popularGames = games.slice(0, 5);
  const spotlightTournament = tournaments[0];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Columna Principal: Banner + Juegos Populares */}
        <div className="space-y-6 xl:col-span-9">
          <FeaturedBanner
            games={games}
            variant="home"
            onAction={(game) => {
              const entry = libraryMap.get(game.id);
              if (entry?.installed) onLaunchGame(game.id);
              else onDownloadGame(game);
            }}
            onInspect={onSelectGame}
          />

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-white">Juegos Populares</h2>
              <button
                type="button"
                onClick={() => onNavigate('store')}
                className="text-xs font-semibold text-[#39FF14] hover:underline"
              >
                Ver todos →
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
              {popularGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  libraryEntry={libraryMap.get(game.id)}
                  onOpenDetail={onSelectGame}
                  onDownload={onDownloadGame}
                  onLaunch={onLaunchGame}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          </section>
        </div>

        {/* Columna Derecha: Actividad Reciente + Torneo Crak */}
        <div className="space-y-6 xl:col-span-3">
          <FriendsPanel
            variant="sidebar-widget"
            currentUser={currentUser}
            friends={[]}
            messages={[]}
            ranks={ranks}
            onRequireAuth={() => {}}
            onSendMessage={async () => {}}
            onAddFriend={async () => {}}
            onOpenCommunity={() => onNavigate('community')}
          />

          {spotlightTournament && (
            <TournamentCard
              tournament={spotlightTournament}
              variant="spotlight"
              onParticipate={onJoinTournament}
            />
          )}
        </div>
      </div>

      {/* Franja de Pilares ZY GAMES CRAK */}
      <section className="grid grid-cols-2 gap-4 rounded-xl border border-white/10 bg-[#0D1117] p-5 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { icon: Zap, label: 'Plataforma 100% Local' },
          { icon: Gamepad2, label: 'Todos los Géneros' },
          { icon: Trophy, label: 'Torneos y Rankings' },
          { icon: Users, label: 'Comunidad CRAK' },
          { icon: ShieldCheck, label: 'Seguridad Total' },
          { icon: Rocket, label: 'Alto Rendimiento' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-2.5 text-xs font-semibold text-[#E2E8F0]">
              <Icon className="h-4 w-4 shrink-0 text-[#39FF14]" />
              <span>{item.label}</span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
