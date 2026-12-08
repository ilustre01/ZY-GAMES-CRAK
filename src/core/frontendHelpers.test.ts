import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countUnreadNotifications,
  filterCatalogGames,
  markAllNotificationsRead,
  validateLanServerUrl,
} from './frontendHelpers';
import type { GameRecord, LibraryEntry } from './types';
import { resolveApiBaseUrl } from '../utils/api';

const sampleGames: GameRecord[] = [
  {
    id: 'g1',
    slug: 'mc',
    title: 'Minecraft LAN Edition',
    category: 'minecraft',
    categoryLabel: 'Minecraft',
    description: 'Servidor local PaperMC',
    coverUrl: '',
    accentColor: '#39FF14',
    platforms: ['windows', 'android'],
    version: '1.21',
    sizeBytes: 1024,
    sizeLabel: '1.4 GB',
    adapterType: 'minecraft-lan',
    executableName: 'mc.exe',
    defaultLaunchArgs: '',
    minRequirements: '',
    recRequirements: '',
    compatibility: '',
    licenseNotice: '',
    isFeatured: true,
    isMultiplayerLan: true,
    supportsStreaming: true,
    totalDownloads: 10,
    manifest: { version: '1.21', manifestSha256: 'abc', chunkSizeBytes: 65536, files: [] },
  },
  {
    id: 'g2',
    slug: 'gta',
    title: 'GTA OpenMP Bridge',
    category: 'gta',
    categoryLabel: 'GTA',
    description: 'Puente multijugador LAN',
    coverUrl: '',
    accentColor: '#39FF14',
    platforms: ['windows'],
    version: '1.6',
    sizeBytes: 2048,
    sizeLabel: '890 MB',
    adapterType: 'gta-lan-legit',
    executableName: 'gta.exe',
    defaultLaunchArgs: '',
    minRequirements: '',
    recRequirements: '',
    compatibility: '',
    licenseNotice: '',
    isFeatured: true,
    isMultiplayerLan: true,
    supportsStreaming: true,
    totalDownloads: 8,
    manifest: { version: '1.6', manifestSha256: 'def', chunkSizeBytes: 65536, files: [] },
  },
];

test('filterCatalogGames filters by category, platform, search, and favorites', () => {
  const libMap = new Map<string, LibraryEntry>([
    [
      'g2',
      {
        gameId: 'g2',
        installed: true,
        installPath: 'C:\\ZyCrakGames\\gta',
        customArgs: '',
        playTimeMinutes: 30,
        lastPlayedAt: null,
        isFavorite: true,
        installedVersion: '1.6',
        integrityStatus: 'verified',
      },
    ],
  ]);

  assert.equal(filterCatalogGames(sampleGames, { category: 'minecraft' }).length, 1);
  assert.equal(filterCatalogGames(sampleGames, { category: 'all', platform: 'android' }).length, 1);
  assert.equal(filterCatalogGames(sampleGames, { category: 'all', search: 'openmp' }).length, 1);
  assert.equal(filterCatalogGames(sampleGames, { category: 'all', favoritesOnly: true, libraryMap: libMap }).length, 1);
});

test('notification unread counter and markAllNotificationsRead work deterministically', () => {
  const items = [
    { id: '1', title: 'A', detail: 'd1', category: 'system' as const, read: false, createdAt: '2026-12-07' },
    { id: '2', title: 'B', detail: 'd2', category: 'download' as const, read: true, createdAt: '2026-12-07' },
  ];
  assert.equal(countUnreadNotifications(items), 1);
  const allRead = markAllNotificationsRead(items);
  assert.equal(countUnreadNotifications(allRead), 0);
});

test('validateLanServerUrl normalizes valid URLs and rejects invalid ones', () => {
  const ok = validateLanServerUrl('http://192.168.1.10:3000/');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'http://192.168.1.10:3000');

  const bad = validateLanServerUrl('ftp://192.168.1.10');
  assert.equal(bad.valid, false);
});


test('API endpoint selects the LAN server for packaged Tauri and preserves browser origins', () => {
  assert.equal(
    resolveApiBaseUrl('http://tauri.localhost', 'http:', 'tauri.localhost'),
    'http://127.0.0.1:3000'
  );
  assert.equal(
    resolveApiBaseUrl('http://localhost:3000', 'http:', 'localhost'),
    'http://localhost:3000'
  );
  assert.equal(
    resolveApiBaseUrl('http://tauri.localhost', 'http:', 'tauri.localhost', 'http://192.168.1.25:3000'),
    'http://192.168.1.25:3000'
  );
});
