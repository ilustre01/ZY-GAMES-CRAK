import { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Wrench,
  Trash2,
  Heart,
  ShieldCheck,
  Terminal,
  SlidersHorizontal,
  Download,
} from 'lucide-react';
import type { DownloadTask, GameRecord, LibraryEntry } from '../core/types';
import { formatBytes } from '../core/frontendHelpers';

interface LibraryViewProps {
  games: GameRecord[];
  library: LibraryEntry[];
  downloads: DownloadTask[];
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onStartDownload: (game: GameRecord) => void;
  onPauseResumeDownload: (task: DownloadTask) => void;
  onUpdateSpeedLimit: (taskId: string, speedKbps: number) => void;
  onLaunchGame: (gameId: string) => Promise<void>;
  onRepairGame: (gameId: string) => Promise<void>;
  onUninstallGame: (gameId: string) => Promise<void>;
  onToggleFavorite: (gameId: string) => Promise<void>;
  onSaveAdapterConfig: (gameId: string, installPath: string, customArgs: string) => Promise<void>;
  launchFeedback: string | null;
}

export function LibraryView({
  games,
  library,
  downloads,
  isAuthenticated,
  onRequireAuth,
  onStartDownload,
  onPauseResumeDownload,
  onUpdateSpeedLimit,
  onLaunchGame,
  onRepairGame,
  onUninstallGame,
  onToggleFavorite,
  onSaveAdapterConfig,
  launchFeedback,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<'all' | 'installed' | 'favorites'>('all');
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editPath, setEditPath] = useState('');
  const [editArgs, setEditArgs] = useState('');

  const libraryMap = useMemo(() => new Map(library.map((e) => [e.gameId, e])), [library]);

  const displayedGames = useMemo(() => {
    return games.filter((g) => {
      const entry = libraryMap.get(g.id);
      if (filter === 'installed') return Boolean(entry?.installed);
      if (filter === 'favorites') return Boolean(entry?.isFavorite);
      return true;
    });
  }, [games, libraryMap, filter]);

  if (!isAuthenticated) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#101419] p-12 text-center">
        <h1 className="font-display text-3xl font-extrabold text-white">ZY CRAK LIBRARY & INSTALLER</h1>
        <p className="mx-auto mt-3 max-w-lg text-sm text-[#94A3B8]">
          Inicia sesión con tu cuenta local de ZY GAMES CRAK para gestionar transferencias, instalaciones nativas Windows verificadas y tu biblioteca.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-lg bg-[#39FF14] px-6 py-2.5 text-sm font-bold text-[#07090B] hover:bg-[#5BFF3B]"
        >
          Iniciar Sesión / Registrar Cuenta LAN
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white">ZY CRAK LIBRARY</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Biblioteca personal, instalaciones en disco Windows y verificación SHA-256 de paquetes y archivos extraídos.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#101419] p-1">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'installed', label: 'Instalados' },
              { id: 'favorites', label: 'Favoritos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {launchFeedback && (
        <div className="rounded-xl border border-[#39FF14]/40 bg-[#39FF14]/10 p-4 font-mono-tabular text-xs text-[#E2E8F0]">
          <div className="flex items-center gap-2 font-semibold text-[#39FF14]">
            <Terminal className="h-4 w-4" />
            <span>ZY CRAK LAUNCHER · Estado del proceso</span>
          </div>
          <p className="mt-1 break-all">{launchFeedback}</p>
        </div>
      )}

      {/* Gestor de Descargas Activo */}
      <section className="rounded-xl border border-white/10 bg-[#101419] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">ZY CRAK DOWNLOAD MANAGER</h2>
            <p className="text-xs text-[#94A3B8]">
              Descargas paralelas HTTP Range desde servidor local · Control de velocidad · Verificación SHA-256.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[#39FF14]">{downloads.length} tareas registradas</span>
        </div>

        {downloads.length === 0 ? (
          <p className="py-6 text-sm text-[#94A3B8]">
            No hay descargas activas. Selecciona cualquier juego debajo o en ZY CRAK STORE para iniciar la transferencia
            LAN.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {downloads.map((task) => {
              const pct =
                task.totalBytes > 0 ? Math.min(100, Math.round((task.bytesDownloaded / task.totalBytes) * 100)) : 0;
              return (
                <div key={task.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-white">
                        {task.gameTitle} <span className="font-mono-tabular text-xs text-[#94A3B8]">v{task.version}</span>
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs text-[#94A3B8]">
                        {formatBytes(task.bytesDownloaded)} / {formatBytes(task.totalBytes)} ({pct}%) · Bloques{' '}
                        {task.chunksCompleted}/{task.totalChunks} · Prioridad {task.priority}/10
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Límite de velocidad para ${task.gameTitle}`}
                        value={task.speedLimitKbps}
                        onChange={(e) => onUpdateSpeedLimit(task.id, Number(e.target.value))}
                        className="rounded-lg border border-white/15 bg-[#07090B] px-2.5 py-1.5 font-mono-tabular text-xs text-white"
                      >
                        <option value={0}>Velocidad Máxima LAN</option>
                        <option value={2048}>2 MB/s (2048 KB/s)</option>
                        <option value={512}>512 KB/s</option>
                        <option value={128}>128 KB/s</option>
                      </select>

                      {task.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => onPauseResumeDownload(task)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161C24] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#39FF14]"
                        >
                          {task.status === 'paused' ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5 text-[#39FF14]" />
                              <span>Reanudar</span>
                            </>
                          ) : (
                            <>
                              <Pause className="h-3.5 w-3.5 text-amber-400" />
                              <span>Pausar</span>
                            </>
                          )}
                        </button>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold ${
                          task.verifiedSha256 ? 'text-[#39FF14]' : 'text-[#CBD5E1]'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {task.status === 'completed'
                            ? task.verifiedSha256
                              ? 'SHA-256 Verificado'
                              : 'Completado'
                            : task.status === 'paused'
                            ? 'Pausado'
                            : 'Descargando'}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#07090B]">
                    <div
                      className="h-full bg-[#39FF14] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lista de Biblioteca */}
      <section className="space-y-3">
        {displayedGames.map((game) => {
          const entry = libraryMap.get(game.id);
          const isEditing = editingGameId === game.id;

          return (
            <div
              key={game.id}
              className="rounded-xl border border-white/10 bg-[#101419] p-5 transition-colors hover:border-white/20"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#39FF14]">{game.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">v{entry?.installedVersion || game.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>Adaptador: {game.adapterType}</span>
                    {game.isDemoPackage && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">PAQUETE DEMO · SIN EJECUTABLE</span>
                      </>
                    )}
                    {entry && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{entry.playTimeMinutes} min jugados</span>
                        <span aria-hidden="true">·</span>
                        <span className={entry.integrityStatus === 'verified' ? 'text-[#39FF14]' : 'text-amber-400'}>
                          {entry.integrityStatus === 'verified' ? 'Integridad verificada' : 'Requiere reparación'}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">{game.title}</h3>
                  <p className="font-mono-tabular text-xs text-[#94A3B8]">
                    Ruta: {entry?.installPath || `C:\\ZyCrakGames\\${game.slug}`} · Ejecutable: {game.executableName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(game.id)}
                    aria-label={`Favorito ${game.title}`}
                    className={`rounded-lg border p-2.5 transition-colors ${
                      entry?.isFavorite
                        ? 'border-[#39FF14]/60 bg-[#39FF14]/15 text-[#39FF14]'
                        : 'border-white/10 bg-[#07090B] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Heart className="h-4 w-4" />
                  </button>

                  {entry?.installed && game.isDemoPackage ? (
                    <span className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs font-semibold text-amber-200">
                      Demo instalada · No jugable
                    </span>
                  ) : entry?.installed ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onLaunchGame(game.id)}
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B] hover:bg-[#5BFF3B]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Ejecutar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingGameId(null);
                          } else {
                            setEditingGameId(game.id);
                            setEditPath(entry.installPath);
                            setEditArgs(entry.customArgs);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Configurar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRepairGame(game.id)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        <span>Reparar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUninstallGame(game.id)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Desinstalar</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartDownload(game)}
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#39FF14]/60 bg-[#39FF14]/15 px-4 py-2 text-xs font-bold text-[#39FF14] hover:bg-[#39FF14] hover:text-[#07090B]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{game.isDemoPackage ? 'Instalar demo técnica' : 'Descargar e Instalar'}</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing && entry && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onSaveAdapterConfig(game.id, editPath, editArgs);
                    setEditingGameId(null);
                  }}
                  className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 md:grid-cols-12"
                >
                  <div className="md:col-span-5">
                    <label className="block text-xs text-[#94A3B8]">Ruta de Instalación Windows</label>
                    <input
                      type="text"
                      value={editPath}
                      onChange={(e) => setEditPath(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white focus:border-[#39FF14] focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-5">
                    <label className="block text-xs text-[#94A3B8]">Argumentos de Lanzamiento</label>
                    <input
                      type="text"
                      value={editArgs}
                      onChange={(e) => setEditArgs(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 font-mono-tabular text-xs text-white focus:border-[#39FF14] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end md:col-span-2">
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#39FF14] px-3 py-2 text-xs font-bold text-[#07090B]"
                    >
                      Guardar Ruta
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
