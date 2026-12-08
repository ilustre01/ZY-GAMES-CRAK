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

  const configuredBase = (() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('zy-crak-server-url')?.trim().replace(/\\/+$/, '') || '';
    } catch {
      return '';
    }
  })();
  const requestUrl = /^https?:\\/\\//i.test(path)
    ? path
    : configuredBase
      ? `${configuredBase}/${path.replace(/^\\/+/, '')}`
      : path;

  const response = await fetch(requestUrl, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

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
