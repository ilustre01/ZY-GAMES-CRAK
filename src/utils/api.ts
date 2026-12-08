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

  let configuredBase = '';
  if (typeof window !== 'undefined') {
    try {
      configuredBase = window.localStorage.getItem('zy-crak-server-url')?.trim() || '';
    } catch {
      configuredBase = '';
    }
  }
  while (configuredBase.endsWith('/')) {
    configuredBase = configuredBase.slice(0, -1);
  }

  const isAbsoluteUrl = path.startsWith('http://') || path.startsWith('https://');
  const relativePath = path.startsWith('/') ? path.slice(1) : path;
  const requestUrl = isAbsoluteUrl
    ? path
    : configuredBase
      ? `${configuredBase}/${relativePath}`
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

export async function apiUploadFile<T>(
  path: string,
  file: File,
  metadata: unknown,
  token: string
): Promise<T> {
  if (!token) throw new Error('Inicia sesión como administrador para publicar paquetes.');
  if (file.size <= 0) throw new Error('El archivo ZIP está vacío.');

  const metadataHeader = encodeURIComponent(JSON.stringify(metadata));
  if (metadataHeader.length > 8192) throw new Error('Los metadatos de publicación son demasiado largos.');

  let configuredBase = '';
  if (typeof window !== 'undefined') {
    try {
      configuredBase = window.localStorage.getItem('zy-crak-server-url')?.trim() || '';
    } catch {
      configuredBase = '';
    }
  }
  while (configuredBase.endsWith('/')) {
    configuredBase = configuredBase.slice(0, -1);
  }

  const isAbsoluteUrl = path.startsWith('http://') || path.startsWith('https://');
  const relativePath = path.startsWith('/') ? path.slice(1) : path;
  const requestUrl = isAbsoluteUrl
    ? path
    : configuredBase
      ? configuredBase + '/' + relativePath
      : path;

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/zip',
      'X-ZY-CRAK-Metadata': metadataHeader,
    },
    body: file,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();
  if (!response.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: unknown }).error)
        : 'Error HTTP ' + response.status;
    throw new Error(message);
  }
  return data as T;
}
