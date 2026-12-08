import {
  Home,
  ShoppingBag,
  Library,
  Download,
  Users,
  Trophy,
  Swords,
  Shield,
  User,
  Settings,
  ShieldCheck,
  WifiOff,
  Wifi,
} from 'lucide-react';
import type { SystemTelemetry } from '../core/types';

export type CrakScreen =
  | 'home'
  | 'store'
  | 'library'
  | 'downloads'
  | 'community'
  | 'rank'
  | 'arena'
  | 'clans'
  | 'profile'
  | 'settings'
  | 'admin';

interface SidebarProps {
  activeScreen: CrakScreen;
  isAdmin: boolean;
  activeDownloadCount: number;
  telemetry: SystemTelemetry | null;
  onSelectScreen: (screen: CrakScreen) => void;
}

const NAV_ITEMS: Array<{ id: CrakScreen; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'store', label: 'Tienda', icon: ShoppingBag },
  { id: 'library', label: 'Biblioteca', icon: Library },
  { id: 'downloads', label: 'Descargas', icon: Download },
  { id: 'community', label: 'Comunidad', icon: Users },
  { id: 'rank', label: 'Rankings', icon: Trophy },
  { id: 'arena', label: 'Arena y LAN', icon: Swords },
  { id: 'clans', label: 'Clanes', icon: Shield },
  { id: 'profile', label: 'Perfil', icon: User },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

export function Sidebar({
  activeScreen,
  isAdmin,
  activeDownloadCount,
  telemetry,
  onSelectScreen,
}: SidebarProps) {
  return (
    <aside
      aria-label="Barra lateral de navegación"
      className="hidden w-60 shrink-0 flex-col justify-between border-r border-white/10 bg-[#0A0D12] lg:flex"
    >
      <div>
        {/* Brand logo */}
        <button
          type="button"
          onClick={() => onSelectScreen('home')}
          className="flex w-full items-center gap-3 border-b border-white/10 px-5 py-4 text-left focus:outline-none"
        >
          <img
            src="/src/assets/images/zy_crak_logo_1796707082899.jpg"
            alt="Logo ZY GAMES CRAK"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-lg border border-white/15 object-cover"
          />
          <span className="font-display text-xl font-extrabold tracking-wide text-white whitespace-nowrap">
            ZY GAMES CRAK
          </span>
        </button>

        {/* Nav items */}
        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-[#39FF14]/25 via-[#39FF14]/10 to-transparent text-[#39FF14]'
                    : 'text-[#CBD5E1] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-[#39FF14]' : 'text-[#94A3B8]'}`} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'downloads' && activeDownloadCount > 0 && (
                  <span className="font-mono-tabular text-xs font-bold text-[#39FF14]">{activeDownloadCount}</span>
                )}
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => onSelectScreen('admin')}
              className={`mt-2 flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm font-bold transition-colors ${
                activeScreen === 'admin'
                  ? 'border-[#39FF14] bg-[#39FF14] text-[#07090B]'
                  : 'border-[#39FF14]/30 bg-[#39FF14]/10 text-[#39FF14] hover:bg-[#39FF14]/20'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="whitespace-nowrap">ZY CRAK ADMIN</span>
            </button>
          )}
        </nav>
      </div>

      {/* Estado de nodo LAN */}
      <div className="border-t border-white/10 p-4 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          {telemetry?.internetAccessEnabled ? (
            <Wifi className="h-4 w-4 text-amber-400" />
          ) : (
            <WifiOff className="h-4 w-4 text-[#39FF14]" />
          )}
          <span>{telemetry?.internetAccessEnabled ? 'LAN + Internet' : 'Modo LAN Puro'}</span>
        </div>
        <p className="mt-1 font-mono-tabular text-[11px] text-[#94A3B8]">
          {telemetry ? `${telemetry.lanIp}:3000 · ${telemetry.connectedUsers}/200` : 'ZY CRAK SERVER'}
        </p>
      </div>
    </aside>
  );
}
