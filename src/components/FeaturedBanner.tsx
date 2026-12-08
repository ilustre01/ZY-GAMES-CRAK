import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Play, Star } from 'lucide-react';
import type { GameRecord } from '../core/types';
import { GameCover } from './GameCover';

interface FeaturedBannerProps {
  games: GameRecord[];
  variant: 'home' | 'store';
  onAction: (game: GameRecord) => void;
  onInspect: (game: GameRecord) => void;
}

export function FeaturedBanner({ games, variant, onAction, onInspect }: FeaturedBannerProps) {
  const featured = games.filter((g) => g.coverUrl).slice(0, 4);
  const [index, setIndex] = useState(0);

  if (featured.length === 0) return null;
  const active = featured[index % featured.length];

  if (variant === 'store') {
    return (
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-white/15 bg-[#101419] lg:grid-cols-12">
        <div className="relative min-h-[240px] lg:col-span-7">
          <GameCover
            title={active.title}
            category={active.category}
            categoryLabel={active.categoryLabel}
            coverUrl={active.coverUrl}
            className="h-full w-full"
          />
        </div>
        <div className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#39FF14]">Destacado en ZY CRAK STORE</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev - 1 + featured.length) % featured.length)}
                  aria-label="Juego destacado anterior"
                  className="rounded-md border border-white/15 bg-[#07090B] p-1 text-[#CBD5E1] hover:text-white"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev + 1) % featured.length)}
                  aria-label="Siguiente juego destacado"
                  className="rounded-md border border-white/15 bg-[#07090B] p-1 text-[#CBD5E1] hover:text-white"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onInspect(active)}
              className="mt-3 block text-left font-display text-3xl font-extrabold leading-tight text-white hover:text-[#39FF14]"
            >
              {active.title}
            </button>
            <p className="mt-2 line-clamp-3 text-sm text-[#CBD5E1]">{active.description}</p>

            <div className="mt-4 flex items-center gap-4 font-mono-tabular text-xs text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1 text-amber-400">
                <Star className="h-3.5 w-3.5 fill-current" />
                4.9
              </span>
              <span>{active.sizeLabel}</span>
              <span>v{active.version}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAction(active)}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#39FF14] px-5 py-3 text-sm font-extrabold text-[#07090B] transition-colors hover:bg-[#5BFF3B]"
          >
            <Download className="h-4 w-4" />
            <span>Descargar / Instalar</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="relative min-h-[290px] overflow-hidden rounded-xl border border-white/15 bg-[#101419]">
      <img
        src={active.coverUrl || '/src/assets/images/hero_esports_arena_1796707083793.jpg'}
        alt={active.title}
        referrerPolicy="no-referrer"
        className="h-[310px] w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#07090B]/95 via-[#07090B]/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#07090B]/90 via-transparent to-transparent" />

      <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-[#39FF14]">
            DESTACADO LAN · {active.categoryLabel}
          </span>
          <div className="flex items-center gap-1.5">
            {featured.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Ver destacado ${item.title}`}
                className={`h-2 rounded-full transition-all ${
                  i === index % featured.length ? 'w-6 bg-[#39FF14]' : 'w-2 bg-white/30 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="max-w-xl">
          <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
            {active.title}
          </h2>
          <p className="mt-2 line-clamp-2 text-sm text-[#CBD5E1]">{active.description}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onAction(active)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#39FF14] px-5 py-2.5 text-sm font-extrabold text-[#07090B] hover:bg-[#5BFF3B]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Jugar ahora</span>
            </button>
            <button
              type="button"
              onClick={() => onInspect(active)}
              className="rounded-lg border border-white/20 bg-[#07090B]/80 px-4 py-2.5 text-xs font-semibold text-white hover:border-[#39FF14]/60"
            >
              Ver detalles y SHA-256
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
