import { Download, Heart, Play } from 'lucide-react';
import type { GameRecord, LibraryEntry } from '../core/types';
import { GameCover } from './GameCover';

interface GameCardProps {
  game: GameRecord;
  libraryEntry?: LibraryEntry;
  onOpenDetail: (game: GameRecord) => void;
  onDownload: (game: GameRecord) => void;
  onLaunch: (gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
}

export function GameCard({
  game,
  libraryEntry,
  onOpenDetail,
  onDownload,
  onLaunch,
  onToggleFavorite,
}: GameCardProps) {
  const isInstalled = Boolean(libraryEntry?.installed);
  const isFavorite = Boolean(libraryEntry?.isFavorite);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#101419] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#39FF14]/50">
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpenDetail(game)}
          className="block w-full text-left focus:outline-none"
        >
          <GameCover
            title={game.title}
            category={game.category}
            categoryLabel={game.categoryLabel}
            coverUrl={game.coverUrl}
            className="aspect-[3/4] w-full"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(game.id)}
          aria-label={`Favorito ${game.title}`}
          className={`absolute right-2.5 top-2.5 rounded-lg border p-1.5 backdrop-blur-sm transition-colors ${
            isFavorite
              ? 'border-[#39FF14]/70 bg-[#39FF14]/20 text-[#39FF14]'
              : 'border-white/15 bg-[#07090B]/75 text-[#CBD5E1] hover:text-white'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <p className="truncate text-[11px] text-[#94A3B8]">
            {game.categoryLabel} · {game.sizeLabel}
          </p>
          <button
            type="button"
            onClick={() => onOpenDetail(game)}
            className="mt-1 line-clamp-2 min-h-[2.5rem] w-full text-left font-display text-sm font-bold leading-snug text-white transition-colors hover:text-[#39FF14]"
          >
            {game.title}
          </button>
        </div>

        <button
          type="button"
          onClick={() => (isInstalled ? (game.isDemoPackage ? undefined : onLaunch(game.id)) : onDownload(game))}
          disabled={isInstalled && Boolean(game.isDemoPackage)}
          className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-bold transition-colors ${
            isInstalled
              ? 'border-[#39FF14] bg-[#39FF14] text-[#07090B] hover:bg-[#5BFF3B]'
              : 'border-[#39FF14]/50 bg-[#0A0F14] text-[#39FF14] hover:bg-[#39FF14] hover:text-[#07090B]'
          }`}
        >
          {isInstalled ? (
            <>
              <Play className="h-3 w-3 fill-current" />
              <span>{game.isDemoPackage ? 'Demo instalada' : 'Jugar'}</span>
            </>
          ) : (
            <>
              <Download className="h-3 w-3" />
              <span>{game.isDemoPackage ? 'Instalar demo' : 'Instalar'}</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
