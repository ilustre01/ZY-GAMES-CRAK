import { useMemo, useState } from 'react';
import { Download, Monitor, ShieldCheck, Smartphone, X } from 'lucide-react';
import { filterCatalogGames } from '../core/frontendHelpers';
import type { GameCategorySlug, GameRecord, LibraryEntry } from '../core/types';
import { CategoryFilter } from './CategoryFilter';
import { FeaturedBanner } from './FeaturedBanner';
import { GameCard } from './GameCard';
import { GameCover } from './GameCover';

interface StoreViewProps {
  games: GameRecord[];
  library: LibraryEntry[];
  selectedGame: GameRecord | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectGame: (game: GameRecord | null) => void;
  onDownloadGame: (game: GameRecord) => void;
  onLaunchGame: (gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
}

export function StoreView({
  games,
  library,
  selectedGame,
  searchQuery,
  onSearchChange,
  onSelectGame,
  onDownloadGame,
  onLaunchGame,
  onToggleFavorite,
}: StoreViewProps) {
  const [category, setCategory] = useState<'all' | GameCategorySlug>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'windows' | 'android'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const libraryMap = useMemo(() => new Map(library.map((e) => [e.gameId, e])), [library]);

  const filteredGames = useMemo(
    () =>
      filterCatalogGames(games, {
        category,
        platform: platformFilter,
        search: searchQuery,
        favoritesOnly,
        libraryMap,
      }),
    [games, category, platformFilter, searchQuery, favoritesOnly, libraryMap]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">CRAK STORE</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Catálogo local sin Internet. Filtra por género, plataforma o favoritos y descarga desde ZY CRAK SERVER.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              favoritesOnly
                ? 'border-[#39FF14] bg-[#39FF14]/15 text-[#39FF14]'
                : 'border-white/15 bg-[#101419] text-[#CBD5E1] hover:text-white'
            }`}
          >
            Solo Favoritos
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#101419] p-1">
            {(['all', 'windows', 'android'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  platformFilter === plat ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {plat === 'all' ? 'Todas' : plat === 'windows' ? 'Windows' : 'Android'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Layout de Tienda: Categorías a la izquierda + Banner y Recomendados a la derecha */}
      <div className="flex flex-col gap-8 lg:flex-row">
        <CategoryFilter selected={category} onSelect={setCategory} />

        <div className="min-w-0 flex-1 space-y-8">
          <FeaturedBanner
            games={games}
            variant="store"
            onAction={onDownloadGame}
            onInspect={onSelectGame}
          />

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-white">
                {category === 'all' ? 'Recomendados para ti' : `Catálogo · ${category.toUpperCase()}`}
              </h2>
              <span className="font-mono-tabular text-xs text-[#94A3B8]">{filteredGames.length} juegos</span>
            </div>

            {filteredGames.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#101419] p-10 text-center">
                <p className="font-display text-2xl font-bold text-white">No hay coincidencias</p>
                <p className="mt-2 text-sm text-[#94A3B8]">Prueba limpiando la búsqueda o seleccionando "Todos".</p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('all');
                    setPlatformFilter('all');
                    setFavoritesOnly(false);
                    onSearchChange('');
                  }}
                  className="mt-4 rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
                >
                  Restablecer filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                {filteredGames.map((game) => (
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
            )}
          </section>
        </div>
      </div>

      {/* Modal de Detalle del Juego */}
      {selectedGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-white/15 bg-[#101419] shadow-2xl">
            <div className="relative">
              <GameCover
                title={selectedGame.title}
                category={selectedGame.category}
                categoryLabel={selectedGame.categoryLabel}
                coverUrl={selectedGame.coverUrl}
                className="h-64 w-full"
              />
              <button
                type="button"
                onClick={() => onSelectGame(null)}
                aria-label="Cerrar detalle"
                className="absolute right-4 top-4 rounded-lg bg-[#07090B]/85 p-2 text-white hover:bg-[#07090B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#39FF14]">
                    {selectedGame.categoryLabel} · v{selectedGame.version} · {selectedGame.sizeLabel}
                  </p>
                  <h2 id="game-detail-title" className="mt-1 font-display text-3xl font-extrabold text-white">
                    {selectedGame.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onDownloadGame(selectedGame);
                    onSelectGame(null);
                  }}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#39FF14] px-5 py-2.5 text-sm font-extrabold text-[#07090B] hover:bg-[#5BFF3B]"
                >
                  <Download className="h-4 w-4" />
                  <span>{selectedGame.isDemoPackage ? 'Instalar demo técnica' : 'Instalar paquete local'}</span>
                </button>
              </div>

              <p className="text-sm leading-relaxed text-[#CBD5E1]">{selectedGame.description}</p>
              {selectedGame.isDemoPackage && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-200">
                  Paquete de prueba del instalador. Se puede descargar e instalar para verificar el proceso, pero no contiene un videojuego ni un ejecutable jugable.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
                {selectedGame.platforms.includes('windows') && (
                  <span className="inline-flex items-center gap-1.5">
                    <Monitor className="h-4 w-4 text-[#CBD5E1]" /> Windows 10/11
                  </span>
                )}
                {selectedGame.platforms.includes('android') && (
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="h-4 w-4 text-[#39FF14]" /> Android APK
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 border-y border-white/10 py-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-[#94A3B8]">Requisitos Mínimos</p>
                  <p className="mt-1 text-sm text-white">{selectedGame.minRequirements}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#94A3B8]">Requisitos Recomendados</p>
                  <p className="mt-1 text-sm text-white">{selectedGame.recRequirements}</p>
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#07090B] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-[#39FF14]" />
                  <span>Manifiesto SHA-256 y Aviso de Licencia</span>
                </div>
                <p className="mt-2 break-all font-mono-tabular text-xs text-[#94A3B8]">
                  SHA-256: {selectedGame.manifest.manifestSha256}
                </p>
                <p className="mt-2 text-xs text-[#94A3B8]">{selectedGame.licenseNotice}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
