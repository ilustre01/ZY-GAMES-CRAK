const API_SERVER_STORAGE_KEY = 'zy-crak-server-url';
const DEFAULT_LOCAL_SERVER = 'http://127.0.0.1:3000';

export interface DesktopServerStartupStatus {
  running: boolean;
  message: string;
  log_path: string;
}

declare global {
  interface Window {
    __TAURI__?: {
      core?: {
        invoke<T>(command: string): Promise<T>;
      };
    };
  }
}

export async function getDesktopServerStartupStatus(): Promise<DesktopServerStartupStatus | null> {
  if (typeof window === 'undefined') return null;

  const invoke = window.__TAURI__?.core?.invoke;
  if (!invoke) return null;

  try {
    return await invoke<DesktopServerStartupStatus>('get_server_startup_status');
  } catch {
    return null;
  }
}

/**
 * Resolve the API endpoint for browser and packaged Tauri builds.
 * A packaged Tauri WebView has its own origin, so API requests must be
 * directed to the local or configured LAN server.
 */
export function resolveApiBaseUrl(
  origin: string,
  protocol: string,
  hostname: string,
  savedUrl?: string | null
): string {
  const saved = (savedUrl || '').trim();
  if (saved) {
    try {
      const parsed = new URL(saved);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore an invalid stored value and fall back to a safe endpoint.
    }
  }

  if (protocol === 'tauri:' || protocol === 'asset:' || hostname === 'tauri.localhost') {
    return DEFAULT_LOCAL_SERVER;
  }

  try {
    return new URL(origin).origin;
  } catch {
    return DEFAULT_LOCAL_SERVER;
  }
}

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_SERVER;

  let savedUrl: string | null = null;
  try {
    savedUrl = window.localStorage.getItem(API_SERVER_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in restricted WebView profiles.
  }

  return resolveApiBaseUrl(
    window.location.origin,
    window.location.protocol,
    window.location.hostname,
    savedUrl
  );
}

export function saveApiBaseUrl(url: string): void {
  const parsed = new URL(url);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('La dirección del servidor debe usar http:// o https://.');
  }

  try {
    window.localStorage.setItem(API_SERVER_STORAGE_KEY, parsed.origin);
  } catch {
    throw new Error('No se pudo guardar la dirección del servidor en este dispositivo.');
  }
}

export function apiUrl(path: string): string {
  return new URL(path, `${getApiBaseUrl()}/`).toString();
}

export function apiWebSocketUrl(token?: string | null): string {
  const url = new URL('/ws', `${getApiBaseUrl()}/`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  if (token) url.searchParams.set('token', token);
  return url.toString();
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (error instanceof TypeError) {
      const nativeStatus = await getDesktopServerStartupStatus();
      if (nativeStatus && !nativeStatus.running) {
        const logHint = nativeStatus.log_path ? ` Registro de diagnóstico: ${nativeStatus.log_path}` : '';
        throw new Error(`${nativeStatus.message}${logHint}`);
      }
      if (nativeStatus?.running) {
        throw new Error(`ZY CRAK SERVER se inició, pero no responde en ${getApiBaseUrl()}. Revisa CRAK SETTINGS y configura http://127.0.0.1:3000 si el servidor está en este mismo PC.`);
      }
      throw new Error(`No se pudo conectar con ZY CRAK SERVER en ${getApiBaseUrl()}. En Windows, instala la versión del launcher que incluye el servidor local o inicia el servicio LAN.`);
    }
    throw error;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Error HTTP ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function sha256Buffer(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
