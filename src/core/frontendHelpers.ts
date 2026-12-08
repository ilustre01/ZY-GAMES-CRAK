import type { GameCategorySlug, GameRecord, LibraryEntry } from './types';

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  category: 'download' | 'arena' | 'system' | 'social';
  read: boolean;
  createdAt: string;
}

export function filterCatalogGames(
  games: GameRecord[],
  options: {
    category: 'all' | GameCategorySlug;
    platform?: 'all' | 'windows' | 'android';
    search?: string;
    favoritesOnly?: boolean;
    libraryMap?: Map<string, LibraryEntry>;
  }
): GameRecord[] {
  const query = (options.search || '').trim().toLowerCase();
  return games.filter((g) => {
    if (options.category !== 'all' && g.category !== options.category) return false;
    if (options.platform && options.platform !== 'all' && !g.platforms.includes(options.platform)) return false;
    if (options.favoritesOnly && !options.libraryMap?.get(g.id)?.isFavorite) return false;
    if (
      query &&
      !g.title.toLowerCase().includes(query) &&
      !g.description.toLowerCase().includes(query) &&
      !g.categoryLabel.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });
}

export function countUnreadNotifications(items: NotificationItem[]): number {
  return items.reduce((acc, item) => (item.read ? acc : acc + 1), 0);
}

export function markAllNotificationsRead(items: NotificationItem[]): NotificationItem[] {
  return items.map((item) => ({ ...item, read: true }));
}

export function validateLanServerUrl(rawUrl: string): { valid: boolean; normalized: string; reason?: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { valid: false, normalized: '', reason: 'La URL del servidor LAN no puede estar vacía.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, normalized: trimmed, reason: 'Usa protocolo http:// o https://.' };
    }
    return { valid: true, normalized: `${parsed.protocol}//${parsed.host}` };
  } catch {
    return { valid: false, normalized: trimmed, reason: 'Formato de dirección LAN inválido (ej. http://192.168.1.10:3000).' };
  }
}

/** Formats a byte count for UI display without relying on Node.js APIs. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}
