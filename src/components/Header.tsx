import { useState } from 'react';
import { ChevronDown, Download, LogOut, Search, Settings, ShieldCheck, User } from 'lucide-react';
import type { NotificationItem } from '../core/frontendHelpers';
import type { UserProfile } from '../core/types';
import { NotificationCenter } from './NotificationCenter';
import type { CrakScreen } from './Sidebar';

interface HeaderProps {
  activeScreen: CrakScreen;
  currentUser: UserProfile | null;
  searchQuery: string;
  activeDownloadCount: number;
  notifications: NotificationItem[];
  onSearchChange: (q: string) => void;
  onSelectScreen: (screen: CrakScreen) => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onMarkAllNotificationsRead: () => void;
}

const TOP_TABS: Array<{ id: CrakScreen; label: string }> = [
  { id: 'home', label: 'Inicio' },
  { id: 'store', label: 'Tienda' },
  { id: 'library', label: 'Biblioteca' },
  { id: 'community', label: 'Comunidad' },
  { id: 'rank', label: 'Rank' },
  { id: 'arena', label: 'Arena' },
];

export function Header({
  activeScreen,
  currentUser,
  searchQuery,
  activeDownloadCount,
  notifications,
  onSearchChange,
  onSelectScreen,
  onOpenLogin,
  onLogout,
  onMarkAllNotificationsRead,
}: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07090B]/95 backdrop-blur-md">
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Marca móvil (visible cuando Sidebar está oculto en pantallas pequeñas) */}
        <button
          type="button"
          onClick={() => onSelectScreen('home')}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 lg:hidden"
        >
          <img
            src="/src/assets/images/zy_crak_logo_1796707082899.jpg"
            alt="Logo ZY GAMES CRAK"
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-lg border border-white/15 object-cover"
          />
          <span className="font-display text-lg font-extrabold text-white">ZY GAMES CRAK</span>
        </button>

        {/* Navegación rápida superior */}
        <nav className="hidden items-center gap-5 md:flex" aria-label="Navegación rápida">
          {TOP_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectScreen(tab.id)}
              className={`whitespace-nowrap shrink-0 border-b-2 pb-1 text-xs font-semibold transition-colors ${
                activeScreen === tab.id
                  ? 'border-[#39FF14] text-[#39FF14]'
                  : 'border-transparent text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Buscador, descargas, notificaciones y menú usuario */}
        <div className="flex items-center gap-2.5">
          <div className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activeScreen !== 'store' && e.target.value.trim()) {
                  onSelectScreen('store');
                }
              }}
              placeholder="Buscar juegos..."
              aria-label="Buscar videojuegos"
              className="w-44 rounded-lg border border-white/15 bg-[#101419] py-1.5 pl-8 pr-3 text-xs text-white placeholder-[#64748B] focus:w-56 focus:border-[#39FF14] focus:outline-none lg:w-52"
            />
          </div>

          <button
            type="button"
            onClick={() => onSelectScreen('downloads')}
            aria-label="Abrir gestor de descargas"
            className="relative flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#101419] px-2.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#39FF14]/50 hover:text-white"
          >
            <Download className="h-3.5 w-3.5 text-[#39FF14]" />
            <span className="hidden font-mono-tabular xl:inline">
              {activeDownloadCount > 0 ? `${activeDownloadCount} activas` : 'Descargas'}
            </span>
          </button>

          <NotificationCenter
            notifications={notifications}
            onMarkAllRead={onMarkAllNotificationsRead}
          />

          {currentUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#101419] px-3 py-1.5 text-left transition-colors hover:border-[#39FF14]/50"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#39FF14]/20 font-display text-xs font-bold text-[#39FF14]">
                  {currentUser.displayName.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden sm:block">
                  <p className="text-xs font-bold leading-none text-white">{currentUser.displayName}</p>
                  <p className="mt-0.5 font-mono-tabular text-[10px] leading-none text-[#39FF14]">
                    Nivel {currentUser.level}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-white/15 bg-[#101419] p-1.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onSelectScreen('profile');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-white/5 hover:text-white"
                  >
                    <User className="h-3.5 w-3.5 text-[#39FF14]" />
                    <span>Mi Perfil CRAK</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onSelectScreen('settings');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-white/5 hover:text-white"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#39FF14]" />
                    <span>Configuración LAN</span>
                  </button>
                  {currentUser.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onSelectScreen('admin');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#39FF14] hover:bg-[#39FF14]/10"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Panel ZY CRAK ADMIN</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-white/10" />
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Cerrar Sesión</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="whitespace-nowrap shrink-0 rounded-lg bg-[#39FF14] px-3.5 py-2 text-xs font-extrabold text-[#07090B] hover:bg-[#5BFF3B]"
            >
              Iniciar Sesión
            </button>
          )}
        </div>
      </div>

      {/* Navegación compacta móvil */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-white/10 px-3 py-1.5 lg:hidden">
        {(
          [
            { id: 'home', label: 'Inicio' },
            { id: 'store', label: 'Tienda' },
            { id: 'library', label: 'Biblioteca' },
            { id: 'downloads', label: 'Descargas' },
            { id: 'community', label: 'Comunidad' },
            { id: 'rank', label: 'Rank' },
            { id: 'arena', label: 'Arena' },
            { id: 'clans', label: 'Clanes' },
            { id: 'profile', label: 'Perfil' },
            { id: 'settings', label: 'Ajustes' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectScreen(tab.id)}
            className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
              activeScreen === tab.id ? 'bg-[#39FF14] text-[#07090B]' : 'text-[#94A3B8]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </header>
  );
}
