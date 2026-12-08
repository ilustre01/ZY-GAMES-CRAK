import { useState } from 'react';
import { Bell, CheckCheck, Download, ShieldCheck, Swords, Users } from 'lucide-react';
import type { NotificationItem } from '../core/frontendHelpers';
import { countUnreadNotifications } from '../core/frontendHelpers';

interface NotificationCenterProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
}

export function NotificationCenter({ notifications, onMarkAllRead }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const unreadCount = countUnreadNotifications(notifications);

  function getCategoryIcon(category: NotificationItem['category']) {
    switch (category) {
      case 'download':
        return Download;
      case 'arena':
        return Swords;
      case 'social':
        return Users;
      default:
        return ShieldCheck;
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Centro de notificaciones (${unreadCount} sin leer)`}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#101419] text-[#CBD5E1] transition-colors hover:border-[#39FF14]/50 hover:text-white"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#39FF14] px-1 font-mono-tabular text-[10px] font-extrabold text-[#07090B]">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Lista de notificaciones"
          className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-white/15 bg-[#101419] p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <p className="text-xs font-bold text-white">Notificaciones LAN</p>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#39FF14] hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Marcar leídas</span>
            </button>
          </div>

          <div className="mt-2 max-h-64 divide-y divide-white/10 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#94A3B8]">Sin notificaciones pendientes.</p>
            ) : (
              notifications.map((n) => {
                const Icon = getCategoryIcon(n.category);
                return (
                  <div key={n.id} className={`py-2.5 ${n.read ? 'opacity-65' : ''}`}>
                    <div className="flex items-start gap-2.5">
                      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#39FF14]" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#94A3B8]">{n.detail}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
